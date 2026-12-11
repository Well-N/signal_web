import "server-only";

import { NextResponse } from "next/server";
import { readJsonObject } from "./json-request";
import type { runRunner } from "./runner";

export function runnerFailure(error: unknown) {
  return NextResponse.json(
    { error: error instanceof Error ? error.message : String(error) },
    { status: 500 },
  );
}

export async function runnerJsonPost(
  request: Request,
  handle: (input: Record<string, unknown>) => Promise<Response>,
) {
  let input: Record<string, unknown>;
  try {
    input = await readJsonObject(request);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : String(error) },
      { status: 400 },
    );
  }
  try {
    return await handle(input);
  } catch (error) {
    return runnerFailure(error);
  }
}

export function runnerRejection(result: Awaited<ReturnType<typeof runRunner>>, message: string) {
  return NextResponse.json(
    { error: result.payload.error || message, stderr: result.stderr },
    { status: 400 },
  );
}
