import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import tauri from "../desktop/tauri.cjs";
process.chdir(fileURLToPath(new URL("..", import.meta.url)));
if (process.platform !== "linux" || process.arch !== "x64") throw Error("Linux x86_64 gerekli.");
const { version } = JSON.parse(fs.readFileSync("package.json"));
const stage = fs.mkdtempSync(path.join(os.tmpdir(), "lorn-release-"));
const root = path.join(stage, "app");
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
try {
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
  copy(process.execPath, "bin/node");
  copy(tauri.windowBinary(process.cwd()), "bin/lorn-desktop");
  fs.writeFileSync(
    root + "/release.json",
    JSON.stringify({
      version,
      platform: "linux-x64",
      shell: "tauri",
      build: fs.readFileSync(".next/BUILD_ID", "utf8"),
    }),
  );
  if (process.argv.includes("--native")) {
    const { buildNative } = await import("./native-packages.mjs");
    const sums = [];
    for (const format of ["deb", "rpm"]) sums.push(await buildNative(stage, root, version, format));
    fs.writeFileSync(path.resolve("dist", "v" + version, "SHA256SUMS"), sums.join("\n") + "\n");
    console.log(sums.join("\n"));
  } else {
    const dest = path.resolve("dist/LORN-" + version + "-linux-x64.run");
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    const header = fs.readFileSync("scripts/installer-header.sh", "utf8");
    fs.writeFileSync(dest + ".partial", header, { mode: 0o755 });
    const fd = fs.openSync(dest + ".partial", "a");
    try {
      execFileSync(
        "bash",
        ["-euc", "find app -type f -print0 | LC_ALL=C sort -z | xargs -0 sha256sum > SHA256SUMS"],
        { cwd: stage },
      );
      execFileSync("tar", ["-I", "zstd -T2 -3", "-cf", "-", "SHA256SUMS", "app"], {
        cwd: stage,
        stdio: ["ignore", fd, "inherit"],
      });
    } finally {
      fs.closeSync(fd);
    }
    fs.renameSync(dest + ".partial", dest);
    fs.chmodSync(dest, 0o755);
    console.log(dest);
  }
} finally {
  fs.rmSync(stage, { recursive: true, force: true });
}
