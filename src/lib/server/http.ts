import { isPlainObject } from "../prompt-utils.ts";
import type { ApiErrorBody } from "../types.ts";
import type { RateLimiter } from "./rate-limit.ts";

export const NO_STORE_HEADERS: Readonly<Record<string, string>> = {
  "Cache-Control": "no-store",
};

export interface HttpDecision<T = unknown> {
  status: number;
  body: T;
  headers: Record<string, string>;
}

/**
 * Builds a JSON decision with Cache-Control: no-store headers.
 */
export function jsonNoStore<T>(
  body: T,
  status = 200,
  extraHeaders?: Record<string, string>
): HttpDecision<T> {
  return {
    status,
    body,
    headers: {
      ...NO_STORE_HEADERS,
      ...extraHeaders,
    },
  };
}

/**
 * Builds a standardized JSON error decision with Cache-Control: no-store.
 */
export function errorNoStore(
  error: string,
  status: number,
  extraHeaders?: Record<string, string>
): HttpDecision<ApiErrorBody> {
  return jsonNoStore<ApiErrorBody>({ error }, status, extraHeaders);
}

/**
 * Races a promise against a timeout, clearing the timer upon settlement.
 */
export async function withTimeout<T>(
  promise: Promise<T>,
  ms: number,
  label: string
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new Error(`${label} timed out after ${ms}ms`)),
          ms
        );
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * Extracts the client IP address from standard proxy headers.
 */
export function getClientIp(headers: { get(name: string): string | null }): string {
  return (
    headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    headers.get("x-real-ip")?.trim() ||
    "unknown"
  );
}

export { isPlainObject };

/**
 * Applies API-key and per-IP rate-limit guards in fixed security order.
 */
export function guardRequest(params: {
  apiKey: string | undefined;
  checkRateLimit: RateLimiter;
  clientIp: string;
  rateLimitMessage: string;
}): { ok: true; apiKey: string } | { ok: false; decision: HttpDecision<ApiErrorBody> } {
  const trimmedKey = params.apiKey?.trim();
  if (!trimmedKey) {
    return {
      ok: false,
      decision: errorNoStore("Server configuration error: missing API key.", 500),
    };
  }

  const rateCheck = params.checkRateLimit(params.clientIp);
  if (rateCheck.limited) {
    return {
      ok: false,
      decision: errorNoStore(params.rateLimitMessage, 429, {
        "Retry-After": String(rateCheck.retryAfterSeconds),
      }),
    };
  }

  return { ok: true, apiKey: trimmedKey };
}

/**
 * Parses raw request text as a plain JSON object or returns a clean 400 decision.
 */
export function parseJsonObjectBody(
  rawText: string
):
  | { ok: true; data: Record<string, unknown> }
  | { ok: false; decision: HttpDecision<ApiErrorBody> } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, decision: errorNoStore("Invalid JSON request body.", 400) };
  }

  if (!isPlainObject(parsed)) {
    return {
      ok: false,
      decision: errorNoStore("Request body must be a JSON object.", 400),
    };
  }

  return { ok: true, data: parsed };
}
