# 当前架构

Windows 和 macOS 共用 Electron 桌面壳、Next.js 界面及 Python Horizon 采集管线。Android 使用原生实现，构建时读取同一份公开的来源配置和 Profile。 [Android 构建](android-build.md)

```mermaid
flowchart LR
    Desktop[Electron 桌面壳] --> Web[本机 Next.js]
    Web --> Runner[Python 运行器]
    Schedule[系统每日任务] --> Runner
    Runner --> Pipeline[Horizon 采集与分析]
    Pipeline --> Exports[日报与词云 JSON]
    Exports --> Web
    Runner --> Delivery[PDF 与消息投递]
```

| 职责 | 代码入口 |
| --- | --- |
| 窗口、本机服务、系统对话框与登录启动 | [desktop/main.js](../desktop/main.js)、[进程生命周期](../desktop/server-lifecycle.js) |
| 设置、运行和来源管理 | [本地 API](../web/app/api/)、[运行器调用](../web/lib/runner.ts)、[路径配置](../web/lib/pipeline-paths.ts) |
| 配置、凭据、定时任务、PDF 与推送 | [signalweb_runner.py](../pipeline/scripts/signalweb_runner.py) |
| 新闻采集、AI 分析和导出 | [orchestrator.py](../pipeline/src/orchestrator.py)、[json_export.py](../pipeline/src/export/json_export.py) |

## 数据流与文件

- 设置页的「立即运行一次」和系统计划任务调用同一个 Python 运行器。同一管线目录的并发运行通过文件锁控制。
- `pipeline/data/export/latest.json` 保存最新日报。`stories`、`edges` 和 `sections` 供简报和市场页读取。`analyzed_stories` 和 `analyzed_edges` 供网络页查看已评分的新闻。未入选日报的条目可能只有原始内容和评分。
- `pipeline/data/export/wordcloud.json` 保存词云。`pipeline/data/state/crawl-events.jsonl` 记录采集进度与事件。
- 安装版将配置和日报写到用户数据目录，模型密钥和机器人凭据使用系统凭据库。保留期限在设置页配置。 [安装版路径](desktop-release.md#用户数据)

开发版启动 Next.js 开发服务器，以仓库中的 `pipeline/.venv` 执行 Python。安装版启动随包的 standalone 服务，Windows 使用嵌入式 Python，macOS 使用打包后的 Python 运行器。

## 本地 API

| 接口 | 用途 |
| --- | --- |
| `GET /api/brief`、`GET /api/stories` | 读取当前日报和新闻 |
| `GET /api/crawl/events` | 读取抓取事件 |
| `GET /api/setup`、`POST /api/setup` | 读取状态与保存模型设置 |
| `GET /api/sources`、`POST /api/sources` | 查询与更新来源配置 |
| `POST /api/setup/test`、`POST /api/setup/run` | 测试模型连接和启动日报 |
| `POST /api/setup/delivery`、`POST /api/setup/publish` | 更新投递设置与导出 PDF |

涉及配置或运行的请求由本地 API 校验。实现细节以 [路由代码](../web/app/api/) 为准。
