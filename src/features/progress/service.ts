import { priority, type Topic } from "./service-client";
import { db } from "@/server/db";
import type { AuthenticatedActor } from "@/server/auth";

export function rewards(days: { count: number }[]) {
  const reviews = days.reduce((sum, d) => sum + d.count, 0);
  const xp = reviews * 5;
  return {
    reviews,
    xp,
    level: 1 + Math.floor(xp / 100),
    remaining: 100 - (xp % 100),
    badges: [
      { title: "İlk adım", goal: 1, current: reviews, unit: "tekrar" },
      {
        title: "Tam odak",
        goal: 10,
        current: Math.max(0, ...days.map((d) => d.count)),
        unit: "bir günde",
      },
      { title: "Ritim", goal: 7, current: days.length, unit: "farklı gün" },
      { title: "Yüzlük", goal: 100, current: reviews, unit: "tekrar" },
    ],
  };
}
export async function progressFor(actor: AuthenticatedActor, now = new Date()) {
  const userId = actor.id;
  const start = new Date(now);
  start.setUTCHours(0, 0, 0, 0);
  start.setUTCDate(start.getUTCDate() - 29);
  const visible = {
    OR: [
      { ownerId: userId },
      { visibility: "PUBLIC" },
      { visibility: "CLASS_ONLY", classGroup: { members: { some: { userId } } } },
    ],
  };
  const [days, ratings, tests, latest] = await Promise.all([
    db.reviewDay.findMany({
      where: { userId },
      select: { day: true, count: true },
      orderBy: { day: "asc" },
    }),
    db.studyProgress.findMany({
      where: { userId, card: { studySet: visible } },
      select: { lastRating: true, card: { select: { setId: true } } },
    }),
    db.testAttempt.groupBy({
      by: ["setId"],
      where: { userId, createdAt: { gte: start, lte: now }, studySet: visible },
      _sum: { correctCount: true, totalQuestions: true },
    }),
    db.studySet.findFirst({
      where: { ownerId: userId, cards: { some: {} } },
      orderBy: { updatedAt: "desc" },
      select: { id: true, title: true },
    }),
  ]);
  const ids = Array.from(
    new Set([...ratings.map((r) => r.card.setId), ...tests.map((t) => t.setId)]),
  );
  const sets = ids.length
    ? await db.studySet.findMany({
        where: { ...visible, id: { in: ids } },
        select: { id: true, title: true },
      })
    : [];
  const topics = new Map<string, Topic>();
  for (const set of sets)
    topics.set(set.id, { ...set, weak: 0, seen: 0, accuracy: null, questions: 0 });
  for (const r of ratings) {
    const topic = topics.get(r.card.setId);
    if (!topic) continue;
    topic.seen++;
    if (r.lastRating <= 1) topic.weak++;
  }
  for (const test of tests) {
    const topic = topics.get(test.setId);
    const n = test._sum.totalQuestions;
    if (!topic || !n) continue;
    topic.questions = n;
    topic.accuracy = Math.round((100 * (test._sum.correctCount ?? 0)) / n);
  }
  const ranked = Array.from(topics.values()).sort(
    (a, b) => priority(b) - priority(a) || b.weak - a.weak || a.title.localeCompare(b.title, "tr"),
  );
  const counts = new Map(days.map((d) => [d.day, d.count]));
  const week = Array.from({ length: 7 }, (_, i) => {
    const date = new Date(now.getTime() - (6 - i) * 86400000);
    const key = date.toISOString().slice(0, 10);
    return {
      day: key,
      label: date.toLocaleDateString("tr-TR", { weekday: "short", timeZone: "UTC" }),
      count: counts.get(key) ?? 0,
    };
  });
  return { ...rewards(days), week, topics: ranked, latest };
}
export function localPlan(topic: Topic, minutes: number) {
  const check = Math.max(1, Math.round(minutes / 5));
  const recall = minutes - check;
  const target = topic.weak
    ? topic.weak + " zor kartı"
    : topic.accuracy !== null && topic.accuracy < 70
      ? "Testte kaçırdığın kavramları"
      : "Setteki terimleri";
  return [
    `${recall} dakika • ${target} tanımları açmadan hatırla. Takıldığın kartı tekrar için işaretle.`,
    `${check} dakika • Bir kavramı kendi örneğinle açıkla ve tanımıyla karşılaştır.`,
  ];
}
