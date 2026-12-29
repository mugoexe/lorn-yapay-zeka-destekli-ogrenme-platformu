const fs = require("node:fs"),
  path = require("node:path");
const root = path.resolve(__dirname, "..");
const base = path.resolve(root, "../..");
const { resolveLornUserDataDir } = require("./runtime.cjs");
const data = resolveLornUserDataDir();
const cmd = process.argv[2];
if (cmd === "version" || cmd === "--version") console.log(require("../release.json").version);
else if (cmd === "rollback") {
  if (require("../release.json").format)
    throw Error("Önceki paketi sistemin paket yöneticisiyle kurun.");
  const previous = fs.realpathSync(path.join(base, "previous"));
  if (path.dirname(previous) !== path.join(base, "releases")) throw Error("Geçersiz sürüm.");
  const migrations = (dir) => fs.readdirSync(path.join(dir, "prisma/migrations")).sort().join("|");
  if (migrations(root) !== migrations(previous))
    throw Error("Şema farklı. Otomatik sürüm dönüşü durduruldu.");
  const swap = (to, from) => {
    const temp = path.join(base, "switch-" + process.pid);
    fs.symlinkSync(from, temp);
    fs.renameSync(temp, path.join(base, to));
  };
  swap("current", previous);
  swap("previous", root);
  console.log("Önceki paket sonraki açılışta etkinleşecek.");
} else if (cmd === "upgrade") {
  console.log("Yeni Linux paketini açıp sistemin paket yöneticisiyle güncelleyin.");
} else if (cmd === "first-admin") {
  if (fs.existsSync(path.join(data, "active-desktop.port")))
    throw Error("Önce uygulamayı kapatın.");
  const db = new (require("node:sqlite").DatabaseSync)(path.join(data, "lorn-v3.db"));
  try {
    const changed = db
      .prepare(
        "UPDATE User SET role='ADMIN' WHERE email=? AND NOT EXISTS (SELECT 1 FROM User WHERE role='ADMIN')",
      )
      .run(process.argv[3] || "");
    if (changed.changes !== 1) throw Error("Yönetici mevcut veya kayıtlı hesap bulunamadı.");
    console.log("İlk yerel yönetici belirlendi.");
  } finally {
    db.close();
  }
} else import("./lorn-app.mjs");
