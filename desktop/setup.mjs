import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import fs from "node:fs";
import path from "node:path";
import runtime from "./runtime.cjs";
import snapshots from "./snapshots.cjs";

export function readSetup(data) {
  try {
    const state = JSON.parse(fs.readFileSync(path.join(data, "desktop-setup.json"), "utf8"));
    if (state.schema === 1 && typeof state.ollama === "boolean") return state;
  } catch {
    // An interrupted first run can always be retried.
  }
  return null;
}

export function prepareProfile(root, data, ollama) {
  const file = path.join(data, "lorn-v3.db");
  if (fs.statSync(file, { throwIfNoEntry: false })?.size) {
    snapshots.backupDatabaseFile(file, path.join(data, "backups"), "pre-setup");
  }
  const { dbPath } = runtime.preparePersistentUserData(root, data);
  snapshots.validate(dbPath);
  const tmp = path.join(data, ".setup-" + randomUUID());
  fs.writeFileSync(tmp, JSON.stringify({ schema: 1, ollama }), { flag: "wx", mode: 0o600 });
  fs.renameSync(tmp, path.join(data, "desktop-setup.json"));
}

// This loopback endpoint exists only for the lifetime of the unprivileged wizard.
export async function setupServer({ html, existing, enabled, prepare, close }) {
  const token = "/" + randomUUID();
  let origin,
    complete = false,
    busy = false;
  const server = createServer(async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'",
    );
    const end = (status) => res.writeHead(status).end();
    if ("http://" + req.headers.host !== origin) return end(403);
    if (req.method === "GET" && req.url === token) {
      res.writeHead(200, { "Content-Type": "text/html;charset=utf-8" });
      return res.end(
        html.replace("{{existing}}", String(existing)).replace("{{enabled}}", String(enabled)),
      );
    }
    if (
      req.method !== "POST" ||
      req.headers.origin !== origin ||
      req.headers["x-lorn-setup"] !== "1"
    )
      return end(403);
    if (busy) return end(409);
    if (req.url === token + "/cancel" || (complete && req.url === token + "/launch")) {
      end(204);
      close(complete && req.url.endsWith("/launch"));
      return;
    }
    const enable = req.url === token + "/ollama";
    if (complete || (!enable && req.url !== token + "/local")) return end(400);
    busy = true;
    try {
      await prepare(enable);
      complete = true;
      end(204);
    } catch (error) {
      console.error("[LORN] Kurulum", error.message);
      end(500);
    } finally {
      busy = false;
    }
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  origin = "http://127.0.0.1:" + server.address().port;
  return {
    url: origin + token,
    stop: () => {
      server.close();
      server.closeAllConnections();
    },
  };
}

export async function showSetup(root, data, shell, enabled) {
  let launch = false,
    child;
  const wizard = await setupServer({
    html: fs.readFileSync(new URL("./setup.html", import.meta.url), "utf8"),
    existing: Boolean(fs.statSync(path.join(data, "lorn-v3.db"), { throwIfNoEntry: false })?.size),
    enabled,
    prepare: (ollama) => prepareProfile(root, data, ollama),
    close: (start) => {
      launch = start;
      if (child?.stdin.writable) child.stdin.end("quit\n");
    },
  });
  const profile = fs.mkdtempSync(path.join(data, ".setup-window-"));
  try {
    child = spawn(shell.file, [...shell.args, wizard.url, profile, "--setup"], {
      windowsHide: true,
      stdio: ["pipe", "inherit", "inherit"],
    });
    child.stdin.on("error", () => {});
    const [code] = await once(child, "exit");
    if (code !== 0) throw Error("Kurulum penceresi kapandı.");
    return launch;
  } finally {
    wizard.stop();
    fs.rmSync(profile, { force: true, recursive: true });
  }
}
