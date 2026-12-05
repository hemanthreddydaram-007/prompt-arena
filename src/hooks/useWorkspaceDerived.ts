/**
 * Memoized derived metrics and highlighted/diff segments for the workspace.
 */
"use client";

import { useMemo } from "react";
import {
  buildHighlightedSegments,
  computeWordDiff,
  countWords,
  estimateTokens,
  getBasePromptName,
  lintPrompt,
} from "@/lib/prompt-utils";
import type { AnalysisResult, BattleResponse, RunRecord } from "@/lib/types";

interface DerivedArgs {
  title: string;
  prompt: string;
  compareOpen: boolean;
  result: AnalysisResult | null;
  battleResult: BattleResponse | null;
  recentRuns: RunRecord[];
  activeRunId: string | null;
}

/**
 * Computes memoized lint, highlight, diff, and regression values for the workspace.
 */
export function useWorkspaceDerived(args: DerivedArgs) {
  const { title, prompt, compareOpen, result, battleResult, recentRuns, activeRunId } =
    args;
  const wordCount = countWords(prompt);
  const baseName = getBasePromptName(title);
  const liveLint = useMemo(() => lintPrompt(prompt), [prompt]);
  const highlightedSegments = useMemo(
    () => buildHighlightedSegments(prompt, result?.audit.highlights ?? []),
    [prompt, result]
  );
  const wordDiffSegments = useMemo(() => {
    if (!compareOpen || !result) return [];
    return computeWordDiff(prompt, result.architect.optimizedPrompt);
  }, [compareOpen, prompt, result]);
  const previousFamilyBattleRun = useMemo(
    () =>
      recentRuns.find(
        (r) =>
          r.id !== activeRunId &&
          getBasePromptName(r.name) === baseName &&
          r.battleSummary
      ),
    [recentRuns, activeRunId, baseName]
  );

  const rewriteWordCount = result ? countWords(result.architect.optimizedPrompt) : 0;
  return {
    baseName,
    wordCount,
    estTokens: estimateTokens(wordCount),
    liveLint,
    highlightedSegments,
    wordDiffSegments,
    previousFamilyBattleRun,
    issueCount: result?.audit.suggestedFixes?.length ?? 0,
    rewriteWordCount,
    lengthRatio:
      result && wordCount > 0 ? (rewriteWordCount / wordCount).toFixed(2) : null,
    errorFlagCount:
      result?.integrityFlags?.filter((f) => f.severity === "error").length ?? 0,
    liveV2Failures: battleResult?.results.filter((r) => !r.optimizedPassed).length ?? 0,
  };
}
