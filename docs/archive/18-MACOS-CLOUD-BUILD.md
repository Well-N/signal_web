# GitHub 发布与 macOS 安装

## 版本发布

1. 更新 `desktop/package.json` 和锁文件中的桌面版本，提交源码。
2. 为该提交推送同版本标签。例如桌面版本为 `0.1.20` 时，使用 `v0.1.20`。
3. GitHub Actions 校验标签，构建并验证 Windows x64、Apple Silicon 和 Intel Mac。通过后将安装文件附到该版本的 GitHub Release。

普通源码提交继续跑验证和试构建。用户从 Releases 下载安装文件，Git 源码快照独立由标签生成。 [工作流](../../.github/workflows/build-macos.yml)

## 安装到 Mac

在 [GitHub Releases](https://github.com/Well-N/signal_web/releases) 的 Assets 中，Apple 芯片选择 `arm64`，Intel 芯片选择 `x64`。DMG 和 ZIP 都包含对应架构的应用。

Mac 包采用临时签名。首次打开如遇 macOS 安全提示，可在系统设置中核对并允许。首次进入应用后填写自己的模型 API Key，密钥保存在系统钥匙串。

## 验证范围

工作流检查 Python 运行器、安装文件存在、应用能够启动并使本地设置接口响应。它不会调用需要用户凭据的 AI 或付费新闻 API。最终仍需在目标 Mac 上检查新闻抓取、AI 双语日报、PDF 导出与每日定时任务。任何来源失败应显示错误，不应切换数据源。
