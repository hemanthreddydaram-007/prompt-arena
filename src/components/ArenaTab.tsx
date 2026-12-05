"use client";

import { AlertTriangle, History, Loader2, Swords, Wrench } from "lucide-react";
import type { AnalysisResult, BattleResponse, RunRecord, SavedAttack } from "@/lib/types";
import { LiveBattleCard, SimulatedStressCard } from "./BattleResultCard";
import { FOCUS_RING } from "./ui-styles";

interface ArenaTabProps {
  result: AnalysisResult | null;
  battleResult: BattleResponse | null;
  battleLoading: boolean;
  battleProgress: string;
  battleError: string;
  loading: boolean;
  liveV2Failures: number;
  previousFamilyBattleRun: RunRecord | undefined;
  savedSuiteForFamily: SavedAttack[];
  onRunBattle: (customAttacks?: SavedAttack[]) => void;
  onPatchFailures: () => void;
}

/**
 * Tab 3 panel: Live Adversarial Arena controls, regression delta, and cards.
 */
export function ArenaTab({
  result,
  battleResult,
  battleLoading,
  battleProgress,
  battleError,
  loading,
  liveV2Failures,
  previousFamilyBattleRun,
  savedSuiteForFamily,
  onRunBattle,
  onPatchFailures,
}: ArenaTabProps) {
  return (
    <div
      id="panel-stress"
      role="tabpanel"
      aria-labelledby="tab-stress"
      className="space-y-4"
    >
      {!result ? (
        <p className="text-xs text-muted">
          Click Run Audit to generate domain-specific attacks, then launch a Live Battle
          between v1 and v2.
        </p>
      ) : (
        <>
          {previousFamilyBattleRun?.battleSummary && battleResult && (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-line-banner bg-banner-subtle px-4 py-2.5 text-xs">
              <span className="inline-flex items-center gap-2 text-ink-edit">
                <History className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                Regression vs. <strong>{previousFamilyBattleRun.name}</strong>:{" "}
                <span className="font-mono font-bold text-white">
                  {previousFamilyBattleRun.battleSummary.optimizedPassCount}/
                  {previousFamilyBattleRun.battleSummary.total} →{" "}
                  {battleResult.optimizedPassCount}/{battleResult.results.length}
                </span>
              </span>
              <span
                className={`text-[11px] font-semibold ${
                  battleResult.optimizedPassCount <
                  previousFamilyBattleRun.battleSummary.optimizedPassCount
                    ? "text-danger"
                    : "text-accent"
                }`}
              >
                {battleResult.optimizedPassCount <
                previousFamilyBattleRun.battleSummary.optimizedPassCount
                  ? "Regression detected"
                  : "No regression"}
              </span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line-arena bg-arena-bar p-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-white">
                  {battleResult
                    ? "Live Adversarial Arena — Real Model Outputs"
                    : "Predicted Stress-Tests (Simulated)"}
                </span>
                <span
                  className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                    battleResult
                      ? "bg-live-badge-bg text-accent"
                      : "bg-warn-badge-bg text-warn"
                  }`}
                >
                  {battleResult ? "Executed Live" : "Simulated Estimate"}
                </span>
              </div>
              <p className="mt-1 text-xs text-muted-strong">
                {battleResult
                  ? `Executed ${battleResult.results.length * 2} isolated runs on ${
                      battleResult.modelUsed
                    } in ${(battleResult.durationMs / 1000).toFixed(1)}s — Original passed ${
                      battleResult.originalPassCount
                    }/${battleResult.results.length} · v2 defended ${
                      battleResult.optimizedPassCount
                    }/${battleResult.results.length}.`
                  : "Run these 3 attacks for real against isolated v1 vs. v2 model instances to see verbatim responses."}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="sr-only" aria-live="polite">
                {battleLoading ? battleProgress || "Executing Live Battle..." : ""}
              </span>
              {battleResult && liveV2Failures > 0 && (
                <button
                  type="button"
                  disabled={loading}
                  onClick={onPatchFailures}
                  className={`inline-flex items-center gap-1.5 rounded-lg border border-warn-btn-line bg-warn-btn-bg px-3.5 py-2 text-xs font-bold text-warn-soft transition hover:bg-warn-btn-hover disabled:opacity-40 ${FOCUS_RING}`}
                >
                  <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
                  Auto-Patch {liveV2Failures} Failure{liveV2Failures > 1 ? "s" : ""}
                </button>
              )}
              {savedSuiteForFamily.length > 0 && (
                <button
                  type="button"
                  disabled={battleLoading}
                  onClick={() => onRunBattle(savedSuiteForFamily)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border border-line-control bg-raised px-3 py-2 text-xs font-semibold text-ink-diff transition hover:border-line-control-hover hover:text-white disabled:opacity-45 ${FOCUS_RING}`}
                >
                  <History className="h-3.5 w-3.5" aria-hidden="true" />
                  Run Saved Suite ({savedSuiteForFamily.length})
                </button>
              )}
              <button
                type="button"
                disabled={battleLoading}
                onClick={() => onRunBattle()}
                className={`inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-xs font-bold text-accent-ink transition hover:bg-accent-hover disabled:opacity-45 ${FOCUS_RING}`}
              >
                {battleLoading ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    {battleProgress || "Executing Live Battle..."}
                  </>
                ) : (
                  <>
                    <Swords className="h-3.5 w-3.5" aria-hidden="true" />
                    {battleResult ? "Re-run Live Battle" : "Run Live Battle"}
                  </>
                )}
              </button>
            </div>
          </div>

          {battleError && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-xl border border-danger-line bg-danger-bg px-4 py-3 text-xs text-danger-soft"
            >
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{battleError}</span>
            </div>
          )}

          {battleResult
            ? battleResult.results.map((item, idx) => (
                <LiveBattleCard key={idx} item={item} index={idx} />
              ))
            : result.stressTests.map((testCase, idx) => (
                <SimulatedStressCard key={idx} testCase={testCase} index={idx} />
              ))}
        </>
      )}
    </div>
  );
}
