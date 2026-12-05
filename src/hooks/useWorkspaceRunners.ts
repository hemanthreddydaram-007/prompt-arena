/**
 * Analysis, battle, and reset action callbacks for the workspace.
 */
"use client";

import { useCallback } from "react";
import type { TabId } from "@/components/ui-styles";
import type { useLiveBattle } from "@/hooks/useLiveBattle";
import type { usePersistentArenaStorage } from "@/hooks/usePersistentArenaStorage";
import type { usePromptAnalysis } from "@/hooks/usePromptAnalysis";
import type { RunRecord, SavedAttack, TargetEnvironment } from "@/lib/types";

interface RunnerArgs {
  prompt: string;
  title: string;
  baseName: string;
  targetEnv: TargetEnvironment;
  setTitle: (t: string) => void;
  setPrompt: (p: string) => void;
  setIsEditing: (e: boolean) => void;
  setActiveTab: (t: TabId) => void;
  setAppliedFixes: (f: number[]) => void;
  storage: ReturnType<typeof usePersistentArenaStorage>;
  analysis: ReturnType<typeof usePromptAnalysis>;
  battle: ReturnType<typeof useLiveBattle>;
}

/**
 * Provides stable callbacks for running audits, battles, and workspace resets.
 */
export function useWorkspaceRunners(args: RunnerArgs) {
  const { analysis, battle, storage, baseName, prompt, title, targetEnv } = args;

  const triggerAnalysis = useCallback(
    (targetPrompt?: string, targetName?: string, failureContext?: string) => {
      battle.abortBattle();
      battle.setBattleResult(null);
      battle.setBattleError("");
      args.setAppliedFixes([]);
      void analysis.runAnalysis({
        prompt: targetPrompt ?? prompt,
        target: targetEnv,
        runName: targetName ?? title,
        failureContext,
        onSuccess: (name, cleaned, data, hasFailures) => {
          args.setIsEditing(false);
          args.setActiveTab(hasFailures ? "rewrite" : "audit");
          storage.recordAnalysisRun(name, cleaned, data);
        },
      });
    },
    [analysis, args, battle, prompt, storage, targetEnv, title]
  );

  const triggerBattle = useCallback(
    (customAttacks?: SavedAttack[]) => {
      if (!analysis.result) return;
      const attacks = customAttacks?.length
        ? customAttacks
        : analysis.result.stressTests.map((t) => ({
            attackType: t.attackType,
            testInput: t.testInput,
          }));
      void battle.runLiveBattle({
        originalPrompt: prompt,
        optimizedPrompt: analysis.result.architect.optimizedPrompt,
        attacks,
        onComplete: (ran, summary) => {
          storage.saveSuiteForFamily(baseName, ran);
          if (storage.activeRunId)
            storage.attachBattleSummary(storage.activeRunId, summary);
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
      args.setTitle(nextTitle);
      args.setPrompt(nextPrompt);
      analysis.setResult(nextResult);
      analysis.setError("");
      battle.setBattleResult(null);
      battle.setBattleError("");
      args.setAppliedFixes([]);
      storage.setActiveRunId(runId);
      args.setIsEditing(editing);
    },
    [analysis, args, battle, storage]
  );

  return { triggerAnalysis, triggerBattle, resetWorkspace };
}
