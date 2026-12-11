const fs = require("node:fs");
const path = require("node:path");

const desktop = path.resolve(__dirname, "..");
const root = path.resolve(desktop, "..");
const staging = path.join(desktop, "staging");

function freshDirectory(name) {
  const target = path.resolve(staging, name);
  if (path.dirname(target) !== staging || !["web", "pipeline", "python"].includes(name)) {
    throw new Error("Refusing to reset an unexpected staging directory");
  }
  fs.mkdirSync(staging, { recursive: true });
  if (fs.realpathSync(staging) !== staging) {
    throw new Error("Staging directory must not be a link");
  }
  const entry = fs.lstatSync(target, { throwIfNoEntry: false });
  if (entry) {
    if (!entry.isDirectory() || entry.isSymbolicLink() || fs.realpathSync(target) !== target) {
      throw new Error("Staging directory must not be a link");
    }
    fs.rmSync(target, { recursive: true });
  }
  fs.mkdirSync(target, { recursive: true });
  return target;
}

function stageAppResources() {
  const web = path.join(root, "web");
  const webTarget = freshDirectory("web");
  fs.cpSync(path.join(web, ".next", "standalone"), webTarget, {
    recursive: true,
    filter: (file) => !file.split(path.sep).includes("fixtures") && !path.basename(file).startsWith(".env"),
  });
  fs.cpSync(path.join(web, ".next", "static"), path.join(webTarget, ".next", "static"), { recursive: true });
  fs.cpSync(path.join(web, "public"), path.join(webTarget, "public"), { recursive: true });

  const pipelineTarget = freshDirectory("pipeline");
  for (const folder of ["src", "profiles"]) {
    fs.cpSync(path.join(root, "pipeline", folder), path.join(pipelineTarget, folder), {
      recursive: true,
      filter: (file) => !file.split(path.sep).includes("__pycache__") && !file.endsWith(".pyc"),
    });
  }
  fs.mkdirSync(path.join(pipelineTarget, "scripts"));
  fs.copyFileSync(path.join(root, "pipeline", "scripts", "signalweb_runner.py"),
    path.join(pipelineTarget, "scripts", "signalweb_runner.py"));
  fs.mkdirSync(path.join(pipelineTarget, "data"));
  fs.copyFileSync(path.join(root, "pipeline", "data", "config.desktop.json"),
    path.join(pipelineTarget, "data", "config.json"));
  for (const name of ["LICENSE", "pyproject.toml", "README.md"]) {
    fs.copyFileSync(path.join(root, "pipeline", name), path.join(pipelineTarget, name));
  }
  fs.copyFileSync(path.join(root, "THIRD_PARTY_NOTICES.md"),
    path.join(pipelineTarget, "THIRD_PARTY_NOTICES.md"));
  return pipelineTarget;
}

module.exports = { freshDirectory, stageAppResources };
