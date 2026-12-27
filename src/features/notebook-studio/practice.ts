import { createHash } from "node:crypto";
import { z } from "zod";
import { db } from "@/server/db";
import { AppError, requireAuth, assertNotebookReadAccess } from "@/server/auth/guards";
import type { AuthenticatedActor } from "@/server/auth";
import { coursePages } from "@/server/ai/course";
import { sanitizeUntrustedChunkText, type PromptChunkContext } from "@/server/ai/prompts/notebook";
import { terms } from "@/server/ai/reading";
import { key, scoreAnswer, reviewTip, unclear } from "./feedback";
import { verifyCard } from "./card-policy";
import { lesson, type Level } from "./lesson";
const compact = (s: string) => s.replace(/\s+/g, " ").trim();
const hash = (s: string) => createHash("sha256").update(s).digest("hex");
export function rubricKey(
  notebookId: string,
  owner: string,
  chunkId: string,
  version: string,
  answers: string[],
) {
  return "rubric-" + hash(JSON.stringify([notebookId, owner, chunkId, version, answers]));
}
type Task = {
  kind: "Kısa cevap" | "Çoklu seçim" | "Boşluk doldurma";
  prompt: string;
  choices?: string[];
  answers: string[];
};
export function gradePractice(task: Task, input: string[]) {
  return scoreAnswer(task.answers, input);
}
function followUp(plan: State["plan"], task: Task) {
  const code = plan.title.match(/^(\d{3}) (.+)/);
  const alternatives = plan.tasks.find((t) => t.choices)?.choices ?? [];
  const target = code?.[1] ?? plan.title;
  const scenario =
    plan.example && !plan.example.startsWith("Karşılaştırmak") ? plan.example : plan.definition;
  const mask = scenario.replaceAll(target, "_____");
  if (code && /forbidden/i.test(plan.title) && /izin|yetki/.test(key(plan.definition)))
    return {
      prompt:
        "Oturumu açık bir öğrenci yalnızca eğitmenlere ayrılan sayfayı açmayı deniyor. Sunucu hangi HTTP kodunu döndürmeli?",
      answer: target,
    };
  if (code)
    return {
      prompt:
        "Bir istemci şu yanıtı aldı. " +
        plan.definition +
        " Günlüğe hangi üç basamaklı kodu yazarsın?",
      answer: target,
    };
  if (plan.example && plan.example !== task.prompt && !key(mask).includes(key(target)))
    return {
      prompt: "Bir arkadaşın şu örneği hangi kavramın altına yazmalı? " + mask,
      answer: target,
    };
  const keyword =
    alternatives.find((w) => plan.definition.includes(w) && !task.answers.includes(w)) ??
    task.answers.find((w) => plan.definition.includes(w)) ??
    plan.title;
  if (!plan.definition.includes(keyword))
    return {
      prompt: "Ders sözlüğünde bu açıklamaya hangi başlığı verirsin? " + plan.definition,
      answer: plan.title,
    };
  return {
    prompt:
      "Arkadaşının eksik ders notunu tamamla. " + plan.definition.replaceAll(keyword, "_____"),
    answer: keyword,
  };
}
export function buildPractice(
  chunk: PromptChunkContext,
  quote: string,
  level: Level,
  missed: string[],
  neighbors: PromptChunkContext[] = [],
) {
  const page = coursePages([chunk])[0]!;
  const plan = lesson(quote, level, missed);
  const arrow = quote.split("\n").find((s) => s.includes("→"));
  const [term, meaning] = arrow?.split("→").map(compact) ?? [];
  const definition =
    meaning ||
    (page.definition && compact(quote).includes(page.definition)
      ? page.definition
      : compact(quote));
  const title = term || (page.definition === definition && page.title) || "";
  const vocab = terms(definition).filter(
    (w) =>
      key(w).length > 3 &&
      !/^(kullanilarak|yapilan|gereken|oldugu|olmasi|iceren|yapmak|gerekli|verilen|amaciyla|saglayan)$/.test(
        key(w),
      ),
  );
  const other = terms(
    chunk.content + " " + page.example + " " + page.why + " " + chunk.sourceTitle,
  ).filter((w) => !key(definition).includes(key(w)));
  const sorted = [...new Set(vocab.map(key))]
    .map((t) => vocab.find((w) => key(w) === t)!)
    .sort(
      (a, b) =>
        Number(key(b) === key(plan.related ?? "")) - Number(key(a) === key(plan.related ?? "")) ||
        b.length - a.length,
    );
  if (
    sorted.length < 2 ||
    definition.length > 550 ||
    !other.length ||
    !compact(sanitizeUntrustedChunkText(chunk.content)).includes(definition)
  )
    return;
  const [first, second] = sorted as [string, string, ...string[]];
  const mask = (s: string, w: string) =>
    s
      .split(/(\p{L}+)/u)
      .map((t) => (key(t) === key(w) ? "_____" : t))
      .join("");
  const answer = term?.match(/^\d{3}\b/)?.[0] ?? title;
  const short =
    answer && !key(definition).includes(key(answer))
      ? { prompt: definition + " " + (term ? "Hangi kod?" : "Hangi kavram?"), answers: [answer] }
      : { prompt: "", answers: [second] };
  if (!answer || key(definition).includes(key(answer))) {
    const pair = definition.match(/[\p{L}\d]+/gu) ?? [];
    const at = pair.findIndex((t) => key(t) === key(second));
    if (at < 0) return;
    short.prompt =
      at > 0
        ? "Alıntıda “" +
          pair.slice(Math.max(0, at - 4), at).join(" ") +
          "” ifadesinden hemen sonra hangi sözcük gelir?"
        : "Alıntının ilk sözcüğü nedir? Sonraki sözcükler “" + pair.slice(1, 4).join(" ") + "”.";
  }
  const choices = [...new Map([first, second, ...other].map((t) => [key(t), t])).values()]
    .slice(0, 4)
    .sort((a, b) => a.localeCompare(b, "tr"));
  const tasks: Task[] = [
    { kind: "Kısa cevap", ...short },
    {
      kind: "Çoklu seçim",
      prompt: "Çalıştığın açıklamada geçen iki sözcüğü seç.",
      choices,
      answers: [first, second],
    },
    { kind: "Boşluk doldurma", prompt: mask(definition, first), answers: [first] },
  ];
  // Prefer attributable label/meaning or definition/example pairs over word recall.
  function matchPair(prompt: string, pair: string[], alternatives: string[]) {
    const valid = (text: string) =>
      !!text && text.length <= 280 && !/[{}<>]|https?:|filtreli-ifade/.test(text);
    const options = [
      ...new Map([...pair, ...alternatives].filter(valid).map((s) => [key(s), s])).values(),
    ].slice(0, 4);
    if (options.length !== 4 || pair.some((a) => !valid(a)) || key(pair[0]!) === key(pair[1]!))
      return;
    tasks[1] = {
      kind: "Çoklu seçim",
      prompt,
      answers: pair,
      choices: options.sort((a, b) => a.localeCompare(b, "tr")),
    };
  }
  const code = term?.match(/^(\d{3})\s+(.+)/);
  const otherCode = page.body
    .map((s) => s.match(/^(\d{3})\s+([^→]+)→\s*(.+)/))
    .filter((m) => !!m && m[1] !== code?.[1])
    .sort(
      (a, b) =>
        Math.abs(Number(a![1]) - Number(code?.[1])) - Math.abs(Number(b![1]) - Number(code?.[1])),
    )[0];
  if (code && otherCode) {
    matchPair(
      code[1] + " için kaynaktaki durum adını ve açıklamasını seç.",
      [code[2]!, definition],
      [otherCode[2]!.trim(), otherCode[3]!],
    );
    tasks[2] = {
      kind: "Boşluk doldurma",
      prompt: code[1] + " _____ → " + definition,
      answers: [code[2]!],
    };
  } else if (title && page.definition === definition && page.example) {
    const others = coursePages(
      neighbors.filter((n) => n.sourceId === chunk.sourceId && n.chunkId !== chunk.chunkId),
    );
    const next = others.find(
      (o) =>
        o.title !== title &&
        o.definition &&
        o.example &&
        o.definition.length < 280 &&
        o.example.length < 280,
    );
    if (next)
      matchPair(
        "Kaynakta " + title + " için verilen tanımı ve örneği seç.",
        [definition, page.example],
        [next.definition, next.example],
      );
  }
  if (plan.selected === "basic") tasks.reverse();
  return {
    title: title || first,
    definition,
    example:
      page.example ||
      page.why ||
      (code && otherCode ? "Karşılaştırmak için " + otherCode[0] : "") ||
      "",
    level: plan.selected,
    related: !!plan.related,
    tasks,
  };
}
const request = z
  .object({
    chunkId: z.string().min(1),
    version: z.string().min(1),
    quote: z.string().trim().min(5).max(550),
    level: z.enum(["auto", "basic", "exam", "advanced"]),
    command: z.enum(["start", "answer", "next", "restart", "card", "rubric", "check"]),
    aliases: z.array(z.string().trim().min(2).max(100)).max(12).optional(),
    revision: z.number().int().nonnegative().default(0),
    answers: z.array(z.string().trim().min(1).max(300)).min(1).max(4).optional(),
  })
  .strict();
type State = {
  plan: NonNullable<ReturnType<typeof buildPractice>>;
  revision: number;
  position: number;
  scores: number[];
  feedback?: ReturnType<typeof reviewTip>;
  retry?: boolean;
};
export async function practice(raw: unknown, override?: AuthenticatedActor) {
  const actor = await requireAuth(override);
  const input = request.parse(raw);
  const info = await db.sourceChunk.findUnique({
    where: { id: input.chunkId },
    select: { notebookId: true },
  });
  const stale = () => new AppError(409, "SOURCE", "Alıntı doğrulanamadı. Kaynağı yeniden seç.");
  if (!info) throw stale();
  const { notebookId } = info;
  const book = await assertNotebookReadAccess(notebookId, actor);
  const userId = actor.id;
  const id =
    "practice-" +
    hash(
      JSON.stringify([userId, notebookId, input.chunkId, input.version, input.quote, input.level]),
    );
  const type = "PRACTICE";
  const conflict = () => new AppError(409, "REVISION", "Oturum değişti. Alıntıyı yeniden aç.");
  return db.$transaction(async (tx) => {
    const row = await tx.sourceChunk.findFirst({
      where: {
        id: input.chunkId,
        notebookId,
        source: { notebookId, isSelected: true, contentHash: input.version },
      },
      include: { source: true },
    });
    if (!row || !compact(sanitizeUntrustedChunkText(row.content)).includes(compact(input.quote)))
      throw stale();
    const proof = {
      chunkId: row.id,
      sourceId: row.sourceId,
      version: input.version,
      sourceTitle: row.source.title,
      pageNumber: row.pageNumber,
      pdf: row.source.sourceType === "PDF",
      excerpt: input.quote,
    };
    const scope = { id, notebookId, userId, artifactType: type };
    const current = await tx.studioArtifact.findFirst({ where: scope });
    let state: State;
    if (!current) {
      if (input.command !== "start") throw conflict();
      const mistakes = await tx.mistake.findMany({
        where: { userId, status: "OPEN", card: { studySet: { sourceNotebookId: notebookId } } },
        select: { card: { select: { term: true } } },
        take: 40,
        orderBy: { updatedAt: "desc" },
      });
      const nearby = await tx.sourceChunk.findMany({
        where: {
          notebookId,
          sourceId: row.sourceId,
          chunkIndex: { gte: Math.max(0, row.chunkIndex - 6), lte: row.chunkIndex + 6 },
        },
        orderBy: { chunkIndex: "asc" },
        take: 13,
        select: { id: true, content: true, pageNumber: true },
      });
      const plan = buildPractice(
        { ...proof, refIndex: 1, content: row.content },
        input.quote,
        input.level,
        mistakes.map((m) => m.card.term),
        nearby.map((n, i) => ({
          ...proof,
          chunkId: n.id,
          pageNumber: n.pageNumber,
          content: n.content,
          refIndex: i + 2,
        })),
      );
      if (!plan)
        throw new AppError(
          422,
          "SHORT",
          "Bu bölümden üç güvenilir soru çıkmadı. Daha uzun bir alıntı seç.",
        );
      state = { plan, revision: 0, position: 0, scores: [] };
      await tx.studioArtifact.create({
        data: {
          ...scope,
          title: plan.title,
          sourceHash: input.version,
          contentJson: JSON.stringify(state),
        },
      });
    } else state = JSON.parse(current.contentJson);
    let setId = current?.linkedSetId;
    const { plan } = state;
    const short = plan.tasks.find((t) => t.kind === "Kısa cevap")!;
    const canEdit =
      book.ownerId === userId && (actor.role === "INSTRUCTOR" || actor.role === "ADMIN");
    const rubricId = rubricKey(notebookId, book.ownerId, row.id, input.version, short.answers);
    const rubric = await tx.studioArtifact.findFirst({
      where: { id: rubricId, userId: book.ownerId, notebookId, artifactType: "RUBRIC" },
    });
    let aliases: string[] = rubric ? JSON.parse(rubric.contentJson) : [];
    const history: { by: string; at: string; previous: string[]; next: string[] }[] = JSON.parse(
      rubric?.evidenceJson ?? "[]",
    );
    let hint: string | undefined;
    if (input.command !== "start" && current) {
      if (input.revision !== state.revision) throw conflict();
      const task = plan.tasks[state.position];
      const done = state.position === plan.tasks.length;
      if (
        input.command === "answer" &&
        task &&
        state.scores.length === state.position &&
        input.answers
      ) {
        if (
          task.choices
            ? !input.answers.every((a) => task.choices!.includes(a))
            : input.answers.length !== 1
        )
          throw conflict();
        const score = scoreAnswer(task.answers, input.answers, task === short ? aliases : []);
        if (!task.choices && !score && unclear(input.answers[0]!, task.answers[0]!)) {
          hint =
            "Yanıtını netleştir. Tek bir tam ifade yaz ve varsa birimini ekle. Bu deneme puanlanmadı.";
        } else {
          state.scores.push(score);
          state.feedback =
            score === 1
              ? undefined
              : reviewTip(
                  plan.definition + " " + task.prompt,
                  task.answers.join(" "),
                  input.answers.join(" "),
                );
          state.retry = undefined;
        }
      } else if (input.command === "rubric" && input.aliases) {
        if (!canEdit)
          throw new AppError(
            403,
            "RUBRIC",
            "Yanıt anahtarını yalnızca defterin sahibi olan eğitmen veya yönetici düzenleyebilir.",
          );
        const previous = aliases;
        aliases = [...new Set(input.aliases)];
        history.push({ by: userId, at: new Date().toISOString(), previous, next: aliases });
        const evidenceJson = JSON.stringify(history);
        const contentJson = JSON.stringify(aliases);
        await tx.studioArtifact.upsert({
          where: { id: rubricId },
          create: {
            ...scope,
            id: rubricId,
            title: "Yanıt anahtarı",
            evidenceJson,
            artifactType: "RUBRIC",
            contentJson,
            sourceHash: input.version,
          },
          update: { contentJson, evidenceJson },
        });
      } else if (
        input.command === "check" &&
        task &&
        state.scores[state.position] !== undefined &&
        state.scores[state.position] !== 1 &&
        state.retry === undefined &&
        input.answers?.length === 1
      ) {
        const follow = followUp(plan, task);
        state.retry =
          scoreAnswer(
            [follow.answer],
            input.answers,
            key(follow.answer) === key(short.answers[0]!) ? aliases : [],
          ) === 1;
      } else if (input.command === "next" && task && state.scores.length > state.position) {
        state.position++;
        state.feedback = undefined;
        state.retry = undefined;
      } else if (input.command === "restart" && done) {
        const wrong = plan.tasks.filter((_, i) => state.scores[i] !== 1);
        if (wrong.length) plan.tasks = [...wrong, ...plan.tasks.filter((t) => !wrong.includes(t))];
        state.position = 0;
        state.scores = [];
      } else if (input.command === "card" && done) {
        await verifyCard(tx, notebookId, plan.title, plan.definition, row.content);
        const cardId =
          "practice-" +
          hash(JSON.stringify([userId, row.id, input.version, plan.title, plan.definition]));
        const setScope = {
          ownerId: userId,
          sourceNotebookId: notebookId,
          visibility: "PRIVATE",
          title: "Ders tekrarım · " + book.title,
        };
        const existing = await tx.flashcard.findFirst({
          where: { id: cardId, studySet: setScope },
        });
        if (existing) setId = existing.setId;
        else {
          const group =
            (await tx.studySet.findFirst({ where: setScope })) ??
            (await tx.studySet.create({ data: setScope }));
          setId = group.id;
          const last = await tx.flashcard.findFirst({
            where: { setId },
            orderBy: { position: "desc" },
          });
          await tx.flashcard.create({
            data: {
              id: cardId,
              setId,
              position: (last?.position ?? -1) + 1,
              term: plan.title,
              definition: plan.definition,
              evidenceJson: JSON.stringify({ ...proof, excerpt: plan.definition }),
              sourcePageRef: "s. " + proof.pageNumber,
            },
          });
        }
        await tx.studyProgress.upsert({
          where: { userId_cardId: { userId, cardId } },
          create: { userId, cardId },
          update: {},
        });
      } else throw conflict();
      state.revision++;
      const result = await tx.studioArtifact.updateMany({
        where: { ...scope, contentJson: current.contentJson },
        data: { contentJson: JSON.stringify(state), linkedSetId: setId },
      });
      if (result.count !== 1) throw conflict();
    }
    const task = plan.tasks[state.position];
    const graded = state.position < state.scores.length;
    return {
      revision: state.revision,
      hint,
      rubric: canEdit ? { aliases, history, answer: short.answers[0] } : undefined,
      feedback: graded ? state.feedback : undefined,
      follow:
        task && graded && state.feedback
          ? {
              prompt: followUp(plan, task).prompt,
              correct: state.retry,
              answer: state.retry === undefined ? undefined : followUp(plan, task).answer,
            }
          : undefined,
      index: state.position,
      scores: state.scores,
      total: plan.tasks.length,
      setId,
      title: plan.title,
      definition: plan.definition,
      example: plan.example,
      level: plan.level,
      related: plan.related,
      task: task
        ? {
            kind: task.kind,
            prompt: task.prompt,
            choices: task.choices,
            solution: graded ? task.answers.join(", ") : undefined,
          }
        : null,
    };
  });
}
export type PracticeView = Awaited<ReturnType<typeof practice>>;
