import fs from "node:fs";
import path from "node:path";
import tauri from "../desktop/tauri.cjs";

// Shared allowlist. Never ship personal databases, secrets or the development tree.
export function stagePayload(root, version, format) {
  function copy(from, to = from) {
    const dst = path.join(root, to);
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.cpSync(from, dst, {
      recursive: true,
      dereference: true,
      filter: (f) =>
        ![".git", ".cache", "__pycache__"].includes(path.basename(f)) &&
        !/^\.env($|\.)|\.db(-wal|-shm)?$/.test(path.basename(f)),
    });
  }
  const standalone = ".next/standalone";

  for (const f of ["server.js", "node_modules", "package.json"]) copy(standalone + "/" + f);
  for (const f of fs.readdirSync(standalone + "/.next"))
    if (f === "BUILD_ID" || f.endsWith(".json") || f === "server") copy(standalone + "/.next/" + f);
  copy(".next/static", standalone + "/.next/static");
  copy("public", standalone + "/public");
  for (const f of [
    "LICENSE",
    "package.json",
    "public",
    "desktop",
    "prisma/migrations",
    "prisma/schema.prisma",
    "scripts/narrate.py",
    "scripts/read-chart.py",
    "scripts/install-desktop.mjs",
  ])
    copy(f);
  const seen = new Set();
  function deps(name, base = process.cwd()) {
    let p = base;
    while (!fs.existsSync(path.join(p, "node_modules", name, "package.json"))) {
      if (p === process.cwd() || p === path.dirname(p)) throw Error("Eksik bağımlılık " + name);
      p = path.dirname(p);
    }
    const dir = path.join(p, "node_modules", name);
    if (seen.has(dir)) return;
    seen.add(dir);
    copy(dir, path.relative(process.cwd(), dir));
    for (const dep of Object.keys(
      JSON.parse(fs.readFileSync(dir + "/package.json")).dependencies ?? {},
    ))
      deps(dep, dir);
  }
  deps("prisma");
  const ext = process.platform === "win32" ? ".exe" : "";
  copy(process.execPath, "bin/node" + ext);
  copy(tauri.windowBinary(process.cwd()), "bin/lorn-desktop" + ext);
  fs.writeFileSync(
    root + "/release.json",
    JSON.stringify({
      version,
      platform: process.platform + "-" + process.arch,
      format,
      shell: "tauri",
      build: fs.readFileSync(".next/BUILD_ID", "utf8"),
    }),
  );
}
