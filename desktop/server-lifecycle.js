const { spawnSync } = require("node:child_process");
const { readFileSync, rmSync, writeFileSync } = require("node:fs");
const net = require("node:net");

function killProcessTree(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return;
  if (process.platform === "win32") {
    spawnSync("taskkill", ["/PID", String(pid), "/T", "/F"], {
      windowsHide: true,
      stdio: "ignore",
      timeout: 5000,
    });
    return;
  }
  try {
    process.kill(-pid, "SIGKILL");
  } catch {
    try {
      process.kill(pid, "SIGKILL");
    } catch {
      // The process already exited.
    }
  }
}

function waitForExit(child, timeoutMs) {
  if (child.exitCode !== null || child.signalCode !== null) {
    return Promise.resolve(true);
  }
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      child.off("exit", exited);
      resolve(false);
    }, timeoutMs);
    function exited() {
      clearTimeout(timer);
      resolve(true);
    }
    child.once("exit", exited);
  });
}

function portIsOpen(port) {
  return new Promise((resolve) => {
    const socket = net.connect({ host: "127.0.0.1", port });
    const finish = (open) => {
      socket.destroy();
      resolve(open);
    };
    socket.setTimeout(500);
    socket.once("connect", () => finish(true));
    socket.once("error", () => finish(false));
    socket.once("timeout", () => finish(false));
  });
}

async function waitForPortClosed(port, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (!(await portIsOpen(port))) return true;
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
  return !(await portIsOpen(port));
}

function readServerState(file) {
  let parsed;
  try {
    parsed = JSON.parse(readFileSync(file, "utf8"));
  } catch {
    return null;
  }
  if (
    typeof parsed !== "object" ||
    parsed === null ||
    !Number.isInteger(parsed.pid) ||
    parsed.pid <= 0 ||
    !Number.isInteger(parsed.port) ||
    parsed.port <= 0 ||
    typeof parsed.token !== "string" ||
    !parsed.token
  ) {
    return null;
  }
  return parsed;
}

function writeServerState(file, state) {
  writeFileSync(file, JSON.stringify(state), {
    encoding: "utf8",
    mode: 0o600,
  });
}

function clearServerState(file) {
  rmSync(file, { force: true });
}

module.exports = {
  clearServerState,
  killProcessTree,
  readServerState,
  waitForExit,
  waitForPortClosed,
  writeServerState,
};
