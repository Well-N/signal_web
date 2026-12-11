import { NextResponse } from "next/server";
import { runRunner } from "@/lib/runner";
import { runnerJsonPost, runnerRejection } from "@/lib/runner-http";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export function POST(request: Request) {
  return runnerJsonPost(request, async (input) => {
    const result = await runRunner("delivery", input);
    if (result.code !== 0 || !result.payload.ok) {
      return runnerRejection(result, "投递设置保存失败");
    }
    return NextResponse.json(result.payload);
  });
}
