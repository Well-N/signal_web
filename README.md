# SignalWeb

**English** · [简体中文](README.zh-CN.md)

**One daily brief for U.S. markets, China A-shares, and major world events.**

SignalWeb collects news from the sources you follow, groups overlapping coverage, and uses your configured AI model to identify what deserves attention. Each story links to the original coverage. Explore connections in the news network or scan the day’s themes in the word cloud.

**[Download SignalWeb](https://github.com/Well-N/signal_web/releases/latest)** · [All releases](https://github.com/Well-N/signal_web/releases) · [Report an issue](https://github.com/Well-N/signal_web/issues)

![The SignalWeb daily brief](docs/images/homepage.webp)

The three screenshots use the same live news run from December 11, 2026.

## What you can do

| View | What it shows |
| --- | --- |
| **Brief** | Top stories by topic, with AI summaries, context, and links to the originals. |
| **Markets** | U.S. markets, China A-shares, and world news, with short AI commentary and a positive or negative market impact label when supported by the story. |
| **Network** | All stories scored in the current run, linked by shared tags. Higher-scoring stories stand out. |
| **Word cloud** | Terms extracted from the day’s news, sized by prominence. |
| **Settings** | Interface and report languages, RSS feeds, search terms, topic controls, scheduling, notifications, PDFs, and retention. |

### News network

![The news network with 133 analyzed stories](docs/images/network.webp)

### Word cloud

![The word cloud showing 3,169 terms from the day's news](docs/images/wordcloud.webp)

## Get started

1. Download an installer from [GitHub Releases](https://github.com/Well-N/signal_web/releases). Choose the x64 installer on Windows. On macOS, choose `arm64` for Apple silicon or `x64` for Intel. [Desktop installation guide](docs/desktop-release.md#安装)
2. In Settings, choose your **interface language** (English or Simplified Chinese) and **report language** (English, Simplified Chinese, or bilingual). Enter your model endpoint, model name, and API key, then test the connection and save.
3. Open **Brief** after the first run finishes. Adjust the topics you follow in Settings, then click **Run now** to fetch again.

The desktop installer includes the local runtime. Settings and reports stay on your device, and API keys are stored in the system credential store. AI requests go to your configured model service. The report language also applies to PDFs and daily notifications.

## News sources

| Topic | Included sources |
| --- | --- |
| U.S. markets | Google News search, Yahoo Finance S&P 500, Federal Reserve monetary policy updates, SEC press releases |
| China A-shares | Google News search, China News Service finance, National Bureau of Statistics releases |
| World news | Google News search, BBC World, Al Jazeera |

Manage RSS and search terms in **Settings → News sources**. [Default source configuration](pipeline/data/config.desktop.json) · [News sources and AI analysis](docs/sources-and-ai.md)

## Run from source

Install Node.js 24, Python 3.13, and [uv](https://docs.astral.sh/uv/). From the repository root, run:

```powershell
npm ci --prefix web
npm ci --prefix desktop
uv sync --locked --project pipeline
node desktop/node_modules/electron/cli.js desktop
```

For browser development, run `npm run dev --prefix web` and open [localhost:3000](http://localhost:3000). Set `$env:SIGNALWEB_DEMO = '1'` in PowerShell to preview the labeled sample brief.

[Documentation](docs/README.md) · [Architecture](docs/architecture.md) · [Desktop builds and releases](docs/desktop-release.md) · [Android builds](docs/android-build.md)

## Credits

SignalWeb builds on [Horizon](https://github.com/Thysrael/Horizon) and draws on [DailyDawn](https://github.com/TangSY/dailydawn) for the brief’s editorial structure. [TrendRadar](https://github.com/UltimateWilliamWu/TrendRadar) and [xnews](https://github.com/underloam/xnews) informed the market sources and search terms. [Third-party notices](THIRD_PARTY_NOTICES.md)
