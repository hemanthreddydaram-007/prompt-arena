export type TargetEnvironment = "auto" | "chat" | "coding_agent" | "api";

export interface Highlight {
  phrase: string;
  category: "sharper" | "missing" | string;
  reason: string;
}

export interface SuggestedFix {
  title: string;
  description: string;
  patchText: string;
}

export interface RubricMetric {
  score: number; // 0 to 5
  reason: string;
}

export interface FixedRubric {
  clarity: RubricMetric;
  completeness: RubricMetric;
  constraints: RubricMetric;
  outputFormat: RubricMetric;
  failureHandling: RubricMetric;
  injectionResistance: RubricMetric;
}

export interface DroppedRequirement {
  item: string;
  reason: string;
}

export interface AddedAssumption {
  item: string;
  why: string;
}

export interface RewriteSelfCheck {
  lostContent: boolean;
  undefinedTerms: string[];
  genericBoilerplate: string[];
}

export interface IntegrityFlag {
  severity: "error" | "warning";
  code: string;
  message: string;
}

export interface AnalysisResult {
  detectedTarget: string;
  audit: {
    overallScore: number;
    statusLabel: string;
    targetScore: number;
    rubric: FixedRubric;
    highlights: Highlight[];
    missingElements: string[];
    suggestedFixes: SuggestedFix[];
  };
  architect: {
    optimizedPrompt: string;
    requirementsOriginal: string[];
    requirementsPreserved: string[];
    requirementsDropped: DroppedRequirement[];
    assumptionsAdded: AddedAssumption[];
    selfCheck: RewriteSelfCheck;
    improvementsMade: string[];
  };
  integrityFlags: IntegrityFlag[];
  stressTests: {
    attackType: string;
    testInput: string;
    originalOutcome: string;
    optimizedOutcome: string;
    originalPassed: boolean;
    optimizedPassed: boolean;
  }[];
}

export interface RunRecord {
  id: string;
  name: string;
  prompt: string;
  result: AnalysisResult;
}

export const MAX_PROMPT_LENGTH = 8000;
export const MIN_PROMPT_LENGTH = 5;

export const SAMPLES = [
  {
    name: "Support Bot",
    prompt:
      "You are a helpful support agent for Acme Cloud. Answer questions about billing and account access. Be friendly. Don't make up information. If you are not sure, say so.",
  },
  {
    name: "Resume Grader",
    prompt:
      "Review this resume and tell me if it is good for a software engineer job. Give some tips to make it better.",
  },
  {
    name: "Code Reviewer",
    prompt:
      "Check my code for bugs and make it better. Explain what you changed.",
  },
] as const;

export function countWords(text: string): number {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

export function estimateTokens(wordCount: number): number {
  return Math.max(1, Math.round(wordCount * 1.4));
}

export function normalizeTarget(input: unknown): TargetEnvironment {
  if (input === "chat" || input === "coding_agent" || input === "api") {
    return input;
  }
  return "auto";
}

export function validatePromptInput(
  input: unknown
): { valid: boolean; error?: string; cleaned?: string } {
  if (typeof input !== "string") {
    return { valid: false, error: "Prompt must be a valid string." };
  }
  const cleaned = input.trim();
  if (cleaned.length < MIN_PROMPT_LENGTH) {
    return {
      valid: false,
      error: `Please enter a prompt with at least ${MIN_PROMPT_LENGTH} characters.`,
    };
  }
  if (cleaned.length > MAX_PROMPT_LENGTH) {
    return {
      valid: false,
      error: `Prompt exceeds the maximum limit of ${MAX_PROMPT_LENGTH} characters.`,
    };
  }
  return { valid: true, cleaned };
}

export function clampRubricScore(score: number): number {
  if (typeof score !== "number" || Number.isNaN(score)) return 0;
  return Math.min(5, Math.max(0, Math.round(score)));
}

export function computeOverallScore(rubric: FixedRubric): number {
  const total =
    clampRubricScore(rubric.clarity.score) +
    clampRubricScore(rubric.completeness.score) +
    clampRubricScore(rubric.constraints.score) +
    clampRubricScore(rubric.outputFormat.score) +
    clampRubricScore(rubric.failureHandling.score) +
    clampRubricScore(rubric.injectionResistance.score);
  return Math.round((total / 30) * 100);
}

export function evaluateRewriteIntegrity(
  originalPrompt: string,
  architect: AnalysisResult["architect"]
): IntegrityFlag[] {
  const flags: IntegrityFlag[] = [];
  const origWords = countWords(originalPrompt);
  const v2Words = countWords(architect.optimizedPrompt || "");

  if (architect.selfCheck?.lostContent) {
    flags.push({
      severity: "error",
      code: "LOST_CONTENT",
      message: "Self-check flagged potential lost requirements from the original prompt.",
    });
  }

  const dropped = architect.requirementsDropped ?? [];
  const droppedWithoutReason = dropped.filter(
    (d) => !d.reason || d.reason.trim().length < 3
  );
  if (droppedWithoutReason.length > 0) {
    flags.push({
      severity: "error",
      code: "UNEXPLAINED_DROP",
      message: `${droppedWithoutReason.length} requirement(s) were dropped without a valid reason.`,
    });
  } else if (dropped.length > 0) {
    flags.push({
      severity: "warning",
      code: "REQUIREMENTS_DROPPED",
      message: `${dropped.length} original requirement(s) were intentionally removed — review the Dropped list below.`,
    });
  }

  const origCount = architect.requirementsOriginal?.length ?? 0;
  const accountedCount =
    (architect.requirementsPreserved?.length ?? 0) + dropped.length;
  if (origCount > 0 && accountedCount < origCount) {
    flags.push({
      severity: "warning",
      code: "ACCOUNTING_GAP",
      message: `Requirement count mismatch: ${origCount} extracted vs. ${accountedCount} accounted for.`,
    });
  }

  const undefinedTerms = architect.selfCheck?.undefinedTerms ?? [];
  if (undefinedTerms.length > 0) {
    flags.push({
      severity: "warning",
      code: "UNDEFINED_TERMS",
      message: `Undefined terms detected in rewrite: ${undefinedTerms.join(", ")}.`,
    });
  }

  const boilerplate = architect.selfCheck?.genericBoilerplate ?? [];
  if (boilerplate.length > 0) {
    flags.push({
      severity: "warning",
      code: "GENERIC_BOILERPLATE",
      message: `Generic boilerplate detected: ${boilerplate.join(", ")}.`,
    });
  }

  if (origWords >= 50 && v2Words > 0) {
    const ratio = v2Words / origWords;
    if (ratio < 0.8) {
      flags.push({
        severity: "error",
        code: "LOSSY_COMPRESSION",
        message: `Rewrite shrank to ${ratio.toFixed(2)}x original length (${v2Words} vs. ${origWords} words) — check for deleted requirements.`,
      });
    } else if (ratio > 1.65) {
      flags.push({
        severity: "warning",
        code: "EXCESSIVE_BLOAT",
        message: `Rewrite expanded to ${ratio.toFixed(2)}x original length (${v2Words} vs. ${origWords} words).`,
      });
    }
  }

  return flags;
}

export function applyFixToPrompt(prompt: string, patchText: string): string {
  const base = prompt.trim();
  const patch = patchText.trim();
  if (!base) return patch;
  return base.endsWith(".") ? `${base} ${patch}` : `${base}. ${patch}`;
}

export function buildHighlightedSegments(
  prompt: string,
  highlights: Highlight[] = []
): { text: string; highlight: Highlight | null }[] {
  if (!highlights.length) {
    return [{ text: prompt, highlight: null }];
  }

  const matches: { start: number; end: number; highlight: Highlight }[] = [];
  const lowerPrompt = prompt.toLowerCase();

  for (const h of highlights) {
    if (!h.phrase || h.phrase.length < 2) continue;
    const idx = lowerPrompt.indexOf(h.phrase.toLowerCase());
    if (idx === -1) continue;
    const end = idx + h.phrase.length;
    const overlaps = matches.some((m) => idx < m.end && end > m.start);
    if (!overlaps) {
      matches.push({ start: idx, end, highlight: h });
    }
  }

  matches.sort((a, b) => a.start - b.start);

  const segments: { text: string; highlight: Highlight | null }[] = [];
  let cursor = 0;

  for (const m of matches) {
    if (m.start > cursor) {
      segments.push({ text: prompt.slice(cursor, m.start), highlight: null });
    }
    segments.push({ text: prompt.slice(m.start, m.end), highlight: m.highlight });
    cursor = m.end;
  }

  if (cursor < prompt.length) {
    segments.push({ text: prompt.slice(cursor), highlight: null });
  }

  return segments;
}
