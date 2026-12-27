import NextAuth, { type DefaultSession } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { db } from "@/server/db";
import { getEnv } from "@/server/env";
import { verifyPassword } from "@/server/auth/password";
import { loginInputSchema, type UserRole } from "@/features/auth/schemas";
import {
  checkLoginLockout,
  checkRateLimit,
  clearFailedLogins,
  recordFailedLogin,
} from "@/server/security/rate-limit";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: UserRole;
    } & DefaultSession["user"];
  }

  interface User {
    role: UserRole;
  }
}

export interface AuthenticatedActor {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

export async function authenticateCredentials(
  rawCredentials: unknown,
): Promise<AuthenticatedActor | null> {
  const parsed = loginInputSchema.safeParse(rawCredentials);
  if (!parsed.success) {
    return null;
  }

  const { email, password } = parsed.data;
  const rate = checkRateLimit(`auth:login:${email}`, 12, 60_000);
  if (!rate.allowed) {
    throw new Error("RATE_LIMITED");
  }

  const lockout = checkLoginLockout(email);
  if (lockout.locked) {
    throw new Error("ACCOUNT_LOCKED");
  }

  const user = await db.user.findUnique({
    where: { email },
    select: {
      id: true,
      name: true,
      email: true,
      passwordHash: true,
      role: true,
    },
  });

  if (!user) {
    recordFailedLogin(email);
    return null;
  }

  const valid = await verifyPassword(password, user.passwordHash);
  if (!valid) {
    const failures = recordFailedLogin(email);
    await db.auditLog.create({
      data: {
        actorId: user.id,
        action: failures >= 5 ? "AUTH_ACCOUNT_LOCKED" : "AUTH_LOGIN_FAILED",
        targetType: "User",
        targetId: user.id,
      },
    });
    return null;
  }

  clearFailedLogins(email);
  await db.auditLog.create({
    data: {
      actorId: user.id,
      action: "AUTH_LOGIN_SUCCESS",
      targetType: "User",
      targetId: user.id,
    },
  });

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: (user.role as UserRole) ?? "STUDENT",
  };
}

const useSecureCookies =
  process.env.NODE_ENV === "production" && getEnv().NEXT_PUBLIC_APP_URL.startsWith("https://");

export const { handlers, auth, signIn, signOut } = NextAuth({
  secret: getEnv().AUTH_SECRET,
  trustHost: true,
  session: {
    strategy: "jwt",
    maxAge: 60 * 60 * 24 * 7,
  },
  pages: {
    signIn: "/login",
  },
  cookies: {
    csrfToken: {
      name: "lorn-v3.csrf-token",
      options: { httpOnly: true, sameSite: "lax", path: "/", secure: useSecureCookies },
    },
    callbackUrl: {
      name: "lorn-v3.callback-url",
      options: { httpOnly: true, sameSite: "lax", path: "/", secure: useSecureCookies },
    },
    sessionToken: {
      name: useSecureCookies ? "__Secure-lorn-v3.session-token" : "lorn-v3.session-token",
      options: {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        secure: useSecureCookies,
      },
    },
  },
  providers: [
    Credentials({
      name: "Credentials",
      credentials: {
        email: { label: "E-posta", type: "email" },
        password: { label: "Şifre", type: "password" },
      },
      async authorize(credentials) {
        try {
          const picked =
            credentials && typeof credentials === "object"
              ? {
                  email: (credentials as Record<string, unknown>).email,
                  password: (credentials as Record<string, unknown>).password,
                }
              : credentials;
          const actor = await authenticateCredentials(picked);
          return actor;
        } catch {
          return null;
        }
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user && user.id) {
        token.sub = user.id;
        token.role = user.role;
      } else if (token.sub) {
        const current = await db.user.findUnique({
          where: { id: token.sub },
          select: { role: true },
        });
        if (!current) return null;
        token.role = current.role;
      }
      return token;
    },
    session({ session, token }) {
      if (session.user && token.sub) {
        session.user.id = token.sub;
        session.user.role = (token.role as UserRole | undefined) ?? "STUDENT";
      }
      return session;
    },
  },
});
