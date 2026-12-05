"use client";

import { CheckCircle2, ShieldAlert } from "lucide-react";
import type { AnalysisResult } from "@/lib/types";
import { scoreColor } from "./ui-styles";

interface RewriteMetricsProps {
  result: AnalysisResult;
}

/**
 * Integrity verification banner, input cost comparison, and hard-anchor badges.
 */
export function RewriteMetrics({ result }: RewriteMetricsProps) {
  return (
    <>
      {result.integrityFlags.length === 0 ? (
        <div className="flex items-center gap-2.5 rounded-xl border border-line-pass bg-pass-bg px-4 py-3 text-xs text-accent-banner">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
          <span>
            Preservation check passed — {result.architect.requirementsPreserved.length}/
            {result.architect.requirementsOriginal.length} requirements preserved
            {result.anchorRetention.total > 0
              ? ` · ${result.anchorRetention.retentionRate}% hard anchors retained`
              : ""}
            {result.staticLint && result.rewrittenLint
              ? ` · Static Lint ${result.staticLint.score} → ${result.rewrittenLint.score}`
              : ""}
            .
          </span>
        </div>
      ) : (
        <div className="space-y-2" role="alert">
          {result.integrityFlags.map((flag, idx) => (
            <div
              key={idx}
              className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-xs ${
                flag.severity === "error"
                  ? "border-danger-banner-line bg-danger-bg text-danger-banner"
                  : "border-warn-line bg-warn-banner-bg text-warn-banner"
              }`}
            >
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                <strong className="uppercase tracking-wider">
                  {flag.code.replace(/_/g, " ")}:
                </strong>{" "}
                {flag.message}
              </span>
            </div>
          ))}
        </div>
      )}

      {result.costEstimate && (
        <div className="grid gap-3 rounded-xl border border-line bg-surface p-4 sm:grid-cols-3">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-widest text-muted">
              Token Delta
            </p>
            <p className="mt-1 font-mono text-xs font-bold text-white">
              ~{result.costEstimate.originalTokens} → ~
              {result.costEstimate.optimizedTokens} tokens
            </p>
          </div>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-widest text-muted">
              Input Cost / 1,000 Calls
            </p>
            <p className="mt-1 font-mono text-xs font-bold text-accent">
              ${result.costEstimate.originalPer1kUsd.toFixed(4)} → $
              {result.costEstimate.optimizedPer1kUsd.toFixed(4)}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-widest text-muted">
              Rate Basis · Hard Rules
            </p>
            <p className="mt-1 text-xs text-ink-detail">
              ${result.costEstimate.inputRatePer1M}/1M ({result.costEstimate.modelLabel})
              · {result.anchorRetention.originalConstraintCount}→
              {result.anchorRetention.rewrittenConstraintCount} rules
            </p>
          </div>
        </div>
      )}

      {result.anchorRetention.total > 0 && (
        <div className="rounded-xl border border-line bg-surface p-4">
          <div className="mb-2.5 flex items-center justify-between">
            <span className="text-[10px] font-semibold uppercase tracking-widest text-muted">
              Deterministic Hard-Anchor Scanner (Commands, JSON Keys, Bounds, URLs)
            </span>
            <span
              className={`text-xs font-bold tabular-nums ${scoreColor(
                result.anchorRetention.retentionRate
              )}`}
            >
              {result.anchorRetention.preserved.length}/{result.anchorRetention.total} (
              {result.anchorRetention.retentionRate}%)
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {result.anchorRetention.preserved.map((a, idx) => (
              <span
                key={`p-${idx}`}
                className="rounded border border-line-anchor bg-pass-bg px-2 py-0.5 font-mono text-[11px] text-accent-soft"
              >
                ✓ {a}
              </span>
            ))}
            {result.anchorRetention.missing.map((a, idx) => (
              <span
                key={`m-${idx}`}
                className="rounded border border-danger-anchor-line bg-danger-anchor-bg px-2 py-0.5 font-mono text-[11px] text-danger-soft"
              >
                ✕ {a}
              </span>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
