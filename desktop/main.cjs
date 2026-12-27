// ============================================================================
// LORN v3.0 — Açık Kaynak Masaüstü Uygulama Başlatıcısı (Electron Kabuğu)
// Kullanıcı verilerini işletim sisteminin userData dizininde (lorn-v3.db) izole tutar,
// güncellemelerde veri kaybı yaşatmaz ve otomatik güncelleme kancasını destekler.
// Çalıştırma: npm run build && npx electron desktop/main.cjs
// ============================================================================

const { app, BrowserWindow, shell } = require("electron");
const { spawn } = require("node:child_process");
const crypto = require("node:crypto");
const fs = require("node:fs");
const net = require("node:net");
const path = require("node:path");

let serverProcess = null;
let mainWindow = null;

function findFreeLocalPort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.listen(0, "127.0.0.1", () => {
      const addr = srv.address();
      const port = typeof addr === "object" && addr ? addr.port : 3199;
      srv.close(() => resolve(port));
    });
    srv.on("error", reject);
  });
}

function getOrCreateDesktopSecret(userDataDir) {
  const secretFile = path.join(userDataDir, "lorn-v3-vault.key");
  if (fs.existsSync(secretFile)) {
    return fs.readFileSync(secretFile, "utf8").trim();
  }
  const generated = crypto.randomBytes(32).toString("hex");
  fs.mkdirSync(userDataDir, { recursive: true });
  fs.writeFileSync(secretFile, generated, { mode: 0o600 });
  return generated;
}

async function waitForHealth(url, retries = 40) {
  for (let i = 0; i < retries; i += 1) {
    try {
      const res = await fetch(`${url}/api/health`);
      if (res.ok) return true;
    } catch {
      // Sunucu henüz açılıyor
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  return false;
}

async function startEmbeddedLornServer() {
  const rootDir = path.resolve(__dirname, "..");
  const standaloneDir = path.join(rootDir, ".next", "standalone");
  const serverEntry = path.join(standaloneDir, "server.js");

  if (!fs.existsSync(serverEntry)) {
    throw new Error("Önce 'npm run build' komutuyla standalone paketi üretin.");
  }

  const userDataDir = app.getPath("userData");
  const dbPath = path.join(userDataDir, "lorn-v3.db");
  const seedTemplateDb = path.join(rootDir, "prisma", "v3.db");
  if (!fs.existsSync(dbPath) && fs.existsSync(seedTemplateDb)) {
    fs.copyFileSync(seedTemplateDb, dbPath);
  }

  const port = await findFreeLocalPort();
  const baseUrl = `http://127.0.0.1:${port}`;
  const authSecret = getOrCreateDesktopSecret(userDataDir);

  serverProcess = spawn(process.execPath, [serverEntry], {
    cwd: standaloneDir,
    env: {
      ...process.env,
      ELECTRON_RUN_AS_NODE: "1",
      NODE_ENV: "production",
      HOSTNAME: "127.0.0.1",
      PORT: String(port),
      NEXT_PUBLIC_APP_URL: baseUrl,
      DATABASE_URL: `file:${dbPath}`,
      AUTH_SECRET: authSecret,
      AI_PROVIDER: process.env.AI_PROVIDER || "local",
    },
    stdio: "inherit",
  });

  await waitForHealth(baseUrl);
  return baseUrl;
}

function trySetupAutoUpdater() {
  try {
    // electron-updater kuruluysa GitHub Releases üzerinden yeni sürümü otomatik denetler
    const { autoUpdater } = require("electron-updater");
    autoUpdater.autoDownload = true;
    autoUpdater.checkForUpdatesAndNotify();
  } catch {
    // Geliştirme modunda veya paketlenmemiş çalışmada sessizce atla
  }
}

async function createDesktopWindow() {
  const appUrl = await startEmbeddedLornServer();

  mainWindow = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 380,
    minHeight: 640,
    backgroundColor: "#0A092D",
    title: "LORN — Yapay Zekâ Destekli Öğrenme Platformu",
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("http://") || url.startsWith("https://")) {
      shell.openExternal(url);
    }
    return { action: "deny" };
  });

  await mainWindow.loadURL(`${appUrl}/library`);
  trySetupAutoUpdater();
}

app.whenReady().then(createDesktopWindow);

app.on("window-all-closed", () => {
  if (serverProcess) {
    serverProcess.kill("SIGTERM");
    serverProcess = null;
  }
  if (process.platform !== "darwin") {
    app.quit();
  }
});

