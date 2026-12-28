// ============================================================================
// LORN V3 — Masaüstü Kalıcı Veri, Otomatik Şema Göçü ve Yedekleme Çekirdeği
// Kullanıcı verilerini kod klasöründen bağımsız olarak ~/.local/share/LORN
// altında izole tutar; sürüm yükseltmelerinde otomatik yedek + göç uygular.
// ============================================================================

const { spawnSync } = require("node:child_process");
const crypto = require("node:crypto");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

function resolveLornUserDataDir(explicitDir) {
  if (explicitDir) return path.resolve(explicitDir);
  if (process.env.LORN_USER_DATA_DIR) {
    return path.resolve(process.env.LORN_USER_DATA_DIR);
  }
  if (process.platform === "win32") {
    const appData = process.env.APPDATA || path.join(os.homedir(), "AppData", "Roaming");
    return path.join(appData, "LORN");
  }
  if (process.platform === "darwin") {
    return path.join(os.homedir(), "Library", "Application Support", "LORN");
  }
  const xdgData = process.env.XDG_DATA_HOME || path.join(os.homedir(), ".local", "share");
  return path.join(xdgData, "LORN");
}

function getOrCreateDesktopSecret(userDataDir) {
  const secretFile = path.join(userDataDir, "lorn-v3-vault.key");
  if (fs.existsSync(secretFile)) {
    const existing = fs.readFileSync(secretFile, "utf8").trim();
    if (existing.length >= 32) return existing;
  }
  const generated = crypto.randomBytes(32).toString("hex");
  fs.mkdirSync(userDataDir, { recursive: true });
  fs.writeFileSync(secretFile, generated, { mode: 0o600 });
  return generated;
}

function syncStandaloneAssets(rootDir) {
  const standaloneDir = path.join(rootDir, ".next", "standalone");
  const serverEntry = path.join(standaloneDir, "server.js");
  if (!fs.existsSync(serverEntry)) {
    throw new Error("Önce 'npm run build' veya 'npm run app:upgrade' çalıştırın.");
  }

  const srcStatic = path.join(rootDir, ".next", "static");
  const destStatic = path.join(standaloneDir, ".next", "static");
  if (fs.existsSync(srcStatic)) {
    fs.mkdirSync(path.dirname(destStatic), { recursive: true });
    fs.cpSync(srcStatic, destStatic, { recursive: true });
  }

  const srcPublic = path.join(rootDir, "public");
  const destPublic = path.join(standaloneDir, "public");
  if (fs.existsSync(srcPublic)) {
    fs.cpSync(srcPublic, destPublic, { recursive: true });
  }

  return { standaloneDir, serverEntry };
}

function loadDotEnvMap(rootDir) {
  const out = {};
  const envPath = path.join(rootDir, ".env");
  if (!fs.existsSync(envPath)) return out;
  const raw = fs.readFileSync(envPath, "utf8");
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim().replace(/^"(.*)"$/, "$1");
    out[key] = val;
  }
  return out;
}

function listRepoMigrations(rootDir) {
  const migDir = path.join(rootDir, "prisma", "migrations");
  if (!fs.existsSync(migDir)) return [];
  return fs
    .readdirSync(migDir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();
}

function sanitizeInternalRoute(rawRoute) {
  if (
    typeof rawRoute !== "string" ||
    !rawRoute.startsWith("/") ||
    rawRoute.startsWith("//") ||
    !/^\/[a-zA-Z0-9/_?=-]*$/.test(rawRoute)
  ) {
    return "/library";
  }
  return rawRoute;
}

function backupDatabaseFile(dbPath, backupsDir, prefix = "auto") {
  if (!fs.existsSync(dbPath)) return null;
  fs.mkdirSync(backupsDir, { recursive: true, mode: 0o700 });
  const stamp = new Date()
    .toISOString()
    .replace(/[-:T]/g, "")
    .slice(0, 14);
  const rand = crypto.randomBytes(3).toString("hex");
  const safePrefix = prefix.replace(/[^a-z0-9-]/gi, "") || "auto";
  const fileName = `lorn-${safePrefix}-${stamp}-${rand}.db`;
  const targetPath = path.join(backupsDir, fileName);
  fs.copyFileSync(dbPath, targetPath);
  fs.chmodSync(targetPath, 0o600);

  // En son 15 yedeği tut, daha eskileri temizle
  const existing = fs
    .readdirSync(backupsDir)
    .filter((f) => f.endsWith(".db"))
    .map((f) => ({
      name: f,
      full: path.join(backupsDir, f),
      mtime: fs.statSync(path.join(backupsDir, f)).mtimeMs,
    }))
    .sort((a, b) => b.mtime - a.mtime);

  for (const old of existing.slice(15)) {
    try {
      fs.unlinkSync(old.full);
    } catch {
      // Yoksay
    }
  }
  return targetPath;
}

function preparePersistentUserData(rootDir, explicitUserDataDir) {
  const userDataDir = resolveLornUserDataDir(explicitUserDataDir);
  const storageDir = path.join(userDataDir, "storage");
  const backupsDir = path.join(userDataDir, "backups");
  const dbPath = path.join(userDataDir, "lorn-v3.db");
  const statePath = path.join(userDataDir, "schema-state.json");

  fs.mkdirSync(userDataDir, { recursive: true, mode: 0o700 });
  fs.mkdirSync(path.join(storageDir, "uploads"), { recursive: true, mode: 0o700 });
  fs.mkdirSync(path.join(storageDir, "note-media"), { recursive: true, mode: 0o700 });
  fs.mkdirSync(backupsDir, { recursive: true, mode: 0o700 });

  // İlk kurulumda mevcut geliştirme veritabanını ve medyaları kayıpsız taşı
  const repoDb = path.join(rootDir, "prisma", "v3.db");
  const dotEnv = loadDotEnvMap(rootDir);

  if (!fs.existsSync(dbPath)) {
    if (fs.existsSync(repoDb) && fs.statSync(repoDb).size > 0) {
      fs.copyFileSync(repoDb, dbPath);
      if (fs.existsSync(`${repoDb}-wal`)) {
        fs.copyFileSync(`${repoDb}-wal`, `${dbPath}-wal`);
      }
      fs.chmodSync(dbPath, 0o600);
      // Aynı AUTH_SECRET ile şifrelenmiş BYOK anahtarları bozulmasın diye mevcut sırrı koru
      const secretFile = path.join(userDataDir, "lorn-v3-vault.key");
      if (!fs.existsSync(secretFile) && dotEnv.AUTH_SECRET && dotEnv.AUTH_SECRET.length >= 32) {
        fs.writeFileSync(secretFile, dotEnv.AUTH_SECRET, { mode: 0o600 });
      }
    } else {
      fs.closeSync(fs.openSync(dbPath, "w", 0o600));
    }

    for (const sub of ["uploads", "note-media"]) {
      const repoSub = path.join(rootDir, "storage", sub);
      const destSub = path.join(storageDir, sub);
      if (fs.existsSync(repoSub)) {
        fs.cpSync(repoSub, destSub, { recursive: true, force: false });
      }
    }
  }

  // Yeni Prisma göçü varsa otomatik yedek alıp uygula
  const migrations = listRepoMigrations(rootDir);
  const sig = migrations.join("|");
  let prevSig = "";
  if (fs.existsSync(statePath)) {
    try {
      prevSig = JSON.parse(fs.readFileSync(statePath, "utf8")).migrationsSig || "";
    } catch {
      prevSig = "";
    }
  }

  const prismaCli = path.join(rootDir, "node_modules", "prisma", "build", "index.js");
  if (sig !== prevSig && fs.existsSync(prismaCli)) {
    if (fs.existsSync(dbPath) && fs.statSync(dbPath).size > 0) {
      backupDatabaseFile(dbPath, backupsDir, "pre-migrate");
    }
    const res = spawnSync(
      process.execPath,
      [prismaCli, "migrate", "deploy", "--schema", path.join(rootDir, "prisma", "schema.prisma")],
      {
        cwd: rootDir,
        env: {
          ...process.env,
          DATABASE_URL: `file:${dbPath}`,
        },
        stdio: "inherit",
      },
    );
    if (res.status === 0) {
      fs.writeFileSync(
        statePath,
        JSON.stringify(
          { migrationsSig: sig, updatedAt: new Date().toISOString() },
          null,
          2,
        ),
      );
    }
  }

  const authSecret = getOrCreateDesktopSecret(userDataDir);
  return {
    userDataDir,
    storageDir,
    backupsDir,
    dbPath,
    authSecret,
    dotEnv,
  };
}

module.exports = {
  resolveLornUserDataDir,
  getOrCreateDesktopSecret,
  syncStandaloneAssets,
  loadDotEnvMap,
  sanitizeInternalRoute,
  backupDatabaseFile,
  preparePersistentUserData,
};
