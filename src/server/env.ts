import { z } from "zod";

export const serverEnvSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    NEXT_PUBLIC_APP_URL: z.string().url(),
    DATABASE_URL: z
      .string()
      .min(1, "DATABASE_URL zorunludur")
      .refine(
        (val) =>
          val.startsWith("file:") ||
          val.startsWith("postgresql://") ||
          val.startsWith("postgres://"),
        "DATABASE_URL 'file:' (SQLite) veya 'postgresql://' ile başlamalıdır",
      ),
    AUTH_SECRET: z
      .string()
      .min(32, "AUTH_SECRET güvenlik nedeniyle en az 32 karakter olmalıdır"),
    AI_PROVIDER: z.enum(["gemini", "ollama", "local"]).default("local"),
    GEMINI_API_KEY: z.string().optional().default(""),
    OLLAMA_BASE_URL: z.string().url().optional().default("http://127.0.0.1:11434"),
    OLLAMA_MODEL: z.string().min(1).optional().default("qwen2.5:3b"),
    AI_MODEL_FAST: z.string().min(1).default("gemini-2.5-flash"),
    AI_EMBEDDING_MODEL: z.string().min(1).default("text-embedding-004"),
    AI_DAILY_QUOTA: z.coerce.number().int().min(1).max(10000).default(50),
    MAX_UPLOAD_MB: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.AI_PROVIDER === "gemini" && data.GEMINI_API_KEY.trim().length === 0) {
      ctx.addIssue({
        code: "custom",
        path: ["GEMINI_API_KEY"],
        message: "AI_PROVIDER='gemini' seçildiğinde GEMINI_API_KEY zorunludur",
      });
    }
  });

export type ServerEnv = z.infer<typeof serverEnvSchema>;

const KNOWN_ENV_KEYS = [
  "NODE_ENV",
  "NEXT_PUBLIC_APP_URL",
  "DATABASE_URL",
  "AUTH_SECRET",
  "AI_PROVIDER",
  "GEMINI_API_KEY",
  "OLLAMA_BASE_URL",
  "OLLAMA_MODEL",
  "AI_MODEL_FAST",
  "AI_EMBEDDING_MODEL",
  "AI_DAILY_QUOTA",
  "MAX_UPLOAD_MB",
] as const;

export function parseServerEnv(raw: Record<string, string | undefined>): ServerEnv {
  const result = serverEnvSchema.safeParse(raw);
  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `${issue.path.join(".") || "env"}: ${issue.message}`)
      .join("; ");
    throw new Error(`[LORN Env Hatası] Geçersiz veya eksik ortam değişkeni: ${details}`);
  }
  return result.data;
}

export function loadProcessEnv(source: NodeJS.ProcessEnv = process.env): ServerEnv {
  const picked: Record<string, string | undefined> = {};
  for (const key of KNOWN_ENV_KEYS) {
    if (source[key] !== undefined) {
      picked[key] = source[key];
    }
  }
  return parseServerEnv(picked);
}

let cachedEnv: ServerEnv | null = null;

export function getEnv(): ServerEnv {
  if (!cachedEnv) {
    cachedEnv = loadProcessEnv(process.env);
  }
  return cachedEnv;
}

