import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { stagePayload } from "./desktop-payload.mjs";

process.chdir(fileURLToPath(new URL("..", import.meta.url)));
const windows = process.platform === "win32";
if (!["win32-x64", "darwin-arm64", "darwin-x64"].includes(process.platform + "-" + process.arch))
  throw Error("Windows x64 veya macOS arm64/x64 gerekli.");
const { version } = JSON.parse(fs.readFileSync("package.json"));
const output = path.resolve("dist", "v" + version);
fs.mkdirSync(output, { recursive: true });
const run = (cmd, args) => execFileSync(cmd, args, { stdio: "inherit" });
const stage = fs.mkdtempSync(path.join(os.tmpdir(), "lorn-"));
const name =
  "LORN-" + version + (windows ? "-windows-x64-setup.exe" : "-macos-" + process.arch + ".pkg");
const target = path.join(output, name);

function buildWindows() {
  const root = path.join(stage, "app");
  stagePayload(root, version, "exe");
  const compiler = path.join(process.env["ProgramFiles(x86)"], "Inno Setup 6", "ISCC.exe");
  run(fs.existsSync(compiler) ? compiler : "ISCC.exe", [
    "/Qp",
    "/DVersion=" + version,
    "/DPayload=" + root,
    "/DOutput=" + stage,
    "scripts/windows.iss",
  ]);
}

function buildMac() {
  const tree = path.join(stage, "payload");
  const contents = path.join(tree, "LORN.app", "Contents");
  const resources = path.join(contents, "Resources");
  const root = path.join(resources, "app");
  const executable = path.join(contents, "MacOS", "LORN");
  fs.mkdirSync(path.dirname(executable), { recursive: true });
  stagePayload(root, version, "pkg");
  fs.renameSync(path.join(root, "bin", "lorn-desktop"), executable);
  const icons = path.join(stage, "LORN.iconset");
  fs.mkdirSync(icons);
  for (const size of [16, 32, 128, 256, 512]) {
    for (const scale of [1, 2]) {
      const px = String(size * scale);
      const icon = "icon_" + size + "x" + size + (scale === 2 ? "@2x" : "") + ".png";
      run("sips", ["-z", px, px, "src-tauri/icons/icon.png", "--out", path.join(icons, icon)]);
    }
  }
  run("iconutil", ["-c", "icns", icons, "-o", path.join(resources, "LORN.icns")]);
  const info = {
    CFBundleIdentifier: "com.lorn.desktop",
    CFBundleName: "LORN",
    CFBundleDisplayName: "LORN",
    CFBundleExecutable: "LORN",
    CFBundleIconFile: "LORN.icns",
    CFBundlePackageType: "APPL",
    CFBundleVersion: version,
    CFBundleShortVersionString: version,
    LSMinimumSystemVersion: "13.0",
    LSApplicationCategoryType: "public.app-category.education",
  };
  const plist = path.join(contents, "Info.plist");
  fs.writeFileSync(
    plist,
    JSON.stringify({
      ...info,
      NSHighResolutionCapable: true,
      NSAppTransportSecurity: { NSAllowsLocalNetworking: true },
    }),
  );
  run("plutil", ["-convert", "xml1", plist]);
  // Local ad-hoc signature for executable integrity. No Developer ID or notarization.
  run("codesign", ["--force", "--sign", "-", path.dirname(contents)]);
  run("codesign", ["--verify", "--strict", path.dirname(contents)]);
  const component = path.join(stage, "components.plist");
  fs.writeFileSync(
    component,
    JSON.stringify([
      {
        BundleIsRelocatable: false,
        BundleIsVersionChecked: true,
        BundleHasStrictIdentifier: true,
        BundleOverwriteAction: "upgrade",
        RootRelativeBundlePath: "LORN.app",
      },
    ]),
  );
  run("plutil", ["-convert", "xml1", component]);
  run("pkgbuild", [
    "--root",
    tree,
    "--install-location",
    "/Applications",
    "--component-plist",
    component,
    "--identifier",
    "com.lorn.desktop",
    "--version",
    version,
    "--filter",
    "[.]DS_Store$",
    path.join(stage, name),
  ]);
}
try {
  if (windows) buildWindows();
  else buildMac();
  fs.copyFileSync(path.join(stage, name), target);
  const hash = createHash("sha256");
  for await (const chunk of fs.createReadStream(target)) hash.update(chunk);
  console.log(hash.digest("hex") + "  " + name);
} finally {
  fs.rmSync(stage, { recursive: true, force: true });
}
