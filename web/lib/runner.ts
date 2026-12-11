import "server-only";

import { spawn } from "node:child_process";
import path from "node:path";
import { pipelineDir } from "./pipeline-paths";

type RunnerCommand = "status" | "configure" | "delivery" | "publish" | "test";
type RunnerPayload = Record<string, unknown> & { ok: boolean };

function invocation(root: string, command: RunnerCommand | "run") {
  const packaged = process.env.SIGNALWEB_RUNNER;
  if (packaged) return { executable: packaged, args: [command] };

  const windows = process.platform === "win32";
  const python = process.env.SIGNALWEB_PYTHON ||
    path.join(root, ".venv", windows ? "Scripts" : "bin", windows ? "python.exe" : "python");
  const executable = windows && command === "run"
    ? python.replace(/python\.exe$/i, "pythonw.exe")
    : python;
  return { executable, args: [path.join(root, "scripts", "signalweb_runner.py"), command] };
}

function processOptions(cwd: string) {
  return {
    cwd,
    env: { ...process.env, PYTHONUTF8: "1", PYTHONIOENCODING: "utf-8" },
    windowsHide: true,
  };
}

function parseOutput(stdout: string, command: RunnerCommand): RunnerPayload {
  let payload: unknown;
  try {
    payload = JSON.parse(stdout);
  } catch {
    throw new Error(`运行器未返回有效的 JSON（${command}）`);
  }
  if (typeof payload !== "object" || payload === null || !("ok" in payload) || typeof payload.ok !== "boolean") {
    throw new Error(`运行器响应格式错误（${command}）`);
  }
  return payload as RunnerPayload;
}

export function runRunner(
  command: RunnerCommand,
  input?: Record<string, unknown>,
  timeoutMs?: number,
) {
  const root = pipelineDir();
  const { executable, args } = invocation(root, command);
  return new Promise<{ code: number; payload: RunnerPayload; stderr: string }>((resolve, reject) => {
    const child = spawn(/*turbopackIgnore: true*/ executable, args, processOptions(root));
    let stdout = "";
    let stderr = "";
    const timer = timeoutMs === undefined ? undefined : setTimeout(() => {
      reject(new Error(`运行器响应超时（${command}）`));
      child.kill();
    }, timeoutMs);

    child.stdout.setEncoding("utf8").on("data", (chunk: string) => { stdout += chunk; });
    child.stderr.setEncoding("utf8").on("data", (chunk: string) => { stderr += chunk; });
    child.once("error", (error) => {
      clearTimeout(timer);
      reject(new Error(`无法启动运行器（${command}）：${error.message}`));
    });
    child.stdin.once("error", (error) => {
      clearTimeout(timer);
      reject(new Error(`无法向运行器写入请求（${command}）：${error.message}`));
    });
    child.once("close", (code, signal) => {
      clearTimeout(timer);
      if (code === null) {
        reject(new Error(`运行器进程意外中止（${command}，${signal}）`));
        return;
      }
      try {
        resolve({ code, payload: parseOutput(stdout, command), stderr: stderr.slice(0, 500) });
      } catch (error) {
        reject(error);
      }
    });
    child.stdin.end(input === undefined ? undefined : JSON.stringify(input), "utf8");
  });
}

export function launchDailyRun(): Promise<void> {
  const root = pipelineDir();
  const { executable, args } = invocation(root, "run");
  return new Promise((resolve, reject) => {
    const child = spawn(/*turbopackIgnore: true*/ executable, args, {
      ...processOptions(root),
      detached: true,
      stdio: "ignore",
    });
    child.once("spawn", () => {
      child.unref();
      resolve();
    });
    child.once("error", (error) => {
      reject(new Error(`无法启动日报运行器：${error.message}`));
    });
  });
}
