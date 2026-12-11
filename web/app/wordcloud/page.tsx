
import { getLocale } from "@/lib/locale-server";
import { AppHeader } from "../../components/AppHeader";
import { WordWall } from "../../components/WordWall";
import { loadBrief, loadWordCloud } from "../../lib/data";

export const dynamic = "force-dynamic";

export default async function WordCloudPage() {
  const { t } = await getLocale();
  const [briefResult, cloud] = await Promise.all([loadBrief(), loadWordCloud()]);
  const brief = briefResult.brief;

  return (
    <div className="app-shell surface-cobalt word-wall-shell">
      <AppHeader
        active="词云"
        date={brief?.date}
        status={brief ? (brief.is_sample ? t("示例数据", "Sample data") : t("真实抓取", "Live data")) : undefined}
      />
      <main className="word-wall-page">
        {cloud ? (
          <>
            <WordWall words={cloud.words} />
            <div className="wall-meta">
              <span>{cloud.stories}{" "}{t("篇文章", "articles")}</span>
              <span>{cloud.words.length}{" "}{t("个词", "terms")}</span>
              <span>{t("悬停放大", "Hover to enlarge")}</span>
            </div>
          </>
        ) : (
          <p className="cloud-empty word-wall-empty">
            {t("本次运行还没有生成词云。执行一次抓取后，这里会把全部入选词汇铺成词墙。", "No word cloud yet. Run the brief to generate one.")}
          </p>
        )}
      </main>
    </div>
  );
}

