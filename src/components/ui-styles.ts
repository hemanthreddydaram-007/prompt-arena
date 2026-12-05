export const TABS = ["audit", "rewrite", "stress"] as const;
export type TabId = (typeof TABS)[number];

export const FOCUS_RING =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-1 focus-visible:ring-offset-canvas";

/**
 * Returns the semantic color utility class for a 0..100 score.
 */
export function scoreColor(score: number): string {
  if (score >= 80) return "text-accent";
  if (score >= 50) return "text-warn";
  return "text-danger";
}

/**
 * Returns the semantic color utility class for a 0..5 rubric dimension score.
 */
export function rubricTileColor(score: number): string {
  if (score >= 4) return "text-accent";
  if (score >= 2) return "text-warn";
  return "text-danger";
}
