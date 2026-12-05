"use client";

import type { Highlight } from "@/lib/types";

interface HighlightedPromptProps {
  segments: { text: string; highlight: Highlight | null }[];
  dismissedTooltip: string | null;
  onDismissTooltip: (tipId: string | null) => void;
}

/**
 * Renders server-verified verbatim highlights with keyboard-focusable and
 * Escape-dismissible reason tooltips.
 */
export function HighlightedPrompt({
  segments,
  dismissedTooltip,
  onDismissTooltip,
}: HighlightedPromptProps) {
  return (
    <div className="whitespace-pre-wrap font-mono text-sm leading-8 text-ink-highlight">
      {segments.map((seg, idx) => {
        if (!seg.highlight) return <span key={idx}>{seg.text}</span>;
        const isMissing = seg.highlight.category === "missing";
        const tipId = `hl-${idx}`;
        const isDismissed = dismissedTooltip === tipId;
        return (
          <span
            key={idx}
            tabIndex={0}
            aria-describedby={`tip-${tipId}`}
            onFocus={() => onDismissTooltip(null)}
            onBlur={() => onDismissTooltip(null)}
            onMouseEnter={() => onDismissTooltip(null)}
            onMouseLeave={() => onDismissTooltip(null)}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.stopPropagation();
                onDismissTooltip(tipId);
              }
            }}
            className={`group relative cursor-help rounded-sm px-1 py-0.5 outline-none focus-visible:ring-2 focus-visible:ring-accent ${
              isMissing
                ? "border-b-2 border-danger bg-danger/20 text-danger-ink"
                : "border-b-2 border-warn bg-warn/20 text-warn-ink"
            }`}
          >
            {seg.text}
            <span
              id={`tip-${tipId}`}
              role="tooltip"
              className={`pointer-events-none absolute bottom-full left-1/2 z-30 mb-2 w-64 -translate-x-1/2 rounded-lg border border-line-tooltip bg-tooltip-bg p-2.5 font-sans text-[11px] leading-relaxed text-ink-tooltip shadow-xl ${
                isDismissed ? "hidden" : "hidden group-hover:block group-focus:block"
              }`}
            >
              <span
                className={`mb-1 block text-[10px] font-bold uppercase tracking-wider ${
                  isMissing ? "text-danger" : "text-warn"
                }`}
              >
                {isMissing ? "Missing guardrail or format" : "Could be sharper"}
              </span>
              {seg.highlight.reason}
            </span>
          </span>
        );
      })}
    </div>
  );
}
