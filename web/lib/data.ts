import "server-only";

import { readFile } from "node:fs/promises";
import path from "node:path";
import { exportPath } from "./pipeline-paths";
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
        error: "数据格式不符合约定：" + sourcePath,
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
        error: "今天的简报还没有生成。请先运行 Horizon 抓取与导出。",
        sourcePath,
      };
    }
    return {
      brief: null,
      error: "读取简报失败：" + (error instanceof Error ? error.message : String(error)),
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
