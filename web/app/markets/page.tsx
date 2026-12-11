import { getLocale } from "@/lib/locale-server";
import { profileLabel } from "@/lib/locale";
import Link from "next/link";
import { AppHeader } from "@/components/AppHeader";
import { loadBrief } from "@/lib/data";
import { MARKET_TOPICS } from "@/lib/news-topics";
import { storyTitle } from "@/lib/story-title";
import "./markets.css";

export const dynamic = "force-dynamic";

export default async function MarketsPage() {
  const { t, language, reportLanguage } = await getLocale();
  const { brief, error } = await loadBrief();

  return (
    <div className="app-shell app-shell--warm">
      <AppHeader
        date={brief?.date}
        status={brief?.is_sample ? t("示例数据", "Sample data") : brief ? t("真实抓取", "Live data") : undefined}
        active="市场"
        themeSwitch
      />
      <main className="market-page">
        <h1 className="market-heading">{t("市场简报", "Market brief")}</h1>
        {!brief ? (
          <p className="market-empty">{error}</p>
        ) : (
          <div className="market-columns">
            {MARKET_TOPICS.map((topic) => {
              const stories = brief.stories.filter((story) => story.profile === topic.id);

              return (
                <section key={topic.id} aria-labelledby={topic.id}>
                  <h2 id={topic.id} className="market-section-title">{profileLabel(topic.id, language, topic.label)}</h2>
                  {stories.length === 0 ? (
                    <p className="market-empty">{t("暂无新闻", "No stories yet")}</p>
                  ) : (
                    <ul className="market-stories">
                      {stories.map((story) => {
                        const marketView = story.artifact?.blocks.find((block) => block.id === "market_view");
                        const title = storyTitle(story)[reportLanguage === "en" ? "en" : "zh"];
                        const direction = story.bilingual?.["market_view.title"]?.zh ?? marketView?.title;
                        const comment = story.bilingual?.["market_view.content"];

                        return (
                          <li key={story.id}>
                            <Link href={`/stories/${encodeURIComponent(story.id)}`} className="market-story">
                              {(direction === "利好" || direction === "利空") && (
                                <span className={direction === "利好" ? "market-positive" : "market-negative"}>
                                  {direction === "利好" ? t("利好", "Positive") : t("利空", "Negative")}
                                </span>
                              )}
                              <h3>{title}</h3>
                              {marketView && (direction === "利好" || direction === "利空") && (
                                <p className="market-comment">{reportLanguage === "en" ? comment?.en : marketView.content}</p>
                              )}
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </section>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
