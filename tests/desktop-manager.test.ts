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
const { backupDatabaseFile, preparePersistentUserData } = require("../desktop/runtime.cjs");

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

  it("Her iki modda yalnızca ADMIN yönetebilir", async () => {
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
      expect(adminStatus.version).toBe("3.2.0");
      expect(adminStatus.isDesktopMode).toBe(false);

      // Masaüstü yönetimi de rol denetimi gerektirir.
      process.env.LORN_DESKTOP_MODE = "1";
      expect(canActorManageDesktop(student)).toBe(false);
      expect(canActorManageDesktop({ ...student, role: "INSTRUCTOR" })).toBe(false);
      await expect(getDesktopManagerStatus(student)).rejects.toMatchObject({ statusCode: 403 });
      await expect(createWorkspaceDatabaseBackup(student)).rejects.toMatchObject({
        statusCode: 403,
      });
      await expect(readBackupFileForDownload("anything", student)).rejects.toMatchObject({
        statusCode: 403,
      });

      const snap = await createWorkspaceDatabaseBackup(admin);
      expect(snap.fileName).toMatch(/^lorn-manual-\d{14}-[a-f0-9]{6}\.db$/);
      expect(snap.byteSize).toBeGreaterThan(0);

      const downloaded = await readBackupFileForDownload(snap.fileName, admin);
      expect(downloaded.buffer.byteLength).toBe(snap.byteSize);

      // Path traversal denemeleri reddedilir
      await expect(readBackupFileForDownload("../lorn-v3.db", admin)).rejects.toMatchObject({
        statusCode: 400,
      });
    } finally {
      fs.rmSync(tempDataDir, { recursive: true, force: true });
    }
  });

  it("desktop/runtime.cjs kalıcı dizin hazırlama ve 15 yedek rotasyon sınırını korur", () => {
    const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), "lorn-runtime-"));
    try {
      const dummyDb = path.join(tempRoot, "source.db");
      const backupsDir = path.join(tempRoot, "backups");
      fs.copyFileSync(process.env.DATABASE_URL!.slice(5), dummyDb);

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

describe("3.2 · Çevrimdışı kurtarma", () => {
  const snapshots = require("../desktop/snapshots.cjs");
  function fixture() {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "lorn-restore-"));
    const db = path.join(dir, "lorn-v3.db"),
      backups = path.join(dir, "backups");
    fs.copyFileSync(process.env.DATABASE_URL!.slice(5), db);
    return { dir, db, backups };
  }
  it("Açılışta doğrular, önceki veriyi de saklar ve ikinci kez çalışmaz", () => {
    const { dir, db, backups } = fixture();
    const { DatabaseSync } = require("node:sqlite");
    try {
      const add = (n: number) => {
        const c = new DatabaseSync(db);
        c.exec("PRAGMA user_version=" + n);
        c.close();
      };
      add(3);
      const file = path.basename(snapshots.backupDatabaseFile(db, backups, "manual"));
      add(9);
      snapshots.requestRestore(dir, file);
      expect(() => snapshots.requestRestore(dir, file)).toThrow();
      expect(snapshots.applyRestore(dir)).toBe(true);
      expect(snapshots.applyRestore(dir)).toBe(false);
      const read = (name: string) => {
        const c = new DatabaseSync(name);
        try {
          return c.prepare("pragma user_version").get().user_version;
        } finally {
          c.close();
        }
      };
      expect(read(db)).toBe(3);
      expect(
        read(
          path.join(
            backups,
            fs.readdirSync(backups).find((f) => f.includes("pre-restore"))!,
          ),
        ),
      ).toBe(9);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
  it("Bozuk, sonradan değişen veya farklı şemalı yedek canlı dosyaya dokunamaz", () => {
    const { dir, db, backups } = fixture();
    try {
      const target = snapshots.backupDatabaseFile(db, backups, "manual");
      const file = path.basename(target),
        before = fs.readFileSync(db);
      expect(() => snapshots.requestRestore(dir, "../" + file)).toThrow();
      snapshots.requestRestore(dir, file);
      fs.appendFileSync(target, "fark");
      expect(() => snapshots.applyRestore(dir)).toThrow();
      fs.writeFileSync(target, "bozuk");
      expect(() => snapshots.requestRestore(dir, file)).toThrow();
      fs.copyFileSync(db, target);
      const { DatabaseSync } = require("node:sqlite");
      const c = new DatabaseSync(target);
      c.exec("CREATE TABLE incompatible(id TEXT)");
      c.close();
      expect(() => snapshots.requestRestore(dir, file)).toThrow();
      expect(fs.readFileSync(db).equals(before)).toBe(true);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
