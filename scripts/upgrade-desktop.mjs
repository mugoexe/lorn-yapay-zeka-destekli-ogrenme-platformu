#!/usr/bin/env node
// Build and verify a separate candidate before switching the active .next tree.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { randomBytes } from "node:crypto";
const require = createRequire(import.meta.url);
const { backupDatabaseFile, resolveLornUserDataDir } = require("../desktop/runtime.cjs");
const root = fileURLToPath(new URL("../", import.meta.url));
const dir = resolveLornUserDataDir();
const pull = process.argv.includes("--pull");
const git = (...args) =>
  execFileSync("git", args, { cwd: root, encoding: "utf8", timeout: 45000 }).trim();
const stage = fs.mkdtempSync(path.resolve(root, "../.lorn-upgrade-"));
const lock = path.join(dir, "upgrade.lock");
let locked = false;
try {
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  fs.writeFileSync(lock, String(process.pid), { flag: "wx", mode: 0o600 });
  locked = true;
  let target;
  if (pull) {
    if (git("branch", "--show-current") !== "main" || git("status", "--porcelain", "-uno"))
      throw Error("main dalında kaydedilmemiş kaynak değişiklikleri var.");
    git("fetch", "origin", "main", "--quiet");
    target = git("rev-parse", "origin/main");
    git("merge-base", "--is-ancestor", "HEAD", target);
    if (
      git("diff", "--name-only", "HEAD", target, "--", "package-lock.json", "prisma/schema.prisma")
    )
      throw Error("Bağımlılık veya şema değişti. Yeni Linux kurulum paketini kullanın.");
    const file = path.join(stage, "source.tar");
    git("archive", "--output", file, target);
    execFileSync("tar", ["-xf", file, "-C", stage]);
    fs.unlinkSync(file);
  } else {
    for (const f of [
      "src",
      "desktop",
      "public",
      "scripts",
      "tests",
      "prisma/migrations",
      "prisma/schema.prisma",
      "prisma/seed.ts",
      "package.json",
      "package-lock.json",
      "next.config.mjs",
      "next.config.d.mts",
      "postcss.config.mjs",
      "tailwind.config.ts",
      "tsconfig.json",
      "eslint.config.mjs",
      "vitest.config.ts",
      "playwright.config.ts",
    ]) {
      fs.cpSync(path.join(root, f), path.join(stage, f), { recursive: true });
    }
  }
  fs.cpSync(path.join(root, "node_modules"), path.join(stage, "node_modules"), {
    recursive: true,
    verbatimSymlinks: true,
  });
  const env = {
    ...process.env,
    AUTH_SECRET: randomBytes(32).toString("hex"),
    NEXT_TELEMETRY_DISABLED: "1",
    NEXT_PUBLIC_APP_URL: "http://127.0.0.1:3300",
    DATABASE_URL: "file:" + path.join(stage, "check.db"),
    AI_PROVIDER: "local",
    LORN_USER_DATA_DIR: path.join(stage, "check-profile"),
    LORN_APP_ROOT: stage,
  };
  const run = (...args) =>
    execFileSync(process.execPath, args, { cwd: stage, stdio: "inherit", env });
  fs.closeSync(fs.openSync(path.join(stage, "check.db"), "wx"));
  run("node_modules/prisma/build/index.js", "migrate", "deploy");
  run("node_modules/prisma/build/index.js", "generate");
  run("node_modules/next/dist/bin/next", "build");
  run("desktop/preflight.cjs");
  const db = path.join(dir, "lorn-v3.db");
  if (fs.existsSync(db)) backupDatabaseFile(db, path.join(dir, "backups"), "pre-upgrade");
  if (target) {
    if (git("status", "--porcelain", "-uno")) throw Error("Derleme sırasında kaynak kod değişti.");
    git("merge", "--ff-only", "--no-overwrite-ignore", target);
  }
  const current = path.join(root, ".next"),
    previous = path.join(root, ".next.previous");
  if (fs.existsSync(previous)) fs.rmSync(previous, { recursive: true, force: true });
  const hadBuild = fs.existsSync(current);
  if (hadBuild) fs.renameSync(current, previous);
  try {
    fs.renameSync(path.join(stage, ".next"), current);
  } catch (error) {
    if (hadBuild) fs.renameSync(previous, current);
    throw error;
  }
  console.log("Yeni üretim sürümü doğrulandı. Şema denetimi açılışta yapılacak.");
} catch (error) {
  console.error("[LORN] Yükseltme durduruldu.", error.message);
  process.exitCode = 1;
} finally {
  if (locked) fs.unlinkSync(lock);
  fs.rmSync(stage, { recursive: true, force: true });
}
