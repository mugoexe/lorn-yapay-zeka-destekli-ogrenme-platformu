import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { afterEach, describe, expect, it } from "vitest";
import { registerUser } from "@/features/auth/service";
import {
  canActorManageDesktop,
  createWorkspaceDatabaseBackup,
  getDesktopManagerStatus,
  readBackupFileForDownload,
} from "@/features/desktop/service";

const require = createRequire(import.meta.url);
const {
  backupDatabaseFile,
  preparePersistentUserData,
} = require("../desktop/runtime.cjs");

async function makeActor(role: "STUDENT" | "ADMIN") {
  const user = await registerUser({
    name: `Desktop ${role}`,
    email: `${crypto.randomUUID()}@lorn.test`,
    password: "Password123!",
    role: "STUDENT",
  });
  return { ...user, role };
}

describe("Masaüstü Kalıcı Veri Çekirdeği, Atomik Yedekleme ve Yetki Sınırları", () => {
  const origDesktopMode = process.env.LORN_DESKTOP_MODE;
  const origUserDataDir = process.env.LORN_USER_DATA_DIR;

  afterEach(() => {
    if (origDesktopMode === undefined) delete process.env.LORN_DESKTOP_MODE;
    else process.env.LORN_DESKTOP_MODE = origDesktopMode;

    if (origUserDataDir === undefined) delete process.env.LORN_USER_DATA_DIR;
    else process.env.LORN_USER_DATA_DIR = origUserDataDir;
  });

  it("Sunucu modunda normal STUDENT hesabını reddeder (403); masaüstü modunda veya ADMIN hesabında izin verir", async () => {
    delete process.env.LORN_DESKTOP_MODE;
    const student = await makeActor("STUDENT");
    const admin = await makeActor("ADMIN");

    expect(canActorManageDesktop(student)).toBe(false);
    expect(canActorManageDesktop(admin)).toBe(true);

    await expect(getDesktopManagerStatus(student)).rejects.toMatchObject({
      statusCode: 403,
    });
    await expect(createWorkspaceDatabaseBackup(student)).rejects.toMatchObject({
      statusCode: 403,
    });

    const tempDataDir = fs.mkdtempSync(path.join(os.tmpdir(), "lorn-desk-test-"));
    try {
      process.env.LORN_USER_DATA_DIR = tempDataDir;
      const adminStatus = await getDesktopManagerStatus(admin);
      expect(adminStatus.version).toBe("3.1.0");
      expect(adminStatus.isDesktopMode).toBe(false);

      // LORN_DESKTOP_MODE=1 iken yerel kullanıcı kendi masaüstü uygulamasını yönetebilir
      process.env.LORN_DESKTOP_MODE = "1";
      expect(canActorManageDesktop(student)).toBe(true);

      const snap = await createWorkspaceDatabaseBackup(student);
      expect(snap.fileName).toMatch(/^lorn-manual-\d{14}-[a-f0-9]{6}\.db$/);
      expect(snap.byteSize).toBeGreaterThan(0);

      const downloaded = await readBackupFileForDownload(snap.fileName, student);
      expect(downloaded.buffer.byteLength).toBe(snap.byteSize);

      // Path traversal denemeleri reddedilir
      await expect(
        readBackupFileForDownload("../lorn-v3.db", student),
      ).rejects.toMatchObject({ statusCode: 400 });
    } finally {
      fs.rmSync(tempDataDir, { recursive: true, force: true });
    }
  });

  it("desktop/runtime.cjs kalıcı dizin hazırlama ve 15 yedek rotasyon sınırını korur", () => {
    const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), "lorn-runtime-"));
    try {
      const dummyDb = path.join(tempRoot, "source.db");
      const backupsDir = path.join(tempRoot, "backups");
      fs.writeFileSync(dummyDb, "sqlite-dummy-bytes");

      for (let i = 0; i < 18; i += 1) {
        backupDatabaseFile(dummyDb, backupsDir, "rot");
      }

      const kept = fs.readdirSync(backupsDir).filter((f) => f.endsWith(".db"));
      expect(kept.length).toBe(15);

      const persistentDir = path.join(tempRoot, "userdata");
      const prepared = preparePersistentUserData(process.cwd(), persistentDir);
      expect(fs.existsSync(prepared.dbPath)).toBe(true);
      expect(fs.existsSync(path.join(prepared.storageDir, "note-media"))).toBe(true);
      expect(prepared.authSecret.length).toBeGreaterThanOrEqual(32);
    } finally {
      fs.rmSync(tempRoot, { recursive: true, force: true });
    }
  });
});
