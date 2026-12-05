import type { DiffSegment } from "./types.ts";

function buildLcsTable(a: string[], b: string[]): { dp: Uint16Array; cols: number } {
  const n = a.length;
  const m = b.length;
  const cols = m + 1;
  const dp = new Uint16Array((n + 1) * cols);

  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i * cols + j] =
        a[i] === b[j]
          ? dp[(i + 1) * cols + (j + 1)] + 1
          : Math.max(dp[(i + 1) * cols + j], dp[i * cols + (j + 1)]);
    }
  }

  return { dp, cols };
}

function backtrackDiff(
  a: string[],
  b: string[],
  dp: Uint16Array,
  cols: number
): DiffSegment[] {
  const raw: DiffSegment[] = [];
  let i = 0;
  let j = 0;

  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      raw.push({ type: "equal", value: a[i++] });
      j++;
    } else if (dp[(i + 1) * cols + j] >= dp[i * cols + (j + 1)]) {
      raw.push({ type: "remove", value: a[i++] });
    } else {
      raw.push({ type: "add", value: b[j++] });
    }
  }

  while (i < a.length) raw.push({ type: "remove", value: a[i++] });
  while (j < b.length) raw.push({ type: "add", value: b[j++] });
  return raw;
}

function mergeAdjacentSegments(raw: DiffSegment[]): DiffSegment[] {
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

/**
 * Computes an LCS-based word diff (falling back to line diff for huge inputs)
 * and merges adjacent equal/add/remove segments.
 */
export function computeWordDiff(oldText: string, newText: string): DiffSegment[] {
  const wordA = oldText.split(/(\s+)/).filter(Boolean);
  const wordB = newText.split(/(\s+)/).filter(Boolean);
  const useLines = wordA.length * wordB.length > 350_000;
  const a = useLines ? oldText.split(/(\n)/).filter(Boolean) : wordA;
  const b = useLines ? newText.split(/(\n)/).filter(Boolean) : wordB;

  const { dp, cols } = buildLcsTable(a, b);
  return mergeAdjacentSegments(backtrackDiff(a, b, dp, cols));
}
