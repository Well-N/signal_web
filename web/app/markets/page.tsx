import Link from "next/link";
import { AppHeader } from "@/components/AppHeader";
import { loadBrief } from "@/lib/data";
import { MARKET_TOPICS } from "@/lib/news-topics";
import { storyTitle } from "@/lib/story-title";
import "./markets.css";

export const dynamic = "force-dynamic";

export default async function MarketsPage() {
  const { brief, error } = await loadBrief();

  return (
    <div className="app-shell app-shell--warm">
      <AppHeader
        date={brief?.date}
        status={brief?.is_sample ? "示例数据" : brief ? "真实抓取" : undefined}
        active="市场"
        themeSwitch
      />
      <main className="market-page">
        <h1 className="market-heading">市场简报</h1>
        {!brief ? (
          <p className="market-empty">{error}</p>
        ) : (
          <div className="market-columns">
            {MARKET_TOPICS.map((topic) => {
              const stories = brief.stories.filter((story) => story.profile === topic.id);

              return (
                <section key={topic.id} aria-labelledby={topic.id}>
                  <h2 id={topic.id} className="market-section-title">{topic.label}</h2>
                  {stories.length === 0 ? (
                    <p className="market-empty">暂无新闻</p>
                  ) : (
                    <ul className="market-stories">
                      {stories.map((story) => {
                        const marketView = story.artifact?.blocks.find((block) => block.id === "market_view");
                        const title = storyTitle(story).zh;
                        const direction = marketView?.title;

                        return (
                          <li key={story.id}>
                            <Link href={`/stories/${encodeURIComponent(story.id)}`} className="market-story">
                              {(direction === "利好" || direction === "利空") && (
                                <span className={direction === "利好" ? "market-positive" : "market-negative"}>
                                  {direction}
                                </span>
                              )}
                              <h3>{title}</h3>
                              {marketView && (direction === "利好" || direction === "利空") && (
                                <p className="market-comment">{marketView.content}</p>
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
