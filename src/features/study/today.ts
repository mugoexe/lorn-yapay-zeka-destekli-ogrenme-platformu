import { liveProofs } from "./proofs";
import { controls } from "./recheck";
import type { AuthenticatedActor } from "@/server/auth";
import { db } from "@/server/db";

export async function todayFor(actor: AuthenticatedActor, now = new Date()) {
  const userId = actor.id;
  const studySet = {
    OR: [
      { ownerId: userId },
      { visibility: "PUBLIC" },
      { visibility: "CLASS_ONLY", classGroup: { members: { some: { userId } } } },
    ],
  };
  const select = {
    id: true,
    term: true,
    evidenceJson: true,
    definition: true,
    setId: true,
    studySet: { select: { title: true } },
  };
  const [due, mistakes, fresh] = await Promise.all([
    db.studyProgress.findMany({
      where: { userId, nextReviewAt: { lte: now }, card: { studySet } },
      select: { card: { select } },
      orderBy: [{ nextReviewAt: "asc" }, { cardId: "asc" }],
      take: 60,
    }),
    db.mistake.findMany({
      where: { userId, status: { not: "CLOSED" }, card: { studySet } },
      select: {
        kind: true,
        status: true,
        reason: true,
        misses: true,
        updatedAt: true,
        card: {
          select: { ...select, progress: { where: { userId }, select: { updatedAt: true } } },
        },
      },
      orderBy: [{ misses: "desc" }, { updatedAt: "asc" }],
    }),
    db.flashcard.findMany({
      where: {
        studySet: { ownerId: userId },
        progress: { none: { userId } },
        mistakes: { none: { userId } },
      },
      select,
      orderBy: [{ studySet: { updatedAt: "desc" } }, { position: "asc" }, { id: "asc" }],
      take: 40,
    }),
  ]);
  const open = mistakes.filter(
    (m) =>
      m.status === "OPEN" && (!m.card.progress[0] || m.card.progress[0].updatedAt < m.updatedAt),
  );
  const weak = new Map(open.map((m) => [m.card.id, m.card]));
  const scheduled = new Map(due.map((d) => [d.card.id, d.card]));
  const queue: Array<(typeof due)[number]["card"] & { reason: string }> = [];
  const seen = new Set<string>();
  // Two due slots and one mistake slot. Fill unused slots from the other group.
  let i = 0,
    j = 0;
  while ((i < due.length || j < open.length) && queue.length < 40) {
    const item = queue.length % 3 === 2 && j < open.length ? open[j++] : (due[i++] ?? open[j++]);
    if (!item || seen.has(item.card.id)) continue;
    const id = item.card.id;
    seen.add(id);
    queue.push({
      ...item.card,
      reason: weak.has(id)
        ? scheduled.has(id)
          ? "Yanlış • Vadesi geldi"
          : "Yanlış defteri"
        : "Vadesi geldi",
    });
  }
  const proofs = await liveProofs([...queue, ...fresh, ...mistakes.map((m) => m.card)], actor);
  function decorate<T extends { id: string; evidenceJson: string | null }>(card: T) {
    const { evidenceJson, ...rest } = card;
    return { ...rest, evidence: evidenceJson ? proofs.get(card.id) : undefined };
  }
  return {
    queue: [...queue, ...fresh.map((card) => ({ ...card, reason: "Yeni kart" }))]
      .slice(0, 40)
      .map(decorate),
    mistakes: mistakes.map((m) => ({ ...m, card: decorate(m.card) })),
    checks: await controls(actor, studySet, now),
  };
}
export type TodayData = Awaited<ReturnType<typeof todayFor>>;
