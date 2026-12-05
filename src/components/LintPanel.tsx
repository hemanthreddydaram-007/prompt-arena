"use client";

import { CheckCircle2 } from "lucide-react";
import type { LintReport } from "@/lib/types";
import { scoreColor } from "./ui-styles";

interface LintPanelProps {
  lintReport: LintReport;
}

/**
 * Displays the instant client-side deterministic static linter score and issues.
 */
export function LintPanel({ lintReport }: LintPanelProps) {
  const liveStatusMessage =
    lintReport.issues.length === 0
      ? lintReport.score === 0
        ? "Enter a prompt to run static checks."
        : "All 7 static checks passed."
      : `${lintReport.issues.length} static lint ${
          lintReport.issues.length === 1 ? "issue" : "issues"
        } detected.`;

  return (
    <div className="rounded-xl border border-line bg-surface p-5">
      <p role="status" aria-live="polite" className="sr-only">
        {liveStatusMessage}
      </p>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-[10px] font-semibold uppercase tracking-widest text-muted">
          Deterministic Static Linter (Instant · Zero LLM)
        </h2>
        <span
          className={`text-xs font-bold tabular-nums ${scoreColor(lintReport.score)}`}
        >
          {lintReport.score}/100
        </span>
      </div>
      {lintReport.issues.length === 0 ? (
        lintReport.score === 0 ? (
          <p className="text-xs text-muted">Enter a prompt to run static checks.</p>
        ) : (
          <p className="flex items-center gap-2 text-xs text-accent-soft">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            All 7 static checks passed (no placeholders, contradictions, vague terms, or
            missing boundaries).
          </p>
        )
      ) : (
        <ul className="space-y-2">
          {lintReport.issues.map((issue) => (
            <li
              key={issue.id}
              className="flex items-start justify-between gap-3 rounded-lg border border-line-item bg-lint-item px-3 py-2 text-xs"
            >
              <div>
                <span
                  className={`font-semibold ${
                    issue.severity === "error" ? "text-danger-soft" : "text-warn-soft"
                  }`}
                >
                  {issue.title}:
                </span>{" "}
                <span className="text-ink-detail">{issue.detail}</span>
              </div>
              <span className="shrink-0 font-mono text-[11px] text-muted">
                -{issue.penalty}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
