const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const {
  clearServerState,
  killProcessTree,
  readServerState,
  waitForPortClosed,
  writeServerState,
} = require("../server-lifecycle");

async function processGone(pid) {
  const deadline = Date.now() + 5000;
  while (Date.now() < deadline) {
    try {
      process.kill(pid, 0);
    } catch {
      return true;
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  return false;
}

async function main() {
  const fixture = `
const { spawn } = require("node:child_process");
const child = spawn(process.execPath, ["-e", 'const http=require("http");const server=http.createServer((request,response)=>response.end("ok"));server.listen(0,"127.0.0.1",()=>console.log(JSON.stringify({port:server.address().port})));setInterval(()=>{},1000);'], { stdio: ["ignore","pipe","inherit"] });
child.stdout.once("data", (chunk) => {
  console.log(JSON.stringify({ pid: process.pid, child: child.pid, port: JSON.parse(chunk.toString()).port }));
});
setInterval(()=>{},1000);
`;
  const parent = spawn(process.execPath, ["-e", fixture], {
    detached: true,
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true,
  });
  const closed = once(parent, "close");
  let output = "";
  parent.stdout.setEncoding("utf8").on("data", (chunk) => {
    output += chunk;
  });
  try {
    const deadline = Date.now() + 10000;
    while (!output.includes("\n") && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    assert.ok(output.includes("\n"), "fixture did not start a listening child");
    const started = JSON.parse(output.split("\n")[0]);
    killProcessTree(started.pid);
    assert.ok(await processGone(started.pid), "wrapper process survived");
    assert.ok(await processGone(started.child), "Next-like child process survived");
    assert.ok(
      await waitForPortClosed(started.port, 5000),
      "listening port remained open",
    );
  } finally {
    parent.kill();
    await closed;
  }

  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), "signalweb-state-"));
  const stateFile = path.join(stateDir, "local-server.json");
  writeServerState(stateFile, { pid: process.pid, port: 43210, token: "state-test" });
  assert.equal(readServerState(stateFile).token, "state-test");
  clearServerState(stateFile);
  assert.equal(readServerState(stateFile), null);
  fs.rmdirSync(stateDir);
  console.log("Server lifecycle: process tree and state file cleanup passed.");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
