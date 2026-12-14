"use server";

import { AuthError } from "next-auth";
import { signIn, signOut } from "@/server/auth";
import { AppError } from "@/server/auth/guards";
import { checkLoginLockout, checkRateLimit } from "@/server/security/rate-limit";
import { loginInputSchema } from "@/features/auth/schemas";
import { registerUser } from "@/features/auth/service";

export interface ActionResponse<T = undefined> {
  ok: boolean;
  error?: string;
  data?: T;
}

export async function registerUserAction(rawInput: unknown): Promise<ActionResponse<{ id: string }>> {
  try {
    const actor = await registerUser(rawInput);
    return { ok: true, data: { id: actor.id } };
  } catch (err) {
    if (err instanceof AppError) {
      return { ok: false, error: err.message };
    }
    return { ok: false, error: "Kayıt işlemi sırasında beklenmeyen bir hata oluştu." };
  }
}

export async function loginUserAction(rawInput: unknown): Promise<ActionResponse> {
  const parsed = loginInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Geçerli e-posta ve şifre giriniz.",
    };
  }

  const { email, password } = parsed.data;
  const rate = checkRateLimit(`auth:login-action:${email}`, 10, 60_000);
  if (!rate.allowed) {
    return {
      ok: false,
      error: `Çok fazla giriş denemesi. Lütfen ${rate.retryAfterSec} saniye bekleyin.`,
    };
  }

  const lockout = checkLoginLockout(email);
  if (lockout.locked) {
    return {
      ok: false,
      error: "Ardışık 5 hatalı giriş nedeniyle hesabınız geçici olarak kilitlendi (15 dk).",
    };
  }

  try {
    await signIn("credentials", {
      email,
      password,
      redirect: false,
    });
    return { ok: true };
  } catch (err) {
    if (err instanceof AuthError) {
      const afterLock = checkLoginLockout(email);
      if (afterLock.locked) {
        return {
          ok: false,
          error: "Ardışık 5 hatalı giriş nedeniyle hesabınız geçici olarak kilitlendi (15 dk).",
        };
      }
      return { ok: false, error: "E-posta adresi veya şifre hatalı." };
    }
    return { ok: false, error: "Giriş yapılamadı. Lütfen tekrar deneyin." };
  }
}

export async function logoutUserAction(): Promise<void> {
  await signOut({ redirectTo: "/login" });
}

