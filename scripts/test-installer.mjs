import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { execFileSync, spawn } from "node:child_process";
import { setTimeout as wait } from "node:timers/promises";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";

const linux = process.platform === "linux";
const windows = process.platform === "win32";
const root = path.resolve(process.argv[2]);
const release = JSON.parse(fs.readFileSync(path.join(root, "release.json")));
assert.equal(release.platform, process.platform + "-" + process.arch);
assert.equal(release.version, JSON.parse(fs.readFileSync("package.json")).version);
if (linux) assert(["rpm", "deb"].includes(release.format));
else assert.equal(release.format, windows ? "exe" : "pkg");
for (const name of [".env", "prisma/v3.db", ".next/standalone/.env", "storage", ".git"])
  assert(!fs.existsSync(path.join(root, name)));
const data = fs.mkdtempSync(windows ? path.join(process.env.TEMP, "Lorn QA ") : "/tmp/lorn QA ");
const shell = windows
  ? path.join(root, "bin/lorn-desktop.exe")
  : linux
    ? path.join(root, "bin/lorn-desktop")
    : path.resolve(root, "../../MacOS/LORN");
const runNode = path.join(root, "bin", windows ? "node.exe" : "node");
assert.equal(
  execFileSync(shell, ["--version"], { encoding: "utf8" }).trim(),
  "LORN Tauri " + release.version,
);
const { default: snapshots } = await import(
  pathToFileURL(path.join(root, "desktop/snapshots.cjs"))
);
const env = {
  ...process.env,
  LORN_USER_DATA_DIR: data,
  NODE_OPTIONS:
    '--require="' + path.resolve("tests/installer-observer.cjs").split(path.sep).join("/") + '"',
};
for (const key of ["AUTH_SECRET", "DATABASE_URL", "LORN_NOTEBOOK_AI"]) delete env[key];
const browser = await chromium.launch();
const page = await browser.newPage();
async function marker(name) {
  for (let i = 0; i < 300; i++) {
    const file = path.join(data, name);
    if (fs.existsSync(file) && fs.statSync(file).size) return fs.readFileSync(file, "utf8");
    await wait(200);
  }
  throw Error("Tauri window timeout: " + name + " (" + fs.readdirSync(data).join(", ") + ")");
}
try {
  assert.equal(
    execFileSync(runNode, ["desktop/start.cjs", "--version"], {
      cwd: root,
      encoding: "utf8",
    }).trim(),
    release.version,
  );
  const proc = spawn(linux ? runNode : shell, linux ? ["desktop/start.cjs"] : [], {
    cwd: root,
    env,
    stdio: "inherit",
  });
  proc.unref();
  proc.on("exit", (code) => console.log("Launcher exit", code));
  const url = new URL(await marker("wizard"));
  assert.equal(url.hostname, "127.0.0.1");
  console.log("OK: installed launcher and native setup webview");
  await page.goto(url.href);
  await page.click("#next");
  await page.uncheck("#ai");
  await page.click("#next");
  await page.locator("#ready").waitFor({ timeout: 60000 });
  await page.click("#next");
  const main = new URL(await marker("main"));
  assert.equal(main.hostname, "127.0.0.1");
  assert.equal(main.port, await marker("active-desktop.port"));
  const response = await fetch(new URL("/api/health", main));
  assert.equal(response.status, 200);
  assert.equal((await response.json()).database, "connected");
  assert.equal(JSON.parse(await marker("desktop-setup.json")).ollama, false);
  assert(snapshots.validate(path.join(data, "lorn-v3.db"), true).length > 0);
  await page.goto(main.href);
  await page
    .locator("body")
    .getByText(/Giriş Yap|Kütüphanem/i)
    .first()
    .waitFor();
  console.log("OK: desktop window, preferences, application, database and migrations");
} finally {
  fs.writeFileSync(path.join(data, "stop"), "1");
  await browser.close();
  for (let i = 0; i < 100 && fs.existsSync(path.join(data, "active-desktop.port")); i++)
    await wait(100);
  assert(!fs.existsSync(path.join(data, "active-desktop.port")), "LORN did not shut down");
}
