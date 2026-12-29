// Preloaded only by test-installer.mjs in an isolated runner profile.
// Observe the actual webviews without adding a test control API to LORN.
const cp = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
if (path.basename(process.argv[1] || "") === "start.cjs") {
  delete process.env.NODE_OPTIONS;
  const spawn = cp.spawn;
  cp.spawn = function (program, args, options) {
    if (!["LORN", "lorn-desktop.exe", "lorn-desktop"].includes(path.basename(program)))
      return spawn(program, args, options);
    const child = spawn(program, args, { ...options, stdio: ["pipe", "pipe", "inherit"] });
    const stop = setInterval(() => {
      if (fs.existsSync(path.join(process.env.LORN_USER_DATA_DIR, "stop"))) {
        clearInterval(stop);
        if (child.stdin.writable) child.stdin.end("quit\n");
      }
    }, 200);
    child.once("exit", () => clearInterval(stop));
    let text = "";
    child.stdout.on("data", (chunk) => {
      text += chunk;
      if (text.includes("LORN_WINDOW_READY")) {
        const file = args.includes("--setup") ? "wizard" : "main";
        fs.writeFileSync(path.join(process.env.LORN_USER_DATA_DIR, file), args[0]);
        text = "";
      }
    });
    return child;
  };
  require("node:module").syncBuiltinESMExports();
}
