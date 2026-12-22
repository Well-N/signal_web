import { getLocale } from "@/lib/locale-server";
import Link from "next/link";
import { storyDisplayTitle } from "../../lib/story-title";
import { AppHeader } from "../../components/AppHeader";
import { EmptyBrief } from "../../components/EmptyBrief";
import { ScoreBadge } from "../../components/ScoreBadge";
import { SignalGraph } from "../../components/SignalGraph";
import { loadBrief } from "../../lib/data";

export const dynamic = "force-dynamic";

export default async function NetworkPage() {
  const { t, language } = await getLocale();
  const result = await loadBrief();
  if (!result.brief) {
    return (
      <div className="app-shell app-shell--warm">
        <AppHeader active="网络" themeSwitch />
        <EmptyBrief message={result.error || t("没有可显示的数据。", "No data to display.")} sourcePath={result.sourcePath} />
      </div>
    );
  }
  const brief = result.brief;
  const analyzedStories = brief.analyzed_stories;
  const analyzedEdges = brief.analyzed_edges;
  if (!Array.isArray(analyzedStories) || !Array.isArray(analyzedEdges)) {
    return (
      <div className="app-shell app-shell--warm">
        <AppHeader date={brief.date} active="网络" themeSwitch />
        <EmptyBrief
          message={t("这份简报还没有全部分析数据。请运行一次抓取与导出后刷新。", "Run the daily brief again to populate the full network.")}
          sourcePath={result.sourcePath}
        />
      </div>
    );
  }

  return (
    <div className="app-shell app-shell--warm">
      <AppHeader
        date={brief.date}
        status={brief.is_sample ? t("示例数据", "Sample data") : t("真实抓取", "Live data")}
        active="网络"
        themeSwitch
      />
      <main className="page">
        <header className="page-head">
          <div className="page-head__copy">
            <h1>{t("信息网络", "News network")}</h1>
            <p>{t("这里显示本次 AI 分析过的全部新闻，包括未入选日报的条目。连线来自共享标签，点击节点查看事件。", "Explore every story analyzed in this run. Links indicate shared tags. Select a node to inspect its story.")}</p>
          </div>
          <Link href="/" className="text-link">{t("返回简报", "Back to the brief")}</Link>
        </header>

        {brief.is_sample ? (
          <div className="sample-banner" style={{ marginTop: "var(--space-lg)" }}>
            {t("当前为界面开发用示例数据。", "Sample data for interface development.")}
          </div>
        ) : null}

        <div className="network-layout">
          <SignalGraph
            stories={analyzedStories}
            edges={analyzedEdges}
            height={480}
            title={t("事件关系", "Story connections")}
            caption={t("节点越大，AI 评分越高。悬停或点击节点，查看它的全部关联。", "Larger nodes have higher AI scores. Hover or tap a node to see all its connections.")}
          />
          <aside className="panel">
            <div className="panel__head">
              <h2>{t("事件列表", "Stories")}</h2>
              <span>{analyzedStories.length}{" "}{t("个", "items")}</span>
            </div>
            <div className="network-list">
              {analyzedStories.map((story) => {
                const title = storyDisplayTitle(story);
                return (
                  <Link className="network-list__item" key={story.id} href={"/stories/" + encodeURIComponent(story.id)}>
                    <div className="network-list__row">
                      <h3 className="network-list__title">
                        <span>{language === "en" && title.en ? title.en : title.zh}</span>
                      </h3>
                      <ScoreBadge score={story.score} />
                    </div>
                    <span className="network-list__source">{story.source}</span>
                  </Link>
                );
              })}
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
