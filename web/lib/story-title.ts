import type { ReportLanguage } from "./locale";
import type { Story } from "./types";

export function storyTitle(story: Story) {
  const title = story.bilingual?.title;
  if (!title?.zh?.trim() || !title?.en?.trim()) {
    throw new Error(`新闻双语标题不完整 / Incomplete bilingual title: ${story.id}`);
  }
  return title;
}

export function storyDisplayTitle(story: Story) {
  const title = story.bilingual?.title;
  return {
    zh: title?.zh?.trim() || story.artifact?.title?.trim() || story.title,
    en: title?.en?.trim() || "",
  };
}

export function storySummary(story: Story, mode: ReportLanguage, limit: number) {
  const block = story.artifact?.blocks.find((entry) => entry.id === "summary");
  const pair = story.bilingual?.["summary.content"] ?? story.bilingual?.one_liner;
  const primary = mode === "en" ? pair?.en : pair?.zh ?? block?.content;
  if (!primary) return "";
  const shortened = (text: string) => text.length > limit ? text.slice(0, limit).trimEnd() + "…" : text;
  return mode === "bilingual" && pair?.en ? shortened(primary) + " / " + shortened(pair.en) : shortened(primary);
}
