# Windows 安装包

## 用户安装流程

1. 从 [GitHub Releases](https://github.com/Well-N/signal_web/releases) 的 Assets 下载并运行 `SignalWeb-Setup-<版本>-x64.exe`。
2. 阅读欢迎页，选择仅为自己安装或为所有用户安装。
3. 通过安装位置页面填写目录或点击浏览选择目录。
4. 勾选或取消“创建桌面快捷方式”。
5. 安装完毕后，可勾选启动 SignalWeb。
6. 首次启动进入设置页，填写自己的模型服务与 API Key。

安装包包含 Electron、网页服务、Python 和采集依赖。应用不要求用户预先配置开发环境。桌面快捷方式和开机启动是独立选项；安装不会自动开启开机启动。

## 文件位置

- 程序：用户在安装向导选择的位置。
- 配置：`%APPDATA%/SignalWeb/settings.json`。
- 后端与新闻数据：`%APPDATA%/SignalWeb/pipeline/`。
- 启动日志：`%APPDATA%/SignalWeb/startup.log`。
- API Key：Windows 凭据管理器。
- PDF：设置页中用户选择的日报保存目录。

首次启动从安装资源初始化后端代码和公开配置。已有用户配置和生成的新闻不会被覆盖。安装包不包含开发者的凭据、历史新闻或演示新闻。

## 构建

在 Windows x64 上安装 Node.js 24 和标准 CPython 3.13 后，在仓库根目录执行：

```powershell
npm ci --prefix web
npm ci --prefix desktop
py -3.13 -m venv pipeline/.venv
node desktop/scripts/package-win.cjs
```

脚本构建网页、整理运行资源、对照校验和准备 Python 嵌入式环境，然后生成 NSIS 安装包并运行安装资源冒烟测试。

需要已安装 `web` 的依赖，以及 `pipeline/.venv/Scripts/python.exe` 构建环境。终端用户不需要这些工具。

构建暂存于 `desktop/staging/`，安装包输出到 `desktop/dist/`。两处均由 Git 忽略。安装向导配置见 [desktop/package.json](../../desktop/package.json) 和 [installer.nsh](../../desktop/build/installer.nsh)。版本标签驱动 [GitHub 发布流程](18-MACOS-CLOUD-BUILD.md#版本发布)。

## 手动验收

- 欢迎页和按钮显示简体中文。
- 可在安装位置页面选择含空格和中文的目录。
- 勾选和取消桌面快捷方式选项后均可进入安装步骤。
- 只在隔离测试环境完成安装，检查对应快捷方式是否创建。
- 在没有系统 Python、Node.js 的环境中启动，确认能打开设置页和测试模型连接。
- 验证日报生成、PDF 导出和升级后的用户数据保留。

## 本次验证结果

Windows x64 安装包构建成功。已检查简体中文安装向导中的欢迎、安装范围、目录选择和快捷方式页面，确认支持输入中文和空格路径，快捷方式选项可以取消。测试预览在实际安装前取消。

`npm run test:package` 已通过：使用打包后的 Electron/Node 和 Python，在移除系统开发工具路径的环境中检查设置页及静态资源、设置状态、信息源配置和抓取事件接口，并使用包含中文和空格的隔离用户目录。实时模型连接和完整采集需要用户自己的 API 配置。

## 0.1.1 修复

补齐中文词云使用的 `jieba==0.42.1` 核心依赖及锁文件。运行环境准备阶段检查采集主程序完整导入链、Profile 加载、中文分词和词云生成；安装包生成后自动运行独立环境检查，避免开发机已经安装的模块掩盖安装包缺依赖的问题。

## 0.1.2 更新

更新默认模型和切换服务商的行为，适配 GPT-6/Kimi 请求参数。型号与官方来源见 [核对清单](17-MODEL-DEFAULTS.md)。
