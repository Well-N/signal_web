import { NextResponse } from "next/server";
import { launchDailyRun, runRunner } from "@/lib/runner";
import { runnerFailure, runnerJsonPost, runnerRejection } from "@/lib/runner-http";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  try {
    const { code, payload } = await runRunner("status");
    return NextResponse.json(payload, { status: code === 0 && payload.ok ? 200 : 500 });
  } catch (error) {
    return runnerFailure(error);
  }
}

export function POST(request: Request) {
  return runnerJsonPost(request, async (input) => {
    const result = await runRunner("configure", input);
    if (result.code !== 0 || !result.payload.ok) {
      return runnerRejection(result, "配置失败");
    }
    try {
      await launchDailyRun();
      return NextResponse.json({ ...result.payload, run_started: true });
    } catch (error) {
      return NextResponse.json({
        ...result.payload,
        run_started: false,
        run_error: error instanceof Error ? error.message : String(error),
      });
    }
  });
}
