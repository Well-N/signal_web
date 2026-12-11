"use client";

import { useLocale } from "./LocaleProvider";

export function ScoreBadge({ score }: { score?: number | null }) {
  const { t } = useLocale();
  if (score === null || score === undefined) {
    return <span className="score-badge">{t("未评分", "Unrated")}</span>;
  }
  return (
    <span className={score >= 9 ? "score-badge score-badge--high" : "score-badge"}>
      {score.toFixed(1)}
    </span>
  );
}
