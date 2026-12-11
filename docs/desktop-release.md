# 桌面构建与发布

## 安装

从 [GitHub Releases](https://github.com/Well-N/signal_web/releases) 的 **Assets** 下载对应版本：

- **Windows x64** 使用 `SignalWeb-Setup-<版本>-x64.exe`。安装向导可选择安装目录和桌面快捷方式。
- **macOS** 在 Apple 芯片上使用 `mac-arm64`，在 Intel 芯片上使用 `mac-x64`。DMG 和 ZIP 包含相同架构的应用。当前构建使用临时签名，首次打开如遇系统安全提示，可在系统设置中核对并允许。

安装包内含网页服务、Python 运行环境和采集依赖。首次启动后在设置页填写模型服务和自己的 API Key。

## 用户数据

| 平台 | 用户数据目录 | 密钥存储 |
| --- | --- | --- |
| Windows | `%APPDATA%/SignalWeb/` | Windows 凭据管理器 |
| macOS | `~/Library/Application Support/SignalWeb/` | macOS 钥匙串 |

用户数据目录内的 `settings.json` 保存应用设置，`pipeline/` 保存来源配置及生成的新闻，`startup.log` 记录桌面启动过程。PDF 写入设置页选定的目录。升级继续使用原用户数据目录。

## Windows 本地构建

在 Windows x64 上准备 Node.js 24 和标准 CPython 3.13，从仓库根目录运行：

```powershell
npm ci --prefix web
npm ci --prefix desktop
py -3.13 -m venv pipeline/.venv
node desktop/scripts/package-win.cjs
```

构建脚本准备 standalone 网页和嵌入式 Python，验证 Python 下载校验和，生成 NSIS 安装包并执行冒烟测试。暂存资源在 `desktop/staging/`，安装包在 `desktop/dist/`。两处均由 Git 忽略。 [构建配置](../desktop/package.json) · [安装向导](../desktop/build/installer.nsh)

macOS 构建在对应架构的 macOS 主机执行，使用 Python 3.13 和 PyInstaller。依赖安装与构建命令见 [发布工作流](../.github/workflows/build-macos.yml) 和 [macOS 打包入口](../desktop/scripts/package-mac.cjs)。

## 发布流程

1. 在 `desktop/package.json` 和锁文件中更新桌面版本并提交。
2. 为该提交推送对应的 `v<版本>` 标签。工作流校验标签与包版本一致。
3. GitHub Actions 构建 Windows x64 与两种架构的 Mac 安装包，通过验证后发布到该标签的 Release。安装文件列在 **Assets**，源码快照由标签生成。

自动验证覆盖 Python、网页和打包后的本地服务。真实抓取、模型连接、日报投递和系统定时任务需使用自己的配置验收。 [发布工作流](../.github/workflows/build-macos.yml)
