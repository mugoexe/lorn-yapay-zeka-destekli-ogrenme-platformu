#!/usr/bin/env node
// ============================================================================
// LORN V3 — Kayıpsız Yerel Uygulama Yükseltme Motoru (npm run app:upgrade)
// 1. Kalıcı veritabanının (~/.local/share/LORN/lorn-v3.db) otomatik yedeğini alır
// 2. İstenirse (--pull) GitHub origin/main üzerinden yeni güncellemeleri çeker
// 3. Prisma şema senkronizasyonu ve veritabanı göçlerini (migrate deploy) uygular
// 4. Next.js standalone üretim derlemesini üretir ve masaüstü varlıklarını günceller
// ============================================================================

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const {
  backupDatabaseFile,
  preparePersistentUserData,
  resolveLornUserDataDir,
  syncStandaloneAssets,
} = require("../desktop/runtime.cjs");

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(scriptDir, "..");
const shouldPull = process.argv.includes("--pull");

function runStep(label, bin, args, extraEnv = {}) {
  console.log(`\n[LORN Upgrade] ▶ ${label}...`);
  const res = spawnSync(bin, args, {
    cwd: rootDir,
    env: { ...process.env, ...extraEnv },
    stdio: "inherit",
  });
  if (res.status !== 0) {
    throw new Error(`"${label}" adımı hata koduyla sonlandı (${res.status ?? 1}).`);
  }
}

try {
  const userDataDir = resolveLornUserDataDir();
  const dbPath = path.join(userDataDir, "lorn-v3.db");
  const backupsDir = path.join(userDataDir, "backups");

  if (fs.existsSync(dbPath) && fs.statSync(dbPath).size > 0) {
    const backupFile = backupDatabaseFile(dbPath, backupsDir, "pre-upgrade");
    console.log(`[LORN Upgrade] ✓ Veritabanı yedeği alındı: ${backupFile}`);
  }

  if (shouldPull) {
    runStep("GitHub origin/main güncellemeleri çekiliyor", "git", [
      "pull",
      "--ff-only",
      "origin",
      "main",
    ]);
  }

  runStep(
    "PostgreSQL şema senkronizasyonu",
    process.execPath,
    [path.join(rootDir, "scripts", "sync-postgres-schema.mjs")],
  );

  const prismaCli = path.join(rootDir, "node_modules", "prisma", "build", "index.js");
  runStep("Prisma istemcisi üretiliyor", process.execPath, [prismaCli, "generate"]);

  // Kalıcı masaüstü veritabanını hazırla ve yeni göçleri uygula
  preparePersistentUserData(rootDir);
  runStep(
    "Kalıcı kullanıcı veritabanı göçleri uygulanıyor",
    process.execPath,
    [prismaCli, "migrate", "deploy"],
    { DATABASE_URL: `file:${dbPath}` },
  );

  // Yerel geliştirme veritabanı (prisma/v3.db) varsa onu da senkron tut
  const devDb = path.join(rootDir, "prisma", "v3.db");
  if (fs.existsSync(devDb)) {
    runStep(
      "Geliştirme veritabanı göçleri uygulanıyor",
      process.execPath,
      [prismaCli, "migrate", "deploy"],
    );
  }

  const nextCli = path.join(rootDir, "node_modules", "next", "dist", "bin", "next");
  runStep(
    "Next.js üretim paketi derleniyor",
    process.execPath,
    [nextCli, "build"],
    { NODE_ENV: "production" },
  );

  syncStandaloneAssets(rootDir);
  console.log("\n[LORN Upgrade] ✅ LORN masaüstü uygulaması başarıyla yükseltildi!");
} catch (err) {
  console.error("\n[LORN Upgrade] ❌ Yükseltme başarısız:", err instanceof Error ? err.message : err);
  process.exit(1);
}
