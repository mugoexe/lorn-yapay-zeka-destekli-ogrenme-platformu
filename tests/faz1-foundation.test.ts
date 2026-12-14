import { describe, expect, it } from "vitest";
import { parseServerEnv } from "@/server/env";
import { SECURITY_HEADERS } from "@/lib/security-headers.mjs";
import { tr } from "@/lib/i18n/tr";
import { GET as getHealth } from "@/app/api/health/route";

const validBaseEnv = {
  NODE_ENV: "test",
  NEXT_PUBLIC_APP_URL: "http://localhost:3000",
  DATABASE_URL: "file:./test.db",
  AUTH_SECRET: "lorn-test-secret-key-at-least-32-characters-long",
  AI_PROVIDER: "local",
  GEMINI_API_KEY: "",
  AI_MODEL_FAST: "gemini-2.5-flash",
  AI_EMBEDDING_MODEL: "text-embedding-004",
  AI_DAILY_QUOTA: "50",
  MAX_UPLOAD_MB: "20",
};

describe("Faz 1 — Ortam Değişkenleri, Güvenlik Başlıkları ve Dil Altyapısı", () => {
  it("geçerli ortam değişkenlerini tip güvenli olarak doğrular", () => {
    const parsed = parseServerEnv(validBaseEnv);
    expect(parsed.NODE_ENV).toBe("test");
    expect(parsed.AI_DAILY_QUOTA).toBe(50);
    expect(parsed.MAX_UPLOAD_MB).toBe(20);
  });

  it("kısa AUTH_SECRET veya geçersiz DATABASE_URL verildiğinde deterministik hata fırlatır", () => {
    expect(() =>
      parseServerEnv({
        ...validBaseEnv,
        AUTH_SECRET: "kisa-anahtar",
      }),
    ).toThrow(/AUTH_SECRET/);

    expect(() =>
      parseServerEnv({
        ...validBaseEnv,
        DATABASE_URL: "mysql://unsupported",
      }),
    ).toThrow(/DATABASE_URL/);
  });

  it(".strict() şeması tanımsız yabancı anahtarları reddeder", () => {
    expect(() =>
      parseServerEnv({
        ...validBaseEnv,
        UNKNOWN_DANGEROUS_KEY: "1",
      }),
    ).toThrow();
  });

  it("AI_PROVIDER='gemini' iken boş GEMINI_API_KEY değerini reddeder", () => {
    expect(() =>
      parseServerEnv({
        ...validBaseEnv,
        AI_PROVIDER: "gemini",
        GEMINI_API_KEY: "",
      }),
    ).toThrow(/GEMINI_API_KEY/);
  });

  it("CSP, HSTS, X-Content-Type-Options ve Referrer-Policy güvenlik başlıklarını eksiksiz içerir", () => {
    const headerMap = new Map(SECURITY_HEADERS.map((h) => [h.key, h.value]));
    expect(headerMap.get("Content-Security-Policy")).toContain("default-src 'self'");
    expect(headerMap.get("Strict-Transport-Security")).toContain("max-age=");
    expect(headerMap.get("X-Content-Type-Options")).toBe("nosniff");
    expect(headerMap.get("Referrer-Policy")).toBe("strict-origin-when-cross-origin");
    expect(headerMap.get("Permissions-Policy")).toContain("camera=()");
  });

  it("Türkçe dil sözlüğünde SM-2 derecelendirmeleri ve 8 Studio aracını eksiksiz barındırır", () => {
    expect(Object.keys(tr.library.sm2Ratings)).toEqual(["repeat", "hard", "okay", "easy"]);
    expect(tr.library.studioTools).toHaveLength(8);
  });

  it("/api/health uç noktası Prisma veritabanı bağlantısını doğrulayıp 200 OK döndürür", async () => {
    process.env.NEXT_PUBLIC_APP_URL = "http://localhost:3000";
    process.env.DATABASE_URL = "file:./dev.db";
    process.env.AUTH_SECRET = "lorn-test-secret-key-at-least-32-characters-long";
    process.env.AI_PROVIDER = "local";

    const response = await getHealth();
    const payload = (await response.json()) as { status: string; database: string };

    expect(response.status).toBe(200);
    expect(payload.status).toBe("ok");
    expect(payload.database).toBe("connected");
  });
});
