import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { download, BinaryType } = require("@prisma/fetch-engine");
const { enginesVersion } = require("@prisma/engines-version");

const desktop = `[Desktop Entry]
Type=Application
Name=LORN 3.4
Comment=Study notes, flashcards and source notebooks
Comment[tr]=Ders notları, bilgi kartları ve kaynak defterleri
Exec=/usr/bin/lorn
Icon=com.lorn.desktop
Terminal=false
Categories=Education;
StartupWMClass=lorn-desktop
Actions=Setup;Notebooks;

[Desktop Action Setup]
Name=Setup wizard
Name[tr]=Kurulum sihirbazı
Exec=/usr/bin/lorn --setup

[Desktop Action Notebooks]
Name=Source notebooks
Name[tr]=Kaynak defterleri
Exec=/usr/bin/lorn --route=/notebooks
`;

function write(file, content, mode = 0o644) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content, { mode });
}
const run = (file, args) => execFileSync(file, args, { stdio: "inherit" });

async function engines(app, target, dir) {
  fs.mkdirSync(dir, { recursive: true });
  const binaries = await download({
    version: enginesVersion,
    binaryTargets: [target],
    binaries: { [BinaryType.QueryEngineLibrary]: dir, [BinaryType.SchemaEngineBinary]: dir },
  });
  const query = binaries[BinaryType.QueryEngineLibrary][target];
  const schema = binaries[BinaryType.SchemaEngineBinary][target];
  const cli = app + "/node_modules/@prisma/engines";
  const client = app + "/.next/standalone/node_modules/.prisma/client";
  // Do not ship the host distribution's engines in the other distribution.
  for (const folder of [cli, client, app + "/node_modules/prisma"]) {
    for (const f of fs.readdirSync(folder))
      if (/^(libquery_engine-.*\.so\.node|schema-engine-.*)$/.test(f))
        fs.unlinkSync(path.join(folder, f));
  }
  fs.copyFileSync(schema, path.join(cli, path.basename(schema)));
  const lib = path.join(client, path.basename(query));
  fs.copyFileSync(query, lib);
  for (const folder of [cli, app + "/node_modules/prisma"])
    fs.linkSync(lib, path.join(folder, path.basename(query)));
}

export async function buildNative(stage, root, version, format) {
  if (!["rpm", "deb"].includes(format)) throw Error("Expected rpm or deb");
  const base = stage + "/" + format;
  const app = base + "/opt/lorn";
  fs.cpSync(root, app, { recursive: true });
  const release = JSON.parse(fs.readFileSync(root + "/release.json"));
  fs.writeFileSync(app + "/release.json", JSON.stringify({ ...release, format }));
  await engines(
    app,
    format === "deb" ? "debian-openssl-3.0.x" : "rhel-openssl-3.0.x",
    stage + "/engines",
  );
  write(
    base + "/usr/bin/lorn",
    '#!/bin/sh\nexec /opt/lorn/bin/node /opt/lorn/desktop/start.cjs "$@"\n',
    0o755,
  );
  const entry = base + "/usr/share/applications/com.lorn.desktop.desktop";
  write(entry, desktop);
  run("desktop-file-validate", [entry]);
  write(
    base + "/usr/share/icons/hicolor/scalable/apps/com.lorn.desktop.svg",
    fs.readFileSync("public/icons/lorn-icon.svg"),
  );
  run("chmod", ["-R", "u=rwX,go=rX", base]);
  const output = path.resolve("dist", "v" + version);
  fs.mkdirSync(output, { recursive: true });
  const filename =
    format === "deb" ? `lorn_${version}-2_amd64.deb` : `lorn-${version}-2.x86_64.rpm`;
  const file = path.join(output, filename);
  const url = "https://github.com/mugoexe/lorn-yapay-zeka-destekli-ogrenme-platformu";
  if (format === "deb") {
    const kb = parseInt(execFileSync("du", ["-sk", base], { encoding: "utf8" }), 10);
    write(
      base + "/DEBIAN/control",
      `Package: lorn
Version: ${version}-2
Section: education
Priority: optional
Architecture: amd64
Maintainer: LORN <mugoexe@users.noreply.github.com>
Installed-Size: ${kb}
Homepage: ${url}
Depends: libc6 (>= 2.34), libgtk-3-0t64, libwebkit2gtk-4.1-0, libssl3t64, openssl, libstdc++6
Description: LORN learning platform and source notebooks
 Study with local notes, flashcards and PDF sources. Includes a Turkish
 graphical setup wizard and optional integration with local Ollama models.
`,
    );
    run("dpkg-deb", ["--root-owner-group", "-Zzstd", "-z6", "--build", base, file + ".partial"]);
  } else {
    const spec = stage + "/lorn.spec";
    write(
      spec,
      `%global debug_package %{nil}
%global __os_install_post %{nil}
Name: lorn
Version: ${version}
Release: 2
Summary: LORN learning platform and source notebooks
License: MIT
URL: ${url}
BuildArch: x86_64
AutoReqProv: no
Requires: glibc >= 2.34, gtk3, webkit2gtk4.1, openssl-libs, openssl, libstdc++
%description
Study with local notes, flashcards and PDF sources. Includes a Turkish
graphical setup wizard and optional integration with local Ollama models.

%install
mkdir -p "%{buildroot}"
cp -a "${base}/." "%{buildroot}/"

%files
%defattr(-,root,root,-)
/opt/lorn
/usr/bin/lorn
/usr/share/applications/com.lorn.desktop.desktop
/usr/share/icons/hicolor/scalable/apps/com.lorn.desktop.svg
`,
    );
    run("rpmbuild", [
      "-bb",
      "--define",
      "_topdir " + stage + "/rpmwork",
      "--define",
      "_binary_payload w6.zstdio",
      "--define",
      "_build_id_links none",
      spec,
    ]);
    fs.copyFileSync(stage + "/rpmwork/RPMS/x86_64/" + filename, file + ".partial");
  }
  fs.renameSync(file + ".partial", file);
  const hash = createHash("sha256");
  for await (const chunk of fs.createReadStream(file)) hash.update(chunk);
  return hash.digest("hex") + "  " + filename;
}
