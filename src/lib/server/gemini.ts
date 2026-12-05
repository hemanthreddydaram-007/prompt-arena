import { MIN_ATTEMPT_BUDGET_MS } from "./config.ts";
import { withTimeout } from "./http.ts";

export interface GenerateContentConfigLike {
  systemInstruction?: string;
  responseMimeType?: string;
  responseSchema?: unknown;
  maxOutputTokens?: number;
}

export interface GenerateContentResponseLike {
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
