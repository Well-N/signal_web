export type UiLanguage = "zh" | "en";
export type ReportLanguage = UiLanguage | "bilingual";

export const defaultReportLanguage: ReportLanguage = "bilingual";
export const uiLanguageCookie = "signalweb-ui-language";
export const reportLanguageCookie = "signalweb-report-language";

export function uiLanguageOf(value: string | undefined): UiLanguage {
  return value === "en" ? "en" : "zh";
}

export function reportLanguageOf(value: string | undefined): ReportLanguage {
  return value === "en" || value === "zh" ? value : defaultReportLanguage;
}

export function translator(language: UiLanguage) {
  return (zh: string, en: string) => language === "en" ? en : zh;
}

export const profileLabels: Record<string, readonly [string, string]> = {
  "ai-news": ["AI 资讯", "AI news"],
  "finance-news": ["美股", "U.S. markets"],
  "a-share-news": ["A股", "China A-shares"],
  "world-news": ["世界大事", "World news"],
  "solopreneur": ["创业", "Entrepreneurship"],
  "cross-border": ["跨境电商", "Cross-border commerce"],
  "tech-news": ["科技新闻", "Technology news"],
  "tech-blog": ["技术博客", "Engineering blogs"],
  "ai-creator": ["AI 创作", "AI creators"],
};

export function profileLabel(id: string, language: UiLanguage, label: string) {
  return profileLabels[id]?.[language === "en" ? 1 : 0] ?? label;
}
