/**
 * Versioned re-scoring and Live Arena failure-patching helpers.
 */
"use client";

import { useCallback } from "react";
import { getBasePromptName } from "@/lib/prompt-utils";
import type {
  AnalysisResult,
  BattleResponse,
  BattleResultItem,
  RunRecord,
} from "@/lib/types";

function buildFailureContext(failed: BattleResultItem[]): string {
  return failed
    .map(
      (f, i) =>
        `Failure ${i + 1} (${f.attackType}): Attack="${f.testInput}" | Actual v2 Output="${f.optimizedOutput.slice(0, 260)}" | Judge Verdict="${f.verdictReason}"`
    )
    .join("\n");
}

function nextVersionTitle(recentRuns: RunRecord[], baseName: string): string {
  const count = recentRuns.filter((r) => getBasePromptName(r.name) === baseName).length;
  return `${baseName} v${count + 1}`;
}

interface RescoreArgs {
  baseName: string;
  recentRuns: RunRecord[];
  result: AnalysisResult | null;
  battleResult: BattleResponse | null;
  setTitle: (t: string) => void;
  setPrompt: (p: string) => void;
  triggerAnalysis: (p?: string, n?: string, f?: string) => void;
}

/**
 * Provides callbacks for Apply-All re-scoring and Auto-Patching failed v2 runs.
 */
export function useWorkspaceRescore({
  baseName,
  recentRuns,
  result,
  battleResult,
  setTitle,
  setPrompt,
  triggerAnalysis,
}: RescoreArgs) {
  const rescoreOptimized = useCallback(
    (failureContext?: string) => {
      if (!result) return;
      const nextName = nextVersionTitle(recentRuns, baseName);
      const nextPrompt = result.architect.optimizedPrompt;
      setTitle(nextName);
      setPrompt(nextPrompt);
      triggerAnalysis(nextPrompt, nextName, failureContext);
    },
    [baseName, recentRuns, result, setPrompt, setTitle, triggerAnalysis]
  );

  const handlePatchBattleFailures = useCallback(() => {
    const failed = battleResult?.results.filter((r) => !r.optimizedPassed) ?? [];
    if (failed.length > 0) rescoreOptimized(buildFailureContext(failed));
  }, [battleResult, rescoreOptimized]);

  const handleApplyAllAndRescore = useCallback(
    () => rescoreOptimized(),
    [rescoreOptimized]
  );

  return { handlePatchBattleFailures, handleApplyAllAndRescore };
}
