/**
 * Tab 3 panel: Live Adversarial Arena controls, regression delta, and cards.
 */
"use client";

import { AlertTriangle, History, Loader2, Swords, Wrench } from "lucide-react";
import type { AnalysisResult, BattleResponse, RunRecord, SavedAttack } from "@/lib/types";
import { LiveBattleCard, SimulatedStressCard } from "./BattleResultCard";
import { FOCUS_RING } from "./ui-styles";

function RegressionDeltaBanner({
  previousRun,
  battleResult,
}: {
  previousRun: RunRecord;
  battleResult: BattleResponse;
}) {
  if (!previousRun.battleSummary) return null;
  const prevPass = previousRun.battleSummary.optimizedPassCount;
  const regressed = battleResult.optimizedPassCount < prevPass;
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-line-banner bg-banner-subtle px-4 py-2.5 text-xs">
      <span className="inline-flex items-center gap-2 text-ink-edit">
        <History className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
        Regression vs. <strong>{previousRun.name}</strong>:{" "}
        <span className="font-mono font-bold text-white">
          {prevPass}/{previousRun.battleSummary.total} → {battleResult.optimizedPassCount}
          /{battleResult.results.length}
        </span>
      </span>
      <span
        className={`text-[11px] font-semibold ${regressed ? "text-danger" : "text-accent"}`}
      >
        {regressed ? "Regression detected" : "No regression"}
      </span>
    </div>
  );
}

interface ArenaActionBarProps {
  battleResult: BattleResponse | null;
  battleLoading: boolean;
  battleProgress: string;
  loading: boolean;
  liveV2Failures: number;
  savedSuiteForFamily: SavedAttack[];
  onRunBattle: (customAttacks?: SavedAttack[]) => void;
  onPatchFailures: () => void;
}

function ArenaSummaryHeader({ battleResult }: { battleResult: BattleResponse | null }) {
  const summaryText = battleResult
    ? `Executed ${battleResult.results.length * 2} isolated runs on ${
        battleResult.modelUsed
      } in ${(battleResult.durationMs / 1000).toFixed(1)}s — Original passed ${
        battleResult.originalPassCount
      }/${battleResult.results.length} · v2 defended ${
        battleResult.optimizedPassCount
      }/${battleResult.results.length}.`
    : "Run these 3 attacks for real against isolated v1 vs. v2 model instances to see verbatim responses.";

  return (
    <div>
      <div className="flex items-center gap-2">
        <h2 className="text-xs font-bold text-white">
          {battleResult
            ? "Live Adversarial Arena — Real Model Outputs"
            : "Predicted Stress-Tests (Simulated)"}
        </h2>
        <span
          className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
            battleResult ? "bg-live-badge-bg text-accent" : "bg-warn-badge-bg text-warn"
          }`}
        >
          {battleResult ? "Executed Live" : "Simulated Estimate"}
        </span>
      </div>
      <p className="mt-1 text-xs text-muted-strong">{summaryText}</p>
    </div>
  );
}

function ArenaActionBar({
  battleResult,
  battleLoading,
  battleProgress,
  loading,
  liveV2Failures,
  savedSuiteForFamily,
  onRunBattle,
  onPatchFailures,
}: ArenaActionBarProps) {
  const runLabel = battleResult ? "Re-run Live Battle" : "Run Live Battle";
  const progressLabel = battleProgress || "Executing Live Battle...";

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line-arena bg-arena-bar p-4">
      <ArenaSummaryHeader battleResult={battleResult} />

      <div className="flex flex-wrap items-center gap-2">
        <span role="status" className="sr-only" aria-live="polite">
          {battleLoading ? progressLabel : ""}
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
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <Swords className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          {battleLoading ? progressLabel : runLabel}
        </button>
      </div>
    </div>
  );
}

interface ArenaTabProps extends ArenaActionBarProps {
  result: AnalysisResult | null;
  battleError: string;
  previousFamilyBattleRun: RunRecord | undefined;
}

/**
 * Displays simulated stress tests or progressive Live Adversarial Arena results.
 */
export function ArenaTab(props: ArenaTabProps) {
  const { result, battleResult, battleError, previousFamilyBattleRun } = props;
  return (
    <div
      id="panel-stress"
      role="tabpanel"
      aria-labelledby="tab-stress"
      tabIndex={!result ? 0 : undefined}
      className={`space-y-4 rounded-lg ${!result ? FOCUS_RING : ""}`}
    >
      {!result ? (
        <p className="text-xs text-muted">
          Click Run Audit to generate domain-specific attacks, then launch a Live Battle
          between v1 and v2.
        </p>
      ) : (
        <>
          {previousFamilyBattleRun?.battleSummary && battleResult && (
            <RegressionDeltaBanner
              previousRun={previousFamilyBattleRun}
              battleResult={battleResult}
            />
          )}
          <ArenaActionBar
            battleResult={battleResult}
            battleLoading={props.battleLoading}
            battleProgress={props.battleProgress}
            loading={props.loading}
            liveV2Failures={props.liveV2Failures}
            savedSuiteForFamily={props.savedSuiteForFamily}
            onRunBattle={props.onRunBattle}
            onPatchFailures={props.onPatchFailures}
          />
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
