import { NextResponse } from "next/server";
import { errorNoStore, parseJsonObjectBody, type HttpDecision } from "./http.ts";
import type { ApiErrorBody } from "../types.ts";

/**
 * Converts a framework-free HttpDecision into a NextResponse.
 */
export function toNextResponse<T>(decision: HttpDecision<T>): NextResponse {
  return NextResponse.json(decision.body, {
    status: decision.status,
    headers: decision.headers,
  });
}

const MAX_JSON_BODY_CHARS = 131_072;

/**
 * Reads and validates a Next.js Request body as a plain JSON object.
 */
export async function parseNextJsonObjectBody(
  req: Request
): Promise<
  | { ok: true; data: Record<string, unknown> }
  | { ok: false; decision: HttpDecision<ApiErrorBody> }
> {
  const contentLength = Number(req.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > MAX_JSON_BODY_CHARS) {
    return {
      ok: false,
      decision: errorNoStore("Request body exceeds maximum allowed size.", 400),
    };
  }

  let rawText: string;
  try {
    rawText = await req.text();
  } catch {
    return { ok: false, decision: errorNoStore("Invalid JSON request body.", 400) };
  }
  if (rawText.length > MAX_JSON_BODY_CHARS) {
    return {
      ok: false,
      decision: errorNoStore("Request body exceeds maximum allowed size.", 400),
    };
  }
  return parseJsonObjectBody(rawText);
}
