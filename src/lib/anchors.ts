import type { AnchorRetentionReport } from "./types.ts";

/**
 * Counts explicit imperative and prohibition constraint clauses in text.
 */
export function countConstraintClauses(text: string): number {
  const matches = text.match(
    /\b(must not|must|never|do not|don't|strictly|forbid|prohibit|only if|halt)\b/gi
  );
  return matches ? matches.length : 0;
}

function addRegexMatches(
  anchors: Set<string>,
  text: string,
  pattern: RegExp,
  extract: (raw: string) => string | null
) {
  for (const raw of text.match(pattern) ?? []) {
    const value = extract(raw);
    if (value) anchors.add(value);
  }
}

/**
 * Deterministically extracts concrete anchors (backticked commands/paths, URLs,
 * JSON keys, quoted literals, numeric bounds, and pipe-delimited table headers).
 */
export function extractHardAnchors(text: string): string[] {
  const anchors = new Set<string>();

  addRegexMatches(anchors, text, /`([^`\n]{2,60})`/g, (m) => m.slice(1, -1).trim());
  addRegexMatches(anchors, text, /https?:\/\/[^\s)>"'`]+/g, (u) =>
    u.replace(/[.,;:`'"]+$/, "")
  );
  addRegexMatches(
    anchors,
    text,
    /"([a-zA-Z_][a-zA-Z0-9_-]{1,30})"\s*:/g,
    (k) => k.replace(/^"|"|\s*:$/g, "").trim() || null
  );
  addRegexMatches(
    anchors,
    text,
    /(?:<=|>=|<|>|~)?\b\d+(?:,\d{3})*(?:\.\d+)?(?:\s*%|(?:\s*(?:ms|s|sec|min|chars?|words?|lines?|rows?|retries|attempts|tokens?)|x)\b)?/gi,
    (n) => {
      const cleaned = n.trim();
      const isUseful =
        (cleaned.length >= 2 || /\d/.test(cleaned)) && !/^[1-9]$/.test(cleaned);
      return isUseful ? cleaned : null;
    }
  );
  addRegexMatches(anchors, text, /"([^"\n]{3,36})"/g, (q) => {
    const inner = q.slice(1, -1).trim();
    return inner.split(/\s+/).length <= 5 ? inner : null;
  });

  for (const line of text.match(/^[^\n]*\|[^\n]*$/gm) ?? []) {
    const cols = line
      .split("|")
      .map((c) => c.replace(/[()]/g, "").trim())
      .filter((c) => c.length >= 3 && c.length <= 24 && !/^-+$/.test(c));
    for (const col of cols.slice(0, 6)) {
      anchors.add(col);
    }
  }

  return Array.from(anchors).slice(0, 28);
}

function normalizeForAnchorMatch(text: string): string {
  return text.toLowerCase().replace(/,/g, "").replace(/\s+/g, " ");
}

/**
 * Verifies how many hard anchors and constraint clauses from v1 survive into v2.
 */
export function scanAnchorRetention(
  original: string,
  rewritten: string
): AnchorRetentionReport {
  const anchors = extractHardAnchors(original);
  const originalConstraintCount = countConstraintClauses(original);
  const rewrittenConstraintCount = countConstraintClauses(rewritten);

  if (anchors.length === 0) {
    return {
      total: 0,
      preserved: [],
      missing: [],
      retentionRate: 100,
      originalConstraintCount,
      rewrittenConstraintCount,
    };
  }

  const haystack = normalizeForAnchorMatch(rewritten);
  const preserved: string[] = [];
  const missing: string[] = [];

  for (const anchor of anchors) {
    if (haystack.includes(normalizeForAnchorMatch(anchor))) {
      preserved.push(anchor);
    } else {
      missing.push(anchor);
    }
  }

  return {
    total: anchors.length,
    preserved,
    missing,
    retentionRate: Math.round((preserved.length / anchors.length) * 100),
    originalConstraintCount,
    rewrittenConstraintCount,
  };
}
