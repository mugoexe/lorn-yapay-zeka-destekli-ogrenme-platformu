import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { stagePayload } from "./desktop-payload.mjs";
process.chdir(fileURLToPath(new URL("..", import.meta.url)));
if (process.platform !== "linux" || process.arch !== "x64") throw Error("Linux x86_64 gerekli.");
const { version } = JSON.parse(fs.readFileSync("package.json"));
const stage = fs.mkdtempSync(path.join(os.tmpdir(), "lorn-release-"));
const root = path.join(stage, "app");
try {
  stagePayload(root, version);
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
