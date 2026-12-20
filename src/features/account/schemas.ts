import { z } from "zod";

export const updateProfileSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Ad soyad en az 2 karakter olmalıdır.")
      .max(80, "Ad soyad en fazla 80 karakter olabilir."),
  })
  .strict();

export const userAiProviderSchema = z.enum([
  "SYSTEM",
  "GEMINI_BYOK",
  "OPENAI_COMPAT",
  "OLLAMA",
]);

export const updateAiSettingsSchema = z
  .object({
    provider: userAiProviderSchema,
    model: z.string().trim().max(120).optional().default(""),
    baseUrl: z.string().trim().max(300).optional().default(""),
    apiKey: z.string().trim().max(300).optional().default(""),
    clearSavedKey: z.boolean().optional().default(false),
  })
  .strict();

export const deleteAccountKvkkSchema = z
  .object({
    confirmationText: z
      .string()
      .refine((val) => val === "HESABIMI SIL", {
        message: "Hesap silme onayı için tam olarak HESABIMI SIL yazmalısınız.",
      }),
  })
  .strict();

