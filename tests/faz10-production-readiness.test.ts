import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import nextConfig from "../next.config.mjs";
import { parseServerEnv } from "@/server/env";

function parseDotEnvFile(filePath: string): Record<string, string> {
  const raw = fs.readFileSync(filePath, "utf8");
  const result: Record<string, string> = {};
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed
      .slice(eqIdx + 1)
      .trim()
      .replace(/^"(.*)"$/, "$1");
    result[key] = val;
  }
  return result;
}

describe("Faz 10 — Standalone Üretim Yapılandırması, PostgreSQL 16 Şeması, Konteyner/SSL ve CI Doğrulaması", () => {
  const root = process.cwd();

  it("10.1 — next.config.mjs standalone üretim modunu ve statik varlık immutable Cache-Control başlığını içerir", async () => {
    expect(nextConfig.output).toBe("standalone");
    expect(nextConfig.poweredByHeader).toBe(false);

    const headerRules = await nextConfig.headers!();
    const staticRule = headerRules.find((r) => r.source === "/_next/static/(.*)");
    expect(staticRule).toBeDefined();
    expect(staticRule?.headers[0]?.value).toContain("immutable");
  });

  it("10.2 — .env.production.example şablonu PostgreSQL 16 ve HTTPS üretim kurallarıyla tam uyumludur", () => {
    const prodEnvPath = path.join(root, ".env.production.example");
    expect(fs.existsSync(prodEnvPath)).toBe(true);

    const rawVars = parseDotEnvFile(prodEnvPath);
    expect(rawVars.NODE_ENV).toBe("production");
    expect(rawVars.NEXT_PUBLIC_APP_URL?.startsWith("https://")).toBe(true);
    expect(rawVars.DATABASE_URL?.startsWith("postgresql://")).toBe(true);

    // serverEnvSchema (.strict()) tarafından kabul edilen 10 çekirdek anahtarı doğrula
    const validated = parseServerEnv({
      NODE_ENV: rawVars.NODE_ENV,
      NEXT_PUBLIC_APP_URL: rawVars.NEXT_PUBLIC_APP_URL,
      DATABASE_URL: rawVars.DATABASE_URL,
      AUTH_SECRET: rawVars.AUTH_SECRET,
      AI_PROVIDER: rawVars.AI_PROVIDER,
      GEMINI_API_KEY: rawVars.GEMINI_API_KEY,
      AI_MODEL_FAST: rawVars.AI_MODEL_FAST,
      AI_EMBEDDING_MODEL: rawVars.AI_EMBEDDING_MODEL,
      AI_DAILY_QUOTA: rawVars.AI_DAILY_QUOTA,
      MAX_UPLOAD_MB: rawVars.MAX_UPLOAD_MB,
    });
    expect(validated.NODE_ENV).toBe("production");
    expect(validated.AI_PROVIDER).toBe("gemini");
  });

  it("10.2 — PostgreSQL 16 üretim Prisma şeması tüm 17 modeli SQLite şemasıyla birebir korur", () => {
    const sqliteSchema = fs.readFileSync(path.join(root, "prisma", "schema.prisma"), "utf8");
    const pgSchema = fs.readFileSync(
      path.join(root, "prisma", "schema.postgresql.prisma"),
      "utf8",
    );

    expect(pgSchema).toContain('provider = "postgresql"');
    const sqliteModels = Array.from(sqliteSchema.matchAll(/^model\s+(\w+)\s+\{/gm)).map(
      (m) => m[1],
    );
    const pgModels = Array.from(pgSchema.matchAll(/^model\s+(\w+)\s+\{/gm)).map((m) => m[1]);
    expect(pgModels).toEqual(sqliteModels);
    expect(pgModels.length).toBe(17);
  });

  it("10.3 & 10.4 — Non-root Dockerfile, Caddy SSL, docker-compose.prod.yml, CI workflow ve özel 404/500 ekranları eksiksizdir", () => {
    const dockerfile = fs.readFileSync(path.join(root, "Dockerfile"), "utf8");
    expect(dockerfile).toContain("USER nextjs");
    expect(dockerfile).toContain("HEALTHCHECK");

    const caddyfile = fs.readFileSync(path.join(root, "deploy", "Caddyfile"), "utf8");
    expect(caddyfile).toContain("Strict-Transport-Security");
    expect(caddyfile).toContain("reverse_proxy app:3000");

    const compose = fs.readFileSync(path.join(root, "docker-compose.prod.yml"), "utf8");
    expect(compose).toContain("postgres:16-alpine");
    expect(compose).toContain("caddy:2.9-alpine");

    const ciPath = fs.existsSync(path.join(root, ".github", "workflows", "ci.yml"))
      ? path.join(root, ".github", "workflows", "ci.yml")
      : path.join(root, "deploy", "github-actions-ci.yml");
    const ci = fs.readFileSync(ciPath, "utf8");
    expect(ci).toContain("npm run typecheck");
    expect(ci).toContain("npm test");
    expect(ci).toContain(".next/standalone/server.js");

    expect(fs.existsSync(path.join(root, "src", "app", "not-found.tsx"))).toBe(true);
    expect(fs.existsSync(path.join(root, "src", "app", "error.tsx"))).toBe(true);
    expect(fs.existsSync(path.join(root, "docs", "CANLI_DAGITIM_REHBERI.md"))).toBe(true);

    // Git deposunda gerçek .env gizli anahtar dosyası izlenmiyor olmalı
    const trackedFiles = execFileSync("git", ["ls-files"], {
      cwd: root,
      encoding: "utf8",
    })
      .split(/\r?\n/)
      .filter(Boolean);

    expect(trackedFiles).not.toContain(".env");
    expect(trackedFiles).not.toContain(".env.local");
    expect(trackedFiles).not.toContain(".env.production");
  });
});

