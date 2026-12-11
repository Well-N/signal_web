import { getLocale } from "@/lib/locale-server";
import { profileLabel, type UiLanguage } from "@/lib/locale";
import Link from "next/link";
import { storySummary, storyTitle } from "../lib/story-title";
import type { Story } from "../lib/types";

function shortDate(value: string, language: UiLanguage) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(language === "en" ? "en-US" : "zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export async function StoryCard({
  story,
  featured = false,
  rank,
}: {
  story: Story;
  featured?: boolean;
  rank?: number;
}) {
  const { t, language, reportLanguage } = await getLocale();
  const summary = storySummary(story, reportLanguage, 180);
  const rankLabel = rank === undefined ? "—" : String(rank).padStart(2, "0");
  const title = storyTitle(story);

  return (
    <Link
      href={"/stories/" + encodeURIComponent(story.id)}
      className={featured ? "story-row story-row--lead" : "story-row"}
    >
      <span className="story-row__rank">{rankLabel}</span>
      <span className="story-row__score">{story.score?.toFixed(1) ?? "—"}</span>
      <div className="story-row__body">
        <h3 className="story-row__title" lang={reportLanguage === "en" ? "en" : "zh-CN"}>{reportLanguage === "en" ? title.en : title.zh}</h3>
        {reportLanguage === "bilingual" ? <p className="story-row__title-alt" lang="en">{title.en}</p> : null}
        <p className="story-row__summary">{summary}</p>
        <div className="story-row__meta">
          <span>{story.source}</span>
          <span>{typeof story.profile === "string" ? profileLabel(story.profile, language, story.profile) : story.category}</span>
          <time dateTime={story.published_at}>{shortDate(story.published_at, language)}</time>
          {(story.tags || []).slice(0, 3).map((tag) => (
            <span className="tag" key={tag}>{tag}</span>
          ))}
        </div>
      </div>
      <span className="story-row__side">{featured ? t("重点信号", "Featured") : t("阅读", "Read")}</span>
    </Link>
  );
}
