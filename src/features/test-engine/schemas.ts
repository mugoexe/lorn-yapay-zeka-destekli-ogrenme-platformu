import { z } from "zod";

export const questionTypeSchema = z.enum(["TRUE_FALSE", "MULTIPLE_CHOICE", "MATCHING", "WRITTEN"]);

export const setupSchema = z
  .object({
    questionCount: z.number().int().min(1).max(300),
    answerWith: z.enum(["TERM", "DEFINITION", "BOTH"]),
    includeTrueFalse: z.boolean(),
    includeMatching: z.boolean(),
    includeWritten: z.boolean(),
    includeMultipleChoice: z.boolean(),
  })
  .strict();
export const submissionSchema = z
  .object({
    sessionId: z.string().min(1).max(100),
    answers: z
      .array(
        z
          .object({
            questionId: z.string().min(1).max(150),
            answer: z.string().max(4000),
            dontKnow: z.boolean().default(false),
          })
          .strict(),
      )
      .max(300),
  })
  .strict();
