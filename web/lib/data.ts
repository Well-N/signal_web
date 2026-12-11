import "server-only";

import { readFile } from "node:fs/promises";
import path from "node:path";
import { exportPath } from "./pipeline-paths";
import { getLocale } from "./locale-server";
import type { Brief } from "./types";

export type BriefLoadResult = {
  brief: Brief | null;
  error: string | null;
  sourcePath: string;
};

export type CloudWord = { text: string; weight: number; count?: number };

export type WordCloudPayload = {
  words: CloudWord[];
  stories: number;
};

function demoPath(): string {
  return path.resolve(process.cwd(), "fixtures/sample-brief.json");
}

export async function loadWordCloud(): Promise<WordCloudPayload | null> {
  try {
    const raw = await readFile(exportPath("wordcloud.json"), "utf8");
    const parsed = JSON.parse(raw) as WordCloudPayload;
    if (!parsed || !Array.isArray(parsed.words) || !parsed.words.length) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function loadBrief(): Promise<BriefLoadResult> {
  const { t } = await getLocale();
  const useDemo = process.env.SIGNALWEB_DEMO === "1";
  const sourcePath = useDemo ? demoPath() : exportPath("latest.json");

  try {
    const raw = await readFile(sourcePath, "utf8");
    const parsed: unknown = JSON.parse(raw);
    if (
      typeof parsed !== "object" ||
      parsed === null ||
      !Array.isArray((parsed as Brief).stories) ||
      !Array.isArray((parsed as Brief).sections)
    ) {
      return {
        brief: null,
        error: t("数据格式不符合约定：", "Invalid brief format: ") + sourcePath,
        sourcePath,
      };
    }
    // The demo fixture is explicitly sample data. Give its network view the
    // selected sample stories without changing production payload semantics.
    if (useDemo && (parsed as Brief).is_sample) {
      const sample = parsed as Brief;
      sample.analyzed_stories ??= sample.stories;
      sample.analyzed_edges ??= sample.edges;
    }
    return { brief: parsed as Brief, error: null, sourcePath };
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (error as { code?: string }).code === "ENOENT"
    ) {
      return {
        brief: null,
        error: t("还没有生成日报。请先运行一次抓取与分析。", "No brief has been generated yet. Run news collection and analysis first."),
        sourcePath,
      };
    }
    return {
      brief: null,
      error: t("读取简报失败：", "Could not read the brief: ") + (error instanceof Error ? error.message : String(error)),
      sourcePath,
    };
  }
}

export function storyById(brief: Brief, id: string) {
  return (
    brief.stories.find((story) => story.id === id) ??
    brief.analyzed_stories?.find((story) => story.id === id) ??
    null
  );
}
