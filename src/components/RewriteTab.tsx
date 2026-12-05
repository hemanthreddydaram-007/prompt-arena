/**
 * Tab 2 panel: hardened prompt v2, export actions, and preservation/assumption audit.
 */
"use client";

import { Check, CheckCircle2, Code2, Copy, Download } from "lucide-react";
import { generateGenAiSnippet } from "@/lib/prompt-utils";
import type { AnalysisResult } from "@/lib/types";
import { RewriteMetrics } from "./RewriteMetrics";
import { FOCUS_RING } from "./ui-styles";

function RequirementsAuditGrid({
  architect,
}: {
  architect: AnalysisResult["architect"];
}) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div className="rounded-xl border border-line bg-surface p-5">
        <h2 className="mb-3 text-[10px] font-semibold uppercase tracking-widest text-muted">
          Preserved Requirements ({architect.requirementsPreserved.length}/
          {architect.requirementsOriginal.length})
        </h2>
        <ul className="space-y-2">
          {architect.requirementsPreserved.map((req, idx) => (
            <li
              key={idx}
              className="flex items-start gap-2 text-xs leading-relaxed text-ink-req"
            >
              <CheckCircle2
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent"
                aria-hidden="true"
              />
              <span>{req}</span>
            </li>
          ))}
        </ul>

        {architect.requirementsDropped.length > 0 && (
          <div className="mt-4 border-t border-line-subtle pt-3">
            <h3 className="mb-2 text-[10px] font-semibold uppercase tracking-widest text-danger">
              Dropped ({architect.requirementsDropped.length})
            </h3>
            <ul className="space-y-2">
              {architect.requirementsDropped.map((d, idx) => (
                <li key={idx} className="text-xs text-danger-chip">
                  <strong>{d.item}:</strong> {d.reason || "No reason given"}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <div className="rounded-xl border border-line bg-surface p-5">
        <h2 className="mb-3 text-[10px] font-semibold uppercase tracking-widest text-warn">
          Added Assumptions &amp; Guardrails ({architect.assumptionsAdded.length})
        </h2>
        {architect.assumptionsAdded.length === 0 ? (
          <p className="text-xs text-muted">No extra assumptions were introduced.</p>
        ) : (
          <ul className="space-y-2.5">
            {architect.assumptionsAdded.map((a, idx) => (
              <li
                key={idx}
                className="rounded-lg border border-line-assumption bg-lint-item p-2.5 text-xs"
              >
                <p className="font-semibold text-warn-ink">{a.item}</p>
                <p className="mt-0.5 text-ink-nav">{a.why}</p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

interface RewriteTabProps {
  result: AnalysisResult | null;
  rewriteWordCount: number;
  lengthRatio: string | null;
  copiedMode: "none" | "prompt" | "sdk";
  onCopy: (text: string, mode: "prompt" | "sdk") => void;
  onDownloadPromptfoo: () => void;
}

/**
 * Displays the preservation-checked v2 rewrite, export buttons, and requirements audit.
 */
export function RewriteTab({
  result,
  rewriteWordCount,
  lengthRatio,
  copiedMode,
  onCopy,
  onDownloadPromptfoo,
}: RewriteTabProps) {
  const copyAnnouncement =
    copiedMode === "sdk"
      ? "SDK snippet copied to clipboard."
      : copiedMode === "prompt"
        ? "Hardened system prompt copied to clipboard."
        : "";

  return (
    <div
      id="panel-rewrite"
      role="tabpanel"
      aria-labelledby="tab-rewrite"
      tabIndex={!result ? 0 : undefined}
      className={`space-y-5 rounded-lg ${!result ? FOCUS_RING : ""}`}
    >
      {!result ? (
        <p className="text-xs text-muted">
          Click Run Audit to generate the preservation-checked rewrite.
        </p>
      ) : (
        <>
          <RewriteMetrics result={result} />

          <div className="overflow-hidden rounded-xl border border-line bg-surface">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line-subtle px-5 py-3">
              <div className="flex items-center gap-2.5">
                <h2 className="text-xs font-semibold text-white">
                  Hardened System Prompt (v2)
                </h2>
                {lengthRatio && (
                  <span className="rounded bg-btn-hover px-2 py-0.5 text-[11px] font-medium text-muted-strong">
                    {rewriteWordCount} words ({lengthRatio}x)
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span role="status" aria-live="polite" className="sr-only">
                  {copyAnnouncement}
                </span>
                <button
                  type="button"
                  aria-label="Download promptfoo.yaml"
                  onClick={onDownloadPromptfoo}
                  className={`inline-flex items-center gap-1.5 rounded-md border border-line-accent-btn bg-btn-accent-bg px-2.5 py-1 text-xs font-medium text-accent transition hover:bg-btn-accent-hover ${FOCUS_RING}`}
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  promptfoo.yaml
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onCopy(generateGenAiSnippet(result.architect.optimizedPrompt), "sdk")
                  }
                  className={`inline-flex items-center gap-1.5 rounded-md border border-line-control bg-nav-active px-2.5 py-1 text-xs font-medium text-ink-control transition hover:text-white ${FOCUS_RING}`}
                >
                  {copiedMode === "sdk" ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                      SDK Copied
                    </>
                  ) : (
                    <>
                      <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Copy SDK
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => onCopy(result.architect.optimizedPrompt, "prompt")}
                  className={`inline-flex items-center gap-1.5 rounded-md border border-line-control bg-nav-active px-2.5 py-1 text-xs font-medium text-ink-control transition hover:text-white ${FOCUS_RING}`}
                >
                  {copiedMode === "prompt" ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      Copy
                    </>
                  )}
                </button>
              </div>
            </div>
            <pre className="whitespace-pre-wrap p-5 font-mono text-xs leading-6 text-ink-code">
              {result.architect.optimizedPrompt}
            </pre>
          </div>

          <RequirementsAuditGrid architect={result.architect} />
        </>
      )}
    </div>
  );
}
