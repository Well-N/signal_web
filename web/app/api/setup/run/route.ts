import { NextResponse } from "next/server";
import { assertLocalPost } from "@/lib/json-request";
import { launchDailyRun, runRunner } from "@/lib/runner";
import { runnerFailure } from "@/lib/runner-http";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

let launchingRun = false;

export async function POST(request: Request) {
  try {
    assertLocalPost(request);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : String(error) },
      { status: 403 },
    );
  }
  if (launchingRun) {
    return NextResponse.json({ error: "已有日报任务正在启动" }, { status: 409 });
  }
  launchingRun = true;
  try {
    const { code, payload } = await runRunner("status", undefined, 15_000);
    const state = payload.status;
    if (
      code !== 0 || !payload.ok || typeof state !== "object" || state === null ||
      !("settings" in state) || !("run_active" in state)
    ) {
      return NextResponse.json(
        { error: payload.error || "无法读取运行状态" },
        { status: 500 },
      );
    }
    if (!state.settings) {
      return NextResponse.json({ error: "请先完成 API 配置" }, { status: 400 });
    }
    if (state.run_active) {
      return NextResponse.json({ error: "已有日报任务正在运行" }, { status: 409 });
    }
    await launchDailyRun();
    return NextResponse.json({ ok: true, started: true });
  } catch (error) {
    return runnerFailure(error);
  } finally {
    launchingRun = false;
  }
}
