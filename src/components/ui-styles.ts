import type { KeyboardEvent } from "react";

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

/**
 * Shared keyboard-focusable and Escape-dismissible tooltip event handlers.
 */
export function getTooltipHandlers(
  tipId: string,
  onDismissTooltip: (id: string | null) => void
) {
  return {
    onFocus: () => onDismissTooltip(null),
    onBlur: () => onDismissTooltip(null),
    onMouseEnter: () => onDismissTooltip(null),
    onMouseLeave: () => onDismissTooltip(null),
    onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onDismissTooltip(tipId);
      }
    },
  };
}
