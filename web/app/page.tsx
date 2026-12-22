import { getLocale } from "@/lib/locale-server";
import { profileLabel, type UiLanguage } from "@/lib/locale";
import Link from "next/link";
import { storySummary, storyTitle } from "../lib/story-title";
import { AppHeader } from "../components/AppHeader";
import { HeroArt } from "../components/HeroArt";
import { EmptyBrief } from "../components/EmptyBrief";
import { SignalGraph } from "../components/SignalGraph";
import { StoryCard } from "../components/StoryCard";
import { loadBrief } from "../lib/data";
import type { Brief, Section, Story } from "../lib/types";

export const dynamic = "force-dynamic";

function storyLookup(brief: Brief) {
  return new Map(brief.stories.map((story) => [story.id, story]));
}

function sectionStories(section: Section, lookup: Map<string, Story>) {
  return section.story_ids
    .map((id) => lookup.get(id))
    .filter((story): story is Story => Boolean(story));
}

function formatDate(value: string, language: UiLanguage) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(language === "en" ? "en-US" : "zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function shortTime(value: string, language: UiLanguage) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(language === "en" ? "en-US" : "zh-CN", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function sourceStatus(t: (zh: string, en: string) => string, status?: string) {
  if (status === "success") return t("正常", "Healthy");
  if (status === "partial_failure") return t("部分失败", "Partially failed");
  if (status === "failure") return t("失败", "Failed");
  return status || t("未报告", "Not reported");
}

export default async function Home() {
  const { t, language, reportLanguage } = await getLocale();
  const result = await loadBrief();
  if (!result.brief) {
    return (
      <div className="app-shell surface-cobalt">
        <AppHeader />
        <EmptyBrief message={result.error || t("没有可显示的数据。", "No data to display.")} sourcePath={result.sourcePath} />
      </div>
    );
  }

  const brief = result.brief;
  const lookup = storyLookup(brief);
  const topSection = brief.sections.find((section) => section.id === "top3");
  const topStories = topSection ? sectionStories(topSection, lookup) : brief.stories.slice(0, 3);
  const topIds = new Set(topStories.map((story) => story.id));
  const remainingSections = brief.sections
    .filter((section) => section.id !== "top3")
    .map((section) => ({
      ...section,
      stories: sectionStories(section, lookup).filter((story) => !topIds.has(story.id)),
    }))
    .filter((section) => section.stories.length > 0);

  const sources = brief.fetch_report?.sources ?? [];
  const healthy = sources.filter((source) => source.status === "success").length;
  const sourceTotal = sources.length || brief.stats.source_count;
  const topDate = brief.date || formatDate(brief.generated_at, language);

  return (
    <div className="app-shell surface-cobalt">
      <AppHeader
        date={brief.date}
        status={brief.is_sample ? t("示例数据", "Sample data") : t("真实抓取", "Live data")}
        active="简报"
      />
      <main>
        {brief.is_sample ? (
          <p className="field-note">{t("当前为界面开发用示例数据。运行 Horizon 后，页面会读取真实 JSON。", "This is sample data. Run the pipeline to generate a live brief.")}</p>
        ) : null}

        <section className="hero">
          <div className="hero__copy">
            <h1 className="hero__headline">{brief.is_sample && language === "zh" ? brief.headline : t("AI 信号日报", "Daily AI brief") + " · " + topDate}</h1>
            <p className="hero__lede">
              {brief.stats.story_count}{" "}{t("个事件，来自", "stories from")}{" "}{brief.stats.source_count}{" "}{t("个来源。最后生成于", "sources. Generated at")}{" "}{formatDate(brief.generated_at, language)}{t("。", ".")}
            </p>
            <div className="hero__actions">
              <a className="btn btn--primary" href="#brief">{t("打开今日信号", "Read today’s brief")}</a>
              <Link className="btn" href="/network">{t("查看关系网络", "Explore the news network")}</Link>
            </div>
          </div>
          <HeroArt />
                  </section>

        <section className="band surface-marble" id="brief" aria-label={t("今日信号", "Today’s stories")}>
          <div className="band__inner">
            <div className="band__intro">
              <h2>{t("信号不是结论，是值得追的线索。", "The stories worth following")}</h2>
              <p className="band__aside">{t("按评分排序，点开读完整判断。", "Browse by score and open a story for the full analysis.")}</p>
            </div>

            {topStories.map((story) => (
              (() => {
                const title = storyTitle(story);
                return (
                  <Link
                    key={story.id}
                    href={"/stories/" + encodeURIComponent(story.id)}
                    className="band__cell"
                  >
                    <span className="band__score">{story.score?.toFixed(1) ?? "—"}</span>
                    <h3 lang={reportLanguage === "en" ? "en" : "zh-CN"}>{reportLanguage === "en" ? title.en : title.zh}</h3>
                    {reportLanguage === "bilingual" ? <span className="band__title-alt" lang="en">{title.en}</span> : null}
                    <p className="band__summary">{storySummary(story, reportLanguage, 140)}</p>
                    <span className="band__meta">
                      <span>{story.source}</span>
                      <time dateTime={story.published_at}>{shortTime(story.published_at, language)}</time>
                    </span>
                  </Link>
                );
              })()
            ))}

            <div className="band__stats">
              <div>
                <strong>{brief.stats.story_count}</strong>
                <span>{t("个事件", "stories")}</span>
              </div>
              <p className="band__meta">
                {t("抓取源", "Sources")}{" "}{healthy} / {sourceTotal}{" "}{t("正常", "Healthy")}
                <br />
                {topDate}{" "}{t("更新", "updated")}
              </p>
            </div>
          </div>
        </section>

        <div className="page">
          {remainingSections.map((section) => (
            <section className="section" key={section.id}>
              <div className="section-head">
                <h2>{profileLabel(section.id.replace("profile:", ""), language, section.title)}</h2>
                <span>{section.stories.length}{" "}{t("条", "stories")}</span>
              </div>
              {section.stories.map((story, index) => (
                <StoryCard key={story.id} story={story} rank={topStories.length + index + 1} />
              ))}
            </section>
          ))}

          <div className="split">
            <SignalGraph
              stories={brief.stories.slice(0, 18)}
              edges={brief.edges}
              height={380}
              title={t("从故事里长出来的网络", "Stories in context")}
              caption={t("连线表示共享标签。悬停或点击节点，查看它的全部关联。", "Links represent shared tags. Hover or tap a node to see all its connections.")}
            />

            <section className="panel">
              <div className="panel__head">
                <h2>{t("来源", "Sources")}</h2>
                <span>{sources.length}{" "}{t("个来源有状态", "sources reporting")}</span>
              </div>
              <div className="panel__body">
                {sources.length ? (
                  sources.map((source) => (
                    <div className="source-row" key={source.source}>
                      <span className="source-row__name">{source.source}</span>
                      <span className="source-row__count">{source.item_count}</span>
                      <span className="status-line">{sourceStatus(t, source.status)}</span>
                      {source.error ? <p className="source-row__error">{source.error}</p> : null}
                    </div>
                  ))
                ) : (
                  <p className="status-line">{t("本次运行没有来源健康报告。", "This run produced no source health report.")}</p>
                )}
              </div>
            </section>
          </div>

          {brief.summary_markdown ? (
            <details className="details">
              <summary>{t("查看 Horizon 原始日报", "View the original Horizon brief")}</summary>
              <pre>{brief.summary_markdown}</pre>
            </details>
          ) : null}
        </div>
      </main>
    </div>
  );
}

