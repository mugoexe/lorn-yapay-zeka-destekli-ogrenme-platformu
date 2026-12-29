#!/usr/bin/env node
// Node owns the local server. Tauri owns the windows and the WebKit cookie store.
import { spawn } from "node:child_process";
import fs from "node:fs";
import { createHash } from "node:crypto";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";
import runtime from "./runtime.cjs";
import snapshots from "./snapshots.cjs";
import { warmSearch } from "./warmup.mjs";
import { readSetup, showSetup } from "./setup.mjs";
import tauri from "./tauri.cjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const packaged = fs.existsSync(path.join(root, "release.json"));
const data = runtime.resolveLornUserDataDir();
const profile = path.join(data, "tauri-profile");
const portFile = path.join(data, "active-desktop.port");
const key = createHash("sha256").update(data).digest("hex").slice(0, 32);
const socket =
  process.platform === "win32" ? "\\\\.\\pipe\\lorn-" + key : path.join(data, "window.sock");
const arg = process.argv.find((a) => a.startsWith("--route="));
const route = runtime.sanitizeInternalRoute(arg?.slice(8) || "/library");
let server,
  model,
  windowProcess,
  controller,
  port,
  stopping = false;
const pending = [];
const background = new AbortController();

async function forwardToWindow() {
  const client = net.createConnection(socket);
  try {
    await once(client, "connect");
    client.end(arg ? route : "focus");
    return true;
  } catch (e) {
    if (!["ENOENT", "ECONNREFUSED"].includes(e.code)) throw e;
    if (e.code === "ECONNREFUSED" && fs.lstatSync(socket, { throwIfNoEntry: false })?.isSocket())
      fs.unlinkSync(socket);
    return false;
  } finally {
    client.destroySoon();
  }
}
function send(command) {
  if (windowProcess?.stdin.writable) windowProcess.stdin.write(command + "\n");
  else if (!stopping && pending.length < 10) pending.push(command);
}
async function listen() {
  controller = net.createServer((client) => {
    client.setTimeout(2000, () => client.destroy());
    let text = "";
    client.on("error", () => client.destroy());
    client.on("data", (data) => {
      text += data;
      if (text.length > 1024) client.destroy();
    });
    client.on("end", () => {
      if (text && text.length <= 1024)
        send(text === "focus" ? text : runtime.sanitizeInternalRoute(text));
    });
  });
  controller.listen(socket);
  await once(controller, "listening");
  if (process.platform !== "win32") fs.chmodSync(socket, 0o600);
}
async function freePort(preferred) {
  const probe = net.createServer();
  probe.listen(preferred, "127.0.0.1");
  try {
    await once(probe, "listening");
  } catch (error) {
    if (preferred && error.code === "EADDRINUSE") return freePort(0);
    throw error;
  }
  const number = probe.address().port;
  await new Promise((resolve) => probe.close(resolve));
  return number;
}
async function healthy(number) {
  if (!Number.isInteger(number) || number < 1024 || number > 65535) return false;
  try {
    const res = await fetch("http://127.0.0.1:" + number + "/api/health", {
      signal: AbortSignal.timeout(650),
      redirect: "error",
    });
    const json = await res.json();
    return res.ok && json.service === "lorn-learning-platform" && json.database === "connected";
  } catch {
    return false;
  }
}
async function shutdown(code = 0) {
  if (stopping) return;
  stopping = true;
  background.abort();
  const active = [windowProcess, server, model].filter(
    (p) => p?.pid && p.exitCode === null && p.signalCode === null,
  );
  const wait = active.map((p) => once(p, "exit").catch(() => {}));
  for (const child of active) {
    if (child === windowProcess && child.stdin.writable) child.stdin.end("quit\n");
    else child.kill("SIGTERM");
  }
  const timer = setTimeout(() => {
    for (const child of active) if (child.exitCode === null) child.kill("SIGKILL");
  }, 4000);
  await Promise.allSettled(wait);
  clearTimeout(timer);
  if (port && fs.existsSync(portFile) && fs.readFileSync(portFile, "utf8") === String(port))
    fs.unlinkSync(portFile);
  if (controller?.listening) controller.close();
  process.exit(code);
}
function failed(err) {
  console.error("[LORN]", err.message);
  void shutdown(1);
}
async function main() {
  fs.mkdirSync(profile, { recursive: true, mode: 0o700 });
  if (await forwardToWindow()) return;
  await listen();
  for (const sig of ["SIGTERM", "SIGINT", "SIGHUP"]) process.on(sig, () => void shutdown());
  if (fs.existsSync(portFile) && (await healthy(Number(fs.readFileSync(portFile, "utf8")))))
    throw Error("Önce çalışan eski LORN sürümünü kapatın.");
  const shell = tauri.tauriCommand(root);
  if (packaged && JSON.parse(fs.readFileSync(path.join(root, "release.json"), "utf8")).format) {
    let state = readSetup(data);
    if (!state || process.argv.includes("--setup")) {
      const launch = await showSetup(root, data, shell, state?.ollama ?? true);
      if (!launch) return shutdown();
      state = readSetup(data);
    }
    process.env.LORN_NOTEBOOK_AI ??= state?.ollama ? "1" : "0";
  }
  snapshots.applyRestore(data);
  let persistent = runtime.preparePersistentUserData(root);
  port = await freePort(3300);
  const base = "http://127.0.0.1:" + port;
  if ((process.env.LORN_NOTEBOOK_AI ?? persistent.dotEnv.LORN_NOTEBOOK_AI) === "1") {
    try {
      const r = await fetch("http://127.0.0.1:11439/api/version", {
        signal: AbortSignal.timeout(1200),
        redirect: "error",
      });
      if (!r.ok) console.warn("[LORN] Ollama kullanılamıyor.");
    } catch {
      model = spawn("ollama", ["serve"], {
        windowsHide: true,
        stdio: "ignore",
        env: {
          ...process.env,
          OLLAMA_HOST: "127.0.0.1:11439",
          OLLAMA_NO_CLOUD: "1",
          OLLAMA_NUM_PARALLEL: "1",
          OLLAMA_MAX_LOADED_MODELS: "2",
        },
      });
      model.on("error", () => {
        console.warn("[LORN] Yerel model başlatılamadı.");
        model = null;
      });
    }
    // Do not delay the window or database readiness while Ollama is loading.
    const start = Date.now();
    void warmSearch(background.signal).then((ready) => {
      if (!stopping)
        console.log(
          "[LORN] Anlamsal arama",
          ready ? "hazır" : "ön yükleme yapılamadı",
          Date.now() - start,
          "ms",
        );
    });
  }
  async function startServer() {
    const { standaloneDir, serverEntry } = runtime.syncStandaloneAssets(root);
    const child = (server = spawn(process.execPath, [serverEntry], {
      windowsHide: true,
      cwd: standaloneDir,
      stdio: "inherit",
      env: {
        ...persistent.dotEnv,
        ...process.env,
        NODE_ENV: "production",
        LORN_DESKTOP_MODE: "1",
        LORN_PACKAGED: packaged ? "1" : "0",
        LORN_APP_ROOT: root,
        LORN_USER_DATA_DIR: data,
        LORN_STORAGE_ROOT: persistent.storageDir,
        HOSTNAME: "127.0.0.1",
        PORT: String(port),
        NEXT_PUBLIC_APP_URL: base,
        DATABASE_URL: "file:" + persistent.dbPath,
        AUTH_SECRET: persistent.authSecret,
        AI_PROVIDER: process.env.AI_PROVIDER || persistent.dotEnv.AI_PROVIDER || "local",
      },
    }));
    child.on("error", failed);
    child.once("exit", (code) => {
      if (stopping) return;
      if (code === 75 && !packaged) {
        try {
          persistent = runtime.preparePersistentUserData(root);
          void startServer().catch(failed);
        } catch (e) {
          failed(e);
        }
      } else failed(Error("Yerel sunucu durdu."));
    });
    for (let i = 0; i < (process.platform === "win32" ? 240 : 80); i++) {
      if (stopping || server !== child) return;
      if (await healthy(port)) {
        fs.writeFileSync(portFile, String(port), { mode: 0o600 });
        return;
      }
      await delay(150);
    }
    throw Error("Yerel sunucu zamanında hazır olmadı.");
  }
  await startServer();
  if (stopping) return;
  windowProcess = spawn(shell.file, [...shell.args, base + route, profile], {
    windowsHide: true,
    stdio: ["pipe", "inherit", "inherit"],
  });
  windowProcess.on("error", failed);
  windowProcess.stdin.on("error", (e) => {
    if (!stopping) failed(e);
  });
  windowProcess.once("exit", (code) => void shutdown(code ?? 1));
  pending.splice(0).forEach(send);
}
main().catch(failed);
