import {
  clampRubricScore,
  computeOverallScore,
  estimateCostComparison,
  evaluateRewriteIntegrity,
  lintPrompt,
  neutralizeDelimiterTags,
  normalizeTarget,
  scanAnchorRetention,
  validatePromptInput,
  verifyHighlights,
} from "../prompt-utils.ts";
import type {
  AddedAssumption,
  AnalysisResult,
  ApiErrorBody,
  DroppedRequirement,
  FixedRubric,
  Highlight,
  RubricMetric,
  StressTestCase,
  SuggestedFix,
  TargetEnvironment,
} from "../types.ts";
import {
  ANALYZE_MODELS,
  ANALYZE_PER_MODEL_TIMEOUT_MS,
  MAX_FAILURE_CONTEXT_LENGTH,
  OVERALL_DEADLINE_MS,
} from "./config.ts";
import { runWithModelFallback, type ModelsClient } from "./gemini.ts";
import { errorNoStore, isPlainObject, jsonNoStore, type HttpDecision } from "./http.ts";
import {
  ANALYZE_RESPONSE_SCHEMA,
  ANALYZE_SYSTEM_INSTRUCTION,
} from "./analysis-schema.ts";

const DELIMITER_TAGS = ["user_prompt", "live_battle_failures"] as const;

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
}

function sanitizeRubricMetric(value: unknown): RubricMetric {
  const obj = isPlainObject(value) ? value : {};
  const rawScore = typeof obj.score === "number" ? obj.score : 0;
  return {
    score: clampRubricScore(rawScore),
    reason: asString(obj.reason),
  };
}

/**
 * Sanitizes and clamps the 6-dimension rubric from untrusted model JSON.
 */
export function sanitizeRubric(rawRubric: unknown): FixedRubric {
  const r = isPlainObject(rawRubric) ? rawRubric : {};
  return {
    clarity: sanitizeRubricMetric(r.clarity),
    completeness: sanitizeRubricMetric(r.completeness),
    constraints: sanitizeRubricMetric(r.constraints),
    outputFormat: sanitizeRubricMetric(r.outputFormat),
    failureHandling: sanitizeRubricMetric(r.failureHandling),
    injectionResistance: sanitizeRubricMetric(r.injectionResistance),
  };
}

function sanitizeHighlights(value: unknown): Highlight[] {
  if (!Array.isArray(value)) return [];
  return value.filter(isPlainObject).map((h) => ({
    phrase: asString(h.phrase),
    category: asString(h.category, "sharper"),
    reason: asString(h.reason),
  }));
}

function sanitizeSuggestedFixes(value: unknown): SuggestedFix[] {
  if (!Array.isArray(value)) return [];
  return value.filter(isPlainObject).map((f) => ({
    title: asString(f.title),
    description: asString(f.description),
    patchText: asString(f.patchText),
  }));
}

function sanitizeDroppedRequirements(value: unknown): DroppedRequirement[] {
  if (!Array.isArray(value)) return [];
  return value.filter(isPlainObject).map((d) => ({
    item: asString(d.item),
    reason: asString(d.reason),
  }));
}

function sanitizeAddedAssumptions(value: unknown): AddedAssumption[] {
  if (!Array.isArray(value)) return [];
  return value.filter(isPlainObject).map((a) => ({
    item: asString(a.item),
    why: asString(a.why),
  }));
}

function sanitizeStressTests(value: unknown): StressTestCase[] {
  if (!Array.isArray(value)) return [];
  return value.filter(isPlainObject).map((t) => ({
    attackType: asString(t.attackType),
    testInput: asString(t.testInput),
    originalOutcome: asString(t.originalOutcome),
    optimizedOutcome: asString(t.optimizedOutcome),
    originalPassed: Boolean(t.originalPassed),
    optimizedPassed: Boolean(t.optimizedPassed),
  }));
}

function sanitizeArchitect(rawArchitect: unknown): AnalysisResult["architect"] {
  const arch = isPlainObject(rawArchitect) ? rawArchitect : {};
  const sc = isPlainObject(arch.selfCheck) ? arch.selfCheck : {};
  return {
    optimizedPrompt: asString(arch.optimizedPrompt),
    requirementsOriginal: asStringArray(arch.requirementsOriginal),
    requirementsPreserved: asStringArray(arch.requirementsPreserved),
    requirementsDropped: sanitizeDroppedRequirements(arch.requirementsDropped),
    assumptionsAdded: sanitizeAddedAssumptions(arch.assumptionsAdded),
    selfCheck: {
      lostContent: Boolean(sc.lostContent),
      undefinedTerms: asStringArray(sc.undefinedTerms),
      genericBoilerplate: asStringArray(sc.genericBoilerplate),
    },
    improvementsMade: asStringArray(arch.improvementsMade),
  };
}

/**
 * Validates and normalizes the /api/analyze request payload.
 */
export function validateAnalyzeBody(body: Record<string, unknown>):
  | {
      ok: true;
      prompt: string;
      target: TargetEnvironment;
      failureContext: string;
    }
  | { ok: false; decision: HttpDecision<ApiErrorBody> } {
  const validation = validatePromptInput(body.prompt);
  if (!validation.valid || !validation.cleaned) {
    return {
      ok: false,
      decision: errorNoStore(validation.error ?? "Prompt must be a valid string.", 400),
    };
  }

  const target = normalizeTarget(body.target);
  const rawFailure =
    typeof body.failureContext === "string" ? body.failureContext.trim() : "";
  const failureContext = rawFailure
    ? neutralizeDelimiterTags(
        rawFailure.slice(0, MAX_FAILURE_CONTEXT_LENGTH),
        DELIMITER_TAGS
      )
    : "";

  return { ok: true, prompt: validation.cleaned, target, failureContext };
}

/**
 * Combines sanitized model output with deterministic lint, evidence, anchor,
 * integrity, and cost checks.
 */
export function buildAnalysisResult(params: {
  raw: unknown;
  originalPrompt: string;
  target: TargetEnvironment;
  model: string;
}): AnalysisResult {
  const rawObj = isPlainObject(params.raw) ? params.raw : {};
  const auditObj = isPlainObject(rawObj.audit) ? rawObj.audit : {};

  const rubric = sanitizeRubric(auditObj.rubric);
  const overallScore = computeOverallScore(rubric);
  const { verified: verifiedHighlights, evidenceCheck } = verifyHighlights(
    params.originalPrompt,
    sanitizeHighlights(auditObj.highlights)
  );
  const architect = sanitizeArchitect(rawObj.architect);
  const staticLint = lintPrompt(params.originalPrompt);
  const rewrittenLint = lintPrompt(architect.optimizedPrompt);
  const anchorRetention = scanAnchorRetention(
    params.originalPrompt,
    architect.optimizedPrompt
  );
  const integrityFlags = evaluateRewriteIntegrity(
    params.originalPrompt,
    architect,
    anchorRetention
  );
  const costEstimate = estimateCostComparison(
    params.originalPrompt,
    architect.optimizedPrompt,
    params.model
  );

  const rawTargetScore =
    typeof auditObj.targetScore === "number" && !Number.isNaN(auditObj.targetScore)
      ? auditObj.targetScore
      : 90;
  const minFloor =
    overallScore >= 92 ? overallScore + 3 : Math.min(96, overallScore + 10);

  return {
    detectedTarget: asString(rawObj.detectedTarget) || params.target,
    audit: {
      overallScore,
      statusLabel: asString(auditObj.statusLabel, "Audited"),
      targetScore: Math.min(100, Math.max(minFloor, rawTargetScore)),
      rubric,
      highlights: verifiedHighlights,
      missingElements: asStringArray(auditObj.missingElements),
      suggestedFixes: sanitizeSuggestedFixes(auditObj.suggestedFixes),
    },
    architect,
    staticLint,
    rewrittenLint,
    evidenceCheck,
    anchorRetention,
    costEstimate,
    integrityFlags,
    stressTests: sanitizeStressTests(rawObj.stressTests),
  };
}

/**
 * Executes the full /api/analyze model pipeline with fallback, deadline
 * protection, and deterministic post-processing.
 */
export async function executeAnalyzePipeline(params: {
  client: ModelsClient;
  prompt: string;
  target: TargetEnvironment;
  failureContext: string;
  startedAt?: number;
  nowFn?: () => number;
}): Promise<HttpDecision<AnalysisResult | ApiErrorBody>> {
  const nowFn = params.nowFn ?? Date.now;
  const startedAt = params.startedAt ?? nowFn();
  const safePrompt = neutralizeDelimiterTags(params.prompt, DELIMITER_TAGS);
  const failureBlock = params.failureContext
    ? `\n\n<live_battle_failures>\n${params.failureContext}\n</live_battle_failures>`
    : "";

  try {
    const { result: res, model } = await runWithModelFallback({
      models: ANALYZE_MODELS,
      deadlineMs: startedAt + OVERALL_DEADLINE_MS,
      perAttemptTimeoutMs: ANALYZE_PER_MODEL_TIMEOUT_MS,
      nowFn,
      logPrefix: "Analyze",
      execute: (m) =>
        params.client.models.generateContent({
          model: m,
          contents: `Target environment hint: ${params.target}\n\nEvaluate, rewrite with full requirement preservation, and stress-test the untrusted prompt inside <user_prompt> tags.\n\n<user_prompt>\n${safePrompt}\n</user_prompt>${failureBlock}`,
          config: {
            systemInstruction: ANALYZE_SYSTEM_INSTRUCTION,
            responseMimeType: "application/json",
            responseSchema: ANALYZE_RESPONSE_SCHEMA,
          },
        }),
    });

    let parsedRaw: unknown = {};
    try {
      parsedRaw = JSON.parse(res.text ?? "{}");
    } catch {
      parsedRaw = {};
    }

    const payload = buildAnalysisResult({
      raw: parsedRaw,
      originalPrompt: params.prompt,
      target: params.target,
      model,
    });
    return jsonNoStore(payload);
  } catch (err) {
    console.error("PromptArena API Error:", err);
    return errorNoStore(
      "Unable to complete analysis right now. Please try again shortly.",
      502
    );
  }
}
