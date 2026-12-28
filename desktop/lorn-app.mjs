#!/usr/bin/env node
// ============================================================================
// LORN V3 — Evrensel Masaüstü Uygulama Başlatıcısı (Linux / KDE / GNOME)
// 1. Electron mevcutsa doğrudan Electron kabuğunu (desktop/main.cjs) çalıştırır.
// 2. Electron kurulu değilse gömülü LORN motorunu ~/.local/share/LORN kalıcı
//    verisiyle ayağa kaldırır ve adres çubuksuz yerel uygulama penceresi açar;
//    pencere kapandığında arka plan motorunu temizce kapatır.
// ============================================================================

import { spawn } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const {
  resolveLornUserDataDir,
  preparePersistentUserData,
  sanitizeInternalRoute,
  syncStandaloneAssets,
} = require("./runtime.cjs");

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(scriptDir, "..");

const routeArg = process.argv.find((a) => a.startsWith("--route="));
const startRoute = sanitizeInternalRoute(routeArg ? routeArg.slice("--route=".length) : "/library");

function findElectronBinary() {
  const localElectron = path.join(rootDir, "node_modules", ".bin", "electron");
  if (fs.existsSync(localElectron)) return localElectron;
  for (const dir of (process.env.PATH || "").split(path.delimiter)) {
    const candidate = path.join(dir, "electron");
    if (fs.existsSync(candidate)) return candidate;
  }
  return null;
}

function findChromelessWindowBinary() {
  const candidates = [
    path.join(rootDir, "browser", "chrome"),
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/usr/bin/google-chrome",
    "/usr/bin/google-chrome-stable",
    "/usr/bin/brave-browser",
    "/usr/bin/microsoft-edge",
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }

  // Yerel Playwright Chromium çalışma zamanı (ek indirme gerektirmeden yerel pencere açar)
  const pwCache = path.join(os.homedir(), ".cache", "ms-playwright");
  if (fs.existsSync(pwCache)) {
    const dirs = fs
      .readdirSync(pwCache)
      .filter((d) => d.startsWith("chromium-"))
      .sort()
      .reverse();
    for (const d of dirs) {
      for (const sub of ["chrome-linux64/chrome", "chrome-linux/chrome"]) {
        const bin = path.join(pwCache, d, sub);
        if (fs.existsSync(bin)) return bin;
      }
    }
  }
  return null;
}

function isPortListening(port) {
  return new Promise((resolve) => {
    const sock = net.createConnection({ host: "127.0.0.1", port });
    sock.once("connect", () => {
      sock.destroy();
      resolve(true);
    });
    sock.once("error", () => resolve(false));
  });
}

function findFreePort(preferred = 3300) {
  return new Promise((resolve, reject) => {
    const tryPort = (p) => {
      const srv = net.createServer();
      srv.listen(p, "127.0.0.1", () => {
        const addr = srv.address();
        const chosen = typeof addr === "object" && addr ? addr.port : 3300;
        srv.close(() => resolve(chosen));
      });
      srv.on("error", (err) => {
        if (p !== 0) tryPort(0);
        else reject(err);
      });
    };
    tryPort(preferred);
  });
}

async function waitForLornHealth(baseUrl, retries = 50) {
  for (let i = 0; i < retries; i += 1) {
    try {
      const res = await fetch(`${baseUrl}/api/health`, {
        signal: AbortSignal.timeout(800),
      });
      if (res.ok && (await res.json()).service === "lorn-learning-platform") return true;
    } catch {
      // Bekle
    }
    await new Promise((r) => setTimeout(r, 180));
  }
  return false;
}

async function main() {
  // 1. Electron mevcutsa doğrudan Electron üzerinden başlat
  const packaged = fs.existsSync(path.join(rootDir, "release.json"));
  const electronBin = packaged ? null : findElectronBinary();
  if (electronBin) {
    const child = spawn(electronBin, [path.join(rootDir, "desktop", "main.cjs")], {
      cwd: rootDir,
      env: { ...process.env, LORN_START_ROUTE: startRoute },
      stdio: "inherit",
    });
    child.on("exit", (code) => process.exit(code ?? 0));
    return;
  }

  // 2. Zaten çalışan bir LORN masaüstü örneği varsa yeni sekme değil doğrudan penceresini aç
  const dataDir = resolveLornUserDataDir();
  const windowProfileDir = path.join(dataDir, "window-profile");
  fs.mkdirSync(windowProfileDir, { recursive: true });

  const lockPortFile = path.join(dataDir, "active-desktop.port");
  if (fs.existsSync(lockPortFile)) {
    const existingPort = Number(fs.readFileSync(lockPortFile, "utf8").trim());
    if (
      Number.isInteger(existingPort) &&
      existingPort > 0 &&
      existingPort < 65536 &&
      (await isPortListening(existingPort)) &&
      (await waitForLornHealth(`http://127.0.0.1:${existingPort}`, 2))
    ) {
      const existingUrl = `http://127.0.0.1:${existingPort}${startRoute}`;
      const chromeBin = findChromelessWindowBinary();
      if (chromeBin) {
        spawn(
          chromeBin,
          [
            `--app=${existingUrl}`,
            "--class=lorn-desktop",
            `--user-data-dir=${windowProfileDir}`,
            "--no-first-run",
            "--no-default-browser-check",
          ],
          { detached: true, stdio: "ignore" },
        ).unref();
      } else {
        spawn("xdg-open", [existingUrl], { detached: true, stdio: "ignore" }).unref();
      }
      return;
    }
  }

  // 3. Gömülü LORN sunucusunu kalıcı ~/.local/share/LORN verisiyle başlat
  require("./snapshots.cjs").applyRestore(dataDir);
  const persistent = preparePersistentUserData(rootDir);
  let { standaloneDir, serverEntry } = syncStandaloneAssets(rootDir);
  const port = await findFreePort(3300);
  const baseUrl = `http://127.0.0.1:${port}`;
  fs.writeFileSync(lockPortFile, String(port));

  let ollamaProc = null;
  if ((process.env.LORN_NOTEBOOK_AI ?? persistent.dotEnv.LORN_NOTEBOOK_AI) === "1") {
    try {
      await fetch("http://127.0.0.1:11439/api/version", {
        signal: AbortSignal.timeout(1000),
      });
    } catch {
      ollamaProc = spawn("ollama", ["serve"], {
        env: {
          ...process.env,
          OLLAMA_HOST: "127.0.0.1:11439",
          OLLAMA_NO_CLOUD: "1",
          OLLAMA_NUM_PARALLEL: "1",
          OLLAMA_MAX_LOADED_MODELS: "2",
        },
        stdio: "ignore",
      });
      ollamaProc.on("error", () => {
        ollamaProc = null;
      });
    }
  }

  let winProc;
  let shuttingDown = false;
  let serverProc = null;

  const startServerProcess = () => {
    serverProc = spawn(process.execPath, [serverEntry], {
      cwd: standaloneDir,
      env: {
        ...persistent.dotEnv,
        ...process.env,
        NODE_ENV: "production",
        LORN_DESKTOP_MODE: "1",
        LORN_PACKAGED: packaged ? "1" : "0",
        LORN_APP_ROOT: rootDir,
        LORN_USER_DATA_DIR: persistent.userDataDir,
        LORN_STORAGE_ROOT: persistent.storageDir,
        HOSTNAME: "127.0.0.1",
        PORT: String(port),
        NEXT_PUBLIC_APP_URL: baseUrl,
        DATABASE_URL: `file:${persistent.dbPath}`,
        AUTH_SECRET: persistent.authSecret,
        AI_PROVIDER: process.env.AI_PROVIDER || persistent.dotEnv.AI_PROVIDER || "local",
      },
      stdio: "inherit",
    });

    // Uygulama içinden upgrade yapıldığında (exit code 75) sunucuyu sıcak yeniden başlat
    serverProc.on("exit", (code) => {
      if (!shuttingDown && code === 75) {
        ({ standaloneDir, serverEntry } = syncStandaloneAssets(rootDir));
        preparePersistentUserData(rootDir);
        startServerProcess();
      }
    });
  };

  startServerProcess();
  const ready = await waitForLornHealth(baseUrl);
  if (!ready) {
    console.error("[LORN] Yerel uygulama motoru başlatılamadı.");
    serverProc?.kill("SIGTERM");
    ollamaProc?.kill("SIGTERM");
    fs.rmSync(lockPortFile, { force: true });
    process.exit(1);
  }

  const cleanupAndExit = () => {
    if (shuttingDown) return;
    shuttingDown = true;
    const children = [winProc, serverProc, ollamaProc].filter(
      (child) => child?.pid && child.exitCode === null && child.signalCode === null,
    );
    const done = () => {
      if (fs.existsSync(lockPortFile) && fs.readFileSync(lockPortFile, "utf8") === String(port))
        fs.unlinkSync(lockPortFile);
      process.exit(0);
    };
    const stops = children.map(
      (child) =>
        new Promise((resolve) => {
          child.once("exit", resolve);
          child.kill("SIGTERM");
        }),
    );
    Promise.all(stops).then(done);
    setTimeout(done, 5000).unref();
  };

  for (const sig of ["SIGINT", "SIGTERM", "SIGHUP"]) {
    process.on(sig, cleanupAndExit);
  }

  const targetUrl = `${baseUrl}${startRoute}`;
  const chromeBin = findChromelessWindowBinary();
  if (chromeBin) {
    winProc = spawn(
      chromeBin,
      [
        `--app=${targetUrl}`,
        "--class=lorn-desktop",
        `--user-data-dir=${windowProfileDir}`,
        "--window-size=1440,920",
        "--no-first-run",
        "--no-default-browser-check",
      ],
      { stdio: "ignore" },
    );
    winProc.on("exit", cleanupAndExit);
    winProc.on("error", cleanupAndExit);
  } else {
    spawn("xdg-open", [targetUrl], { stdio: "ignore" });
  }
}

main().catch((err) => {
  console.error("[LORN Masaüstü Hatası]", err);
  process.exit(1);
});
