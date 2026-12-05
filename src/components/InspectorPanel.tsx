"use client";

import { Loader2 } from "lucide-react";
import type { AnalysisResult, SuggestedFix } from "@/lib/types";
import { FixList } from "./FixList";
import { FOCUS_RING, rubricTileColor, scoreColor } from "./ui-styles";

interface InspectorPanelProps {
  loading: boolean;
  liveLintScore: number;
  result: AnalysisResult | null;
  issueCount: number;
  appliedFixes: number[];
  dismissedTooltip: string | null;
  onDismissTooltip: (tipId: string | null) => void;
  onApplyFix: (idx: number, fix: SuggestedFix) => void;
  onApplyAllAndRescore: () => void;
}

/**
 * Right inspector sidebar showing hybrid score, rubric tiles, and suggested fixes.
 */
export function InspectorPanel({
  loading,
  liveLintScore,
  result,
  issueCount,
  appliedFixes,
  dismissedTooltip,
  onDismissTooltip,
  onApplyFix,
  onApplyAllAndRescore,
}: InspectorPanelProps) {
  const rubricTiles = result
    ? [
        { label: "Clarity", data: result.audit.rubric.clarity },
        { label: "Complete", data: result.audit.rubric.completeness },
        { label: "Rules", data: result.audit.rubric.constraints },
        { label: "Format", data: result.audit.rubric.outputFormat },
        { label: "Failures", data: result.audit.rubric.failureHandling },
        { label: "Security", data: result.audit.rubric.injectionResistance },
      ]
    : [];

  return (
    <aside
      aria-label="Audit score and suggested fixes"
      className="flex w-full shrink-0 flex-col bg-canvas p-5 lg:w-[340px] lg:overflow-hidden"
    >
      {loading ? (
        <div
          aria-live="polite"
          className="flex flex-1 flex-col items-center justify-center text-center"
        >
          <Loader2 className="h-6 w-6 animate-spin text-accent" aria-hidden="true" />
          <p className="mt-3 text-xs font-semibold text-white">
            Running preservation audit...
          </p>
          <p className="mt-1 text-[11px] text-muted">
            Scoring 6 rubric metrics, verifying highlights, and scanning hard anchors
          </p>
        </div>
      ) : !result ? (
        <div className="flex flex-1 flex-col justify-center text-center">
          <p className="text-3xl font-bold tabular-nums text-white">
            <span className={scoreColor(liveLintScore)}>{liveLintScore}</span>
            <span className="text-sm font-normal text-muted-strong">/100</span>
          </p>
          <p className="mt-1 text-xs font-semibold text-white">
            Static Lint Score (Pre-Audit)
          </p>
          <p className="mt-2 text-xs text-muted">
            Click <span className="text-accent">Run Audit</span> to combine static checks
            with the 6-metric LLM rubric and Live Adversarial Arena.
          </p>
        </div>
      ) : (
        <>
          <div className="mb-3 flex items-center gap-4">
            <span
              className={`text-5xl font-bold leading-none tracking-tight tabular-nums ${scoreColor(
                result.audit.overallScore
              )}`}
            >
              {result.audit.overallScore}
            </span>
            <div>
              <div className="flex items-center gap-2">
                <p className="text-sm font-bold text-white">{result.audit.statusLabel}</p>
                <span className="rounded bg-tag-bg px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-muted-strong">
                  {result.detectedTarget.replace("_", " ")}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-muted-strong">
                Fix {issueCount} issues to reach about {result.audit.targetScore}
              </p>
            </div>
          </div>

          <div className="mb-4 grid grid-cols-2 gap-2">
            <div className="rounded-lg border border-line-subtle bg-raised px-3 py-2">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted">
                Code Lint (v1→v2)
              </p>
              <p className="mt-0.5 font-mono text-xs font-bold text-white">
                <span className={scoreColor(result.staticLint?.score ?? liveLintScore)}>
                  {result.staticLint?.score ?? liveLintScore}
                </span>
                {" → "}
                <span className={scoreColor(result.rewrittenLint?.score ?? 90)}>
                  {result.rewrittenLint?.score ?? "—"}
                </span>
              </p>
            </div>
            <div className="rounded-lg border border-line-subtle bg-raised px-3 py-2">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted">
                Anchor Retention
              </p>
              <p
                className={`mt-0.5 font-mono text-xs font-bold ${scoreColor(
                  result.anchorRetention.retentionRate
                )}`}
              >
                {result.anchorRetention.total > 0
                  ? `${result.anchorRetention.preserved.length}/${result.anchorRetention.total} (${result.anchorRetention.retentionRate}%)`
                  : "100% (No anchors)"}
              </p>
            </div>
          </div>

          <div className="mb-5 grid grid-cols-3 gap-2">
            {rubricTiles.map((tile) => {
              const tipId = `rubric-${tile.label}`;
              const isDismissed = dismissedTooltip === tipId;
              return (
                <div
                  key={tile.label}
                  tabIndex={0}
                  aria-describedby={tile.data.reason ? `tip-${tipId}` : undefined}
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
                  className={`group relative cursor-help rounded-lg border border-line-subtle bg-raised py-2 text-center ${FOCUS_RING}`}
                >
                  <p
                    className={`text-sm font-bold tabular-nums ${rubricTileColor(tile.data.score)}`}
                  >
                    {tile.data.score}
                    <span className="text-[10px] font-normal text-muted-strong">/5</span>
                  </p>
                  <p className="mt-0.5 text-[10px] font-medium text-muted">
                    {tile.label}
                  </p>
                  {tile.data.reason && (
                    <span
                      id={`tip-${tipId}`}
                      role="tooltip"
                      className={`pointer-events-none absolute bottom-full left-1/2 z-30 mb-1.5 w-48 -translate-x-1/2 rounded-lg border border-line-tooltip bg-tooltip-bg p-2 text-left text-[10px] leading-relaxed text-ink-panel shadow-xl ${
                        isDismissed
                          ? "hidden"
                          : "hidden group-hover:block group-focus:block"
                      }`}
                    >
                      {tile.data.reason}
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          <FixList
            fixes={result.audit.suggestedFixes}
            appliedFixes={appliedFixes}
            onApplyFix={onApplyFix}
          />

          <div className="mt-4 pt-3">
            <button
              type="button"
              onClick={onApplyAllAndRescore}
              className={`w-full rounded-xl bg-cta-bg py-3 text-xs font-bold text-cta-ink transition hover:bg-white ${FOCUS_RING}`}
            >
              Apply all and re-score
            </button>
          </div>
        </>
      )}
    </aside>
  );
}
