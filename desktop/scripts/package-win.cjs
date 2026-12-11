const path = require("node:path");
const { spawnSync } = require("node:child_process");

const desktop = path.resolve(__dirname, "..");
const root = path.resolve(desktop, "..");
const { stageAppResources } = require("./stage-app.cjs");

function run(command, args, cwd) {
  const result = spawnSync(command, args, { cwd, stdio: "inherit", windowsHide: true });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${command} failed (${result.status})`);
}

try {
  if (process.platform !== "win32" || process.arch !== "x64") {
    throw new Error("This build requires Windows x64");
  }
  const web = path.join(root, "web");
  run(process.execPath, [path.join(web, "node_modules", "next", "dist", "bin", "next"), "build"], web);
  stageAppResources();
  const python = path.join(root, "pipeline", ".venv", "Scripts", "python.exe");
  run(python, [path.join(__dirname, "prepare-python.py")], root);
  // Only explicit resources are included: no local settings, credentials, cached news or demo fixtures.
  run(process.execPath, [path.join(desktop, "node_modules", "electron-builder", "cli.js"), "--win", "nsis", "--x64", "--publish", "never"], desktop);
  run(process.execPath, [path.join(__dirname, "smoke-package.cjs")], desktop);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
