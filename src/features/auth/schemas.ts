import { z } from "zod";

export const userRoleSchema = z.enum(["STUDENT", "INSTRUCTOR", "ADMIN"]);
export type UserRole = z.infer<typeof userRoleSchema>;

export const registerInputSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Ad Soyad en az 2 karakter olmalıdır")
      .max(80, "Ad Soyad en fazla 80 karakter olabilir"),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .email("Geçerli bir e-posta adresi giriniz")
      .max(120, "E-posta adresi çok uzun"),
    password: z
      .string()
      .min(8, "Şifre en az 8 karakter olmalıdır")
      .max(72, "Şifre en fazla 72 karakter olabilir")
      .regex(/[A-Za-z]/, "Şifre en az bir harf içermelidir")
      .regex(/[0-9]/, "Şifre en az bir rakam içermelidir"),
    role: z.enum(["STUDENT", "INSTRUCTOR"]).default("STUDENT"),
  })
  .strict();

export type RegisterInput = z.infer<typeof registerInputSchema>;

export const loginInputSchema = z
  .object({
    email: z.string().trim().toLowerCase().email("Geçerli bir e-posta adresi giriniz"),
    password: z.string().min(1, "Şifre zorunludur").max(72),
  })
  .strict();

export type LoginInput = z.infer<typeof loginInputSchema>;

