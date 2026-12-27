import { createHash } from "node:crypto";
import type { AuthenticatedActor } from "@/server/auth";
import { AppError, requireAuth, assertSetReadAccess } from "@/server/auth/guards";
import { db } from "@/server/db";
import { z } from "zod";
type Card = { term: string; definition: string; alternateJson?: string | null };
export const version = (card: Card) =>
  createHash("sha256")
    .update(JSON.stringify([card.term, card.definition, card.alternateJson]))
    .digest("hex");
const normalize = (s: string) =>
  s.normalize("NFC").trim().replace(/\s+/g, " ").toLocaleLowerCase("tr");
export function variant(card: Card, prompt: string) {
  if (card.alternateJson) {
    const pair = z
      .object({ question: z.string(), expected: z.string() })
      .parse(JSON.parse(card.alternateJson));
    return { ...pair, paired: true, version: version(card) };
  }
  // Use the opposite direction. Mask the term if it occurs in the explanation.
  const reverse = prompt === card.term;
  const expected = reverse ? card.term : card.definition;
  const clue = reverse ? card.definition : card.term;
  const pattern = expected.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const question =
    (reverse ? "Bu tanım hangi kavrama ait? " : "Kartta bu kavramın karşılığı neydi? ") +
    clue.replace(new RegExp(pattern, "giu"), "…");
  return { expected, question, version: version(card) };
}
export async function recheckFor(raw: unknown, override?: AuthenticatedActor, now = new Date()) {
  const actor = await requireAuth(override);
  const parsed = z
    .discriminatedUnion("type", [
      z.object({ id: z.string(), type: z.literal("hint") }).strict(),
      z
        .object({
          id: z.string(),
          type: z.literal("answer"),
          answer: z.string().trim().min(1).max(4000),
        })
        .strict(),
    ])
    .safeParse(raw);
  if (!parsed.success) throw new AppError(400, "INVALID", "Yanıtınızı girin.");
  const input = parsed.data;
  const row = await db.recheck.findFirst({
    where: { id: input.id, userId: actor.id },
    include: { card: true },
  });
  const conflict = () => new AppError(409, "CLOSED", "Bu kontrol açık değil. Sayfayı yenileyin.");
  if (!row || row.version !== version(row.card)) throw conflict();
  await assertSetReadAccess(row.card.setId, actor);
  return db.$transaction(async (tx) => {
    const where = {
      userId: actor.id,
      id: input.id,
      status: "WAITING",
      dueAt: { lte: now },
      expiresAt: { gt: now },
      card: { term: row.card.term, definition: row.card.definition },
    };
    if (input.type === "hint") {
      const { count } = await tx.recheck.updateMany({ where, data: { hinted: true } });
      if (!count) throw conflict();
      return {
        message:
          "İlk harf " +
          row.expected[0] +
          " · " +
          row.expected.trim().split(/\s+/).length +
          " kelime. Bu deneme yardımlı olarak kaydedilecek.",
        finished: false,
      };
    }
    const correct = normalize(input.answer) === normalize(row.expected);
    const { count } = await tx.recheck.updateMany({
      where: { ...where, hinted: row.hinted },
      data: { answeredAt: now, status: correct ? (row.hinted ? "ASSISTED" : "PASSED") : "MISSED" },
    });
    if (!count) throw conflict();
    await tx.mistake.updateMany({
      where: { userId: actor.id, cardId: row.cardId, kind: row.kind },
      data: { status: correct ? (row.hinted ? "PENDING" : "CLOSED") : "OPEN" },
    });
    return {
      message: correct
        ? row.hinted
          ? "İpucuyla doğru."
          : "Yardımsız doğru. Bu kayıt kapandı."
        : "Tam eşleşme yok. Karttaki yanıt: " + row.expected,
      finished: true,
    };
  });
}
export async function controls(
  actor: AuthenticatedActor,
  studySet: import("@prisma/client").Prisma.StudySetWhereInput,
  now: Date,
) {
  const rows = await db.recheck.findMany({
    where: { userId: actor.id, card: { studySet } },
    select: {
      id: true,
      version: true,
      question: true,
      paired: true,
      status: true,
      dueAt: true,
      expiresAt: true,
      hinted: true,
      card: {
        select: {
          term: true,
          definition: true,
          alternateJson: true,
          studySet: { select: { title: true } },
        },
      },
    },
    orderBy: { dueAt: "asc" },
  });
  const active = rows.filter((r) => r.version === version(r.card) && r.status !== "SUPERSEDED");
  const due = active.filter((r) => r.dueAt <= now);
  return {
    paired: due.filter((r) => r.paired).length,
    pairedPassed: due.filter((r) => r.paired && r.status === "PASSED").length,
    opportunities: due.length,
    passed: due.filter((r) => r.status === "PASSED").length,
    attempted: due.filter((r) => r.status !== "WAITING").length,
    expired: due.filter((r) => r.status === "WAITING" && r.expiresAt <= now).length,
    list: active
      .filter((r) => r.status === "WAITING" && r.expiresAt > now)
      .map((r) => ({
        id: r.id,
        paired: r.paired,
        title: r.card.studySet.title,
        ready: r.dueAt <= now,
        date: r.dueAt.toISOString(),
        question: r.dueAt <= now ? r.question : "",
        hinted: r.hinted,
      })),
  };
}
