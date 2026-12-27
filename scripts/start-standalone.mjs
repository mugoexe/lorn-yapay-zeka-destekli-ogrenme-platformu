import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(scriptDir, "..");
const standaloneDir = path.join(rootDir, ".next", "standalone");
const standaloneServer = path.join(standaloneDir, "server.js");

if (!fs.existsSync(standaloneServer)) {
  console.error("[LORN] Standalone üretim derlemesi bulunamadı. Önce 'npm run build' çalıştırın.");
  process.exit(1);
}

// Statik varlıkları ve public dizinini standalone içine senkronize et
const srcStatic = path.join(rootDir, ".next", "static");
const destStatic = path.join(standaloneDir, ".next", "static");
if (fs.existsSync(srcStatic)) {
  fs.mkdirSync(path.dirname(destStatic), { recursive: true });
  fs.cpSync(srcStatic, destStatic, { recursive: true });
}

const srcPublic = path.join(rootDir, "public");
const destPublic = path.join(standaloneDir, "public");
if (fs.existsSync(srcPublic)) {
  fs.cpSync(srcPublic, destPublic, { recursive: true });
}

// .env değişkenlerini yükle ve göreli SQLite yolunu mutlak yola çevir
const envVars = { ...process.env };
const envPath = path.join(rootDir, ".env");
if (fs.existsSync(envPath)) {
  const raw = fs.readFileSync(envPath, "utf8");
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed
      .slice(eq + 1)
      .trim()
      .replace(/^"(.*)"$/, "$1");
    if (envVars[key] === undefined) {
      envVars[key] = val;
    }
  }
}

if (envVars.DATABASE_URL?.startsWith("file:./")) {
  const relDb = envVars.DATABASE_URL.slice("file:./".length);
  envVars.DATABASE_URL = `file:${path.join(rootDir, "prisma", relDb)}`;
}

// CLI bayraklarından (-p / -H) port ve host okuma desteği
let cliHost = "0.0.0.0";
const args = process.argv.slice(2);
for (let i = 0; i < args.length; i += 1) {
  if ((args[i] === "-p" || args[i] === "--port") && args[i + 1]) {
    envVars.PORT = args[i + 1];
    i += 1;
  } else if ((args[i] === "-H" || args[i] === "--hostname") && args[i + 1]) {
    cliHost = args[i + 1];
    i += 1;
  }
}

envVars.LORN_STORAGE_ROOT ??= path.join(rootDir, "storage");
envVars.LORN_APP_ROOT = rootDir;
envVars.NODE_ENV = "production";
envVars.PORT = envVars.PORT ?? "3000";
envVars.HOSTNAME = cliHost;

let models;
if (envVars.LORN_NOTEBOOK_AI === "1") {
  try {
    await fetch("http://127.0.0.1:11439/api/version", { signal: AbortSignal.timeout(1200) });
  } catch {
    models = spawn("ollama", ["serve"], {
      env: {
        ...process.env,
        OLLAMA_HOST: "127.0.0.1:11439",
        OLLAMA_NO_CLOUD: "1",
        OLLAMA_NUM_PARALLEL: "1",
        OLLAMA_MAX_LOADED_MODELS: "2",
      },
      stdio: "ignore",
    });
    models.on("error", () =>
      console.warn("Ollama başlatılamadı. Kaynak alıntısı modu kullanılacak."),
    );
  }
}
const child = spawn(process.execPath, [standaloneServer], {
  cwd: standaloneDir,
  env: envVars,
  stdio: "inherit",
});

for (const sig of ["SIGINT", "SIGTERM"]) {
  process.on(sig, () => {
    child.kill(sig);
  });
}

child.on("exit", (code) => {
  models?.kill("SIGTERM");
  process.exit(code ?? 0);
});
