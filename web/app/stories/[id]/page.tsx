import { getLocale } from "@/lib/locale-server";
import type { ReportLanguage } from "@/lib/locale";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AppHeader } from "../../../components/AppHeader";
import { EmptyBrief } from "../../../components/EmptyBrief";
import { ScoreBadge } from "../../../components/ScoreBadge";
import { loadBrief, storyById } from "../../../lib/data";

export const dynamic = "force-dynamic";

function formatDate(value: string, language: string) {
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

function Bilingual({
  mode,
  pair,
  original,
}: {
  pair?: { zh: string; en: string };
  mode: ReportLanguage;
  original?: string | null;
}) {
  if (!pair) return original ? <span>{original}</span> : null;
  if (mode === "en") return <span lang="en">{pair.en}</span>;
  return (
    <>
      <span lang="zh-CN">{pair.zh}</span>
      {mode === "bilingual" && pair.en ? <span className="bilingual-en" lang="en">{pair.en}</span> : null}
    </>
  );
}

export default async function StoryPage({ params }: { params: Promise<{ id: string }> }) {
  const { t, language, reportLanguage } = await getLocale();
  const { id } = await params;
  const result = await loadBrief();
  if (!result.brief) {
    return (
      <div className="app-shell app-shell--warm">
        <AppHeader active="简报" themeSwitch />
        <EmptyBrief message={result.error || t("没有可显示的数据。", "No data to display.")} sourcePath={result.sourcePath} />
      </div>
    );
  }
  const brief = result.brief;
  const story = storyById(brief, decodeURIComponent(id));
  if (!story) notFound();

  const allStories = [...brief.stories, ...(brief.analyzed_stories ?? [])].filter(
    (entry, index, entries) => entries.findIndex((candidate) => candidate.id === entry.id) === index,
  );
  const relationEdges = brief.analyzed_edges ?? brief.edges;
  const relatedIds = relationEdges
    .filter((edge) => edge.source === story.id || edge.target === story.id)
    .map((edge) => (edge.source === story.id ? edge.target : edge.source));
  const related = allStories.filter((entry) => relatedIds.includes(entry.id)).slice(0, 4);

  return (
    <div className="app-shell app-shell--warm">
      <AppHeader
        date={brief.date}
        status={brief.is_sample ? t("示例数据", "Sample data") : t("真实抓取", "Live data")}
        active="简报"
        themeSwitch
      />
      <main className="page">
        <Link href="/" className="text-link">{t("返回今日简报", "Back to today’s brief")}</Link>
        {brief.is_sample ? (
          <div className="sample-banner" style={{ marginTop: "var(--space-lg)" }}>
            {t("当前为界面开发用示例数据。", "Sample data for interface development.")}
          </div>
        ) : null}

        <article className="article">
          <h1 className="article-title" style={{ marginTop: "var(--space-xl)" }}>
            <Bilingual mode={reportLanguage} pair={story.bilingual?.title} original={story.title} />
          </h1>
          <div className="article-meta">
            <span>{story.source}</span>
            <time dateTime={story.published_at}>{formatDate(story.published_at, language)}</time>
            <ScoreBadge score={story.score} />
          </div>
          {(story.tags || []).length ? (
            <div className="tag-list">
              {(story.tags || []).map((tag, index) => (
                <span className="tag" key={tag}>
                  <Bilingual mode={reportLanguage} pair={story.bilingual?.[`tag.${index}`]} original={tag} />
                </span>
              ))}
            </div>
          ) : null}

          <div className="article-layout">
            <div className="article-body surface-marble">
              {story.artifact?.blocks?.length ? (
                story.artifact.blocks.map((block) => (
                  <section key={block.id}>
                    <h2>
                      <Bilingual mode={reportLanguage} pair={story.bilingual?.[`${block.id}.title`]} original={block.title} />
                    </h2>
                    <p className="prose">
                      <Bilingual mode={reportLanguage} pair={story.bilingual?.[`${block.id}.content`]} original={block.content} />
                    </p>
                  </section>
                ))
              ) : (
                <section>
                  <h2>{t("摘要", "Summary")}</h2>
                  <p className="prose">{t("AI 摘要尚未生成，请阅读原文。", "No AI summary yet. Read the original article.")}</p>
                </section>
              )}
              {story.one_liner ? (
                <section>
                  <h2>{t("编辑说明", "Editor’s note")}</h2>
                  <p className="prose">
                    <Bilingual mode={reportLanguage} pair={story.bilingual?.one_liner} original={story.one_liner} />
                  </p>
                </section>
              ) : null}
              {story.reason ? (
                <details className="details">
                  <summary>{t("查看评分理由", "View score rationale")}</summary>
                  <p className="prose">
                    <Bilingual mode={reportLanguage} pair={story.bilingual?.reason} original={story.reason} />
                  </p>
                </details>
              ) : null}
            </div>

            <aside className="article-side">
              <section className="meta-block">
                <h2>{t("原文", "Original article")}</h2>
                <a href={story.url} target="_blank" rel="noreferrer">{t("阅读原文", "Read original")}</a>
                <p>{story.url}</p>
              </section>
              <section className="meta-block">
                <h2>{t("来源与分类", "Source and category")}</h2>
                <p>{story.source}</p>
                <p>
                  {story.category
                    ? <Bilingual mode={reportLanguage} pair={story.bilingual?.category} original={story.category} />
                    : t("分类", "Profile: ") + (story.profile || t("未分类", "Uncategorized"))}
                </p>
              </section>
              <section className="meta-block">
                <h2>{t("抓取时间", "Fetched at")}</h2>
                <p>{formatDate(story.fetched_at, language)}</p>
              </section>
            </aside>
          </div>
        </article>

        {related.length ? (
          <section className="section">
            <div className="section-head">
              <h2>{t("相关事件", "Related stories")}</h2>
              <span>{related.length}{" "}{t("条", "stories")}</span>
            </div>
            <div className="related-list">
              {related.map((entry) => (
                <Link key={entry.id} href={"/stories/" + encodeURIComponent(entry.id)}>
                  <Bilingual mode={reportLanguage} pair={entry.bilingual?.title} original={entry.title} />
                </Link>
              ))}
            </div>
          </section>
        ) : null}
      </main>
    </div>
  );
}
