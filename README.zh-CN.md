# 织讯 · SignalWeb

[English](README.md) · **简体中文**

**每天打开一张简报，读懂美股、A 股和全球大事。**

织讯把你订阅的新闻整理成一份日报。重复报道聚成同一件事，AI 挑出当天值得关注的变化，每条故事都能回到原文。想快速扫一眼，就看简报；想知道哪些事件在反复出现，就打开网络或词云。

**[下载桌面版](https://github.com/Well-N/signal_web/releases/latest)** · [查看全部版本](https://github.com/Well-N/signal_web/releases) · [反馈问题](https://github.com/Well-N/signal_web/issues)

![织讯简报首页，展示当天的重点新闻](docs/images/homepage.webp)

以下三张截图均取自 2026 年 12 月 11 日的同一次真实抓取。

## 在织讯里可以做什么

| 入口 | 你会看到 |
| --- | --- |
| **简报** | 蓝白首页按板块呈现当天要闻，点击故事查看摘要、背景和原文。 |
| **市场** | 美股、A 股、世界大事，每条市场要闻附一句 AI 简评和红色「利好」或绿色「利空」。 |
| **网络** | 本次完成 AI 评分的全部新闻都可进入关系图谱，沿共享标签追踪同一主题的多条线索。 |
| **词云** | 从当天新闻提取关键词，用字号突出关注度最高的主题。 |
| **设置** | 管理 RSS、搜索关键词和板块开关，配置每日运行、飞书或企业微信推送、PDF 导出和历史保留天数。 |

模型密钥保存在系统凭据库，配置和历史日报保存在本机。AI 分析使用你配置的模型服务。市场方向标签是 AI 对新闻可能影响的判断。

### 信息网络

![信息网络，展示 133 个已分析事件及其共享标签关系](docs/images/network.webp)

### 词云

![词云，展示当天新闻提取的 3169 个词](docs/images/wordcloud.webp)

## 三步生成第一份日报

1. 在 [GitHub Releases](https://github.com/Well-N/signal_web/releases) 的 **Assets** 中选择系统对应的安装包。
   - **Windows x64** 选择 `SignalWeb-Setup-<版本>-x64.exe`，运行安装向导。
   - **macOS** 选择 `SignalWeb-<版本>-mac-arm64.dmg`（Apple 芯片）或 `SignalWeb-<版本>-mac-x64.dmg`（Intel）。Mac 包采用临时签名。 [桌面安装说明](docs/desktop-release.md#安装)
2. 打开「设置」，先选择界面语言（英文或简体中文）和报告语言（英文、简体中文或双语），再填写模型接口、模型名和 API Key，测试连接并保存。
3. 首次运行完成后，打开「简报」。需要调整板块时，在「抓取来源」修改开关，再点「立即运行一次」。

安装包已包含本地服务和运行环境。报告语言也适用于 PDF 和日报推送。开启每日运行和推送后，织讯会按设置生成日报。关闭某个板块后，下次运行跳过该板块专属来源，飞书日报也会省略该板块。

## 新闻从哪里来

| 板块 | 预置来源 |
| --- | --- |
| 美股 | Google News 美股搜索、Yahoo Finance 标普 500、美联储货币政策、SEC 新闻稿 |
| A 股 | Google News A 股搜索、中新网财经、国家统计局最新发布 |
| 世界大事 | Google News 世界大事搜索、BBC World、Al Jazeera |

搜索源和 RSS 订阅都可在「设置 → 抓取来源」查看。启用状态和搜索词以本机保存的配置为准。 [预置来源配置](pipeline/data/config.desktop.json) · [新闻源与 AI 分析](docs/sources-and-ai.md)

## 从源码运行

需要 Node.js 24、Python 3.13 和 [uv](https://docs.astral.sh/uv/)。在仓库根目录执行：

```powershell
npm ci --prefix web
npm ci --prefix desktop
uv sync --locked --project pipeline
node desktop/node_modules/electron/cli.js desktop
```

Electron 会启动本机 Web 服务。只开发网页时运行 `npm run dev --prefix web`，并打开 [localhost:3000](http://localhost:3000)。在 PowerShell 设置 `$env:SIGNALWEB_DEMO = '1'` 可显式预览带「示例数据」标记的界面。

| 目录 | 职责 |
| --- | --- |
| [`desktop/`](desktop/) | Electron 窗口、本地服务生命周期、桌面打包 |
| [`web/`](web/) | Next.js 界面、本地 API、Python 运行器调用 |
| [`pipeline/`](pipeline/) | 新闻采集、去重、AI 分析、导出和投递 |
| [`android/`](android/) | 独立 Android 测试端 |
| [`docs/`](docs/README.md) | 当前架构、新闻源、构建与发布说明 |

[当前架构](docs/architecture.md) · [桌面构建与发布](docs/desktop-release.md) · [Android 构建](docs/android-build.md)

## 开源致谢

采集与分析底座来自 [Horizon](https://github.com/Thysrael/Horizon)，日报编辑结构参考 [DailyDawn](https://github.com/TangSY/dailydawn)。市场来源分类和关键词设计参考 [TrendRadar 金融研究看板](https://github.com/UltimateWilliamWu/TrendRadar) 与 [xnews](https://github.com/underloam/xnews)。上游授权与使用记录见 [第三方声明](THIRD_PARTY_NOTICES.md)。
