const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

function windowBinary(root) {
  if (fs.existsSync(path.join(root, "release.json"))) return path.join(root, "bin", "lorn-desktop");
  const target = process.env.CARGO_TARGET_DIR || path.join(root, "src-tauri", "target");
  return path.resolve(target, "release", "lorn-desktop");
}

// Load the system WebKitGTK so security fixes follow OS package updates.
function tauriCommand(root) {
  const bin = windowBinary(root);
  if (!fs.existsSync(bin))
    throw Error("Tauri penceresi bulunamadı. Önce npm run desktop:build çalıştırın.");
  const expected =
    "LORN Tauri " + JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8")).version;
  const probe = (file, args) => {
    const p = spawnSync(file, [...args, "--version"], { encoding: "utf8", timeout: 7000 });
    return p.status === 0 && p.stdout.trim() === expected;
  };
  if (probe(bin, [])) return { file: bin, args: [] };
  throw Error(
    "LORN Tauri başlatılamadı. WebKitGTK 4.1 ve GTK 3 kurulumunu kontrol edin. Fedora paketleri: webkit2gtk4.1 gtk3",
  );
}

module.exports = { tauriCommand, windowBinary };
