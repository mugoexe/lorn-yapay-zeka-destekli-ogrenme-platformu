// Exercise WebGL inside the actual Tauri WebView, using a disposable profile.
import { createServer } from "node:http";
import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { randomUUID } from "node:crypto";
import tauri from "../desktop/tauri.cjs";

const root = resolve(process.argv[2] || ".");
const shell = tauri.tauriCommand(root);
const profile = mkdtempSync(join(tmpdir(), "lorn-gl-"));
const nonce = randomUUID();
const { promise, resolve: report, reject } = Promise.withResolvers();
const server = createServer((req, res) => {
  if (req.url === "/" + nonce) {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(`<!doctype html><title>LORN · Grafik testi</title><h2>LORN · WebGL testi</h2>
 <canvas width="400" height="200"></canvas><script>
 const canvas = document.querySelector('canvas');
 const gl = canvas.getContext("webgl2") || canvas.getContext("webgl");
 let result = {renderer:"unavailable",ok:false};
 if(gl){
 const info = gl.getExtension("WEBGL_debug_renderer_info");
 const renderer = gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
 gl.clearColor(0,1,0,1); gl.clear(gl.COLOR_BUFFER_BIT);
 const pixel=new Uint8Array(4);
 gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
 result={renderer,version:gl.getParameter(gl.VERSION),pixel:[...pixel],ok:pixel.join()==="0,255,0,255" && gl.getError()===0};
 }
 fetch("/result/${nonce}",{method:"POST",body:JSON.stringify(result)})
 </script>`);
  } else if (req.method === "POST" && req.url === "/result/" + nonce) {
    let body = "";
    req.on("data", (c) => {
      if (body.length < 4096) body += c;
    });
    req.on("end", () => {
      res.end();
      report(body);
    });
  } else {
    res.writeHead(404);
    res.end();
  }
});
server.listen(0, "127.0.0.1");
await once(server, "listening");
const proc = spawn(
  shell.file,
  [...shell.args, "http://127.0.0.1:" + server.address().port + "/" + nonce, profile],
  { stdio: ["pipe", "inherit", "inherit"] },
);
const closed = once(proc, "exit");
proc.once("error", reject);
proc.stdin.on("error", () => {});
const timer = setTimeout(() => reject(Error("WebGL yanıt vermedi")), 20000);
try {
  const details = JSON.parse(
    await Promise.race([
      promise,
      closed.then(() => {
        throw Error("Pencere erken kapandı");
      }),
    ]),
  );
  console.log("LORN_WEBGL", details);
  const gpu = spawnSync("nvidia-smi", [], { encoding: "utf8", timeout: 3000 });
  if (gpu.status === 0) {
    console.log("Tauri PID", proc.pid);
    console.log(
      gpu.stdout
        .split("\n")
        .filter((l) => /WebKit|lorn-desktop/.test(l))
        .join("\n"),
    );
  }
  if (
    process.env.LORN_REQUIRE_NVIDIA === "1" &&
    !gpu.stdout
      ?.split("\n")
      .some((line) => line.includes("lorn-desktop") && line.split(/\s+/).includes(String(proc.pid)))
  ) {
    throw Error("Pencerenin NVIDIA kullanımı doğrulanamadı");
  }
  if (!details.ok || /llvmpipe|swiftshader|softpipe/i.test(details.renderer))
    throw Error("Donanımlı WebGL testi başarısız");
} finally {
  clearTimeout(timer);
  if (proc.stdin.writable) proc.stdin.end("quit\n");
  const kill = setTimeout(() => proc.kill("SIGKILL"), 3500);
  await closed.catch(() => {});
  clearTimeout(kill);
  server.closeAllConnections();
  server.close();
  rmSync(profile, { recursive: true, force: true });
}
