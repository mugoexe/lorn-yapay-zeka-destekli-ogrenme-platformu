import { z } from "zod";

export const gameModeSchema = z.enum(["MATCH", "BLOCKS", "BLAST"]);

export const saveGameScoreSchema = z
  .object({
    setId: z.string().min(1, "Set kimliği zorunludur"),
    mode: gameModeSchema,
    score: z
      .number()
      .int()
      .min(0, "Puan negatif olamaz")
      .max(100_000, "Geçersiz yüksek oyun puanı"),
    durationMs: z
      .number()
      .int()
      .min(1200, "Oyun tamamlama süresi fiziksel alt sınırın altında")
      .max(3_600_000, "Oyun süresi üst sınırı aşıldı"),
    matchedCount: z.number().int().min(1).max(300),
  })
  .strict()
  .superRefine((data, ctx) => {
    // Anti-hile: her doğru eşleşme/aksiyon için en az 350ms fiziksel insan tepki alt sınırı
    const minPossibleMs = Math.max(1200, data.matchedCount * 350);
    if (data.durationMs < minPossibleMs) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["durationMs"],
        message: `Tamamlama süresi fiziksel sınırın altında (en az ${minPossibleMs}ms olmalıdır).`,
      });
    }

    // Anti-hile: eşleşme başına kazanılabilecek maksimum tavan puan sınırı
    const maxPossibleScore = data.matchedCount * 1500;
    if (data.score > maxPossibleScore) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["score"],
        message: "Gönderilen puan yapılan eşleşme sayısıyla tutarsız.",
      });
    }
  });

export type SaveGameScoreInput = z.infer<typeof saveGameScoreSchema>;

