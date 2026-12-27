// Use a fresh SQLite database per run. Never seed or test against the app database.
import { mkdtempSync, rmSync, closeSync, openSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";

const dir = mkdtempSync(join(tmpdir(), "lorn-tests-"));
const file = join(dir, "test.db");
const browser = process.argv[2] === "e2e";
const env = {
  ...process.env,
  DATABASE_URL: "file:" + file,
  LORN_STORAGE_ROOT: join(dir,"storage"),
  AUTH_SECRET: randomBytes(32).toString("hex"),
  AI_PROVIDER: "local",
  NEXT_PUBLIC_APP_URL: "http://127.0.0.1:3310",
  NODE_ENV: browser ? "production" : "test",
};
function run(script, ...args) {
  const result = spawnSync(process.execPath, [resolve("node_modules", script), ...args], {
    env,
    stdio: "inherit",
  });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    process.exitCode = result.status ?? 1;
    return false;
  }
  return true;
}
try {
  closeSync(openSync(file, "wx"));
  if (run("prisma/build/index.js", "migrate", "deploy")) {
    if (browser) {
      if (run("tsx/dist/cli.mjs", "prisma/seed.ts"))
        run("@playwright/test/cli.js", "test", ...process.argv.slice(3));
    } else run("vitest/vitest.mjs", "run", ...process.argv.slice(3));
  }
} finally {
  rmSync(dir, { recursive: true, force: true });
}
