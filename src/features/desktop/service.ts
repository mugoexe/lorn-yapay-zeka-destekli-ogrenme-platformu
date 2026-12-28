import { execFile } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { db } from "@/server/db";
import type { AuthenticatedActor } from "@/server/auth";
import { AppError, requireAuth } from "@/server/auth/guards";
import {
  backupFileParamSchema,
  triggerAppUpgradeSchema,
} from "./schemas";

const execFileAsync = promisify(execFile);
let upgradeMutexLocked = false;

export interface BackupSnapshotItem {
  fileName: string;
  byteSize: number;
  createdAt: string;
}

export interface DesktopManagerStatus {
  version: string;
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
  return process.env.LORN_DESKTOP_MODE === "1" || actor.role === "ADMIN";
}

export async function assertDesktopManagerAccess(
  actorOverride?: AuthenticatedActor,
): Promise<AuthenticatedActor> {
  const actor = await requireAuth(actorOverride);
  if (!canActorManageDesktop(actor)) {
    throw new AppError(
      403,
      "FORBIDDEN",
      "Uygulama sürüm ve güncelleme yöneticisi yalnızca masaüstü modunda veya yönetici yetkisiyle kullanılabilir.",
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
    const appData =
      process.env.APPDATA || path.join(os.homedir(), "AppData", "Roaming");
    return path.join(appData, "LORN");
  }
  if (process.platform === "darwin") {
    return path.join(
      os.homedir(),
      "Library",
      "Application Support",
      "LORN",
    );
  }
  const xdgData =
    process.env.XDG_DATA_HOME || path.join(os.homedir(), ".local", "share");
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
    const raw = await fs.readFile(
      path.join(getAppRootDir(), "package.json"),
      "utf8",
    );
    const parsed = JSON.parse(raw) as { version?: string };
    return parsed.version ?? "3.1.0";
  } catch {
    return "3.1.0";
  }
}

async function listBackupsInternal(
  backupsDir: string,
): Promise<BackupSnapshotItem[]> {
  try {
    const entries = await fs.readdir(backupsDir);
    const valid = entries.filter((f) =>
      /^lorn-[a-z0-9-]+-[0-9]{14}-[a-f0-9]{6}\.db$/.test(f),
    );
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

  const xdgData =
    process.env.XDG_DATA_HOME || path.join(os.homedir(), ".local", "share");
  const desktopFile = path.join(xdgData, "applications", "lorn.desktop");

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
    safeGitQuery(["rev-parse", "--abbrev-ref", "HEAD"]),
    safeGitQuery(["rev-parse", "--short", "HEAD"]),
    safeGitQuery(["status", "--porcelain"]),
    fs
      .access(desktopFile)
      .then(() => true)
      .catch(() => false),
    activeDbPath
      ? fs.stat(activeDbPath).catch(() => null)
      : Promise.resolve(null),
    db.notePage.count({ where: { ownerId: actor.id, isArchived: false } }),
    listBackupsInternal(backupsDir),
  ]);

  const home = os.homedir();
  const friendlyDir = userDataDir.startsWith(home)
    ? `~${userDataDir.slice(home.length)}`
    : userDataDir;

  return {
    version,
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

  const stamp = new Date()
    .toISOString()
    .replace(/[-:T]/g, "")
    .slice(0, 14);
  const rand = crypto.randomBytes(3).toString("hex");
  const fileName = `lorn-manual-${stamp}-${rand}.db`;
  const targetPath = path.resolve(backupsDir, fileName);

  if (!targetPath.startsWith(backupsDir + path.sep)) {
    throw new AppError(403, "PATH_TRAVERSAL", "Geçersiz yedek dizini.");
  }

  // SQLite VACUUM INTO ile canlı veritabanından tutarlı ve kilitsiz anlık yedek al
  const escapedForSqlite = targetPath.replace(/'/g, "''");
  try {
    await db.$executeRawUnsafe(`VACUUM INTO '${escapedForSqlite}'`);
  } catch {
    const activeDb = resolveActiveSqliteFilePath();
    if (!activeDb) {
      throw new AppError(
        422,
        "UNSUPPORTED_DB_BACKUP",
        "Anlık dosya yedeği yalnızca yerel SQLite veritabanında desteklenir.",
      );
    }
    await fs.copyFile(activeDb, targetPath);
  }
  await fs.chmod(targetPath, 0o600).catch(() => undefined);

  // En son 15 yedeği koru
  const entries = await fs.readdir(backupsDir);
  const dbFiles = entries.filter((f) =>
    /^lorn-[a-z0-9-]+-[0-9]{14}-[a-f0-9]{6}\.db$/.test(f),
  );
  if (dbFiles.length > 15) {
    const withMtime = await Promise.all(
      dbFiles.map(async (f) => ({
        full: path.join(backupsDir, f),
        mtimeMs: (await fs.stat(path.join(backupsDir, f))).mtimeMs,
      })),
    );
    withMtime.sort((a, b) => b.mtimeMs - a.mtimeMs);
    for (const old of withMtime.slice(15)) {
      await fs.unlink(old.full).catch(() => undefined);
    }
  }

  const stat = await fs.stat(targetPath);
  return {
    fileName,
    byteSize: stat.size,
    createdAt: stat.mtime.toISOString(),
  };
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

  const [branch, localCommit, remoteCommit, porcelain, logOut] =
    await Promise.all([
      safeGitQuery(["rev-parse", "--abbrev-ref", "HEAD"]),
      safeGitQuery(["rev-parse", "--short", "HEAD"]),
      safeGitQuery(["rev-parse", "--short", "origin/main"]),
      safeGitQuery(["status", "--porcelain"]),
      safeGitQuery(["log", "HEAD..origin/main", "--format=%h|%s", "-n", "12"]),
    ]);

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
    behindCount: incomingCommits.length,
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
    const dirty = await safeGitQuery(["status", "--porcelain"]);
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
    const args = [
      upgradeScript,
      ...(parsed.data.pullFromGithub ? ["--pull"] : []),
    ];
    await execFileAsync(process.execPath, args, {
      cwd: rootDir,
      timeout: 240_000,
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
