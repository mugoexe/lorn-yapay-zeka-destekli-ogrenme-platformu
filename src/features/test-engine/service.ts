import { variant } from "@/features/study/recheck";
import { db } from "@/server/db";
import type { AuthenticatedActor } from "@/server/auth";
import { AppError, assertSetReadAccess, requireAuth } from "@/server/auth/guards";
import { computeNextDailyStreak } from "@/features/study/service";
import { setupSchema, submissionSchema } from "./schemas";
import {
  generateTestQuestions,
  gradeTestSubmission,
  type GeneratedTestQuestion,
} from "./generator";

function invalid(): never {
  throw new AppError(
    400,
    "VALIDATION_ERROR",
    "Sınav verisi geçersiz. Soruları ve yanıtları kontrol edin.",
  );
}
export async function startExam(setId: string, config: unknown, override?: AuthenticatedActor) {
  const actor = await requireAuth(override);
  const parsed = setupSchema.safeParse(config);
  if (typeof setId !== "string" || !parsed.success) invalid();
  await assertSetReadAccess(setId, actor);
  const cards = await db.flashcard.findMany({
    where: { setId },
    select: { id: true, term: true, definition: true },
  });
  if (!cards.length) invalid();
  const questions = generateTestQuestions(cards, parsed.data, crypto.randomUUID());
  const userId = actor.id;
  await db.examSession.deleteMany({
    where: { userId, attemptId: null, createdAt: { lt: new Date(Date.now() - 86400000) } },
  });
  const { id } = await db.examSession.create({
    data: { setId, userId, questions: JSON.stringify(questions) },
  });
  return {
    id,
    questions: questions.map((q) => ({
      id: q.id,
      index: q.index,
      cardId: q.cardId,
      type: q.type,
      promptLabel: q.promptLabel,
      answerLabel: q.answerLabel,
      promptText: q.promptText,
      pairedCandidate: q.pairedCandidate,
      options: q.options,
      correctAnswer: "",
    })),
  };
}

export async function saveTestAttemptForUser(
  raw: unknown,
  override?: AuthenticatedActor,
  now = new Date(),
) {
  const actor = await requireAuth(override);
  const userId = actor.id;
  const parsed = submissionSchema.safeParse(raw);
  if (!parsed.success) invalid();
  const { sessionId, answers } = parsed.data;
  const session = await db.examSession.findFirst({ where: { id: sessionId, userId } });
  if (!session) throw new AppError(403, "FORBIDDEN", "Sınav oturumuna erişilemiyor.");
  const { setId } = session;
  await assertSetReadAccess(setId, actor);
  const questions: GeneratedTestQuestion[] = JSON.parse(session.questions);
  const lookup = new Map(questions.map((q) => [q.id, q]));
  if (new Set(answers.map((a) => a.questionId)).size !== answers.length) invalid();
  for (const a of answers) {
    const q = lookup.get(a.questionId);
    if (
      !q ||
      (a.dontKnow && a.answer) ||
      (q.type !== "WRITTEN" && a.answer && !q.options.includes(a.answer))
    )
      invalid();
  }
  const submission = JSON.stringify(
    answers.sort((a, b) => a.questionId.localeCompare(b.questionId)),
  );
  const responses = Object.fromEntries(answers.map((a) => [a.questionId, a]));
  const summary = gradeTestSubmission(questions, responses);
  const { totalQuestions, correctCount, dontKnowCount, scorePercent, details } = summary;
  return db.$transaction(
    async (tx) => {
      const user = await tx.user.update({
        where: { id: userId },
        data: { dailyStreak: { increment: 0 } },
        select: { dailyStreak: true, lastStudyAt: true },
      });
      const current = await tx.examSession.findUniqueOrThrow({ where: { id: sessionId } });
      if (current.attemptId) {
        if (current.submission !== submission)
          throw new AppError(409, "CONFLICT", "Bu sınav başka yanıtlarla teslim edilmiş.");
        return { id: current.attemptId, setId, scorePercent, summary, questions };
      }
      if (now.getTime() - session.createdAt.getTime() > 86400000)
        throw new AppError(409, "EXPIRED", "Sınavın süresi doldu. Yeni sınav başlatın.");
      const cards = await tx.flashcard.findMany({
        where: { setId, id: { in: questions.map((q) => q.cardId) } },
        select: { id: true, updatedAt: true, term: true, definition: true, alternateJson: true },
      });
      if (cards.length !== questions.length || cards.some((c) => c.updatedAt > session.createdAt))
        throw new AppError(409, "CHANGED", "Set değişmiş. Yeni sınav başlatın.");
      const { id } = await tx.testAttempt.create({
        data: {
          userId,
          setId,
          totalQuestions,
          correctCount,
          dontKnowCount,
          scorePercent,
          detailsJson: JSON.stringify(details),
          questionTypesJson: JSON.stringify([...new Set(questions.map((q) => q.type))]),
        },
      });
      await tx.examSession.update({
        where: { id: sessionId },
        data: { submission, attemptId: id },
      });
      for (const d of details) {
        const key = { userId, cardId: d.cardId, kind: d.type };
        if (d.blank) continue;
        if (d.isCorrect) {
          if (!d.uncertain)
            await tx.mistake.updateMany({
              where: { ...key, status: "OPEN" },
              data: { status: "PENDING" },
            });
        } else {
          const reason = d.dontKnow ? "UNKNOWN" : "WRONG";
          const card = cards.find((c) => c.id === d.cardId)!;
          const waiting = await tx.recheck.findFirst({
            where: { ...key, status: "WAITING", expiresAt: { gt: now } },
          });
          const alternate = variant(card, d.promptText);
          if (!waiting || waiting.version !== alternate.version) {
            if (waiting)
              await tx.recheck.update({
                where: { id: waiting.id },
                data: { status: "SUPERSEDED" },
              });
            await tx.recheck.create({
              data: {
                ...key,
                ...alternate,
                attemptId: id,
                dueAt: new Date(now.getTime() + 48 * 3600000),
                expiresAt: new Date(now.getTime() + 96 * 3600000),
              },
            });
          }
          await tx.mistake.upsert({
            where: { userId_cardId_kind: key },
            create: { ...key, reason },
            update: { reason, misses: { increment: 1 }, status: "OPEN" },
          });
        }
      }
      await tx.user.update({
        where: { id: userId },
        data: {
          dailyStreak: computeNextDailyStreak(user.dailyStreak, user.lastStudyAt, now),
          lastStudyAt: now,
        },
      });
      return { id, setId, scorePercent, summary, questions };
    },
    { timeout: 15000 },
  );
}
