import { MIN_ATTEMPT_BUDGET_MS } from "./config.ts";
import { withTimeout } from "./http.ts";

interface GenerateContentConfigLike {
  systemInstruction?: string;
  responseMimeType?: string;
  responseSchema?: unknown;
  maxOutputTokens?: number;
}

interface GenerateContentResponseLike {
  text?: string;
  candidates?: Array<{ finishReason?: string }>;
}

export interface ModelsClient {
  models: {
    generateContent(args: {
      model: string;
      contents: string;
      config?: GenerateContentConfigLike;
    }): Promise<GenerateContentResponseLike>;
  };
}

/**
 * Executes a Gemini operation across an ordered fallback model chain while
 * enforcing both per-attempt timeouts and an overall request deadline.
 */
export async function runWithModelFallback<T>(params: {
  models: readonly string[];
  deadlineMs: number;
  perAttemptTimeoutMs: number;
  minBudgetMs?: number;
  nowFn?: () => number;
  logPrefix: string;
  execute: (model: string, attemptTimeoutMs: number) => Promise<T>;
}): Promise<{ result: T; model: string }> {
  const minBudget = params.minBudgetMs ?? MIN_ATTEMPT_BUDGET_MS;
  const nowFn = params.nowFn ?? Date.now;
  let lastError: unknown = null;

  for (const model of params.models) {
    const remainingMs = params.deadlineMs - nowFn();
    if (remainingMs < minBudget) {
      break;
    }

    const attemptTimeoutMs = Math.min(params.perAttemptTimeoutMs, remainingMs);
    try {
      const result = await withTimeout(
        params.execute(model, attemptTimeoutMs),
        attemptTimeoutMs,
        `${params.logPrefix}-${model}`
      );
      return { result, model };
    } catch (err) {
      lastError = err;
      console.warn(
        `${params.logPrefix} model ${model} failed or timed out, trying fallback...`
      );
    }
  }

  throw lastError ?? new Error("Model execution failed.");
}

/**
 * Redacts API keys, bearer tokens, and query/header credentials from error strings
 * and formats a compact string safe for server-side logging.
 */
export function formatSafeServerError(err: unknown): string {
  const raw =
    err instanceof Error
      ? `${err.name}: ${err.message}`
      : typeof err === "string"
        ? err
        : `[Non-Error ${typeof err}]`;

  return raw
    .replace(/AIza[0-9A-Za-z_-]{10,}/g, "[REDACTED_KEY]")
    .replace(/\bBearer\s+[A-Za-z0-9._~+/=-]+/gi, "Bearer [REDACTED]")
    .replace(/([?&](?:key|api_key|apiKey)=)[^&\s"']+/gi, "$1[REDACTED]")
    .replace(
      /((?:x-goog-api-key|authorization|apiKey|GEMINI_API_KEY)\s*[:=]\s*["']?)[^\s"',}]+/gi,
      "$1[REDACTED]"
    )
    .slice(0, 300);
}
