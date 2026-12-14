import { db } from "@/server/db";
import type { AuthenticatedActor } from "@/server/auth";
import { AppError, assertSetReadAccess, requireAuth } from "@/server/auth/guards";
import { computeNextDailyStreak } from "@/features/study/service";
import { saveTestAttemptSchema } from "@/features/test-engine/schemas";

export async function saveTestAttemptForUser(
  rawInput: unknown,
  actorOverride?: AuthenticatedActor,
  now: Date = new Date(),
) {
  const actor = await requireAuth(actorOverride);
  const parsed = saveTestAttemptSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Geçersiz sınav sonucu verisi.",
    );
  }

  const data = parsed.data;
  await assertSetReadAccess(data.setId, actor);

  const userRecord = await db.user.findUnique({
    where: { id: actor.id },
    select: { dailyStreak: true, lastStudyAt: true },
  });

  const nextStreak = computeNextDailyStreak(
    userRecord?.dailyStreak ?? 0,
    userRecord?.lastStudyAt ?? null,
    now,
  );

  const [attempt] = await db.$transaction([
    db.testAttempt.create({
      data: {
        userId: actor.id,
        setId: data.setId,
        totalQuestions: data.totalQuestions,
        correctCount: data.correctCount,
        dontKnowCount: data.dontKnowCount,
        scorePercent: data.scorePercent,
        questionTypesJson: JSON.stringify(data.questionTypes),
        detailsJson: JSON.stringify(data.details),
      },
      select: {
        id: true,
        setId: true,
        totalQuestions: true,
        correctCount: true,
        dontKnowCount: true,
        scorePercent: true,
        createdAt: true,
      },
    }),
    db.user.update({
      where: { id: actor.id },
      data: { dailyStreak: nextStreak, lastStudyAt: now },
      select: { id: true },
    }),
  ]);

  return attempt;
}

