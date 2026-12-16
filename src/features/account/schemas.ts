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

export const deleteAccountKvkkSchema = z
  .object({
    confirmationText: z
      .string()
      .refine((val) => val === "HESABIMI SIL", {
        message: "Hesap silme onayı için tam olarak HESABIMI SIL yazmalısınız.",
      }),
  })
  .strict();

