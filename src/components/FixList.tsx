"use client";

import type { SuggestedFix } from "@/lib/types";
import { FOCUS_RING } from "./ui-styles";

interface FixListProps {
  fixes: SuggestedFix[];
  appliedFixes: number[];
  onApplyFix: (idx: number, fix: SuggestedFix) => void;
}

/**
 * Renders suggested fixes with per-fix Apply buttons.
 */
export function FixList({ fixes, appliedFixes, onApplyFix }: FixListProps) {
  return (
    <>
      <h2 className="mb-3 text-[10px] font-semibold uppercase tracking-widest text-muted">
        Suggested Fixes
      </h2>
      <div className="flex-1 space-y-3 overflow-y-auto pr-1">
        {fixes.map((fix, idx) => {
          const isApplied = appliedFixes.includes(idx);
          return (
            <div key={idx} className="rounded-xl border border-line bg-raised p-4">
              <h3 className="text-xs font-bold text-white">{fix.title}</h3>
              <p className="mt-1 text-xs leading-relaxed text-muted-strong">
                {fix.description}
              </p>
              <button
                type="button"
                disabled={isApplied}
                onClick={() => onApplyFix(idx, fix)}
                className={`mt-3 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${FOCUS_RING} ${
                  isApplied
                    ? "border-line-control bg-btn-hover text-muted-strong"
                    : "border-line-accent-btn bg-btn-accent-bg text-accent hover:bg-btn-accent-hover"
                }`}
              >
                {isApplied ? "Applied" : "Apply fix"}
              </button>
            </div>
          );
        })}
      </div>
    </>
  );
}
