#!/usr/bin/env node
// ============================================================================
// LORN V3 — Linux / Fedora KDE Masaüstü Uygulama Kurucusu
// Kullanım:
//   npm run desktop:install   -> KDE/GNOME uygulama menüsüne ve ~/.local/bin/lorn olarak kurar
//   npm run desktop:uninstall -> Masaüstü kısayollarını kaldırır (kullanıcı verilerine dokunmaz)
// ============================================================================

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { preparePersistentUserData } = require("../desktop/runtime.cjs");

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(scriptDir, "..");
const isUninstall = process.argv.includes("--uninstall");

const home = os.homedir();
const xdgData = process.env.XDG_DATA_HOME || path.join(home, ".local", "share");
const appsDir = path.join(xdgData, "applications");
const iconDir = path.join(xdgData, "icons", "hicolor", "scalable", "apps");
const binDir = path.join(home, ".local", "bin");

const desktopFilePath = path.join(appsDir, "lorn.desktop");
// Wayland resolves the GTK app ID to a desktop entry. Keep the original
// launcher for pinned shortcuts and hide the secondary entry in menus.
const gtkEntry = path.join(appsDir, "com.lorn.desktop.desktop");
const iconDestPath = path.join(iconDir, "lorn.svg");
const binWrapperPath = path.join(binDir, "lorn");

if (isUninstall) {
  for (const p of [desktopFilePath, gtkEntry, iconDestPath, binWrapperPath]) {
    if (fs.existsSync(p)) fs.unlinkSync(p);
  }
  spawnSync("update-desktop-database", [appsDir], { stdio: "ignore" });
  console.log("[LORN] Masaüstü kısayolları kaldırıldı (~/.local/share/LORN verileriniz korundu).");
  process.exit(0);
}

// 1. Kalıcı veri dizinini (~/.local/share/LORN) hazırla ve mevcut verileri taşı
const packaged = process.argv.includes("--packaged");
require("../desktop/tauri.cjs").tauriCommand(rootDir);
const persistent = packaged
  ? { userDataDir: path.join(xdgData, "LORN") }
  : preparePersistentUserData(rootDir);
const active = packaged ? path.join(xdgData, "LORN-app", "current") : rootDir;

// 2. İkonu kur
fs.mkdirSync(iconDir, { recursive: true });
const srcIcon = path.join(rootDir, "public", "icons", "lorn-icon.svg");
if (fs.existsSync(srcIcon)) {
  fs.copyFileSync(srcIcon, iconDestPath);
}

// 3. ~/.local/bin/lorn komut başlatıcısını yaz
fs.mkdirSync(binDir, { recursive: true });
const launcherScript = path.join(active, "desktop", "lorn-app.mjs");
const upgradeScript = path.join(rootDir, "scripts", "upgrade-desktop.mjs");
const nodeBin = packaged ? path.join(active, "bin/node") : process.execPath;

const quote = (arg) => "'" + arg.replaceAll("'", "'\\''") + "'";
const wrapperContent = `#!/usr/bin/env bash
set -euo pipefail
${packaged ? "exec " + quote(nodeBin) + " " + quote(path.join(active, "desktop", "start.cjs")) + ' "$@"' : 'if [[ "${1:-}" == "upgrade" ]]; then shift; exec ' + quote(nodeBin) + " " + quote(upgradeScript) + ' "$@"; fi\nexec ' + quote(nodeBin) + " " + quote(launcherScript) + ' "$@"'}
`;
const tmp = binWrapperPath + ".new-" + process.pid;
fs.writeFileSync(tmp, wrapperContent, { mode: 0o755, flag: "wx" });
fs.renameSync(tmp, binWrapperPath);

// 4. KDE Plasma / FreeDesktop uyumlu .desktop uygulama kaydını oluştur
fs.mkdirSync(appsDir, { recursive: true });
const desktopEntry = `[Desktop Entry]
Version=1.0
Type=Application
Name=LORN
GenericName=Yapay Zekâ Destekli Öğrenme ve Not Platformu
Comment=Kaynak atıflı PDF/RAG stüdyosu, Notion tarzı yerel blok notları ve SM-2 aralıklı tekrar uygulaması
Exec="${binWrapperPath}"
Icon=${iconDestPath}
Terminal=false
StartupNotify=true
StartupWMClass=lorn-desktop
Categories=Education;
Keywords=lorn;not;notion;pdf;quizlet;flashcard;rag;ders;
Actions=Notes;Notebooks;Settings;

[Desktop Action Notes]
Name=Notlarımı Aç
Exec="${binWrapperPath}" --route=/notes

[Desktop Action Notebooks]
Name=Kaynak Defterlerim
Exec="${binWrapperPath}" --route=/notebooks

[Desktop Action Settings]
Name=Sürüm ve Güncelleme Merkezi
Exec="${binWrapperPath}" --route=/settings


`;

fs.writeFileSync(desktopFilePath, desktopEntry, { mode: 0o755 });
fs.writeFileSync(gtkEntry, desktopEntry.replace("[Desktop Entry]", "[Desktop Entry]\nNoDisplay=true"));
spawnSync("update-desktop-database", [appsDir], { stdio: "ignore" });

console.log(`[LORN] ✅ LORN masaüstü uygulaması bilgisayarınıza kuruldu!
- Uygulama Menüsü : ${desktopFilePath}
- Komut Başlatıcı : ${binWrapperPath}
- Kalıcı Veriler  : ${persistent.userDataDir}
`);
