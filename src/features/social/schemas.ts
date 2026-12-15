import { z } from "zod";

export const joinClassByCodeSchema = z
  .object({
    inviteCode: z
      .string()
      .trim()
      .min(4, "Davet kodu en az 4 karakter olmalıdır.")
      .max(32, "Davet kodu çok uzun."),
  })
  .strict();

export const classIdSchema = z
  .object({
    classId: z.string().trim().min(1, "Sınıf kimliği zorunludur."),
  })
  .strict();

export const assignResourceToClassSchema = z
  .object({
    classId: z.string().trim().min(1, "Sınıf kimliği zorunludur."),
    resourceType: z.enum(["SET", "NOTEBOOK"]),
    resourceId: z.string().trim().min(1, "Materyal kimliği zorunludur."),
  })
  .strict();

export const enableShareLinkSchema = z
  .object({
    resourceType: z.enum(["SET", "NOTEBOOK"]),
    resourceId: z.string().trim().min(1, "Materyal kimliği zorunludur."),
    visibility: z.enum(["CLASS_ONLY", "PUBLIC"]).default("PUBLIC"),
  })
  .strict();

export const cloneSharedResourceSchema = z
  .object({
    shareToken: z
      .string()
      .trim()
      .min(16, "Geçersiz paylaşım bağlantısı.")
      .max(128, "Geçersiz paylaşım bağlantısı."),
  })
  .strict();

export const notificationIdSchema = z
  .object({
    id: z.string().trim().min(1, "Bildirim kimliği zorunludur."),
  })
  .strict();

