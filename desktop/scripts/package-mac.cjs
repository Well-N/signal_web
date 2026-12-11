const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const desktop = path.resolve(__dirname, "..");
const root = path.resolve(desktop, "..");
const { freshDirectory, stageAppResources } = require("./stage-app.cjs");

function run(command, args, cwd = root, env = process.env) {
  const result = spawnSync(command, args, { cwd, env, stdio: "inherit" });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${command} failed (${result.status})`);
}

function main() {
  if (process.platform !== "darwin") throw new Error("The Mac package must be built on macOS");
  const arch = process.arch;
  if (!["arm64", "x64"].includes(arch)) throw new Error(`Unsupported Mac architecture: ${arch}`);
  const web = path.join(root, "web");
  run(process.execPath, [path.join(web, "node_modules", "next", "dist", "bin", "next"), "build"], web);
  const pipelineTarget = stageAppResources();
  const pythonTarget = freshDirectory("python");
  const python = process.env.SIGNALWEB_BUILD_PYTHON || "python3";
  run(python, ["-m", "PyInstaller", "--noconfirm", "--clean", "--onedir",
    "--name", "signalweb-runner", "--distpath", pythonTarget,
    "--workpath", path.join(desktop, ".build-cache", "pyinstaller"),
    "--specpath", path.join(desktop, ".build-cache"),
    "--paths", path.join(root, "pipeline"),
    "--collect-all", "jieba", "--collect-all", "reportlab", "--collect-all", "trafilatura",
    "--collect-submodules", "keyring.backends", "--collect-submodules", "src",
    path.join(pipelineTarget, "scripts", "signalweb_runner.py")]);
  const binary = path.join(pythonTarget, "signalweb-runner", "signalweb-runner");
  if (!fs.existsSync(binary)) throw new Error("Packaged Python runner is missing");
  const result = spawnSync(binary, ["status"], {
    cwd: pipelineTarget,
    env: { ...process.env, SIGNALWEB_PIPELINE_DIR: pipelineTarget },
    encoding: "utf8",
  });
  if (result.error || result.status !== 0) throw new Error("Packaged runner status check failed: " + (result.error || result.stderr));
  const status = JSON.parse(result.stdout);
  if (status.ok !== true) throw new Error("Packaged runner did not return OK");
  run(process.execPath, [path.join(desktop, "node_modules", "electron-builder", "cli.js"),
    "--mac", "dmg", "zip", arch === "arm64" ? "--arm64" : "--x64", "--publish", "never"], desktop);
}

try { main(); }
catch (error) { console.error(error.message); process.exitCode = 1; }
