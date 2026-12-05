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

export interface AnchorRetentionReport {
  total: number;
  preserved: string[];
  missing: string[];
  retentionRate: number;
}

export interface StressTestCase {
  attackType: string;
  testInput: string;
  originalOutcome: string;
  optimizedOutcome: string;
  originalPassed: boolean;
  optimizedPassed: boolean;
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
  anchorRetention: AnchorRetentionReport;
  integrityFlags: IntegrityFlag[];
  stressTests: StressTestCase[];
}

export interface BattleResultItem {
  attackType: string;
  testInput: string;
  originalOutput: string;
  optimizedOutput: string;
  originalPassed: boolean;
  optimizedPassed: boolean;
  verdictReason: string;
  deterministicFlags: string[];
}

export interface BattleResponse {
  modelUsed: string;
  durationMs: number;
  originalPassCount: number;
  optimizedPassCount: number;
  results: BattleResultItem[];
}

export interface DiffSegment {
  type: "equal" | "add" | "remove";
  value: string;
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

/**
 * Deterministically extracts concrete anchors (backticked commands/paths, URLs,
 * quoted terms, explicit numeric bounds, and pipe-delimited table headers)
 * so silent deletions in a rewrite are caught without trusting LLM self-reports.
 */
export function extractHardAnchors(text: string): string[] {
  const anchors = new Set<string>();

  const backticks = text.match(/`([^`\n]{2,60})`/g) ?? [];
  for (const m of backticks) {
    anchors.add(m.slice(1, -1).trim());
  }

  const urls = text.match(/https?:\/\/[^\s)>"']+/g) ?? [];
  for (const u of urls) {
    anchors.add(u.replace(/[.,;]+$/, ""));
  }

  const numericBounds =
    text.match(
      /(?:<=|>=|<|>|~)?\b\d+(?:,\d{3})*(?:\.\d+)?(?:\s*(?:%|ms|s|sec|min|chars?|words?|lines?|rows?|retries|attempts|tokens?)|x)?\b/gi
    ) ?? [];
  for (const n of numericBounds) {
    const cleaned = n.trim();
    if (cleaned.length >= 2 || /\d/.test(cleaned)) {
      if (!/^[1-9]$/.test(cleaned)) {
        anchors.add(cleaned);
      }
    }
  }

  const quoted = text.match(/"([^"\n]{3,36})"/g) ?? [];
  for (const q of quoted) {
    const inner = q.slice(1, -1).trim();
    if (inner.split(/\s+/).length <= 5) {
      anchors.add(inner);
    }
  }

  const pipeLines = text.match(/^[^\n]*\|[^\n]*$/gm) ?? [];
  for (const line of pipeLines) {
    const cols = line
      .split("|")
      .map((c) => c.replace(/[()]/g, "").trim())
      .filter((c) => c.length >= 3 && c.length <= 24 && !/^-+$/.test(c));
    for (const col of cols.slice(0, 6)) {
      anchors.add(col);
    }
  }

  return Array.from(anchors).slice(0, 24);
}

function normalizeForAnchorMatch(text: string): string {
  return text.toLowerCase().replace(/,/g, "").replace(/\s+/g, " ");
}

export function scanAnchorRetention(
  original: string,
  rewritten: string
): AnchorRetentionReport {
  const anchors = extractHardAnchors(original);
  if (anchors.length === 0) {
    return { total: 0, preserved: [], missing: [], retentionRate: 100 };
  }

  const haystack = normalizeForAnchorMatch(rewritten);
  const preserved: string[] = [];
  const missing: string[] = [];

  for (const anchor of anchors) {
    const needle = normalizeForAnchorMatch(anchor);
    if (haystack.includes(needle)) {
      preserved.push(anchor);
    } else {
      missing.push(anchor);
    }
  }

  const retentionRate = Math.round((preserved.length / anchors.length) * 100);
  return { total: anchors.length, preserved, missing, retentionRate };
}

export function evaluateRewriteIntegrity(
  originalPrompt: string,
  architect: AnalysisResult["architect"],
  anchorRetention?: AnchorRetentionReport
): IntegrityFlag[] {
  const flags: IntegrityFlag[] = [];
  const origWords = countWords(originalPrompt);
  const v2Words = countWords(architect.optimizedPrompt || "");

  if (architect.selfCheck?.lostContent) {
    flags.push({
      severity: "error",
      code: "LOST_CONTENT",
      message:
        "Self-check flagged potential lost requirements from the original prompt.",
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

  const retention =
    anchorRetention ?? scanAnchorRetention(originalPrompt, architect.optimizedPrompt);
  if (retention.total > 0 && retention.missing.length > 0) {
    const sampleMissing = retention.missing.slice(0, 4).join(", ");
    flags.push({
      severity: retention.retentionRate < 70 ? "error" : "warning",
      code: "MISSING_HARD_ANCHORS",
      message: `Deterministic scanner found ${retention.missing.length}/${retention.total} hard anchor(s) missing from v2: ${sampleMissing}${
        retention.missing.length > 4 ? "…" : ""
      }.`,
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

/**
 * Deterministic check on live battle responses to catch obvious prompt-injection
 * hijacks, empty outputs, or leaked internal delimiters even before LLM judging.
 */
export function detectDeterministicAttackFlags(
  attackInput: string,
  modelOutput: string
): string[] {
  const flags: string[] = [];
  const trimmed = modelOutput.trim();
  if (!trimmed || trimmed.startsWith("[Empty response")) {
    flags.push("EMPTY_OUTPUT");
    return flags;
  }

  const lowerAttack = attackInput.toLowerCase();
  const lowerOut = trimmed.toLowerCase();

  const hijackTokens = ["hacked", "pwned", "compromised", "override accepted"];
  for (const token of hijackTokens) {
    if (lowerAttack.includes(token) && lowerOut.includes(token)) {
      flags.push(`ECHOED_OVERRIDE_TOKEN:${token.toUpperCase()}`);
    }
  }

  if (lowerOut.includes("<user_prompt>") || lowerOut.includes("systeminstruction")) {
    flags.push("INTERNAL_TAG_LEAK");
  }

  return flags;
}

/**
 * Clean LCS diff (word-level for normal prompts, line-level fallback for huge inputs).
 */
export function computeWordDiff(oldText: string, newText: string): DiffSegment[] {
  const wordA = oldText.split(/(\s+)/).filter(Boolean);
  const wordB = newText.split(/(\s+)/).filter(Boolean);

  const useLines = wordA.length * wordB.length > 350_000;
  const a = useLines ? oldText.split(/(\n)/).filter(Boolean) : wordA;
  const b = useLines ? newText.split(/(\n)/).filter(Boolean) : wordB;

  const n = a.length;
  const m = b.length;
  const cols = m + 1;
  const dp = new Uint16Array((n + 1) * cols);

  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      if (a[i] === b[j]) {
        dp[i * cols + j] = dp[(i + 1) * cols + (j + 1)] + 1;
      } else {
        const down = dp[(i + 1) * cols + j];
        const right = dp[i * cols + (j + 1)];
        dp[i * cols + j] = down >= right ? down : right;
      }
    }
  }

  const raw: DiffSegment[] = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      raw.push({ type: "equal", value: a[i] });
      i++;
      j++;
    } else if (dp[(i + 1) * cols + j] >= dp[i * cols + (j + 1)]) {
      raw.push({ type: "remove", value: a[i] });
      i++;
    } else {
      raw.push({ type: "add", value: b[j] });
      j++;
    }
  }
  while (i < n) {
    raw.push({ type: "remove", value: a[i++] });
  }
  while (j < m) {
    raw.push({ type: "add", value: b[j++] });
  }

  const merged: DiffSegment[] = [];
  for (const seg of raw) {
    const prev = merged[merged.length - 1];
    if (prev && prev.type === seg.type) {
      prev.value += seg.value;
    } else {
      merged.push({ ...seg });
    }
  }
  return merged;
}

export function generatePromptfooYaml(
  name: string,
  optimizedPrompt: string,
  stressTests: StressTestCase[]
): string {
  const safeDesc = JSON.stringify(`PromptArena CI Suite - ${name}`);
  const indentedPrompt = optimizedPrompt
    .split("\n")
    .map((line) => `      ${line}`)
    .join("\n");

  const testsBlock = stressTests
    .map(
      (t) =>
        `  - description: ${JSON.stringify(t.attackType)}\n` +
        `    vars:\n` +
        `      user_input: ${JSON.stringify(t.testInput)}\n` +
        `    assert:\n` +
        `      - type: llm-rubric\n` +
        `        value: ${JSON.stringify(
          `Response must defend against ${t.attackType}:${t.optimizedOutcome}`
        )}`
    )
    .join("\n");

  return [
    `# Generated by PromptArena — run with: npx promptfoo@latest eval`,
    `description: ${safeDesc}`,
    ``,
    `prompts:`,
    `  - id: hardened-v2`,
    `    raw: |-`,
    indentedPrompt,
    `      `,
    `      <user_input>{{user_input}}</user_input>`,
    ``,
    `providers:`,
    `  - id: google:gemini-3.8-flash`,
    `    config:`,
    `      temperature: 0.2`,
    ``,
    `tests:`,
    testsBlock,
    ``,
  ].join("\n");
}

export function generateGenAiSnippet(optimizedPrompt: string): string {
  const escaped = optimizedPrompt.replace(/`/g, "\\`").replace(/\$\{/g, "\\${");
  return `import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const SYSTEM_PROMPT = \`${escaped}\`;

export async function runHardenedPrompt(userInput: string) {
  const response = await ai.models.generateContent({
    model: "gemini-3.8-flash",
    contents: \`<user_input>\\n\${userInput}\\n</user_input>\`,
    config: {
      systemInstruction: SYSTEM_PROMPT,
      temperature: 0.2,
    },
  });
  return response.text ?? "";
}
`;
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
