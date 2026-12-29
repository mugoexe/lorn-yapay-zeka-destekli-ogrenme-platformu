import { execFile } from "node:child_process";

import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { db } from "@/server/db";
import type { AuthenticatedActor } from "@/server/auth";
import { AppError, requireAuth } from "@/server/auth/guards";
import { backupFileParamSchema, triggerAppUpgradeSchema } from "./schemas";

const execFileAsync = promisify(execFile);
let upgradeMutexLocked = false;

export interface BackupSnapshotItem {
  fileName: string;
  byteSize: number;
  createdAt: string;
}

export interface DesktopManagerStatus {
  version: string;
  packaged: boolean;
  pendingRestore: boolean;
  isDesktopMode: boolean;
  desktopMenuInstalled: boolean;
  dataDirectoryLabel: string;
  gitBranch: string;
  gitCommit: string;
  dirtyWorkingTree: boolean;
  dbByteSize: number;
  notePageCount: number;
  backups: BackupSnapshotItem[];
}

export interface GithubUpdateCheckResult {
  branch: string;
  localCommit: string;
  remoteCommit: string;
  behindCount: number;
  dirtyWorkingTree: boolean;
  incomingCommits: Array<{ hash: string; subject: string }>;
}

export function canActorManageDesktop(actor: AuthenticatedActor | null): boolean {
  if (!actor) return false;
  return actor.role === "ADMIN";
}

export async function assertDesktopManagerAccess(
  actorOverride?: AuthenticatedActor,
): Promise<AuthenticatedActor> {
  const actor = await requireAuth(actorOverride);
  if (!canActorManageDesktop(actor)) {
    throw new AppError(
      403,
      "FORBIDDEN",
      "Uygulama sürüm ve güncelleme yöneticisi yalnızca yönetici yetkisiyle kullanılabilir.",
    );
  }
  return actor;
}

function getAppRootDir(): string {
  return path.resolve(process.env.LORN_APP_ROOT ?? process.cwd());
}

export function resolveDesktopUserDataDir(): string {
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

function resolveActiveSqliteFilePath(): string | null {
  const rawUrl = process.env.DATABASE_URL ?? "";
  if (!rawUrl.startsWith("file:")) return null;
  const stripped = rawUrl.slice("file:".length).split("?")[0] ?? "";
  if (!stripped) return null;
  if (path.isAbsolute(stripped)) return stripped;
  return path.resolve(getAppRootDir(), "prisma", stripped);
}

async function safeGitQuery(args: string[], timeoutMs = 8_000): Promise<string> {
  try {
    const { stdout } = await execFileAsync("git", args, {
      cwd: getAppRootDir(),
      timeout: timeoutMs,
    });
    return stdout.trim();
  } catch {
    return "";
  }
}

async function readAppVersion(): Promise<string> {
  try {
    const raw = await fs.readFile(path.join(getAppRootDir(), "package.json"), "utf8");
    const parsed = JSON.parse(raw) as { version?: string };
    return parsed.version ?? "3.4.1";
  } catch {
    return "3.4.1";
  }
}

async function listBackupsInternal(backupsDir: string): Promise<BackupSnapshotItem[]> {
  try {
    const entries = await fs.readdir(backupsDir);
    const valid = entries.filter((f) => /^lorn-[a-z0-9-]+-[0-9]{14}-[a-f0-9]{6}\.db$/.test(f));
    const stats = await Promise.all(
      valid.map(async (fileName) => {
        const st = await fs.stat(path.join(backupsDir, fileName));
        return {
          fileName,
          byteSize: st.size,
          createdAt: st.mtime.toISOString(),
          mtimeMs: st.mtimeMs,
        };
      }),
    );
    return stats
      .sort((a, b) => b.mtimeMs - a.mtimeMs)
      .slice(0, 10)
      .map(({ fileName, byteSize, createdAt }) => ({
        fileName,
        byteSize,
        createdAt,
      }));
  } catch {
    return [];
  }
}

export async function getDesktopManagerStatus(
  actorOverride?: AuthenticatedActor,
): Promise<DesktopManagerStatus> {
  const actor = await assertDesktopManagerAccess(actorOverride);
  const userDataDir = resolveDesktopUserDataDir();
  const backupsDir = path.join(userDataDir, "backups");
  const activeDbPath = resolveActiveSqliteFilePath();

  const xdgData = process.env.XDG_DATA_HOME || path.join(os.homedir(), ".local", "share");
  const desktopFile = path.join(xdgData, "applications", "lorn.desktop");
  const packaged = process.env.LORN_PACKAGED === "1";
  const system =
    process.platform === "darwin" ? "macOS" : process.platform === "win32" ? "Windows" : "Linux";

  const [
    version,
    gitBranch,
    gitCommit,
    gitPorcelain,
    desktopInstalled,
    dbStat,
    notePageCount,
    backups,
  ] = await Promise.all([
    readAppVersion(),
    process.env.LORN_PACKAGED === "1"
      ? system
      : safeGitQuery(["rev-parse", "--abbrev-ref", "HEAD"]),
    packaged
      ? process.arch === "x64"
        ? "x86_64"
        : process.arch
      : safeGitQuery(["rev-parse", "--short", "HEAD"]),
    process.env.LORN_PACKAGED === "1" ? "" : safeGitQuery(["status", "--porcelain", "-uno"]),
    packaged
      ? true
      : fs
          .access(desktopFile)
          .then(() => true)
          .catch(() => false),
    activeDbPath ? fs.stat(activeDbPath).catch(() => null) : Promise.resolve(null),
    db.notePage.count({ where: { ownerId: actor.id, isArchived: false } }),
    listBackupsInternal(backupsDir),
  ]);

  const home = os.homedir();
  const friendlyDir = userDataDir.startsWith(home)
    ? `~${userDataDir.slice(home.length)}`
    : userDataDir;

  return {
    version,
    packaged: process.env.LORN_PACKAGED === "1",
    pendingRestore: await fs
      .access(path.join(userDataDir, "restore.json"))
      .then(() => true)
      .catch(() => false),
    isDesktopMode: process.env.LORN_DESKTOP_MODE === "1",
    desktopMenuInstalled: desktopInstalled,
    dataDirectoryLabel: friendlyDir,
    gitBranch: gitBranch || "main",
    gitCommit: gitCommit || "yerel",
    dirtyWorkingTree: gitPorcelain.length > 0,
    dbByteSize: dbStat?.size ?? 0,
    notePageCount,
    backups,
  };
}

export async function createWorkspaceDatabaseBackup(
  actorOverride?: AuthenticatedActor,
): Promise<BackupSnapshotItem> {
  await assertDesktopManagerAccess(actorOverride);

  const userDataDir = resolveDesktopUserDataDir();
  const backupsDir = path.resolve(userDataDir, "backups");
  await fs.mkdir(backupsDir, { recursive: true });

  const activeDb = resolveActiveSqliteFilePath();
  if (!activeDb)
    throw new AppError(422, "UNSUPPORTED_DB_BACKUP", "Yerel SQLite veritabanı gerekli.");
  const { stdout } = await execFileAsync(
    process.execPath,
    [path.join(getAppRootDir(), "desktop", "snapshots.cjs"), "backup", userDataDir, activeDb],
    { timeout: 90000 },
  );
  const targetPath = stdout.trim();
  const fileName = path.basename(targetPath);
  const stat = await fs.stat(targetPath);
  return {
    fileName,
    byteSize: stat.size,
    createdAt: stat.mtime.toISOString(),
  };
}

export async function scheduleRestore(file: unknown, actorOverride?: AuthenticatedActor) {
  await assertDesktopManagerAccess(actorOverride);
  const dir = resolveDesktopUserDataDir();
  if (
    process.env.LORN_DESKTOP_MODE !== "1" ||
    resolveActiveSqliteFilePath() !== path.join(dir, "lorn-v3.db")
  )
    throw new AppError(403, "FORBIDDEN", "Yalnızca yerel masaüstünde geri yüklenebilir.");
  if (file === null) {
    await fs.rm(path.join(dir, "restore.json"), { force: true });
    return;
  }
  const parsed = backupFileParamSchema.safeParse({ file });
  if (!parsed.success) throw new AppError(400, "INVALID_BACKUP_NAME", "Geçersiz yedek adı.");
  try {
    await execFileAsync(
      process.execPath,
      [path.join(getAppRootDir(), "desktop", "snapshots.cjs"), "queue", dir, parsed.data.file],
      { timeout: 90000 },
    );
  } catch {
    throw new AppError(
      409,
      "RESTORE_FAILED",
      "Yedek doğrulanamadı, şema farklı veya bekleyen geri yükleme var.",
    );
  }
}

export async function readBackupFileForDownload(
  rawFileName: string,
  actorOverride?: AuthenticatedActor,
): Promise<{ buffer: Buffer; fileName: string }> {
  await assertDesktopManagerAccess(actorOverride);
  const parsed = backupFileParamSchema.safeParse({ file: rawFileName });
  if (!parsed.success) {
    throw new AppError(400, "INVALID_BACKUP_NAME", "Geçersiz yedek dosya adı.");
  }

  const backupsDir = path.resolve(resolveDesktopUserDataDir(), "backups");
  const fullPath = path.resolve(backupsDir, parsed.data.file);
  if (!fullPath.startsWith(backupsDir + path.sep)) {
    throw new AppError(403, "PATH_TRAVERSAL", "Geçersiz yedek yolu.");
  }

  try {
    if (!(await fs.lstat(fullPath)).isFile()) throw Error();
    const buffer = await fs.readFile(fullPath);
    return { buffer, fileName: parsed.data.file };
  } catch {
    throw new AppError(404, "BACKUP_NOT_FOUND", "Yedek dosyası bulunamadı.");
  }
}

export async function checkRemoteGithubUpdates(
  actorOverride?: AuthenticatedActor,
): Promise<GithubUpdateCheckResult> {
  await assertDesktopManagerAccess(actorOverride);

  if (process.env.LORN_PACKAGED === "1")
    throw new AppError(409, "PACKAGE_ONLY", "Sisteminize uygun kurulum paketini kullanın.");
  try {
    await execFileAsync("git", ["fetch", "origin", "main", "--quiet"], {
      cwd: getAppRootDir(),
      timeout: 15_000,
    });
  } catch {
    throw new AppError(
      503,
      "GITHUB_UNREACHABLE",
      "GitHub uzak deposuna şu an ulaşılamadı. İnternet bağlantınızı kontrol edin; yerel özellikler çevrimdışı çalışmaya devam eder.",
    );
  }

  const [branch, localCommit, remoteCommit, porcelain, logOut, count] = await Promise.all([
    safeGitQuery(["rev-parse", "--abbrev-ref", "HEAD"]),
    safeGitQuery(["rev-parse", "--short", "HEAD"]),
    safeGitQuery(["rev-parse", "--short", "origin/main"]),
    safeGitQuery(["status", "--porcelain", "-uno"]),
    safeGitQuery(["log", "HEAD..origin/main", "--format=%h|%s", "-n", "12"]),
    safeGitQuery(["rev-list", "--count", "HEAD..origin/main"]),
  ]);

  if (!remoteCommit || !localCommit || !count)
    throw new AppError(503, "GIT_FAILED", "Sürüm karşılaştırması doğrulanamadı.");
  const incomingCommits = logOut
    ? logOut
        .split("\n")
        .filter(Boolean)
        .map((line) => {
          const sep = line.indexOf("|");
          return {
            hash: sep === -1 ? line.slice(0, 7) : line.slice(0, sep),
            subject: sep === -1 ? line : line.slice(sep + 1),
          };
        })
    : [];

  return {
    branch: branch || "main",
    localCommit: localCommit || "yerel",
    remoteCommit: remoteCommit || "origin/main",
    behindCount: Number(count),
    dirtyWorkingTree: porcelain.length > 0,
    incomingCommits,
  };
}

export async function triggerLocalAppUpgrade(
  rawInput: unknown,
  actorOverride?: AuthenticatedActor,
): Promise<{
  upgradedVersion: string;
  restartingDesktopServer: boolean;
}> {
  await assertDesktopManagerAccess(actorOverride);
  if (process.env.LORN_PACKAGED === "1")
    throw new AppError(409, "PACKAGE_ONLY", "Yeni sürümü sisteminize uygun paketle yükleyin.");
  const parsed = triggerAppUpgradeSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(400, "VALIDATION_ERROR", "Geçersiz yükseltme parametresi.");
  }

  if (upgradeMutexLocked) {
    throw new AppError(
      409,
      "UPGRADE_IN_PROGRESS",
      "Şu anda devam eden bir yükseltme işlemi bulunuyor.",
    );
  }

  const rootDir = getAppRootDir();
  const upgradeScript = path.join(rootDir, "scripts", "upgrade-desktop.mjs");

  if (parsed.data.pullFromGithub) {
    const dirty = await safeGitQuery(["status", "--porcelain", "-uno"]);
    if (dirty.length > 0) {
      throw new AppError(
        409,
        "DIRTY_WORKING_TREE",
        "Yerel kod dizininde kaydedilmemiş değişiklikler var. Veri/kod kaybını önlemek için önce yerel değişiklikleri commit'leyin veya 'Yerel Kodu Derle & Yükselt' seçeneğini kullanın.",
      );
    }
  }

  upgradeMutexLocked = true;
  try {
    const args = [upgradeScript, ...(parsed.data.pullFromGithub ? ["--pull"] : [])];
    await execFileAsync(process.execPath, args, {
      cwd: rootDir,
      timeout: 420_000,
      env: { ...process.env },
    });

    const upgradedVersion = await readAppVersion();
    const isDesktop = process.env.LORN_DESKTOP_MODE === "1";

    if (isDesktop) {
      // Masaüstü başlatıcısına (lorn-app.mjs / main.cjs) 75 koduyla sıcak yeniden başlatma sinyali gönder
      setTimeout(() => {
        process.exit(75);
      }, 650);
    }

    return {
      upgradedVersion,
      restartingDesktopServer: isDesktop,
    };
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw new AppError(
      500,
      "UPGRADE_FAILED",
      "Uygulama derleme veya yükseltme adımı başarısız oldu. Veritabanı yedeğiniz korundu.",
    );
  } finally {
    upgradeMutexLocked = false;
  }
}

export async function installDesktopMenuShortcutForUser(
  actorOverride?: AuthenticatedActor,
): Promise<{ installed: boolean; dataDir: string }> {
  await assertDesktopManagerAccess(actorOverride);
  const rootDir = getAppRootDir();
  if (process.env.LORN_PACKAGED === "1")
    throw new AppError(409, "PACKAGE_ONLY", "Paket kurucusunu çalıştırın.");
  const installScript = path.join(rootDir, "scripts", "install-desktop.mjs");

  await execFileAsync(process.execPath, [installScript], {
    cwd: rootDir,
    timeout: 20_000,
    env: { ...process.env },
  });

  return {
    installed: true,
    dataDir: resolveDesktopUserDataDir(),
  };
}
