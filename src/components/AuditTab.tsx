"use client";

import { Pencil, ShieldCheck } from "lucide-react";
import type { AnalysisResult, Highlight, LintReport } from "@/lib/types";
import { HighlightedPrompt } from "./HighlightedPrompt";
import { LintPanel } from "./LintPanel";
import { FOCUS_RING } from "./ui-styles";

interface AuditTabProps {
  prompt: string;
  onPromptChange: (value: string) => void;
  isEditing: boolean;
  onToggleEditing: () => void;
  result: AnalysisResult | null;
  liveLint: LintReport;
  highlightedSegments: { text: string; highlight: Highlight | null }[];
  dismissedTooltip: string | null;
  onDismissTooltip: (tipId: string | null) => void;
}

/**
 * Tab 1 panel: prompt editor / verified-highlight view, static linter, and missing tags.
 */
export function AuditTab({
  prompt,
  onPromptChange,
  isEditing,
  onToggleEditing,
  result,
  liveLint,
  highlightedSegments,
  dismissedTooltip,
  onDismissTooltip,
}: AuditTabProps) {
  return (
    <div
      id="panel-audit"
      role="tabpanel"
      aria-labelledby="tab-audit"
      className="space-y-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted">
          {result && !isEditing
            ? "Highlights are server-verified verbatim against your source prompt. Hover or focus a highlight."
            : "Write or paste your prompt below — static lint runs instantly as you type."}
        </p>
        <div className="flex items-center gap-2">
          {result?.evidenceCheck && (
            <span className="inline-flex items-center gap-1 rounded-md border border-line-badge bg-badge-bg px-2 py-1 text-[11px] font-medium text-accent-soft">
              <ShieldCheck className="h-3 w-3" aria-hidden="true" />
              {result.evidenceCheck.verifiedCount} verified
              {result.evidenceCheck.droppedCount > 0
                ? ` (${result.evidenceCheck.droppedCount} unverified dropped)`
                : " in source"}
            </span>
          )}
          {result && (
            <button
              type="button"
              onClick={onToggleEditing}
              className={`inline-flex items-center gap-1.5 rounded-md border border-line-control bg-raised px-2.5 py-1 text-[11px] font-medium text-ink-edit transition hover:text-white ${FOCUS_RING}`}
            >
              <Pencil className="h-3 w-3" aria-hidden="true" />
              {isEditing ? "View highlights" : "Edit prompt"}
            </button>
          )}
        </div>
      </div>

      <div className="rounded-xl border border-line bg-surface p-5">
        {!result || isEditing ? (
          <textarea
            aria-label="System prompt input"
            rows={10}
            value={prompt}
            onChange={(e) => onPromptChange(e.target.value)}
            placeholder="Write or paste a system prompt to audit..."
            className={`w-full resize-none rounded-md bg-transparent font-mono text-sm leading-7 text-ink-bright placeholder:text-muted ${FOCUS_RING}`}
          />
        ) : (
          <HighlightedPrompt
            segments={highlightedSegments}
            dismissedTooltip={dismissedTooltip}
            onDismissTooltip={onDismissTooltip}
          />
        )}
      </div>

      <div className="flex flex-wrap items-center gap-5 text-xs text-muted-strong">
        <span className="inline-flex items-center gap-2">
          <span className="h-3 w-3 rounded-[3px] border-b-2 border-warn bg-warn/25" />
          Could be sharper
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="h-3 w-3 rounded-[3px] border-b-2 border-danger bg-danger/25" />
          Missing guardrail or format
        </span>
      </div>

      <LintPanel lintReport={liveLint} />

      {result && result.audit.missingElements.length > 0 && (
        <div className="rounded-xl border border-line bg-surface p-5">
          <h2 className="mb-3.5 text-[10px] font-semibold uppercase tracking-widest text-muted">
            Missing Entirely
          </h2>
          <div className="flex flex-wrap gap-2.5">
            {result.audit.missingElements.map((item, idx) => (
              <span
                key={idx}
                className="rounded-full border border-dashed border-danger-chip-line bg-danger-chip-bg/60 px-3.5 py-1.5 text-xs font-medium text-danger-chip"
              >
                {item}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
