// ============================================================================
// LORN v3.1 — Açık Kaynak Masaüstü Uygulama Başlatıcısı (Electron Kabuğu)
// Kullanıcı verilerini ~/.local/share/LORN (lorn-v3.db + storage + backups)
// altında izole tutar, açılışta otomatik şema göçü uygular.
// ============================================================================

const { app, BrowserWindow, shell } = require("electron");
const { spawn } = require("node:child_process");
const net = require("node:net");
const path = require("node:path");
const {
  preparePersistentUserData,
  sanitizeInternalRoute,
  syncStandaloneAssets,
} = require("./runtime.cjs");

let serverProcess = null;
let ollamaProcess = null;
let mainWindow = null;

function findFreeLocalPort(preferred = 3300) {
  return new Promise((resolve, reject) => {
    const tryListen = (port) => {
      const srv = net.createServer();
      srv.listen(port, "127.0.0.1", () => {
        const addr = srv.address();
        const chosen = typeof addr === "object" && addr ? addr.port : 3300;
        srv.close(() => resolve(chosen));
      });
      srv.on("error", (err) => {
        if (port !== 0) {
          tryListen(0);
        } else {
          reject(err);
        }
      });
    };
    tryListen(preferred);
  });
}

async function waitForHealth(url, retries = 50) {
  for (let i = 0; i < retries; i += 1) {
    try {
      const res = await fetch(`${url}/api/health`);
      if (res.ok) return true;
    } catch {
      // Sunucu henüz açılıyor
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  return false;
}

async function ensureLocalOllamaIfEnabled(dotEnv) {
  if ((process.env.LORN_NOTEBOOK_AI ?? dotEnv.LORN_NOTEBOOK_AI) !== "1") return;
  try {
    await fetch("http://127.0.0.1:11439/api/version", {
      signal: AbortSignal.timeout(1000),
    });
  } catch {
    ollamaProcess = spawn("ollama", ["serve"], {
      env: {
        ...process.env,
        OLLAMA_HOST: "127.0.0.1:11439",
        OLLAMA_NO_CLOUD: "1",
        OLLAMA_NUM_PARALLEL: "1",
        OLLAMA_MAX_LOADED_MODELS: "2",
      },
      stdio: "ignore",
    });
    ollamaProcess.on("error", () => {
      ollamaProcess = null;
    });
  }
}

async function startEmbeddedLornServer() {
  const rootDir = path.resolve(__dirname, "..");
  const { standaloneDir, serverEntry } = syncStandaloneAssets(rootDir);
  require("./snapshots.cjs").applyRestore(require("./runtime.cjs").resolveLornUserDataDir());
  const persistent = preparePersistentUserData(rootDir);

  await ensureLocalOllamaIfEnabled(persistent.dotEnv);

  const port = await findFreeLocalPort(3300);
  const baseUrl = `http://127.0.0.1:${port}`;

  const spawnServer = () => {
    serverProcess = spawn(process.execPath, [serverEntry], {
      cwd: standaloneDir,
      env: {
        ...persistent.dotEnv,
        ...process.env,
        ELECTRON_RUN_AS_NODE: "1",
        NODE_ENV: "production",
        LORN_DESKTOP_MODE: "1",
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

    // Uygulama içi yükseltme sonrası çıkış kodu 75 gelirse yeni derlemeyi otomatik yükle
    serverProcess.on("exit", (code) => {
      if (code === 75 && mainWindow && !mainWindow.isDestroyed()) {
        syncStandaloneAssets(rootDir);
        preparePersistentUserData(rootDir);
        spawnServer();
        waitForHealth(baseUrl).then(() => {
          if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.reload();
          }
        });
      }
    });
  };

  spawnServer();
  await waitForHealth(baseUrl);
  return baseUrl;
}

async function createDesktopWindow() {
  const appUrl = await startEmbeddedLornServer();

  mainWindow = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 380,
    minHeight: 640,
    backgroundColor: "#14161B",
    title: "LORN — Yapay Zekâ Destekli Öğrenme ve Not Platformu",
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

  const startRoute = sanitizeInternalRoute(process.env.LORN_START_ROUTE || "/library");
  await mainWindow.loadURL(`${appUrl}${startRoute}`);
}

app.whenReady().then(createDesktopWindow);

app.on("window-all-closed", () => {
  if (serverProcess) {
    serverProcess.kill("SIGTERM");
    serverProcess = null;
  }
  if (ollamaProcess) {
    ollamaProcess.kill("SIGTERM");
    ollamaProcess = null;
  }
  if (process.platform !== "darwin") {
    app.quit();
  }
});
