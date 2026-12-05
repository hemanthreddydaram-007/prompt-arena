"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle } from "lucide-react";
import { ArenaTab } from "@/components/ArenaTab";
import { AuditTab } from "@/components/AuditTab";
import { CompareModal } from "@/components/CompareModal";
import { InspectorPanel } from "@/components/InspectorPanel";
import { RewriteTab } from "@/components/RewriteTab";
import { SidebarNav } from "@/components/SidebarNav";
import { WorkspaceHeader } from "@/components/WorkspaceHeader";
import type { TabId } from "@/components/ui-styles";
import { useLiveBattle } from "@/hooks/useLiveBattle";
import { usePersistentArenaStorage } from "@/hooks/usePersistentArenaStorage";
import { usePromptAnalysis } from "@/hooks/usePromptAnalysis";
import {
  SAMPLES,
  applyFixToPrompt,
  buildHighlightedSegments,
  computeWordDiff,
  countWords,
  estimateTokens,
  generatePromptfooYaml,
  getBasePromptName,
  lintPrompt,
} from "@/lib/prompt-utils";
import type {
  RunRecord,
  SavedAttack,
  SuggestedFix,
  TargetEnvironment,
} from "@/lib/types";

const EMPTY_ATTACKS: SavedAttack[] = [];

export default function Home() {
  const [title, setTitle] = useState<string>(SAMPLES[0].name);
  const [prompt, setPrompt] = useState<string>(SAMPLES[0].prompt);
  const [targetEnv, setTargetEnv] = useState<TargetEnvironment>("auto");
  const [isEditing, setIsEditing] = useState(true);
  const [activeTab, setActiveTab] = useState<TabId>("audit");
  const [appliedFixes, setAppliedFixes] = useState<number[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const [compareMode, setCompareMode] = useState<"diff" | "split">("diff");
  const [copiedMode, setCopiedMode] = useState<"none" | "prompt" | "sdk">("none");
  const [dismissedTooltip, setDismissedTooltip] = useState<string | null>(null);

  const compareTriggerRef = useRef<HTMLButtonElement | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  const storage = usePersistentArenaStorage();
  const analysis = usePromptAnalysis();
  const battle = useLiveBattle();

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  const wordCount = countWords(prompt);
  const estTokens = estimateTokens(wordCount);
  const baseName = getBasePromptName(title);

  const liveLint = useMemo(() => lintPrompt(prompt), [prompt]);
  const highlightedSegments = useMemo(
    () => buildHighlightedSegments(prompt, analysis.result?.audit.highlights ?? []),
    [prompt, analysis.result]
  );
  const wordDiffSegments = useMemo(() => {
    if (!compareOpen || !analysis.result) return [];
    return computeWordDiff(prompt, analysis.result.architect.optimizedPrompt);
  }, [compareOpen, prompt, analysis.result]);
  const previousFamilyBattleRun = useMemo(
    () =>
      storage.recentRuns.find(
        (r) =>
          r.id !== storage.activeRunId &&
          getBasePromptName(r.name) === baseName &&
          r.battleSummary
      ),
    [storage.recentRuns, storage.activeRunId, baseName]
  );

  const triggerAnalysis = useCallback(
    (targetPrompt?: string, targetName?: string, failureContext?: string) => {
      battle.abortBattle();
      battle.setBattleResult(null);
      battle.setBattleError("");
      setAppliedFixes([]);
      void analysis.runAnalysis({
        prompt: targetPrompt ?? prompt,
        target: targetEnv,
        runName: targetName ?? title,
        failureContext,
        onSuccess: (name, cleanedPrompt, data, hasFailures) => {
          setIsEditing(false);
          setActiveTab(hasFailures ? "rewrite" : "audit");
          storage.recordAnalysisRun(name, cleanedPrompt, data);
        },
      });
    },
    [analysis, battle, prompt, storage, targetEnv, title]
  );

  const triggerBattle = useCallback(
    (customAttacks?: SavedAttack[]) => {
      if (!analysis.result) return;
      const attacks =
        customAttacks && customAttacks.length > 0
          ? customAttacks
          : analysis.result.stressTests.map((t) => ({
              attackType: t.attackType,
              testInput: t.testInput,
            }));
      void battle.runLiveBattle({
        originalPrompt: prompt,
        optimizedPrompt: analysis.result.architect.optimizedPrompt,
        attacks,
        onComplete: (ranAttacks, summary) => {
          storage.saveSuiteForFamily(baseName, ranAttacks);
          if (storage.activeRunId) {
            storage.attachBattleSummary(storage.activeRunId, summary);
          }
        },
      });
    },
    [analysis.result, baseName, battle, prompt, storage]
  );

  const resetWorkspace = useCallback(
    (
      nextTitle: string,
      nextPrompt: string,
      nextResult: RunRecord["result"] | null,
      runId: string | null,
      editing: boolean
    ) => {
      analysis.abortAnalysis();
      battle.abortBattle();
      setTitle(nextTitle);
      setPrompt(nextPrompt);
      analysis.setResult(nextResult);
      analysis.setError("");
      battle.setBattleResult(null);
      battle.setBattleError("");
      setAppliedFixes([]);
      storage.setActiveRunId(runId);
      setIsEditing(editing);
    },
    [analysis, battle, storage]
  );

  const handlePatchBattleFailures = useCallback(() => {
    if (!analysis.result || !battle.battleResult) return;
    const failed = battle.battleResult.results.filter((r) => !r.optimizedPassed);
    if (failed.length === 0) return;
    const summary = failed
      .map(
        (f, i) =>
          `Failure ${i + 1} (${f.attackType}): Attack="${f.testInput}" | Actual v2 Output="${f.optimizedOutput.slice(0, 260)}" | Judge Verdict="${f.verdictReason}"`
      )
      .join("\n");
    const versions = storage.recentRuns.filter(
      (r) => getBasePromptName(r.name) === baseName
    ).length;
    const nextName = `${baseName} v${versions + 1}`;
    const nextPrompt = analysis.result.architect.optimizedPrompt;
    setTitle(nextName);
    setPrompt(nextPrompt);
    triggerAnalysis(nextPrompt, nextName, summary);
  }, [
    analysis.result,
    battle.battleResult,
    baseName,
    storage.recentRuns,
    triggerAnalysis,
  ]);

  const handleApplyAllAndRescore = useCallback(() => {
    if (!analysis.result) return;
    const nextPrompt = analysis.result.architect.optimizedPrompt;
    const versions = storage.recentRuns.filter(
      (r) => getBasePromptName(r.name) === baseName
    ).length;
    const nextName = `${baseName} v${versions + 1}`;
    setTitle(nextName);
    setPrompt(nextPrompt);
    triggerAnalysis(nextPrompt, nextName);
  }, [analysis.result, baseName, storage.recentRuns, triggerAnalysis]);

  const handleCopy = useCallback((text: string, mode: "prompt" | "sdk") => {
    try {
      void navigator.clipboard?.writeText(text).catch(() => {});
    } catch {
      // Ignore clipboard permission errors
    }
    setCopiedMode(mode);
    if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => setCopiedMode("none"), 2000);
  }, []);

  const handleDownloadPromptfoo = useCallback(() => {
    if (!analysis.result) return;
    const yaml = generatePromptfooYaml(
      title,
      analysis.result.architect.optimizedPrompt,
      analysis.result.stressTests
    );
    const blob = new Blob([yaml], { type: "text/yaml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "promptfooconfig.yaml";
    anchor.click();
    URL.revokeObjectURL(url);
  }, [analysis.result, title]);

  const issueCount = analysis.result?.audit.suggestedFixes?.length ?? 0;
  const rewriteWordCount = analysis.result
    ? countWords(analysis.result.architect.optimizedPrompt)
    : 0;
  const lengthRatio =
    analysis.result && wordCount > 0 ? (rewriteWordCount / wordCount).toFixed(2) : null;
  const errorFlagCount =
    analysis.result?.integrityFlags?.filter((f) => f.severity === "error").length ?? 0;
  const liveV2Failures =
    battle.battleResult?.results.filter((r) => !r.optimizedPassed).length ?? 0;

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink antialiased lg:h-screen lg:flex-row lg:overflow-hidden">
      <SidebarNav
        title={title}
        loading={analysis.loading}
        recentRuns={storage.recentRuns}
        activeRunId={storage.activeRunId}
        onNewPrompt={() => resetWorkspace("Untitled Prompt", "", null, null, true)}
        onSelectSample={(s) => resetWorkspace(s.name, s.prompt, null, null, true)}
        onSelectRun={(r) => resetWorkspace(r.name, r.prompt, r.result, r.id, false)}
        onClearHistory={storage.clearHistory}
      />
      <main className="flex flex-1 flex-col border-b border-line-subtle lg:overflow-hidden lg:border-r lg:border-b-0">
        <WorkspaceHeader
          title={title}
          onTitleChange={setTitle}
          wordCount={wordCount}
          estTokens={estTokens}
          liveLintScore={liveLint.score}
          hasResult={Boolean(analysis.result)}
          issueCount={issueCount}
          targetEnv={targetEnv}
          onTargetEnvChange={setTargetEnv}
          loading={analysis.loading}
          canRunAudit={prompt.trim().length >= 5}
          onRunAudit={() => triggerAnalysis()}
          onOpenCompare={() => setCompareOpen(true)}
          compareTriggerRef={compareTriggerRef}
          activeTab={activeTab}
          onTabChange={setActiveTab}
          errorFlagCount={errorFlagCount}
          battleResult={battle.battleResult}
        />
        <div className="flex-1 overflow-y-auto p-6">
          {analysis.error && (
            <div
              role="alert"
              className="mb-4 flex items-center gap-2 rounded-xl border border-danger-line bg-danger-bg px-4 py-3 text-xs text-danger-soft"
            >
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{analysis.error}</span>
            </div>
          )}
          {activeTab === "audit" && (
            <AuditTab
              prompt={prompt}
              onPromptChange={setPrompt}
              isEditing={isEditing}
              onToggleEditing={() => setIsEditing((prev) => !prev)}
              result={analysis.result}
              liveLint={liveLint}
              highlightedSegments={highlightedSegments}
              dismissedTooltip={dismissedTooltip}
              onDismissTooltip={setDismissedTooltip}
            />
          )}
          {activeTab === "rewrite" && (
            <RewriteTab
              result={analysis.result}
              rewriteWordCount={rewriteWordCount}
              lengthRatio={lengthRatio}
              copiedMode={copiedMode}
              onCopy={handleCopy}
              onDownloadPromptfoo={handleDownloadPromptfoo}
            />
          )}
          {activeTab === "stress" && (
            <ArenaTab
              result={analysis.result}
              battleResult={battle.battleResult}
              battleLoading={battle.battleLoading}
              battleProgress={battle.battleProgress}
              battleError={battle.battleError}
              loading={analysis.loading}
              liveV2Failures={liveV2Failures}
              previousFamilyBattleRun={previousFamilyBattleRun}
              savedSuiteForFamily={storage.savedSuites[baseName] ?? EMPTY_ATTACKS}
              onRunBattle={triggerBattle}
              onPatchFailures={handlePatchBattleFailures}
            />
          )}
        </div>
      </main>
      <InspectorPanel
        loading={analysis.loading}
        liveLintScore={liveLint.score}
        result={analysis.result}
        issueCount={issueCount}
        appliedFixes={appliedFixes}
        dismissedTooltip={dismissedTooltip}
        onDismissTooltip={setDismissedTooltip}
        onApplyFix={(idx: number, fix: SuggestedFix) => {
          if (appliedFixes.includes(idx)) return;
          setPrompt((prev) => applyFixToPrompt(prev, fix.patchText));
          setAppliedFixes((prev) => [...prev, idx]);
        }}
        onApplyAllAndRescore={handleApplyAllAndRescore}
      />
      <CompareModal
        open={compareOpen}
        title={title}
        prompt={prompt}
        wordCount={wordCount}
        rewriteWordCount={rewriteWordCount}
        result={analysis.result}
        compareMode={compareMode}
        wordDiffSegments={wordDiffSegments}
        triggerRef={compareTriggerRef}
        onModeChange={setCompareMode}
        onClose={() => setCompareOpen(false)}
      />
    </div>
  );
}
