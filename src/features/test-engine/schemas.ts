import { z } from "zod";

export const questionTypeSchema = z.enum([
  "TRUE_FALSE",
  "MULTIPLE_CHOICE",
  "MATCHING",
  "WRITTEN",
]);

export const gradedDetailItemSchema = z
  .object({
    questionId: z.string().min(1).max(120),
    cardId: z.string().min(1).max(80),
    type: questionTypeSchema,
    promptText: z.string().max(1600),
    correctAnswer: z.string().max(1600),
    userAnswer: z.string().max(1600),
    dontKnow: z.boolean(),
    isCorrect: z.boolean(),
  })
  .strict();

export const saveTestAttemptSchema = z
  .object({
    setId: z.string().min(1, "Set kimliği zorunludur"),
    totalQuestions: z.number().int().min(1).max(300),
    correctCount: z.number().int().min(0).max(300),
    dontKnowCount: z.number().int().min(0).max(300),
    scorePercent: z.number().min(0).max(100),
    questionTypes: z.array(questionTypeSchema).min(1).max(4),
    details: z.array(gradedDetailItemSchema).min(1).max(300),
  })
  .strict()
  .superRefine((val, ctx) => {
    if (val.correctCount + val.dontKnowCount > val.totalQuestions) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["correctCount"],
        message: "Doğru ve boş sayısı toplam soru adedini aşamaz.",
      });
    }
  });

export type SaveTestAttemptInput = z.infer<typeof saveTestAttemptSchema>;

