import { z } from "zod";

export const rateStudyCardSchema = z
  .object({
    eventId:z.string().uuid().optional(),
    cardId: z.string().min(1, "Kart kimliği zorunludur"),
    rating: z
      .number()
      .int()
      .min(0, "SM-2 puanı 0 ile 3 arasında olmalıdır")
      .max(3, "SM-2 puanı 0 ile 3 arasında olmalıdır"),
  })
  .strict();

export type RateStudyCardInput = z.infer<typeof rateStudyCardSchema>;

