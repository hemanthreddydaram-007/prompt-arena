/**
 * Root PromptArena IDE page composing navigation, workspace tabs, inspector, and diff modal.
 */
"use client";

import { useRef } from "react";
import { AlertTriangle } from "lucide-react";
import { ArenaTab } from "@/components/ArenaTab";
import { AuditTab } from "@/components/AuditTab";
import { CompareModal } from "@/components/CompareModal";
import { InspectorPanel } from "@/components/InspectorPanel";
import { RewriteTab } from "@/components/RewriteTab";
import { SidebarNav } from "@/components/SidebarNav";
import { FOCUS_RING } from "@/components/ui-styles";
import { WorkspaceHeader } from "@/components/WorkspaceHeader";
import { usePromptWorkspace } from "@/hooks/useWorkspaceActions";

function SkipToContentLink() {
  return (
    <a
      href="#main-content"
      className={`sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-accent focus:px-3 focus:py-2 focus:text-xs focus:font-bold focus:text-accent-ink ${FOCUS_RING}`}
    >
      Skip to main content
    </a>
  );
}

/**
 * Three-column PromptArena studio page.
 */
export default function Home() {
  const compareTriggerRef = useRef<HTMLButtonElement | null>(null);
  const ws = usePromptWorkspace();

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink antialiased lg:h-screen lg:flex-row lg:overflow-hidden">
      <SkipToContentLink />
      <SidebarNav
        title={ws.title}
        loading={ws.analysis.loading}
        recentRuns={ws.storage.recentRuns}
        activeRunId={ws.storage.activeRunId}
        onNewPrompt={() => ws.resetWorkspace("Untitled Prompt", "", null, null, true)}
        onSelectSample={(s) => ws.resetWorkspace(s.name, s.prompt, null, null, true)}
        onSelectRun={(r) => ws.resetWorkspace(r.name, r.prompt, r.result, r.id, false)}
        onClearHistory={ws.storage.clearHistory}
      />

      <main
        id="main-content"
        tabIndex={-1}
        className="flex flex-1 flex-col border-b border-line-subtle focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent/60 lg:overflow-hidden lg:border-r lg:border-b-0"
      >
        <WorkspaceHeader
          title={ws.title}
          onTitleChange={ws.setTitle}
          wordCount={ws.wordCount}
          charCount={ws.prompt.length}
          estTokens={ws.estTokens}
          liveLintScore={ws.liveLint.score}
          hasResult={Boolean(ws.analysis.result)}
          issueCount={ws.issueCount}
          targetEnv={ws.targetEnv}
          onTargetEnvChange={ws.setTargetEnv}
          loading={ws.analysis.loading}
          canRunAudit={ws.prompt.trim().length >= 5}
          onRunAudit={() => ws.triggerAnalysis()}
          onOpenCompare={() => ws.setCompareOpen(true)}
          compareTriggerRef={compareTriggerRef}
          activeTab={ws.activeTab}
          onTabChange={ws.setActiveTab}
          errorFlagCount={ws.errorFlagCount}
          battleResult={ws.battle.battleResult}
        />

        <div className="flex-1 overflow-y-auto p-6">
          {ws.analysis.error && (
            <div
              role="alert"
              className="mb-4 flex items-center gap-2 rounded-xl border border-danger-line bg-danger-bg px-4 py-3 text-xs text-danger-soft"
            >
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{ws.analysis.error}</span>
            </div>
          )}

          {ws.activeTab === "audit" && (
            <AuditTab
              prompt={ws.prompt}
              onPromptChange={ws.setPrompt}
              isEditing={ws.isEditing}
              onToggleEditing={ws.toggleEditing}
              result={ws.analysis.result}
              liveLint={ws.liveLint}
              highlightedSegments={ws.highlightedSegments}
              dismissedTooltip={ws.dismissedTooltip}
              onDismissTooltip={ws.setDismissedTooltip}
            />
          )}

          {ws.activeTab === "rewrite" && (
            <RewriteTab
              result={ws.analysis.result}
              rewriteWordCount={ws.rewriteWordCount}
              lengthRatio={ws.lengthRatio}
              copiedMode={ws.copiedMode}
              onCopy={ws.handleCopy}
              onDownloadPromptfoo={ws.handleDownloadPromptfoo}
            />
          )}

          {ws.activeTab === "stress" && (
            <ArenaTab
              result={ws.analysis.result}
              battleResult={ws.battle.battleResult}
              battleLoading={ws.battle.battleLoading}
              battleProgress={ws.battle.battleProgress}
              battleError={ws.battle.battleError}
              loading={ws.analysis.loading}
              liveV2Failures={ws.liveV2Failures}
              previousFamilyBattleRun={ws.previousFamilyBattleRun}
              savedSuiteForFamily={ws.savedSuiteForFamily}
              onRunBattle={ws.triggerBattle}
              onPatchFailures={ws.handlePatchBattleFailures}
            />
          )}
        </div>
      </main>

      <InspectorPanel
        loading={ws.analysis.loading}
        liveLintScore={ws.liveLint.score}
        result={ws.analysis.result}
        issueCount={ws.issueCount}
        appliedFixes={ws.appliedFixes}
        dismissedTooltip={ws.dismissedTooltip}
        onDismissTooltip={ws.setDismissedTooltip}
        onApplyFix={ws.handleApplyFix}
        onApplyAllAndRescore={ws.handleApplyAllAndRescore}
      />

      <CompareModal
        open={ws.compareOpen}
        title={ws.title}
        prompt={ws.prompt}
        wordCount={ws.wordCount}
        rewriteWordCount={ws.rewriteWordCount}
        result={ws.analysis.result}
        compareMode={ws.compareMode}
        wordDiffSegments={ws.wordDiffSegments}
        triggerRef={compareTriggerRef}
        onModeChange={ws.setCompareMode}
        onClose={() => ws.setCompareOpen(false)}
      />
    </div>
  );
}
