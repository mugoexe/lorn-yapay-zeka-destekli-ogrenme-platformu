const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { DatabaseSync } = require("node:sqlite");
const namePattern = /^lorn-[a-z0-9-]+-[0-9]{14}-[a-f0-9]{6}\.db$/;
function database(file, readOnly, fn) {
  const db = new DatabaseSync(file, { readOnly });
  try {
    db.exec("PRAGMA busy_timeout=5000");
    return fn(db);
  } finally {
    db.close();
  }
}
function validate(file, strict = false) {
  const s = fs.lstatSync(file);
  if (!s.isFile() || !s.size) throw Error("Yedek dosyası okunamadı.");
  return database(file, true, (db) => {
    if (
      db.prepare("PRAGMA integrity_check").get().integrity_check !== "ok" ||
      db.prepare("PRAGMA foreign_key_check").get()
    )
      throw Error("SQLite bütünlük denetimi başarısız.");
    if (strict) {
      db.prepare("SELECT id,role FROM User LIMIT 1").get();
      db.prepare("SELECT id,ownerId FROM NotePage LIMIT 1").get();
      db.prepare("SELECT id,pageId,content FROM NoteBlock LIMIT 1").get();
      db.prepare("SELECT id FROM Notebook LIMIT 1").get();
    }
    return db
      .prepare(
        "SELECT migration_name,checksum FROM _prisma_migrations WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL ORDER BY migration_name",
      )
      .all();
  });
}
function rotate(dir) {
  const files = fs
    .readdirSync(dir)
    .filter((f) => namePattern.test(f))
    .map((f) => path.join(dir, f))
    .sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs);
  for (const f of files.slice(15)) fs.unlinkSync(f);
}
function backupDatabaseFile(source, dir, tag = "auto") {
  if (!fs.existsSync(source)) return null;
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const stamp = new Date().toISOString().replace(/[-:T]/g, "").slice(0, 14);
  const dst = path.join(
    dir,
    "lorn-" +
      tag.toLowerCase().replace(/[^a-z0-9-]/g, "") +
      "-" +
      stamp +
      "-" +
      crypto.randomBytes(3).toString("hex") +
      ".db",
  );
  const tmp = dst + ".partial";
  try {
    database(source, true, (db) => db.prepare("VACUUM INTO ?").run(tmp));
    fs.chmodSync(tmp, 0o600);
    validate(tmp);
    fs.renameSync(tmp, dst);
  } finally {
    fs.rmSync(tmp, { force: true });
  }
  rotate(dir);
  return dst;
}
function validateBackup(dir, file, dbPath) {
  if (!namePattern.test(file) || path.basename(file) !== file) throw Error("Geçersiz yedek adı.");
  const source = path.join(dir, "backups", file);
  const sig = validate(source, true);
  if (!sig.length || JSON.stringify(sig) !== JSON.stringify(validate(dbPath, true)))
    throw Error("Yedek farklı bir şemaya ait.");
  const schema = (f) =>
    database(f, true, (db) =>
      db
        .prepare(
          "SELECT name,sql FROM sqlite_schema WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
        )
        .all(),
    );
  if (JSON.stringify(schema(source)) !== JSON.stringify(schema(dbPath)))
    throw Error("Tablolar uyuşmuyor.");
  return source;
}
function digest(source) {
  return crypto.createHash("sha256").update(fs.readFileSync(source)).digest("hex");
}
function requestRestore(dir, file) {
  const db = path.join(dir, "lorn-v3.db");
  const source = validateBackup(dir, file, db);
  const pending = path.join(dir, "restore.json");
  fs.writeFileSync(pending, JSON.stringify({ file, digest: digest(source) }), {
    mode: 0o600,
    flag: "wx",
  });
}
// Run only in the launcher before any server opens the database.
function applyRestore(dir) {
  const pending = path.join(dir, "restore.json");
  if (!fs.existsSync(pending)) return false;
  const db = path.join(dir, "lorn-v3.db"),
    tmp = db + ".restore-" + crypto.randomUUID();
  try {
    const { file, digest: expected } = JSON.parse(fs.readFileSync(pending, "utf8"));
    const source = validateBackup(dir, file, db);
    fs.copyFileSync(source, tmp, fs.constants.COPYFILE_EXCL);
    fs.chmodSync(tmp, 0o600);
    if (digest(tmp) !== expected) throw Error("Yedek doğrulanamadı.");
    validate(tmp, true);
    database(db, false, (c) => {
      const checkpoint = c.prepare("PRAGMA wal_checkpoint(TRUNCATE)").get();
      if (
        checkpoint.busy ||
        c.prepare("PRAGMA journal_mode=DELETE").get().journal_mode !== "delete"
      )
        throw Error("Veritabanı kullanımda.");
    });
    backupDatabaseFile(db, path.join(dir, "backups"), "pre-restore");
    fs.renameSync(pending, pending + ".accepted");
    fs.renameSync(tmp, db);
    fs.rmSync(pending + ".accepted", { force: true });
    return true;
  } catch (e) {
    if (fs.existsSync(pending)) fs.renameSync(pending, pending + ".rejected");
    throw e;
  } finally {
    fs.rmSync(tmp, { force: true });
  }
}
module.exports = { backupDatabaseFile, validate, requestRestore, applyRestore };
if (require.main === module) {
  const [, , cmd, dir, file] = process.argv;
  if (cmd === "queue") requestRestore(dir, file);
  else if (cmd === "upgrade")
    console.log(backupDatabaseFile(file, path.join(dir, "backups"), "pre-upgrade"));
  else if (cmd === "backup")
    console.log(backupDatabaseFile(file, path.join(dir, "backups"), "manual"));
  else throw Error("Geçersiz komut");
}
