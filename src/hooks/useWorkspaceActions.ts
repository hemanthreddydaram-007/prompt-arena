/**
 * Coordinates workspace state, storage, analysis/battle orchestration, and exports.
 */
"use client";

import { useCallback, useState } from "react";
import type { TabId } from "@/components/ui-styles";
import { useLiveBattle } from "@/hooks/useLiveBattle";
import { usePersistentArenaStorage } from "@/hooks/usePersistentArenaStorage";
import { usePromptAnalysis } from "@/hooks/usePromptAnalysis";
import { useWorkspaceDerived } from "@/hooks/useWorkspaceDerived";
import { useWorkspaceExports } from "@/hooks/useWorkspaceExports";
import { useWorkspaceRescore } from "@/hooks/useWorkspaceRescore";
import { useWorkspaceRunners } from "@/hooks/useWorkspaceRunners";
import { SAMPLES, applyFixToPrompt } from "@/lib/prompt-utils";
import type { SavedAttack, SuggestedFix, TargetEnvironment } from "@/lib/types";

const EMPTY_ATTACKS: SavedAttack[] = [];

function useEditorState() {
  const [title, setTitle] = useState<string>(SAMPLES[0].name);
  const [prompt, setPrompt] = useState<string>(SAMPLES[0].prompt);
  const [targetEnv, setTargetEnv] = useState<TargetEnvironment>("auto");
  const [isEditing, setIsEditing] = useState(true);
  const [activeTab, setActiveTab] = useState<TabId>("audit");
  const [appliedFixes, setAppliedFixes] = useState<number[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const [compareMode, setCompareMode] = useState<"diff" | "split">("diff");
  const [dismissedTooltip, setDismissedTooltip] = useState<string | null>(null);

  return {
    title,
    setTitle,
    prompt,
    setPrompt,
    targetEnv,
    setTargetEnv,
    isEditing,
    setIsEditing,
    toggleEditing: () => setIsEditing((prev) => !prev),
    activeTab,
    setActiveTab,
    appliedFixes,
    setAppliedFixes,
    compareOpen,
    setCompareOpen,
    compareMode,
    setCompareMode,
    dismissedTooltip,
    setDismissedTooltip,
  };
}

/**
 * Manages the PromptArena workspace state and user actions for Home.
 */
export function usePromptWorkspace() {
  const ed = useEditorState();
  const storage = usePersistentArenaStorage();
  const analysis = usePromptAnalysis();
  const battle = useLiveBattle();
  const exports = useWorkspaceExports(ed.title, analysis.result);
  const derived = useWorkspaceDerived({
    title: ed.title,
    prompt: ed.prompt,
    compareOpen: ed.compareOpen,
    result: analysis.result,
    battleResult: battle.battleResult,
    recentRuns: storage.recentRuns,
    activeRunId: storage.activeRunId,
  });

  const runners = useWorkspaceRunners({
    prompt: ed.prompt,
    title: ed.title,
    baseName: derived.baseName,
    targetEnv: ed.targetEnv,
    setTitle: ed.setTitle,
    setPrompt: ed.setPrompt,
    setIsEditing: ed.setIsEditing,
    setActiveTab: ed.setActiveTab,
    setAppliedFixes: ed.setAppliedFixes,
    storage,
    analysis,
    battle,
  });

  const rescore = useWorkspaceRescore({
    baseName: derived.baseName,
    recentRuns: storage.recentRuns,
    result: analysis.result,
    battleResult: battle.battleResult,
    setTitle: ed.setTitle,
    setPrompt: ed.setPrompt,
    triggerAnalysis: runners.triggerAnalysis,
  });

  const handleApplyFix = useCallback(
    (idx: number, fix: SuggestedFix) => {
      if (ed.appliedFixes.includes(idx)) return;
      ed.setPrompt((prev) => applyFixToPrompt(prev, fix.patchText));
      ed.setAppliedFixes((prev) => [...prev, idx]);
    },
    [ed]
  );

  return {
    ...ed,
    copiedMode: exports.copiedMode,
    savedSuiteForFamily: storage.savedSuites[derived.baseName] ?? EMPTY_ATTACKS,
    ...derived,
    storage,
    analysis,
    battle,
    ...runners,
    ...rescore,
    handleApplyFix,
    handleCopy: exports.handleCopy,
    handleDownloadPromptfoo: exports.handleDownloadPromptfoo,
  };
}
