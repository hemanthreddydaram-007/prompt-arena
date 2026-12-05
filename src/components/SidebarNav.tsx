"use client";

import { Layers, Plus, Trash2 } from "lucide-react";
import { SAMPLES } from "@/lib/prompt-utils";
import type { RunRecord } from "@/lib/types";
import { FOCUS_RING, scoreColor } from "./ui-styles";

interface SidebarNavProps {
  title: string;
  loading: boolean;
  recentRuns: RunRecord[];
  activeRunId: string | null;
  onNewPrompt: () => void;
  onSelectSample: (sample: { name: string; prompt: string }) => void;
  onSelectRun: (run: RunRecord) => void;
  onClearHistory: () => void;
}

/**
 * Left navigation sidebar containing Samples and persisted Recent Runs.
 */
export function SidebarNav({
  title,
  loading,
  recentRuns,
  activeRunId,
  onNewPrompt,
  onSelectSample,
  onSelectRun,
  onClearHistory,
}: SidebarNavProps) {
  return (
    <aside
      aria-label="Prompt navigation"
      className="flex w-full shrink-0 flex-col border-b border-line-subtle bg-sidebar p-4 lg:w-[235px] lg:border-r lg:border-b-0"
    >
      <div className="mb-5 flex items-center gap-2.5 px-1">
        <div className="flex h-7 w-7 items-center justify-center rounded-md bg-accent text-accent-ink-alt">
          <Layers className="h-4 w-4" aria-hidden="true" />
        </div>
        <h1 className="text-sm font-bold tracking-tight text-white">PromptArena</h1>
      </div>

      <button
        type="button"
        onClick={onNewPrompt}
        className={`mb-6 flex w-full items-center justify-center gap-1.5 rounded-lg bg-accent px-3 py-2.5 text-xs font-bold text-accent-ink transition hover:bg-accent-hover ${FOCUS_RING}`}
      >
        <Plus className="h-4 w-4 stroke-[2.5]" aria-hidden="true" />
        New prompt
      </button>

      <div className="mb-6">
        <h2 className="mb-2 px-2 text-[10px] font-semibold uppercase tracking-widest text-muted-strong">
          Samples
        </h2>
        <div className="space-y-1">
          {SAMPLES.map((s) => (
            <button
              key={s.name}
              type="button"
              disabled={loading}
              onClick={() => onSelectSample(s)}
              className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs font-medium transition ${FOCUS_RING} ${
                title === s.name
                  ? "bg-nav-active text-white"
                  : "text-ink-nav hover:bg-nav-hover hover:text-white"
              }`}
            >
              <span>{s.name}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-0.5">
        <div className="mb-2 flex items-center justify-between px-2">
          <h2 className="text-[10px] font-semibold uppercase tracking-widest text-muted-strong">
            Recent Runs
          </h2>
          {recentRuns.length > 0 && (
            <button
              type="button"
              aria-label="Clear saved run history"
              onClick={onClearHistory}
              className={`rounded p-0.5 text-muted-strong transition hover:text-danger ${FOCUS_RING}`}
              title="Clear saved history"
            >
              <Trash2 className="h-3 w-3" aria-hidden="true" />
            </button>
          )}
        </div>
        {recentRuns.length === 0 ? (
          <p className="px-2 text-xs text-muted">No runs saved</p>
        ) : (
          <div className="space-y-1">
            {recentRuns.map((run) => (
              <button
                key={run.id}
                type="button"
                onClick={() => onSelectRun(run)}
                className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-xs transition ${FOCUS_RING} ${
                  activeRunId === run.id
                    ? "bg-nav-active text-white"
                    : "text-ink-nav hover:bg-nav-hover hover:text-white"
                }`}
              >
                <div className="min-w-0 pr-2 text-left">
                  <span className="block truncate">{run.name}</span>
                  {run.battleSummary && (
                    <span className="block text-[10px] text-muted">
                      Live {run.battleSummary.optimizedPassCount}/
                      {run.battleSummary.total}
                    </span>
                  )}
                </div>
                <span
                  className={`font-semibold tabular-nums ${scoreColor(
                    run.result.audit.overallScore
                  )}`}
                >
                  {run.result.audit.overallScore}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
}
