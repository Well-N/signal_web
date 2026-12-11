const { app, BrowserWindow, dialog, ipcMain, session, shell } = require("electron");
const { spawn } = require("node:child_process");
const { randomBytes } = require("node:crypto");
const net = require("node:net");
const {
  existsSync,
  mkdirSync,
  readdirSync,
  copyFileSync,
  appendFileSync,
  writeFileSync,
} = require("node:fs");
const path = require("node:path");
const {
  clearServerState,
  killProcessTree,
  readServerState,
  waitForPortClosed,
  writeServerState,
} = require("./server-lifecycle");

app.setName("SignalWeb");

const isDev = !app.isPackaged;
const instanceToken = randomBytes(32).toString("hex");
let port;
let baseUrl;
const webDir = isDev
  ? path.resolve(__dirname, "..", "web")
  : path.join(process.resourcesPath, "web");

let packagedPipelineDir;

function serverStateFile() {
  return path.join(app.getPath("userData"), "local-server.json");
}

function startupLogPath() {
  return path.join(app.getPath("userData"), "startup.log");
}

function appendStartupLog(value) {
  appendFileSync(startupLogPath(), String(value));
}

function recordServer(child) {
  if (!Number.isInteger(child.pid)) return;
  try {
    writeServerState(serverStateFile(), {
      pid: child.pid,
      port,
      token: instanceToken,
      started_at: new Date().toISOString(),
    });
  } catch (error) {
    appendStartupLog(new Date().toISOString() + " 无法保存本地服务状态：" + error.message + "\n");
  }
}

function forgetServerState() {
  try {
    clearServerState(serverStateFile());
  } catch (error) {
    appendStartupLog(new Date().toISOString() + " 无法清理本地服务状态：" + error.message + "\n");
  }
}

async function reapStaleServer() {
  const file = serverStateFile();
  const state = readServerState(file);
  if (!state) {
    forgetServerState();
    return;
  }
  let ownsPort = false;
  try {
    const response = await fetch("http://127.0.0.1:" + state.port + "/api/health", {
      cache: "no-store",
      headers: { "x-signalweb-instance-token": state.token },
      signal: AbortSignal.timeout(1500),
    });
    ownsPort = response.status === 204;
  } catch {
    ownsPort = false;
  }
  if (!ownsPort) {
    forgetServerState();
    return;
  }
  killProcessTree(state.pid);
  if (!(await waitForPortClosed(state.port, 5000))) {
    throw new Error("上次启动的本地服务仍在监听端口 " + state.port + "，无法安全重启");
  }
  forgetServerState();
  appendStartupLog(new Date().toISOString() + " 回收残留本地服务：端口 " + state.port + "\n");
}

function stopServer() {
  const child = serverProcess;
  serverProcess = null;
  if (child && child.exitCode === null && child.signalCode === null) {
    killProcessTree(child.pid);
  }
  forgetServerState();
}

function copyDirectory(source, destination) {
  mkdirSync(destination, { recursive: true });
  for (const entry of readdirSync(source, { withFileTypes: true })) {
    const from = path.join(source, entry.name);
    const to = path.join(destination, entry.name);
    if (entry.isDirectory()) copyDirectory(from, to);
    else if (entry.isFile()) copyFileSync(from, to);
    else throw new Error("安装资源包含不支持的文件类型：" + from);
  }
}

function prepareInstalledData() {
  const source = path.join(process.resourcesPath, "pipeline");
  const destination = path.join(app.getPath("userData"), "pipeline");
  mkdirSync(path.join(destination, "data"), { recursive: true });
  for (const folder of ["src", "scripts", "profiles"]) {
    copyDirectory(path.join(source, folder), path.join(destination, folder));
  }
  const config = path.join(destination, "data", "config.json");
  if (!existsSync(config)) {
    copyFileSync(path.join(source, "data", "config.json"), config);
  }
  return destination;
}

let serverProcess = null;
let mainWindow = null;

function localPort() {
  const configured = process.env.SIGNALWEB_PORT;
  if (configured !== undefined) {
    const value = Number(configured);
    if (!Number.isInteger(value) || value < 1 || value > 65535) {
      throw new Error("SIGNALWEB_PORT 必须是 1 到 65535 的端口号");
    }
    return Promise.resolve(value);
  }
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      if (!address || typeof address === "string") {
        server.close();
        reject(new Error("无法分配本地服务端口"));
        return;
      }
      server.close((error) => error ? reject(error) : resolve(address.port));
    });
  });
}

function startupArgs() {
  return process.platform === "win32" && isDev ? [path.resolve(__dirname)] : [];
}

function startupOptions() {
  return {
    path: process.execPath,
    args: startupArgs(),
  };
}

function normalizeStartupArg(value) {
  const normalized = String(value).replace(/^"|"$/g, "");
  return process.platform === "win32" ? normalized.toLowerCase() : normalized;
}

function sameStartupArgs(actual, expected) {
  if (!Array.isArray(actual) || actual.length !== expected.length) return false;
  return actual.every(
    (value, index) => normalizeStartupArg(value) === normalizeStartupArg(expected[index]),
  );
}

async function nativeText(zh, en) {
  const browserSession = mainWindow?.webContents.session ?? session.defaultSession;
  const cookies = await browserSession.cookies.get({
    domain: "127.0.0.1",
    name: "signalweb-ui-language",
  });
  return cookies.some((cookie) => cookie.value === "en") ? en : zh;
}

ipcMain.handle("signalweb:select-folder", async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    title: await nativeText("选择日报保存位置", "Choose a folder for reports"),
    properties: ["openDirectory", "createDirectory"],
  });
  return result.canceled ? null : result.filePaths[0] || null;
});

function startupEnabled() {
  if (process.platform !== "win32" && process.platform !== "darwin") return false;
  if (process.platform === "darwin") {
    return Boolean(app.getLoginItemSettings().openAtLogin);
  }

  const expected = startupOptions();
  const settings = app.getLoginItemSettings(expected);
  if (process.platform === "win32" && Array.isArray(settings.launchItems)) {
    return settings.launchItems.some(
      (item) =>
        item.enabled &&
        normalizeStartupArg(item.path) === normalizeStartupArg(expected.path) &&
        sameStartupArgs(item.args, expected.args),
    );
  }
  return Boolean(settings.openAtLogin);
}

ipcMain.handle("signalweb:get-startup", () => startupEnabled());

ipcMain.handle("signalweb:set-startup", (_event, enabled) => {
  if (process.platform !== "win32" && process.platform !== "darwin") return false;
  if (process.platform === "win32") {
    const expected = startupOptions();
    const matches = app.getLoginItemSettings(expected).launchItems.filter(
      (item) =>
        normalizeStartupArg(item.path) === normalizeStartupArg(expected.path) &&
        sameStartupArgs(item.args, expected.args),
    );
    for (const item of matches) {
      app.setLoginItemSettings({ ...expected, name: item.name, openAtLogin: false });
    }
    if (enabled) {
      app.setLoginItemSettings({ ...expected, name: "SignalWeb", openAtLogin: true });
    }
  } else {
    app.setLoginItemSettings({ openAtLogin: Boolean(enabled), openAsHidden: false });
  }
  const result = startupEnabled();
  if (result !== Boolean(enabled)) throw new Error("开机自启动设置没有生效，请检查系统启动项。");
  return result;
});

async function isServerReady() {
  try {
    const response = await fetch(baseUrl + "/api/health", {
      cache: "no-store",
      headers: { "x-signalweb-instance-token": instanceToken },
      signal: AbortSignal.timeout(2000),
    });
    return response.status === 204;
  } catch {
    return false;
  }
}

async function waitForServer() {
  for (let attempt = 0; attempt < 120; attempt += 1) {
    if (await isServerReady()) return true;
    if (serverProcess && serverProcess.exitCode !== null) {
      throw new Error("本地 Web 服务已退出，请查看启动日志");
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  return false;
}

async function startServer() {
  port = await localPort();
  baseUrl = "http://127.0.0.1:" + port;
  let args;
  const env = {
    ...process.env,
    ELECTRON_RUN_AS_NODE: "1",
    SIGNALWEB_INSTANCE_TOKEN: instanceToken,
  };
  if (isDev) {
    const nextCli = path.join(webDir, "node_modules", "next", "dist", "bin", "next");
    if (!existsSync(nextCli)) {
      throw new Error("缺少 Next.js 运行文件，请先在 web 目录安装依赖。");
    }
    args = [nextCli, "dev", "--port", String(port), "--hostname", "127.0.0.1"];
  } else {
    packagedPipelineDir = prepareInstalledData();
    const mac = process.platform === "darwin";
    const python = mac
      ? path.join(process.resourcesPath, "python", "signalweb-runner", "signalweb-runner")
      : path.join(process.resourcesPath, "python", "python.exe");
    const serverEntry = path.join(webDir, "server.js");
    if (!existsSync(python) || !existsSync(serverEntry)) {
      throw new Error("安装文件不完整，请重新安装织讯。");
    }
    args = [serverEntry];
    Object.assign(env, {
      NODE_ENV: "production",
      HOSTNAME: "127.0.0.1",
      PORT: String(port),
      SIGNALWEB_PIPELINE_DIR: packagedPipelineDir,
      [mac ? "SIGNALWEB_RUNNER" : "SIGNALWEB_PYTHON"]: python,
      SIGNALWEB_DATA_DIR: path.join(packagedPipelineDir, "data", "export"),
      SIGNALWEB_DEMO: "0",
    });
  }
  serverProcess = spawn(process.execPath, args, {
    cwd: webDir,
    env,
    windowsHide: true,
    detached: true,
    stdio: ["ignore", "pipe", "pipe"],
  });
  serverProcess.stdout.on("data", appendStartupLog);
  serverProcess.stderr.on("data", appendStartupLog);
  serverProcess.on("error", (error) => appendStartupLog(String(error) + "\n"));
  recordServer(serverProcess);
  serverProcess.once("exit", (code, signal) => {
    appendStartupLog(
      new Date().toISOString() + " 本地服务退出：" + (code ?? signal) + "\n",
    );
    forgetServerState();
  });
  if (!(await waitForServer())) {
    stopServer();
    throw new Error("本地 Web 服务没有在 60 秒内启动");
  }
}

async function isConfigured() {
  try {
    const response = await fetch(baseUrl + "/api/setup", { cache: "no-store" });
    const payload = await response.json();
    return Boolean(payload.status && payload.status.settings);
  } catch {
    return false;
  }
}

async function createWindow() {
  const startPath =
    process.env.SIGNALWEB_START_PATH || ((await isConfigured()) ? "/" : "/setup");
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 980,
    minWidth: 960,
    minHeight: 700,
    backgroundColor: "#0b0d10",
    autoHideMenuBar: true,
    title: await nativeText("织讯 · SignalWeb", "SignalWeb"),
    webPreferences: {
      contextIsolation: true,
      sandbox: true,
      preload: path.join(__dirname, "preload.js"),
    },
  });
  const startupLog = path.join(app.getPath("userData"), "startup.log");
  mainWindow.webContents.on("did-fail-load", (_event, code, description, url, isMainFrame) => {
    if (isMainFrame) {
      appendFileSync(startupLog, `${new Date().toISOString()} 页面加载失败: ${code} ${description} ${url}\n`);
    }
  });
  await mainWindow.loadURL(baseUrl + startPath);
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: "deny" };
  });
  const screenshotPath = process.env.SIGNALWEB_SCREENSHOT_PATH;
  if (screenshotPath) {
    await mainWindow.webContents.executeJavaScript(`
      Promise.all([
        document.fonts.ready,
        new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
      ])
    `);
    await new Promise((resolve) => setTimeout(resolve, 750));
    const image = await mainWindow.webContents.capturePage();
    if (image.isEmpty()) throw new Error("应用窗口截图失败");
    mkdirSync(path.dirname(screenshotPath), { recursive: true });
    writeFileSync(screenshotPath, image.toPNG());
    const size = image.getSize();
    console.log(`Captured app screenshot: ${screenshotPath} (${size.width}x${size.height})`);
  }
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) app.quit();
app.on("second-instance", () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  }
});

app.whenReady().then(async () => {
  if (!gotLock) return;
  app.setAppUserModelId("com.signalweb.desktop");
  try {
    await reapStaleServer();
    await startServer();
    await createWindow();
  } catch (error) {
    dialog.showErrorBox(
      await nativeText("织讯启动失败", "SignalWeb could not start"),
      error instanceof Error ? error.message : String(error),
    );
    app.quit();
  }
});

app.on("activate", async () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    await createWindow();
  }
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

let shutdownStarted = false;
app.on("before-quit", () => {
  if (shutdownStarted) return;
  shutdownStarted = true;
  appendStartupLog(new Date().toISOString() + " 正在关闭本地服务\n");
  stopServer();
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => app.quit());
}

process.on("exit", () => {
  if (serverProcess && Number.isInteger(serverProcess.pid)) {
    killProcessTree(serverProcess.pid);
  }
});
