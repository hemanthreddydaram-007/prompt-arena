/**
 * Native <dialog> modal for Inline Word Diff and Side-by-Side v1/v2 comparison.
 */
"use client";

import { useEffect, useRef, type RefObject } from "react";
import { X } from "lucide-react";
import type { AnalysisResult, DiffSegment } from "@/lib/types";
import { FOCUS_RING } from "./ui-styles";

function CompareDiffView({
  wordCount,
  rewriteWordCount,
  result,
  wordDiffSegments,
}: {
  wordCount: number;
  rewriteWordCount: number;
  result: AnalysisResult;
  wordDiffSegments: DiffSegment[];
}) {
  return (
    <div className="max-h-[70vh] overflow-y-auto p-5">
      <div className="mb-3 flex flex-wrap items-center gap-4 text-[11px] text-muted-strong">
        <span>
          Original: {wordCount} words ({result.audit.overallScore}/100)
        </span>
        <span>
          Rewritten: {rewriteWordCount} words (~{result.audit.targetScore}/100)
        </span>
        {result.costEstimate && (
          <span>
            Cost/1k: ${result.costEstimate.originalPer1kUsd.toFixed(4)} → $
            {result.costEstimate.optimizedPer1kUsd.toFixed(4)}
          </span>
        )}
        <span className="text-danger-soft">■ Removed</span>
        <span className="text-accent-soft">■ Added</span>
      </div>
      <div className="whitespace-pre-wrap rounded-xl border border-line-subtle bg-well p-4 font-mono text-xs leading-7 text-ink-diff">
        {wordDiffSegments.map((seg, idx) => {
          if (seg.type === "remove") {
            return (
              <del
                key={idx}
                className="rounded bg-danger/20 px-0.5 text-danger-del line-through"
              >
                {seg.value}
              </del>
            );
          }
          if (seg.type === "add") {
            return (
              <ins
                key={idx}
                className="rounded bg-accent/15 px-0.5 text-accent-ins no-underline"
              >
                {seg.value}
              </ins>
            );
          }
          return <span key={idx}>{seg.value}</span>;
        })}
      </div>
    </div>
  );
}

function CompareSplitView({
  prompt,
  wordCount,
  rewriteWordCount,
  result,
}: {
  prompt: string;
  wordCount: number;
  rewriteWordCount: number;
  result: AnalysisResult;
}) {
  return (
    <div className="grid max-h-[70vh] divide-y divide-line-subtle overflow-y-auto md:grid-cols-2 md:divide-x md:divide-y-0">
      <div className="p-5">
        <p className="mb-2 text-[10px] font-semibold uppercase tracking-widest text-warn">
          Original ({result.audit.overallScore}/100 · {wordCount} words)
        </p>
        <pre className="whitespace-pre-wrap font-mono text-xs leading-6 text-ink-split-muted">
          {prompt}
        </pre>
      </div>
      <div className="bg-split-accent p-5">
        <p className="mb-2 text-[10px] font-semibold uppercase tracking-widest text-accent">
          Hardened Rewrite (~{result.audit.targetScore}/100 · {rewriteWordCount} words)
        </p>
        <pre className="whitespace-pre-wrap font-mono text-xs leading-6 text-ink-split">
          {result.architect.optimizedPrompt}
        </pre>
      </div>
    </div>
  );
}

interface CompareModalProps {
  open: boolean;
  title: string;
  prompt: string;
  wordCount: number;
  rewriteWordCount: number;
  result: AnalysisResult | null;
  compareMode: "diff" | "split";
  wordDiffSegments: DiffSegment[];
  triggerRef: RefObject<HTMLButtonElement | null>;
  onModeChange: (mode: "diff" | "split") => void;
  onClose: () => void;
}

/**
 * Accessible comparison modal backed by native HTML <dialog>.
 */
export function CompareModal({
  open,
  title,
  prompt,
  wordCount,
  rewriteWordCount,
  result,
  compareMode,
  wordDiffSegments,
  triggerRef,
  onModeChange,
  onClose,
}: CompareModalProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && result) {
      wasOpenRef.current = true;
      if (!dialog.open) dialog.showModal();
      const frame = window.requestAnimationFrame(() => closeBtnRef.current?.focus());
      return () => window.cancelAnimationFrame(frame);
    }

    if (dialog.open) dialog.close();
    if (wasOpenRef.current) {
      wasOpenRef.current = false;
      const trigger = triggerRef.current;
      if (trigger?.isConnected && !trigger.disabled) {
        trigger.focus();
      }
    }
  }, [open, result, triggerRef]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="compare-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
      className="m-auto w-full max-w-4xl overflow-hidden rounded-2xl border border-line-modal bg-modal p-0 text-ink shadow-2xl backdrop:bg-black/75 backdrop:backdrop-blur-sm"
    >
      {open && result && (
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line-subtle px-5 py-3.5">
            <div className="flex items-center gap-3">
              <h2 id="compare-title" className="text-sm font-bold text-white">
                Diff &amp; Compare — {title}
              </h2>
              <div className="flex rounded-lg border border-line bg-sidebar p-0.5 text-[11px]">
                <button
                  type="button"
                  aria-pressed={compareMode === "diff"}
                  onClick={() => onModeChange("diff")}
                  className={`rounded-md px-2.5 py-1 font-semibold transition ${FOCUS_RING} ${
                    compareMode === "diff"
                      ? "bg-tab-active text-accent"
                      : "text-muted hover:text-white"
                  }`}
                >
                  Inline Word Diff
                </button>
                <button
                  type="button"
                  aria-pressed={compareMode === "split"}
                  onClick={() => onModeChange("split")}
                  className={`rounded-md px-2.5 py-1 font-semibold transition ${FOCUS_RING} ${
                    compareMode === "split"
                      ? "bg-tab-active text-accent"
                      : "text-muted hover:text-white"
                  }`}
                >
                  Side-by-Side
                </button>
              </div>
            </div>
            <button
              ref={closeBtnRef}
              type="button"
              aria-label="Close comparison dialog"
              onClick={onClose}
              className={`rounded-md p-1 text-muted hover:bg-btn-hover hover:text-white ${FOCUS_RING}`}
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {compareMode === "diff" ? (
            <CompareDiffView
              wordCount={wordCount}
              rewriteWordCount={rewriteWordCount}
              result={result}
              wordDiffSegments={wordDiffSegments}
            />
          ) : (
            <CompareSplitView
              prompt={prompt}
              wordCount={wordCount}
              rewriteWordCount={rewriteWordCount}
              result={result}
            />
          )}
        </div>
      )}
    </dialog>
  );
}
