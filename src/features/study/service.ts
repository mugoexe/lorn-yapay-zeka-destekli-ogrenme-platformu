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
  const yesterday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 1));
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

  const { cardId, rating } = parsed.data;
  const card = await db.flashcard.findUnique({
    where: { id: cardId },
    select: { id: true, setId: true },
  });

  if (!card) {
    throw new AppError(404, "NOT_FOUND", "Bilgi kartı bulunamadı.");
  }

  // Sunucu taraflı set okuma yetkisi denetimi (IDOR koruması)
  await assertSetReadAccess(card.setId, actor);

  const [existingProgress, userRecord] = await Promise.all([
    db.studyProgress.findUnique({
      where: {
        userId_cardId: {
          userId: actor.id,
          cardId,
        },
      },
      select: {
        easeFactor: true,
        intervalDays: true,
        repetitions: true,
      },
    }),
    db.user.findUnique({
      where: { id: actor.id },
      select: { dailyStreak: true, lastStudyAt: true },
    }),
  ]);

  const computed = calculateSm2(existingProgress, rating as Sm2Rating, now);
  const nextStreak = computeNextDailyStreak(
    userRecord?.dailyStreak ?? 0,
    userRecord?.lastStudyAt ?? null,
    now,
  );

  const [savedProgress] = await db.$transaction([
    db.studyProgress.upsert({
      where: {
        userId_cardId: {
          userId: actor.id,
          cardId,
        },
      },
      create: {
        userId: actor.id,
        cardId,
        easeFactor: computed.easeFactor,
        intervalDays: computed.intervalDays,
        repetitions: computed.repetitions,
        lastRating: computed.rating,
        nextReviewAt: computed.nextReviewAt,
      },
      update: {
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
    }),
    db.user.update({
      where: { id: actor.id },
      data: {
        dailyStreak: nextStreak,
        lastStudyAt: now,
      },
      select: { id: true },
    }),
  ]);

  return {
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
}

export interface StudyDashboardStats {
  dueTodayCount: number;
  reviewedTotalCount: number;
  dailyStreak: number;
}

export async function getStudyDashboardStats(
  actor: AuthenticatedActor | null,
  now: Date = new Date(),
): Promise<StudyDashboardStats> {
  if (!actor) {
    return { dueTodayCount: 0, reviewedTotalCount: 0, dailyStreak: 0 };
  }

  // [userId, nextReviewAt] bileşik indeksiyle tek sorguda tekrar zamanı gelen kart sayısı
  const [dueTodayCount, reviewedTotalCount, userRecord] = await Promise.all([
    db.studyProgress.count({
      where: {
        userId: actor.id,
        nextReviewAt: { lte: now },
      },
    }),
    db.studyProgress.count({
      where: { userId: actor.id },
    }),
    db.user.findUnique({
      where: { id: actor.id },
      select: { dailyStreak: true },
    }),
  ]);

  return {
    dueTodayCount,
    reviewedTotalCount,
    dailyStreak: userRecord?.dailyStreak ?? 0,
  };
}

