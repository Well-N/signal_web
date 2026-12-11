import "server-only";

import path from "node:path";

export function pipelineDir(): string {
  const configured = process.env.SIGNALWEB_PIPELINE_DIR;
  return configured
    ? path.resolve(/*turbopackIgnore: true*/ configured)
    : path.resolve(process.cwd(), "../pipeline");
}

export function pipelineDataPath(...segments: string[]): string {
  return path.join(pipelineDir(), "data", ...segments);
}

export function exportPath(file: "latest.json" | "wordcloud.json"): string {
  const directory = process.env.SIGNALWEB_DATA_DIR;
  return directory ? path.resolve(directory, file) : pipelineDataPath("export", file);
}
