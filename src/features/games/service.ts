import { db } from "@/server/db";
import type { AuthenticatedActor } from "@/server/auth";
import { AppError, assertSetReadAccess, requireAuth } from "@/server/auth/guards";
import { computeNextDailyStreak } from "@/features/study/service";
import type { GameMode } from "@/features/games/engine";
import { saveGameScoreSchema } from "@/features/games/schemas";

export interface LeaderboardEntry {
  id: string;
  rank: number;
  userName: string;
  mode: GameMode;
  score: number;
  durationMs: number;
  setTitle?: string;
}

export interface AchievementBadge {
  id: string;
  title: string;
  description: string;
  unlocked: boolean;
}

export async function saveGameScoreForUser(
  rawInput: unknown,
  actorOverride?: AuthenticatedActor,
  now: Date = new Date(),
) {
  const actor = await requireAuth(actorOverride);
  const parsed = saveGameScoreSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Geçersiz oyun skoru verisi.",
    );
  }

  const data = parsed.data;
  const studySet = await assertSetReadAccess(data.setId, actor);

  const prevBestOrderBy =
    data.mode === "MATCH"
      ? [{ durationMs: "asc" as const }, { score: "desc" as const }]
      : [{ score: "desc" as const }, { durationMs: "asc" as const }];

  const [userRecord, previousTop] = await Promise.all([
    db.user.findUnique({
      where: { id: actor.id },
      select: { dailyStreak: true, lastStudyAt: true },
    }),
    db.gameScore.findFirst({
      where: { setId: data.setId, mode: data.mode },
      orderBy: prevBestOrderBy,
      select: { userId: true, score: true, durationMs: true },
    }),
  ]);

  const nextStreak = computeNextDailyStreak(
    userRecord?.dailyStreak ?? 0,
    userRecord?.lastStudyAt ?? null,
    now,
  );

  const [saved] = await db.$transaction([
    db.gameScore.create({
      data: {
        userId: actor.id,
        setId: data.setId,
        mode: data.mode,
        score: data.score,
        durationMs: data.durationMs,
      },
      select: {
        id: true,
        setId: true,
        mode: true,
        score: true,
        durationMs: true,
        createdAt: true,
      },
    }),
    db.user.update({
      where: { id: actor.id },
      data: { dailyStreak: nextStreak, lastStudyAt: now },
      select: { id: true },
    }),
  ]);

  const brokeRecord =
    !previousTop ||
    (data.mode === "MATCH"
      ? data.durationMs < previousTop.durationMs
      : data.score > previousTop.score);

  if (brokeRecord) {
    const notifyTargets = new Set<string>([actor.id]);
    if (previousTop && previousTop.userId !== actor.id) {
      notifyTargets.add(previousTop.userId);
    }
    await db.notification.createMany({
      data: Array.from(notifyTargets).map((uid) => ({
        userId: uid,
        title: uid === actor.id ? "Yeni Oyun Rekoru Kırdınız!" : "Oyun Rekorunuz Geçildi!",
        body:
          uid === actor.id
            ? `"${studySet.title}" setinde ${data.mode} modunda ${data.score} puanla liderliğe yükseldiniz.`
            : `${actor.name}, "${studySet.title}" setinde ${data.mode} liderliğini ${data.score} puanla devraldı.`,
        linkUrl: `/games`,
      })),
    });
  }

  return { ...saved, dailyStreak: nextStreak, brokeRecord };
}

export async function getSetLeaderboard(
  setId: string,
  mode: GameMode,
  actor: AuthenticatedActor | null,
): Promise<LeaderboardEntry[]> {
  await assertSetReadAccess(setId, actor);

  const orderBy =
    mode === "MATCH"
      ? [{ durationMs: "asc" as const }, { score: "desc" as const }]
      : [{ score: "desc" as const }, { durationMs: "asc" as const }];

  const rows = await db.gameScore.findMany({
    where: { setId, mode },
    orderBy,
    take: 10,
    select: {
      id: true,
      mode: true,
      score: true,
      durationMs: true,
      user: { select: { name: true } },
    },
  });

  return rows.map((row, idx) => ({
    id: row.id,
    rank: idx + 1,
    userName: row.user.name,
    mode: row.mode as GameMode,
    score: row.score,
    durationMs: row.durationMs,
  }));
}

export async function getGamesHubOverview(actor: AuthenticatedActor | null) {
  const setWhere = actor
    ? {
        OR: [
          { ownerId: actor.id },
          { visibility: "PUBLIC" },
          {
            visibility: "CLASS_ONLY",
            classGroup: { members: { some: { userId: actor.id } } },
          },
        ],
      }
    : { visibility: "PUBLIC" };

  const [playableSets, topScores, userRecord, myScores] = await Promise.all([
    db.studySet.findMany({
      where: setWhere,
      orderBy: { updatedAt: "desc" },
      take: 12,
      select: {
        id: true,
        title: true,
        description: true,
        owner: { select: { name: true } },
        _count: { select: { cards: true } },
      },
    }),
    db.gameScore.findMany({
      where: { studySet: setWhere },
      orderBy: [{ score: "desc" }, { durationMs: "asc" }],
      take: 10,
      select: {
        id: true,
        mode: true,
        score: true,
        durationMs: true,
        user: { select: { name: true } },
        studySet: { select: { title: true } },
      },
    }),
    actor
      ? db.user.findUnique({
          where: { id: actor.id },
          select: { dailyStreak: true },
        })
      : Promise.resolve(null),
    actor
      ? db.gameScore.findMany({
          where: { userId: actor.id },
          orderBy: { createdAt: "desc" },
          take: 50,
          select: { mode: true, score: true, durationMs: true },
        })
      : Promise.resolve([]),
  ]);

  const dailyStreak = userRecord?.dailyStreak ?? 0;
  const fastMatch = myScores.some((s) => s.mode === "MATCH" && s.durationMs <= 15_000);
  const highBlocks = myScores.some((s) => s.mode === "BLOCKS" && s.score >= 400);
  const highBlast = myScores.some((s) => s.mode === "BLAST" && s.score >= 400);

  const badges: AchievementBadge[] = [
    {
      id: "first-game",
      title: "İlk Oyun",
      description: "En az bir öğrenme oyununu tamamladın.",
      unlocked: myScores.length >= 1,
    },
    {
      id: "speed-matcher",
      title: "Hız Tutkunu",
      description: "Eşleştir (Match) turunu 15 saniyenin altında bitirdin.",
      unlocked: fastMatch,
    },
    {
      id: "streak-3",
      title: "İstikrarlı Öğrenci",
      description: "3 günlük kesintisiz çalışma serisine ulaştın.",
      unlocked: dailyStreak >= 3,
    },
    {
      id: "arcade-master",
      title: "Oyun Ustası",
      description: "Blocks veya Blast modunda 400+ puana ulaştın.",
      unlocked: highBlocks || highBlast,
    },
  ];

  const leaderboard: LeaderboardEntry[] = topScores.map((s, idx) => ({
    id: s.id,
    rank: idx + 1,
    userName: s.user.name,
    mode: s.mode as GameMode,
    score: s.score,
    durationMs: s.durationMs,
    setTitle: s.studySet.title,
  }));

  return {
    dailyStreak,
    gamesPlayedCount: myScores.length,
    playableSets,
    leaderboard,
    badges,
  };
}

