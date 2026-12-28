// Exercise the packaged runtime against a disposable, empty profile before activation.
const path = require("node:path"),
  fs = require("node:fs"),
  net = require("node:net");
const { spawn, execFileSync } = require("node:child_process");
const { preparePersistentUserData, syncStandaloneAssets } = require("./runtime.cjs");
const root = path.resolve(__dirname, "..");
const dir = fs.mkdtempSync(path.join(require("node:os").tmpdir(), "lorn-check-"));
async function test() {
  let child;
  try {
    const { dbPath, authSecret, storageDir } = preparePersistentUserData(root, dir);
    const { standaloneDir, serverEntry } = syncStandaloneAssets(root);
    if (fs.existsSync(path.join(root, "release.json")))
      execFileSync(path.join(root, "browser/chrome"), ["--version"], { timeout: 7000 });
    const port = await new Promise((resolve, reject) => {
      const s = net.createServer();
      s.on("error", reject);
      s.listen(0, "127.0.0.1", () => {
        const p = s.address().port;
        s.close(() => resolve(p));
      });
    });
    const url = "http://127.0.0.1:" + port;
    child = spawn(process.execPath, [serverEntry], {
      cwd: standaloneDir,
      env: {
        ...process.env,
        LORN_USER_DATA_DIR: dir,
        LORN_STORAGE_ROOT: storageDir,
        LORN_APP_ROOT: root,
        LORN_DESKTOP_MODE: "1",
        LORN_PACKAGED: "1",
        DATABASE_URL: "file:" + dbPath,
        AUTH_SECRET: authSecret,
        AI_PROVIDER: "local",
        NODE_ENV: "production",
        HOSTNAME: "127.0.0.1",
        PORT: String(port),
        NEXT_PUBLIC_APP_URL: url,
      },
      stdio: ["ignore", "ignore", "inherit"],
    });
    for (let i = 0; i < 50; i++) {
      if (child.exitCode !== null) break;
      await new Promise((r) => setTimeout(r, 200));
      const status = await fetch(url + "/api/health", { signal: AbortSignal.timeout(1500) })
        .then((res) => res.json())
        .catch(() => null);
      if (
        status?.database === "connected" &&
        (await fetch(url + "/login", { signal: AbortSignal.timeout(6000) })).ok
      )
        return;
    }
    throw Error("Paket başlatılamadı");
  } finally {
    if (child && child.exitCode === null) {
      const exited = new Promise((resolve) => child.once("exit", resolve));
      child.kill();
      await exited;
    }
    fs.rmSync(dir, { recursive: true, force: true });
  }
}
test().catch((err) => {
  console.error(err.message);
  process.exitCode = 1;
});
