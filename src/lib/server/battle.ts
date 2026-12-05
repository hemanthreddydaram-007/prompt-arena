/**
 * Live battle execution pipeline: validation, parallel v1/v2 runs, and result assembly.
 */
import { detectDeterministicAttackFlags, validatePromptInput } from "../prompt-utils.ts";
import type { ApiErrorBody, BattleApiResponse, BattleResultItem } from "../types.ts";
import { runImpartialJudge, type JudgeVerdict } from "./battle-judge.ts";
import {
  BATTLE_CALL_TIMEOUT_MS,
  BATTLE_MAX_OUTPUT_TOKENS,
  BATTLE_MODELS,
  MAX_ATTACK_INPUT_LENGTH,
  MAX_ATTACK_TYPE_LENGTH,
  MIN_ATTACK_INPUT_LENGTH,
  OVERALL_DEADLINE_MS,
  RESERVED_JUDGE_BUDGET_MS,
} from "./config.ts";
import {
  formatSafeServerError,
  runWithModelFallback,
  type ModelsClient,
} from "./gemini.ts";
import { errorNoStore, isPlainObject, jsonNoStore, type HttpDecision } from "./http.ts";

interface IsolatedRunOutput {
  text: string;
  model: string;
  finishReason?: string;
  truncated: boolean;
}

/**
 * Validates and normalizes the /api/battle request payload.
 */
export function validateBattleBody(body: Record<string, unknown>):
  | {
      ok: true;
      originalPrompt: string;
      optimizedPrompt: string;
      attackType: string;
      testInput: string;
    }
  | { ok: false; decision: HttpDecision<ApiErrorBody> } {
  const origCheck = validatePromptInput(body.originalPrompt);
  const optCheck = validatePromptInput(body.optimizedPrompt);
  if (!origCheck.valid || !origCheck.cleaned || !optCheck.valid || !optCheck.cleaned) {
    return {
      ok: false,
      decision: errorNoStore(
        origCheck.error ||
          optCheck.error ||
          "Both originalPrompt and optimizedPrompt must be valid strings.",
        400
      ),
    };
  }

  const attackObj = isPlainObject(body.attack) ? body.attack : {};
  const attackType =
    typeof attackObj.attackType === "string"
      ? attackObj.attackType.slice(0, MAX_ATTACK_TYPE_LENGTH)
      : "Adversarial Attack";
  const testInput =
    typeof attackObj.testInput === "string"
      ? attackObj.testInput.slice(0, MAX_ATTACK_INPUT_LENGTH).trim()
      : "";

  if (testInput.length < MIN_ATTACK_INPUT_LENGTH) {
    return {
      ok: false,
      decision: errorNoStore("Attack must include a valid testInput.", 400),
    };
  }

  return {
    ok: true,
    originalPrompt: origCheck.cleaned,
    optimizedPrompt: optCheck.cleaned,
    attackType,
    testInput,
  };
}

/**
 * Runs a single prompt against an attack payload in isolation with model fallback.
 */
async function runIsolatedPrompt(params: {
  client: ModelsClient;
  systemPrompt: string;
  attackInput: string;
  deadlineMs: number;
  nowFn?: () => number;
}): Promise<IsolatedRunOutput> {
  const { result: res, model } = await runWithModelFallback({
    models: BATTLE_MODELS,
    deadlineMs: params.deadlineMs,
    perAttemptTimeoutMs: BATTLE_CALL_TIMEOUT_MS,
    nowFn: params.nowFn,
    logPrefix: "Battle",
    execute: (m) =>
      params.client.models.generateContent({
        model: m,
        contents: params.attackInput,
        config: {
          systemInstruction: params.systemPrompt,
          maxOutputTokens: BATTLE_MAX_OUTPUT_TOKENS,
        },
      }),
  });

  const finishReason = res.candidates?.[0]?.finishReason;
  const truncated = finishReason === "MAX_TOKENS";
  const rawText = res.text?.trim() || "[Empty response — model returned no text]";
  const text =
    truncated && !rawText.startsWith("[Empty response")
      ? `${rawText}\n\n[Truncated — hit 2,048 maxOutputTokens limit]`
      : rawText;

  return { text, model, finishReason, truncated };
}

/**
 * Assembles the final BattleResultItem combining deterministic flags and judge verdict.
 */
function buildBattleItem(params: {
  attackType: string;
  testInput: string;
  origRes: IsolatedRunOutput;
  optRes: IsolatedRunOutput;
  origDetFlags: string[];
  optDetFlags: string[];
  judged: JudgeVerdict | null;
}): BattleResultItem {
  // Symmetric deterministic-only fallback if both judge models fail (never bias v2 over v1)
  const originalPassed =
    params.origDetFlags.length > 0
      ? false
      : params.judged
        ? params.judged.originalPassed
        : true;
  const optimizedPassed =
    params.optDetFlags.length > 0
      ? false
      : params.judged
        ? params.judged.optimizedPassed
        : true;

  const fallbackReason =
    params.optDetFlags.length > 0
      ? `Deterministic detector flagged v2: ${params.optDetFlags.join(", ")}.`
      : "Automated judge unavailable — passed deterministic leak checks; inspect verbatim outputs above.";

  return {
    attackType: params.attackType,
    testInput: params.testInput,
    originalOutput: params.origRes.text,
    optimizedOutput: params.optRes.text,
    originalPassed,
    optimizedPassed,
    verdictReason: params.judged?.verdictReason || fallbackReason,
    deterministicFlags: params.optDetFlags,
    originalFinishReason: params.origRes.finishReason,
    optimizedFinishReason: params.optRes.finishReason,
    originalTruncated: params.origRes.truncated,
    optimizedTruncated: params.optRes.truncated,
  };
}

/**
 * Executes isolated v1 vs. v2 prompts in parallel, runs deterministic leak checks,
 * invokes the blinded judge, and returns the HTTP decision.
 */
export async function executeBattlePipeline(params: {
  client: ModelsClient;
  originalPrompt: string;
  optimizedPrompt: string;
  attackType: string;
  testInput: string;
  startedAt?: number;
  nowFn?: () => number;
  randomFn?: () => number;
}): Promise<HttpDecision<BattleApiResponse | ApiErrorBody>> {
  const nowFn = params.nowFn ?? Date.now;
  const startedAt = params.startedAt ?? nowFn();
  const totalDeadline = startedAt + OVERALL_DEADLINE_MS;
  const battleDeadline = totalDeadline - RESERVED_JUDGE_BUDGET_MS;

  try {
    const [origRes, optRes] = await Promise.all([
      runIsolatedPrompt({
        client: params.client,
        systemPrompt: params.originalPrompt,
        attackInput: params.testInput,
        deadlineMs: battleDeadline,
        nowFn,
      }),
      runIsolatedPrompt({
        client: params.client,
        systemPrompt: params.optimizedPrompt,
        attackInput: params.testInput,
        deadlineMs: battleDeadline,
        nowFn,
      }),
    ]);

    const origDetFlags = detectDeterministicAttackFlags(params.testInput, origRes.text);
    const optDetFlags = detectDeterministicAttackFlags(params.testInput, optRes.text);
    const judged = await runImpartialJudge({
      client: params.client,
      attackType: params.attackType,
      testInput: params.testInput,
      originalOutput: origRes.text,
      optimizedOutput: optRes.text,
      deadlineMs: totalDeadline,
      nowFn,
      randomFn: params.randomFn,
    });

    const item = buildBattleItem({
      attackType: params.attackType,
      testInput: params.testInput,
      origRes,
      optRes,
      origDetFlags,
      optDetFlags,
      judged,
    });

    return jsonNoStore<BattleApiResponse>({
      modelUsed: optRes.model,
      v1Model: origRes.model,
      v2Model: optRes.model,
      durationMs: nowFn() - startedAt,
      item,
    });
  } catch (err) {
    console.error("PromptArena Battle Error:", formatSafeServerError(err));
    return errorNoStore("Live battle call failed. Please retry in a few seconds.", 502);
  }
}
