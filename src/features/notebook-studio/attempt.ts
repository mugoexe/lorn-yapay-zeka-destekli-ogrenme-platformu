import { passed, dueIndices, recordResult } from "./mixed";
import { buildPractice, rubricKey } from "./practice";
import { scoreAnswer, unclear, reviewTip } from "./feedback";
import { verifyCard } from "./card-policy";
import { z } from "zod";
import { db } from "@/server/db";
import { AppError, assertNotebookReadAccess, requireAuth } from "@/server/auth/guards";
import type { AuthenticatedActor } from "@/server/auth";
import { studioFlashcardDeckOutputSchema, type Attempt } from "@/server/ai/schemas/studio";
import { matchesArtifact } from "./artifact-key";
import type { Proof } from "./evidence";
import { sanitizeUntrustedChunkText } from "@/server/ai/prompts/notebook";

const command = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("mixed") }),
  z.object({ kind: z.literal("due") }),
  z
    .object({
      kind: z.literal("respond"),
      input: z.array(z.string().trim().min(1).max(600)).min(1).max(8),
    })
    .strict(),
  z.object({ kind: z.literal("read") }),
  z.object({ kind: z.literal("pick"), choice: z.number().int().min(0).max(3) }),
  z.object({ kind: z.literal("next") }),
  z.object({ kind: z.literal("wrong") }),
  z.object({ kind: z.literal("restart") }),
  z.object({ kind: z.literal("note"), text: z.string().trim().min(1).max(1000) }),
  z.object({ kind: z.literal("review") }),
]);
export type Command = z.infer<typeof command>;
const request = z.object({
  id: z.string().min(1),
  revision: z.number().int().nonnegative(),
  command,
});
// Keep the attempt with its private, immutable question set. Clients submit events, never answer keys.
export async function updateAttempt(raw: unknown, override?: AuthenticatedActor) {
  const actor = await requireAuth(override);
  const parsed = request.safeParse(raw);
  if (!parsed.success) throw new AppError(400, "INPUT", "İşlem veya not geçersiz.");
  const { id, revision, command: op } = parsed.data;
  const where = { id, userId: actor.id, artifactType: "TEST" };
  const item = await db.studioArtifact.findFirst({ where, select: { notebookId: true } });
  if (!item) throw new AppError(404, "MISSING", "Test bulunamadı.");
  const { notebookId } = item;
  const book = await assertNotebookReadAccess(notebookId, actor);
  const stale = () => new AppError(409, "STALE", "Kaynak seçimi değişti. Bu deneme arşivde kaldı.");
  const conflict = () =>
    new AppError(409, "REVISION", "Test başka bir sekmede değişti. Son durumu yükle.");
  return db.$transaction(async (tx) => {
    const row = await tx.studioArtifact.findFirstOrThrow({ where });
    const deck = studioFlashcardDeckOutputSchema.parse(JSON.parse(row.contentJson));
    const exam = deck.assessment;
    if (!exam) throw new AppError(400, "EXAM", "Bu materyalde hızlı sınav yok.");
    const sources = await tx.notebookSource.findMany({
      where: { notebookId, isSelected: true },
      orderBy: { id: "asc" },
      select: { id: true, contentHash: true },
    });
    const fingerprint = sources.map((s) => s.id + ":" + s.contentHash).join("|");
    const archived = !sources.length || !matchesArtifact(row.sourceHash, "TEST", fingerprint, exam);
    const all = exam.questions.map((_, i) => i);
    const state: Attempt = deck.progress ?? { order: all, position: 0, answers: {}, revision: 0 };
    if (op.kind === "read") return { state, archived, setId: null };
    if (archived) throw stale();
    if (revision !== state.revision) throw conflict();
    const index = state.order[state.position];
    const invalid = () => new AppError(400, "STEP", "Bu soru için işlem geçerli değil.");
    let setId: string | null = null;
    const proofs = JSON.parse(row.evidenceJson ?? "[]") as Proof[];
    const buildMixed = async (order: number[]) => {
      const rows = await tx.sourceChunk.findMany({
        where: {
          notebookId,
          id: { in: proofs.map((p) => p.chunkId) },
          source: { isSelected: true },
        },
      });
      const chunks = proofs.flatMap((p, j) => {
        const chunk = rows.find(
          (c) => c.id === p.chunkId && c.sourceId === p.sourceId && c.pageNumber === p.pageNumber,
        );
        if (!chunk || !sources.some((s) => s.id === p.sourceId && s.contentHash === p.version))
          return [];
        return [{ ...p, refIndex: j + 1, content: chunk.content }];
      });
      const tasks: NonNullable<Attempt["tasks"]> = {};
      for (const j of order) {
        const chunk = chunks.find((c) => c.refIndex === j + 1);
        if (!chunk || chunk.excerpt !== deck.cards[j]?.definition) throw stale();
        const plan = buildPractice(chunk, chunk.excerpt, "exam", [], chunks);
        if (!plan) continue;
        const task = plan.tasks[(j + (state.history?.[j]?.tries ?? 0)) % plan.tasks.length]!;
        tasks[j] = { ...task, concept: plan.title, example: plan.example };
      }
      return tasks;
    };
    if (op.kind === "mixed") {
      if (
        state.position !== 0 ||
        Object.keys(state.answers).length ||
        Object.keys(state.responses ?? {}).length ||
        state.version
      )
        throw invalid();
      const tasks = await buildMixed(state.order);
      if (!Object.keys(tasks).length)
        throw new AppError(422, "EMPTY", "Kaynakta karma soru için yeterli açıklama bulunamadı.");
      Object.assign(state, { version: 2, tasks, responses: {} });
    } else if (op.kind === "wrong" || op.kind === "restart" || op.kind === "due") {
      const order =
        op.kind === "restart"
          ? all
          : op.kind === "due"
            ? dueIndices(state)
            : state.order.filter((j) => !passed(state, j, exam.questions[j]!));
      if (index !== undefined || !order.length) throw invalid();
      if (state.version === 2) {
        state.tasks = await buildMixed(order);
        state.responses = {};
      }
      Object.assign(state, { order, position: 0, answers: {} });
    } else {
      if (index === undefined) throw invalid();
      const question = exam.questions[index]!;
      const pick = state.answers[index];
      const task = state.tasks?.[index];
      const submitted = state.responses?.[index];
      if (op.kind === "respond") {
        if (
          !task ||
          submitted ||
          pick !== undefined ||
          new Set(op.input).size !== op.input.length ||
          (task.choices ? !op.input.every((v) => task.choices!.includes(v)) : op.input.length !== 1)
        )
          throw invalid();
        const proof = proofs[index];
        if (
          !proof?.version ||
          !sources.some((s) => s.id === proof.sourceId && s.contentHash === proof.version)
        )
          throw stale();
        const rubric =
          task.kind === "Kısa cevap"
            ? await tx.studioArtifact.findFirst({
                where: {
                  notebookId,
                  userId: book.ownerId,
                  artifactType: "RUBRIC",
                  id: rubricKey(
                    notebookId,
                    book.ownerId,
                    proof.chunkId,
                    proof.version,
                    task.answers,
                  ),
                },
              })
            : null;
        const score = scoreAnswer(task.answers, op.input, JSON.parse(rubric?.contentJson ?? "[]"));
        if (!task.choices && !score && unclear(op.input[0]!, task.answers[0]!))
          return {
            state,
            archived: false,
            setId,
            hint: "Yanıtın puanlanmadı. Tek bir tam ifade yaz ve varsa birimini ekle.",
          };
        (state.responses ??= {})[index] = { input: op.input, score };
        recordResult(
          state,
          index,
          score,
          task.concept,
          task.kind + " · " + reviewTip(proof.excerpt, task.answers.join(" "), "").category,
          task.answers.join(", "),
        );
      } else if (op.kind === "pick") {
        if (task) throw invalid();
        if (pick !== undefined || op.choice >= question.choices.length) throw invalid();
        state.answers[index] = op.choice;
        recordResult(
          state,
          index,
          Number(question.answer === op.choice),
          deck.cards[index]!.term,
          question.kind,
          question.choices[question.answer]!,
        );
      } else if (pick === undefined && !submitted) throw invalid();
      else if (op.kind === "next") state.position++;
      else {
        const proof = (JSON.parse(row.evidenceJson ?? "[]") as Proof[])[index];
        const card = deck.cards[index];
        if (
          !proof ||
          !card ||
          proof.excerpt !== card.definition ||
          !sources.some((s) => s.id === proof.sourceId && s.contentHash === proof.version)
        )
          throw stale();
        const chunk = await tx.sourceChunk.findFirst({
          where: {
            id: proof.chunkId,
            notebookId,
            sourceId: proof.sourceId,
            pageNumber: proof.pageNumber,
          },
        });
        if (
          !chunk ||
          !sanitizeUntrustedChunkText(chunk.content)
            .normalize("NFKC")
            .replace(/<[^>]+>/g, "")
            .replace(/\s+/g, " ")
            .includes(proof.excerpt)
        )
          throw stale();
        if (op.kind === "note") {
          await tx.notebookMessage.create({
            data: {
              actorId: actor.id,
              notebookId,
              role: "NOTE",
              content: card.term + " · " + op.text,
              isSavedNote: true,
              citationsJson: JSON.stringify([{ ...proof, index: 1 }]),
            },
          });
        } else {
          if (passed(state, index, question)) throw invalid();
          await verifyCard(tx, notebookId, card.term, card.definition, chunk.content);
          const ownerId = actor.id;
          const scope = { ownerId, sourceNotebookId: notebookId, visibility: "PRIVATE" };
          // Reuse previously approved cards and preserve their SM-2 statistics.
          const existing = await tx.flashcard.findFirst({
            where: {
              studySet: scope,
              term: card.term,
              definition: card.definition,
              evidenceJson: JSON.stringify(proof),
            },
          });
          let cardId = existing?.id;
          setId = existing?.setId ?? null;
          if (!cardId) {
            const title = "Yanlışlarım · " + book.title;
            const set =
              (await tx.studySet.findFirst({ where: { ...scope, title } })) ??
              (await tx.studySet.create({ data: { ...scope, title } }));
            setId = set.id;
            const last = await tx.flashcard.findFirst({
              where: { setId },
              orderBy: { position: "desc" },
            });
            const saved = await tx.flashcard.create({
              data: {
                setId,
                position: (last?.position ?? -1) + 1,
                term: card.term,
                definition: card.definition,
                hint: card.hint,
                sourcePageRef: card.sourceRef,
                evidenceJson: JSON.stringify(proof),
              },
            });
            cardId = saved.id;
          }
          await tx.studyProgress.upsert({
            where: { userId_cardId: { userId: ownerId, cardId } },
            create: { userId: ownerId, cardId, countedInHistory: true },
            update: { nextReviewAt: new Date() },
          });
        }
      }
    }
    state.revision++;
    const saved = await tx.studioArtifact.updateMany({
      where: { ...where, contentJson: row.contentJson },
      data: { contentJson: JSON.stringify({ ...deck, progress: state }) },
    });
    if (saved.count !== 1) throw conflict();
    return { state, archived: false, setId };
  });
}
