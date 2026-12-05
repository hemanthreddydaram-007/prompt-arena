import { GEMINI_INPUT_RATES_PER_1M } from "./config.ts";
import type { CostEstimate, EvidenceCheck, FixedRubric, Highlight } from "./types.ts";

/**
 * Counts whitespace-separated words in text.
 */
export function countWords(text: string): number {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

/**
 * Approximates token count from word count using a 1.4x multiplier.
 */
export function estimateTokens(wordCount: number): number {
  return Math.max(1, Math.round(wordCount * 1.4));
}

/**
 * Clamps a rubric score to an integer in 0..5.
 */
export function clampRubricScore(score: number): number {
  if (typeof score !== "number" || Number.isNaN(score)) return 0;
  return Math.min(5, Math.max(0, Math.round(score)));
}

/**
 * Computes the overall 0..100 score from the 6-metric rubric.
 */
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

/**
 * Deterministically verifies every LLM highlight exists verbatim (case-insensitive)
 * in the original prompt, dropping any hallucinated or duplicate findings.
 */
export function verifyHighlights(
  prompt: string,
  highlights: Highlight[] = []
): { verified: Highlight[]; evidenceCheck: EvidenceCheck } {
  const lowerPrompt = prompt.toLowerCase();
  const seen = new Set<string>();
  const verified: Highlight[] = [];
  let droppedCount = 0;

  for (const h of highlights) {
    const phrase = typeof h?.phrase === "string" ? h.phrase.trim() : "";
    const key = phrase.toLowerCase();
    if (phrase.length < 2 || !lowerPrompt.includes(key) || seen.has(key)) {
      droppedCount += 1;
      continue;
    }
    seen.add(key);
    verified.push({ ...h, phrase });
  }

  return {
    verified,
    evidenceCheck: {
      verifiedCount: verified.length,
      droppedCount,
    },
  };
}

/**
 * Estimates input token cost per 1,000 calls for v1 vs. v2 prompts.
 */
export function estimateCostComparison(
  originalPrompt: string,
  optimizedPrompt: string,
  modelId = "gemini-3.6-flash"
): CostEstimate {
  const rateInfo =
    GEMINI_INPUT_RATES_PER_1M[modelId] ?? GEMINI_INPUT_RATES_PER_1M["gemini-3.6-flash"];
  const originalTokens = estimateTokens(countWords(originalPrompt));
  const optimizedTokens = estimateTokens(countWords(optimizedPrompt));
  const originalPer1kUsd = Number(((originalTokens / 1000) * rateInfo.rate).toFixed(4));
  const optimizedPer1kUsd = Number(((optimizedTokens / 1000) * rateInfo.rate).toFixed(4));

  return {
    modelLabel: rateInfo.label,
    inputRatePer1M: rateInfo.rate,
    originalTokens,
    optimizedTokens,
    originalPer1kUsd,
    optimizedPer1kUsd,
  };
}

/**
 * Splits a prompt into non-overlapping highlighted and plain segments.
 */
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
