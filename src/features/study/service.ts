import { liveProofs } from "./proofs";
import { db } from "@/server/db";
import type { AuthenticatedActor } from "@/server/auth";
import { AppError, assertSetReadAccess, requireAuth } from "@/server/auth/guards";
import { calculateSm2, INITIAL_SM2_STATE, type Sm2Rating, type Sm2State } from "@/lib/sm2";
import { rateStudyCardSchema } from "@/features/study/schemas";

export interface StudyCardItem {
  id: string;
  position: number;
  term: string;
  definition: string;
  hint: string | null;
  evidence?: import("@/features/notebook-studio/evidence").Proof;
  sm2: Sm2State & {
    nextReviewAt: string | null;
    lastRating: number | null;
    isDue: boolean;
  };
}

export interface StudyDeckPayload {
  setId: string;
  title: string;
  description: string | null;
  ownerName: string;
  cards: StudyCardItem[];
  dueCount: number;
}

function isSameUtcDay(a: Date, b: Date): boolean {
  return (
    a.getUTCFullYear() === b.getUTCFullYear() &&
    a.getUTCMonth() === b.getUTCMonth() &&
    a.getUTCDate() === b.getUTCDate()
  );
}

function isYesterdayUtc(prev: Date, now: Date): boolean {
  const yesterday = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 1),
  );
  return isSameUtcDay(prev, yesterday);
}

export function computeNextDailyStreak(
  currentStreak: number,
  lastStudyAt: Date | null,
  now: Date = new Date(),
): number {
  if (!lastStudyAt) {
    return 1;
  }
  if (isSameUtcDay(lastStudyAt, now)) {
    return Math.max(1, currentStreak);
  }
  if (isYesterdayUtc(lastStudyAt, now)) {
    return Math.max(1, currentStreak) + 1;
  }
  return 1;
}

export async function getStudySessionDeck(
  setId: string,
  actor: AuthenticatedActor | null,
  now: Date = new Date(),
): Promise<StudyDeckPayload> {
  await assertSetReadAccess(setId, actor);

  const studySet = await db.studySet.findUnique({
    where: { id: setId },
    select: {
      id: true,
      title: true,
      description: true,
      owner: { select: { name: true } },
      cards: {
        orderBy: { position: "asc" },
        take: 300,
        select: {
          id: true,
          position: true,
          term: true,
          definition: true,
          hint: true,
          evidenceJson: true,
          ...(actor
            ? {
                progress: {
                  where: { userId: actor.id },
                  take: 1,
                  select: {
                    easeFactor: true,
                    intervalDays: true,
                    repetitions: true,
                    nextReviewAt: true,
                    lastRating: true,
                  },
                },
              }
            : {}),
        },
      },
    },
  });

  if (!studySet) {
    throw new AppError(404, "NOT_FOUND", "Çalışma seti bulunamadı.");
  }

  const proofs = await liveProofs(studySet.cards, actor);
  let dueCount = 0;
  const cards: StudyCardItem[] = studySet.cards.map((card) => {
    const progList = "progress" in card && Array.isArray(card.progress) ? card.progress : [];
    const prog = progList[0];
    const isDue = !prog || prog.nextReviewAt.getTime() <= now.getTime();
    if (isDue) {
      dueCount += 1;
    }

    return {
      id: card.id,
      position: card.position,
      term: card.term,
      definition: card.definition,
      hint: card.hint,
      evidence: proofs.get(card.id),
      sm2: prog
        ? {
            easeFactor: prog.easeFactor,
            intervalDays: prog.intervalDays,
            repetitions: prog.repetitions,
            nextReviewAt: prog.nextReviewAt.toISOString(),
            lastRating: prog.lastRating,
            isDue,
          }
        : {
            ...INITIAL_SM2_STATE,
            nextReviewAt: null,
            lastRating: null,
            isDue: true,
          },
    };
  });

  return {
    setId: studySet.id,
    title: studySet.title,
    description: studySet.description,
    ownerName: studySet.owner.name,
    cards,
    dueCount,
  };
}

export async function recordCardSm2Review(
  rawInput: unknown,
  actorOverride?: AuthenticatedActor,
  now: Date = new Date(),
) {
  const actor = await requireAuth(actorOverride);
  const parsed = rateStudyCardSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Geçersiz SM-2 değerlendirme verisi.",
    );
  }

  const { cardId, rating, eventId = crypto.randomUUID() } = parsed.data;
  const card = await db.flashcard.findUnique({
    where: { id: cardId },
    select: { id: true, setId: true },
  });

  if (!card) {
    throw new AppError(404, "NOT_FOUND", "Bilgi kartı bulunamadı.");
  }

  // Sunucu taraflı set okuma yetkisi denetimi (IDOR koruması)
  await assertSetReadAccess(card.setId, actor);

  return db.$transaction(async (tx) => {
    // Acquire the user's write lock before reading progress, including first reviews.
    const userRecord = await tx.user.update({
      where: { id: actor.id },
      data: { dailyStreak: { increment: 0 } },
      select: { dailyStreak: true, lastStudyAt: true },
    });
    const prior = await tx.reviewEvent.findUnique({
      where: { userId_eventId: { userId: actor.id, eventId } },
    });
    if (prior) {
      if (prior.cardId !== cardId || prior.rating !== rating)
        throw new AppError(409, "CONFLICT", "Tekrar kimliği farklı bir işlemde kullanılmış.");
      return JSON.parse(prior.result) as typeof result;
    }
    const existingProgress = await tx.studyProgress.findUnique({
      where: { userId_cardId: { userId: actor.id, cardId } },
    });
    const addReview = (day: string) =>
      tx.reviewDay.upsert({
        where: { userId_day: { userId: actor.id, day } },
        create: { userId: actor.id, day, count: 1 },
        update: { count: { increment: 1 } },
      });
    if (existingProgress && !existingProgress.countedInHistory)
      await addReview(toUtcDateKey(existingProgress.updatedAt));
    await addReview(toUtcDateKey(now));
    const computed = calculateSm2(existingProgress, rating as Sm2Rating, now);
    const nextStreak = computeNextDailyStreak(
      userRecord?.dailyStreak ?? 0,
      userRecord?.lastStudyAt ?? null,
      now,
    );

    const savedProgress = await tx.studyProgress.upsert({
      where: {
        userId_cardId: {
          userId: actor.id,
          cardId,
        },
      },
      create: {
        userId: actor.id,
        cardId,
        countedInHistory: true,
        easeFactor: computed.easeFactor,
        intervalDays: computed.intervalDays,
        repetitions: computed.repetitions,
        lastRating: computed.rating,
        nextReviewAt: computed.nextReviewAt,
      },
      update: {
        countedInHistory: true,
        easeFactor: computed.easeFactor,
        intervalDays: computed.intervalDays,
        repetitions: computed.repetitions,
        lastRating: computed.rating,
        nextReviewAt: computed.nextReviewAt,
      },
      select: {
        cardId: true,
        easeFactor: true,
        intervalDays: true,
        repetitions: true,
        lastRating: true,
        nextReviewAt: true,
      },
    });
    await tx.user.update({
      where: { id: actor.id },
      data: {
        dailyStreak: nextStreak,
        lastStudyAt: now,
      },
      select: { id: true },
    });

    const result = {
      cardId: savedProgress.cardId,
      setId: card.setId,
      easeFactor: savedProgress.easeFactor,
      intervalDays: savedProgress.intervalDays,
      repetitions: savedProgress.repetitions,
      lastRating: savedProgress.lastRating,
      nextReviewAt: savedProgress.nextReviewAt.toISOString(),
      intervalLabel: computed.intervalLabel,
      dailyStreak: nextStreak,
    };
    await tx.reviewEvent.create({
      data: {
        eventId,
        userId: actor.id,
        cardId,
        rating,
        createdAt: now,
        result: JSON.stringify(result),
      },
    });
    return result;
  });
}

export interface StudyHeatmapDay {
  date: string; // YYYY-MM-DD
  count: number;
  level: 0 | 1 | 2 | 3 | 4;
}

export interface Sm2MasteryBreakdown {
  learningCount: number; // intervalDays < 3
  youngCount: number; // 3 <= intervalDays < 21
  matureCount: number; // intervalDays >= 21
}

export interface StudyDashboardStats {
  nextSet: { id: string; title: string; due: boolean } | null;
  reviewsToday: number;
  dueTodayCount: number;
  reviewedTotalCount: number;
  dailyStreak: number;
  activeDaysLast12Weeks: number;
  heatmapDays: StudyHeatmapDay[];
  mastery: Sm2MasteryBreakdown;
}

function toUtcDateKey(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function computeActivityLevel(count: number): 0 | 1 | 2 | 3 | 4 {
  if (count <= 0) return 0;
  if (count <= 2) return 1;
  if (count <= 5) return 2;
  if (count <= 10) return 3;
  return 4;
}

export async function getStudyDashboardStats(
  actor: AuthenticatedActor | null,
  now: Date = new Date(),
): Promise<StudyDashboardStats> {
  const totalDays = 84; // 12 hafta (7 x 12 ızgara)
  const startWindow = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - (totalDays - 1)),
  );

  if (!actor) {
    const emptyHeatmap: StudyHeatmapDay[] = Array.from({ length: totalDays }, (_, idx) => {
      const day = new Date(startWindow.getTime() + idx * 86_400_000);
      return { date: toUtcDateKey(day), count: 0, level: 0 };
    });
    return {
      nextSet: null,
      reviewsToday: 0,
      dueTodayCount: 0,
      reviewedTotalCount: 0,
      dailyStreak: 0,
      activeDaysLast12Weeks: 0,
      heatmapDays: emptyHeatmap,
      mastery: { learningCount: 0, youngCount: 0, matureCount: 0 },
    };
  }

  const accessible = {
    OR: [
      { ownerId: actor.id },
      { visibility: "PUBLIC" },
      { visibility: "CLASS_ONLY", classGroup: { members: { some: { userId: actor.id } } } },
    ],
  };
  const due = { userId: actor.id, nextReviewAt: { lte: now }, card: { studySet: accessible } };
  const [
    firstDue,
    latest,
    dueTodayCount,
    userRecord,
    allProgress,
    reviewDays,
    recentTests,
    recentGames,
    recentStudio,
  ] = await Promise.all([
    db.studyProgress.findFirst({
      where: due,
      orderBy: { nextReviewAt: "asc" },
      select: { card: { select: { studySet: { select: { id: true, title: true } } } } },
    }),
    db.studySet.findFirst({
      where: { ownerId: actor.id, cards: { some: {} } },
      orderBy: { updatedAt: "desc" },
      select: { id: true, title: true },
    }),
    db.studyProgress.count({ where: due }),
    db.user.findUnique({
      where: { id: actor.id },
      select: { dailyStreak: true },
    }),
    db.studyProgress.findMany({
      where: { userId: actor.id },
      select: { intervalDays: true, updatedAt: true, countedInHistory: true },
    }),
    db.reviewDay.findMany({
      where: { userId: actor.id, day: { gte: toUtcDateKey(startWindow), lte: toUtcDateKey(now) } },
    }),
    db.testAttempt.findMany({
      where: { userId: actor.id, createdAt: { gte: startWindow } },
      select: { createdAt: true },
    }),
    db.gameScore.findMany({
      where: { userId: actor.id, createdAt: { gte: startWindow } },
      select: { createdAt: true },
    }),
    db.studioArtifact.findMany({
      where: { userId: actor.id, createdAt: { gte: startWindow } },
      select: { createdAt: true },
    }),
  ]);

  let learningCount = 0;
  let youngCount = 0;
  let matureCount = 0;
  const countsByDay = new Map<string, number>(reviewDays.map((r) => [r.day, r.count]));

  const bumpDay = (dt: Date) => {
    if (dt.getTime() < startWindow.getTime()) return;
    const key = toUtcDateKey(dt);
    countsByDay.set(key, (countsByDay.get(key) ?? 0) + 1);
  };

  for (const p of allProgress) {
    if (p.intervalDays >= 21) matureCount += 1;
    else if (p.intervalDays >= 3) youngCount += 1;
    else learningCount += 1;
    if (!p.countedInHistory) bumpDay(p.updatedAt);
  }
  for (const t of recentTests) bumpDay(t.createdAt);
  for (const g of recentGames) bumpDay(g.createdAt);
  for (const s of recentStudio) bumpDay(s.createdAt);

  let activeDaysLast12Weeks = 0;
  const heatmapDays: StudyHeatmapDay[] = Array.from({ length: totalDays }, (_, idx) => {
    const day = new Date(startWindow.getTime() + idx * 86_400_000);
    const key = toUtcDateKey(day);
    const count = countsByDay.get(key) ?? 0;
    if (count > 0) activeDaysLast12Weeks += 1;
    return {
      date: key,
      count,
      level: computeActivityLevel(count),
    };
  });

  return {
    nextSet: firstDue
      ? { ...firstDue.card.studySet, due: true }
      : latest
        ? { ...latest, due: false }
        : null,
    reviewsToday: reviewDays.find((r) => r.day === toUtcDateKey(now))?.count ?? 0,
    dueTodayCount,
    reviewedTotalCount: allProgress.length,
    dailyStreak: userRecord?.dailyStreak ?? 0,
    activeDaysLast12Weeks,
    heatmapDays,
    mastery: { learningCount, youngCount, matureCount },
  };
}
