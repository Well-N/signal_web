import { NextResponse } from "next/server";
import { runRunner } from "@/lib/runner";
import { runnerJsonPost } from "@/lib/runner-http";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export function POST(request: Request) {
  return runnerJsonPost(request, async ({ endpoint, model, api_key, headers }) => {
    const { code, payload } = await runRunner("test", { endpoint, model, api_key, headers });
    return NextResponse.json(payload, { status: code === 0 && payload.ok ? 200 : 400 });
  });
}
