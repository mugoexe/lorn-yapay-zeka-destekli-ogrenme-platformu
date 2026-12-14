import { db } from "@/server/db";
import { hashPassword } from "@/server/auth/password";
import { AppError } from "@/server/auth/guards";
import { checkRateLimit } from "@/server/security/rate-limit";
import { registerInputSchema, type UserRole } from "@/features/auth/schemas";
import type { AuthenticatedActor } from "@/server/auth";

export async function registerUser(
  rawInput: unknown,
  rateKeySuffix?: string,
): Promise<AuthenticatedActor> {
  const parsed = registerInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    const message = parsed.error.issues[0]?.message ?? "Geçersiz kayıt bilgileri.";
    throw new AppError(400, "VALIDATION_ERROR", message);
  }

  const { name, email, password, role } = parsed.data;
  const rate = checkRateLimit(`auth:register:${rateKeySuffix ?? email}`, 8, 60_000);
  if (!rate.allowed) {
    throw new AppError(
      429,
      "RATE_LIMITED",
      `Çok fazla kayıt denemesi yapıldı. Lütfen ${rate.retryAfterSec} saniye sonra tekrar deneyin.`,
    );
  }

  const existing = await db.user.findUnique({
    where: { email },
    select: { id: true },
  });

  if (existing) {
    throw new AppError(409, "EMAIL_EXISTS", "Bu e-posta adresi ile kayıtlı bir hesap zaten mevcut.");
  }

  const passwordHash = await hashPassword(password);
  const created = await db.user.create({
    data: {
      name,
      email,
      passwordHash,
      role,
    },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
    },
  });

  await db.auditLog.create({
    data: {
      actorId: created.id,
      action: "AUTH_REGISTER",
      targetType: "User",
      targetId: created.id,
    },
  });

  return {
    id: created.id,
    name: created.name,
    email: created.email,
    role: created.role as UserRole,
  };
}

