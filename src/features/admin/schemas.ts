import { z } from "zod";

export const adminUpdateUserSchema = z
  .object({
    userId: z.string().trim().min(1, "Kullanıcı kimliği zorunludur."),
    role: z.enum(["STUDENT", "INSTRUCTOR", "ADMIN"]),
    aiDailyLimit: z
      .number()
      .int()
      .min(0, "Günlük AI kotası negatif olamaz.")
      .max(5000, "Günlük AI kotası en fazla 5000 olabilir."),
  })
  .strict();

export const adminModerateResourceSchema = z
  .object({
    resourceType: z.enum(["SET", "NOTEBOOK"]),
    resourceId: z.string().trim().min(1, "İçerik kimliği zorunludur."),
    reason: z
      .string()
      .trim()
      .min(3, "Moderasyon gerekçesi en az 3 karakter olmalıdır.")
      .max(240, "Moderasyon gerekçesi en fazla 240 karakter olabilir."),
  })
  .strict();

