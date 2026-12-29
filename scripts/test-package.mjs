import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { DatabaseSync } from "node:sqlite";
import { chromium } from "playwright";

const archive = path.resolve(process.argv[2] || "dist/LORN-3.4.1-linux-x64.run");
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "lorn-package-"));
const data = path.join(dir, ".local/share/LORN");
const env = {
  ...process.env,
  HOME: dir,
  XDG_DATA_HOME: path.dirname(data),
  LORN_USER_DATA_DIR: data,
  LORN_NOTEBOOK_AI: "0",
};
const binary = dir + "/.local/bin/lorn",
  current = path.dirname(data) + "/LORN-app/current";
const run = (cmd, args = []) =>
  execFileSync(cmd, args, { env, cwd: dir, timeout: 120000, encoding: "utf8" });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const readCount = () => {
  const db = new DatabaseSync(path.join(data, "lorn-v3.db"), { readOnly: true });
  try {
    return db.prepare("SELECT count(*) n FROM NotePage").get().n;
  } finally {
    db.close();
  }
};
let proc, browser;
async function start() {
  let ready = false;
  proc = spawn(binary, [], { cwd: dir, env, stdio: ["ignore", "pipe", "inherit"] });
  proc.stdout.on("data", (chunk) => {
    if (chunk.toString().includes("LORN_WINDOW_READY")) ready = true;
  });
  for (let i = 0; i < 100; i++) {
    await wait(200);
    if (proc.exitCode !== null) throw Error("Paket beklenmedik şekilde kapandı.");
    const lock = path.join(data, "active-desktop.port");
    if (!ready || !fs.existsSync(lock)) continue;
    const baseURL = "http://127.0.0.1:" + fs.readFileSync(lock, "utf8");
    if (
      !(await fetch(baseURL + "/api/health")
        .then((r) => r.ok)
        .catch(() => false))
    )
      continue;
    assert(fs.existsSync(path.join(data, "tauri-profile")));
    console.log("OK · Tauri sayfa yükledi");
    // Playwright is only a test client for the same isolated local backend.
    browser = await chromium.launch();
    const p = await browser.newPage({ baseURL });
    p.setDefaultTimeout(10000);
    return p;
  }
  throw Error("Başlangıç süresi aşıldı.");
}
async function stop() {
  await browser?.close();
  browser = null;
  if (proc && proc.exitCode === null && !proc.signalCode) {
    const done = once(proc, "exit");
    proc.kill("SIGTERM");
    await done;
    await wait(900);
  }
  proc = null;
}
try {
  run("bash", [archive]);
  assert.equal(run(binary, ["version"]).trim(), "3.4.1");
  run("desktop-file-validate", [path.dirname(data) + "/applications/lorn.desktop"]);
  for (const file of [
    "browser",
    ".env",
    ".git",
    "storage",
    "prisma/v3.db",
    ".next/standalone/.env",
    ".next/standalone/storage",
  ])
    assert(!fs.existsSync(current + "/" + file));
  assert(fs.existsSync(path.join(current, "bin/lorn-desktop")));
  assert.equal(JSON.parse(fs.readFileSync(current + "/release.json", "utf8")).shell, "tauri");
  console.log("OK · Temiz kurulum, paket sınırları ve kısayol");
  let page = await start();
  const email = "device-owner@lorn.test";
  await page.goto("/register");
  await page.getByPlaceholder("Örn. Muharrem Ünal").fill("Cihaz Yöneticisi");
  await page.getByPlaceholder("ogrenci@lorn.edu.tr").fill(email);
  await page.getByPlaceholder("En az 8 karakter (harf ve rakam)").fill("TestDevice2026!");
  await page.getByRole("button", { name: "Hesap Oluştur" }).click();
  await page.waitForURL(/library/);
  await stop();
  run(binary, ["first-admin", email]);
  console.log("OK · İlk hesap ve cihaz yöneticisi");
  page = await start();
  await page.goto("/login");
  await page.getByPlaceholder("ogrenci@lorn.edu.tr").fill(email);
  await page.getByPlaceholder("••••••••").fill("TestDevice2026!");
  await page.locator("form button[type=submit]").click();
  await page.waitForURL(/library/);
  const add = async () => {
    await page.goto("/notes");
    await page.getByRole("button", { name: "Yeni Sayfa", exact: true }).first().click();
    await page.waitForURL(/notes\//);
  };
  await add();
  const n = readCount();
  assert(n > 0);
  await page.goto("/settings");
  await page.getByRole("button", { name: "Anlık Veritabanı Yedeği Al" }).click();
  await page.getByRole("button", { name: "Geri yükle", exact: true }).first().waitFor();
  await add();
  assert.equal(readCount(), n + 1);
  await page.goto("/settings");
  page.on("dialog", (d) => d.accept());
  const queue = async () => {
    await page.getByRole("button", { name: "Geri yükle", exact: true }).first().click();
    await page.getByRole("button", { name: "Geri yüklemeyi iptal et" }).waitFor();
  };
  await queue();
  await page.getByRole("button", { name: "Geri yüklemeyi iptal et" }).click();
  await page.getByRole("button", { name: "Geri yüklemeyi iptal et" }).waitFor({ state: "hidden" });
  assert(!fs.existsSync(data + "/restore.json"));
  await queue();
  assert.equal(readCount(), n + 1);
  await stop();
  page = await start();
  assert.equal(readCount(), n);
  assert(fs.readdirSync(data + "/backups").some((f) => f.includes("pre-restore")));
  await stop();
  console.log("OK · Yedek, iptal, yeniden başlatma, geri yükleme, güvenlik kopyası");
  const first = fs.realpathSync(current);
  run("bash", [archive]);
  assert.notEqual(fs.realpathSync(current), first);
  assert(fs.readdirSync(data + "/backups").some((f) => f.includes("pre-upgrade")));
  run(binary, ["rollback"]);
  assert.equal(fs.realpathSync(current), first);
  assert.equal(readCount(), n);
  console.log("OK · Güncelleme, önceki pakete dönüş ve veri kalıcılığı");
} finally {
  await stop();
  fs.rmSync(dir, { recursive: true, force: true });
}
