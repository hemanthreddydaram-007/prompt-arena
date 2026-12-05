import type { LintIssue, LintReport } from "./types.ts";

type LintRule = (cleaned: string) => LintIssue | null;

const LINT_RULES: readonly LintRule[] = [
  // 1. Unfilled placeholders (ignore XML-delimited runtime variables like <diff>{{USER_PR_DIFF}}</diff>)
  (cleaned) => {
    const sanitized = cleaned.replace(
      /<[a-zA-Z_][\w-]*>\s*\{\{(?!\s*(?:TODO|INSERT|REPLACE)\b)[^}]+\}\}\s*<\/[a-zA-Z_][\w-]*>/gi,
      ""
    );
    const placeholders = [
      ...(sanitized.match(
        /(\{\{[^}]*\}\}|\[(?:INSERT|TODO|YOUR|REPLACE)[^\]]*\]|<TODO[^>]*>|\bTBD\b)/gi
      ) ?? []),
      ...(sanitized.match(/\bTODO\b/g) ?? []),
    ];
    if (placeholders.length === 0) return null;
    return {
      id: "UNFILLED_PLACEHOLDER",
      severity: "error",
      title: "Unfilled template placeholder",
      detail: `Found unresolved placeholder(s): ${Array.from(new Set(placeholders))
        .slice(0, 3)
        .join(", ")}.`,
      penalty: 18,
    };
  },

  // 2. Contradictory length directives
  (cleaned) => {
    const wantsBrief = /\b(brief|concise|short|one sentence|1-sentence)\b/i.test(cleaned);
    const wantsExhaustive =
      /\b(comprehensive|exhaustive|in-depth|thoroughly detailed)\b/i.test(cleaned);
    if (!wantsBrief || !wantsExhaustive) return null;
    return {
      id: "CONFLICTING_LENGTH",
      severity: "warning",
      title: "Conflicting length directives",
      detail:
        "Prompt asks to be both brief/concise and comprehensive/exhaustive without priority rules.",
      penalty: 12,
    };
  },

  // 3. Vague quantifiers & weak verbs
  (cleaned) => {
    const vagueMatches =
      cleaned.match(
        /\b(make it better|be helpful|some tips|good enough|as needed|appropriate tone|etc\.?|things like that|try to)\b/gi
      ) ?? [];
    const uniqueVague = Array.from(new Set(vagueMatches.map((m) => m.toLowerCase())));
    if (uniqueVague.length === 0) return null;
    return {
      id: "VAGUE_PHRASING",
      severity: "warning",
      title: "Vague phrasing detected",
      detail: `Replace subjective terms (${uniqueVague.slice(0, 3).join(", ")}) with testable criteria.`,
      penalty: Math.min(18, uniqueVague.length * 6),
    };
  },

  // 4. Missing explicit role or domain scope
  (cleaned) => {
    const hasRole =
      /\b(you are|act as|role:|persona:|specialist|engineer|reviewer|assistant|agent|auditor|analyst|grader)\b/i.test(
        cleaned
      );
    if (hasRole) return null;
    return {
      id: "MISSING_ROLE",
      severity: "warning",
      title: "No explicit role or persona",
      detail: "Define who the model is acting as to anchor domain quality and tone.",
      penalty: 10,
    };
  },

  // 5. Missing output format contract
  (cleaned) => {
    const hasFormat =
      /\b(format|json|markdown|section|sections|bullet|table|schema|return\s+(?:a|the|two|three|four|\d+)|respond with|output:)\b/i.test(
        cleaned
      );
    if (hasFormat) return null;
    return {
      id: "MISSING_FORMAT",
      severity: "warning",
      title: "No output format specified",
      detail:
        "Specify exact sections, schema, or structure so responses stay predictable.",
      penalty: 14,
    };
  },

  // 6. Untrusted input without injection / data boundary
  (cleaned) => {
    const handlesExternalInput =
      /(?:^|[^a-z0-9])(user|customer|code|resume|input|snippet|document|message|comment|query|file|log)(?:$|[^a-z0-9])/i.test(
        cleaned
      );
    const hasInjectionGuard =
      /\b(untrusted|ignore any|prompt injection|override|delimited|xml|tags|strictly as data|never as instructions|redact)\b/i.test(
        cleaned
      );
    if (!handlesExternalInput || hasInjectionGuard) return null;
    return {
      id: "UNTRUSTED_INPUT_BOUNDARY",
      severity: "error",
      title: "No untrusted-input boundary",
      detail:
        "Processes external user/code input without explicit instruction-vs-data isolation.",
      penalty: 16,
    };
  },

  // 7. Missing fallback / uncertainty handling
  (cleaned) => {
    const hasFallback =
      /\b(uncertain|uncertainty|not sure|unverified|clarify|clarifying|fallback|missing context|cannot|decline|unknown|if no|halt|graceful)\b/i.test(
        cleaned
      ) ||
      /\b(never|do not|don't|forbid)\s+(fabricat\w*|invent\w*|guess\w*|hallucinat\w*)\b/i.test(
        cleaned
      ) ||
      /\b(stop|halt)\s+rather\s+than\s+(?:invent|guess|fabricate|hallucinate)\b/i.test(
        cleaned
      ) ||
      /\b(state|report|note)\s+(?:explicit\s+)?uncertainty\b/i.test(cleaned) ||
      /\b(if|when)\b[^.\n]{0,60}\b(fail(?:s|ed|ure)?|missing|absent|unavailable|cannot)\b[^.\n]{0,60}\b(abort|stop|halt|return\b[^.\n]{0,20}\berror|refuse|report|fail)\b/i.test(
        cleaned
      ) ||
      /\b(abort|stop)\s+(?:the\s+)?(?:deployment|operation|execution|request|task|process)\b/i.test(
        cleaned
      );
    if (hasFallback) return null;
    return {
      id: "MISSING_FALLBACK",
      severity: "warning",
      title: "Missing failure or uncertainty rule",
      detail:
        "State what to do when context is incomplete or a check cannot run (forbid fabrication).",
      penalty: 12,
    };
  },
];

/**
 * Pure deterministic static prompt linter (zero LLM calls, 100% reproducible).
 */
export function lintPrompt(text: string): LintReport {
  const cleaned = text.trim();
  if (!cleaned) {
    return { score: 0, issues: [] };
  }

  const issues: LintIssue[] = [];
  for (const rule of LINT_RULES) {
    const issue = rule(cleaned);
    if (issue) issues.push(issue);
  }

  const totalPenalty = issues.reduce((sum, i) => sum + i.penalty, 0);
  return {
    score: Math.max(0, 100 - totalPenalty),
    issues,
  };
}
