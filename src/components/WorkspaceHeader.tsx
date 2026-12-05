/**
 * Top action bar and accessible ARIA evaluation-stage tablist.
 */
"use client";

import { useRef, type KeyboardEvent, type RefObject } from "react";
import { Loader2 } from "lucide-react";
import type { BattleResponse, TargetEnvironment } from "@/lib/types";
import { FOCUS_RING, TABS, scoreColor, type TabId } from "./ui-styles";

interface StageTabListProps {
  activeTab: TabId;
  onTabChange: (tab: TabId) => void;
  errorFlagCount: number;
  battleResult: BattleResponse | null;
}

function StageTabList({
  activeTab,
  onTabChange,
  errorFlagCount,
  battleResult,
}: StageTabListProps) {
  const tabRefs = useRef<Record<TabId, HTMLButtonElement | null>>({
    audit: null,
    rewrite: null,
    stress: null,
  });

  const rewriteLabel =
    errorFlagCount > 0
      ? `2 Rewrite (${errorFlagCount} flag${errorFlagCount > 1 ? "s" : ""})`
      : "2 Rewrite";
  const stressLabel = battleResult
    ? `3 Arena (Live ${battleResult.optimizedPassCount}/${battleResult.results.length})`
    : "3 Arena & Stress-test";
  const tabs: { id: TabId; label: string }[] = [
    { id: "audit", label: "1 Audit" },
    { id: "rewrite", label: rewriteLabel },
    { id: "stress", label: stressLabel },
  ];

  function handleTabKeyDown(e: KeyboardEvent<HTMLButtonElement>, idx: number) {
    const keyMap: Record<string, number> = {
      ArrowRight: (idx + 1) % TABS.length,
      ArrowLeft: (idx - 1 + TABS.length) % TABS.length,
      Home: 0,
      End: TABS.length - 1,
    };
    const nextIdx = keyMap[e.key];
    if (nextIdx === undefined) return;
    e.preventDefault();
    const nextTab = TABS[nextIdx];
    onTabChange(nextTab);
    tabRefs.current[nextTab]?.focus();
  }

  return (
    <div
      role="tablist"
      aria-label="Evaluation stages"
      className="flex items-center gap-6 border-b border-line-subtle px-6"
    >
      {tabs.map((tab, idx) => {
        const selected = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            ref={(el) => {
              tabRefs.current[tab.id] = el;
            }}
            id={`tab-${tab.id}`}
            role="tab"
            aria-selected={selected}
            aria-controls={`panel-${tab.id}`}
            tabIndex={selected ? 0 : -1}
            type="button"
            onClick={() => onTabChange(tab.id)}
            onKeyDown={(e) => handleTabKeyDown(e, idx)}
            className={`relative rounded-sm py-3.5 text-xs font-semibold transition ${FOCUS_RING} ${
              selected ? "text-white" : "text-muted hover:text-ink-tab-hover"
            }`}
          >
            {tab.label}
            {selected && (
              <span className="bg-accent absolute right-0 bottom-0 left-0 h-[2px]" />
            )}
          </button>
        );
      })}
    </div>
  );
}

interface WorkspaceHeaderProps extends StageTabListProps {
  title: string;
  onTitleChange: (title: string) => void;
  wordCount: number;
  charCount: number;
  estTokens: number;
  liveLintScore: number;
  hasResult: boolean;
  issueCount: number;
  targetEnv: TargetEnvironment;
  onTargetEnvChange: (target: TargetEnvironment) => void;
  loading: boolean;
  canRunAudit: boolean;
  onRunAudit: () => void;
  onOpenCompare: () => void;
  compareTriggerRef: RefObject<HTMLButtonElement | null>;
}

/**
 * Header bar with title editor, target selector, Diff & Compare, Run Audit, and tabs.
 */
export function WorkspaceHeader({
  title,
  onTitleChange,
  wordCount,
  charCount,
  estTokens,
  liveLintScore,
  hasResult,
  issueCount,
  targetEnv,
  onTargetEnvChange,
  loading,
  canRunAudit,
  onRunAudit,
  onOpenCompare,
  compareTriggerRef,
  activeTab,
  onTabChange,
  errorFlagCount,
  battleResult,
}: WorkspaceHeaderProps) {
  const wordLabel = wordCount === 1 ? "word" : "words";
  const charLabel = charCount === 1 ? "char" : "chars";
  const tokenText =
    wordCount === 0
      ? "0 tokens"
      : `~${estTokens} ${estTokens === 1 ? "token" : "tokens"}`;

  return (
    <>
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line-subtle px-6 py-4">
        <div>
          <input
            aria-label="Prompt title"
            value={title}
            onChange={(e) => onTitleChange(e.target.value)}
            className={`rounded bg-transparent px-1 text-sm font-bold text-white ${FOCUS_RING}`}
          />
          <p className="mt-0.5 text-xs text-muted">
            {wordCount} {wordLabel} · {charCount} {charLabel} · {tokenText} · Static Lint{" "}
            <span className={`font-semibold ${scoreColor(liveLintScore)}`}>
              {liveLintScore}/100
            </span>
            {hasResult ? ` · ${issueCount} LLM fixes` : ""}
          </p>
          {!canRunAudit && (
            <p id="run-audit-hint" className="mt-1 text-[11px] text-muted">
              Enter at least 5 characters to run the audit.
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Target runtime environment"
            value={targetEnv}
            onChange={(e) => onTargetEnvChange(e.target.value as TargetEnvironment)}
            className={`rounded-lg border border-line-control bg-raised px-2.5 py-2 text-xs font-medium text-ink-control hover:border-line-control-hover ${FOCUS_RING}`}
          >
            <option value="auto">Target: Auto</option>
            <option value="chat">Target: Chat Model</option>
            <option value="coding_agent">Target: Coding Agent</option>
            <option value="api">Target: API / JSON</option>
          </select>

          <button
            ref={compareTriggerRef}
            type="button"
            disabled={!hasResult}
            onClick={onOpenCompare}
            className={`rounded-lg border border-line-control bg-raised px-3.5 py-2 text-xs font-medium text-ink-control transition hover:border-line-control-hover hover:bg-btn-hover disabled:cursor-not-allowed disabled:opacity-40 ${FOCUS_RING}`}
          >
            Diff &amp; Compare
          </button>
          <button
            type="button"
            disabled={loading || !canRunAudit}
            aria-describedby={!canRunAudit ? "run-audit-hint" : undefined}
            onClick={onRunAudit}
            className={`inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-xs font-bold text-accent-ink transition hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40 ${FOCUS_RING}`}
          >
            {loading && (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            )}
            Run Audit
          </button>
        </div>
      </header>

      <StageTabList
        activeTab={activeTab}
        onTabChange={onTabChange}
        errorFlagCount={errorFlagCount}
        battleResult={battleResult}
      />
    </>
  );
}
