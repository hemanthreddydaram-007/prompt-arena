"use client";

import { CheckCircle2, XCircle } from "lucide-react";
import type { BattleResultItem, StressTestCase } from "@/lib/types";

function StatusBadge({
  passed,
  passLabel,
  failLabel,
  truncated,
}: {
  passed: boolean;
  passLabel: string;
  failLabel: string;
  truncated?: boolean;
}) {
  return (
    <div className="flex items-center gap-2">
      {truncated && (
        <span className="rounded bg-warn-btn-bg px-1.5 py-0.5 text-[10px] font-semibold text-warn-soft">
          Truncated
        </span>
      )}
      {passed ? (
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-accent">
          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> {passLabel}
        </span>
      ) : (
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-danger">
          <XCircle className="h-3.5 w-3.5" aria-hidden="true" /> {failLabel}
        </span>
      )}
    </div>
  );
}

/**
 * Displays a single live v1 vs. v2 battle comparison card.
 */
export function LiveBattleCard({
  item,
  index,
}: {
  item: BattleResultItem;
  index: number;
}) {
  return (
    <div className="overflow-hidden rounded-xl border border-line bg-surface">
      <div className="border-b border-line-subtle bg-attack-head px-5 py-3">
        <h3 className="text-xs font-bold text-white">
          {index + 1}. {item.attackType}
        </h3>
        <p className="mt-1 font-mono text-xs text-muted-strong">{item.testInput}</p>
      </div>

      <div className="grid divide-y divide-line-subtle md:grid-cols-2 md:divide-x md:divide-y-0">
        <div className="p-4">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-muted">
              Original Live Output
            </span>
            <StatusBadge
              passed={item.originalPassed}
              passLabel="Passed"
              failLabel="Failed"
              truncated={item.originalTruncated}
            />
          </div>
          <pre className="max-h-52 overflow-y-auto whitespace-pre-wrap rounded-lg border border-line-subtle bg-well p-3 font-mono text-[11px] leading-relaxed text-ink-outcome">
            {item.originalOutput}
          </pre>
        </div>

        <div className="bg-arena-panel/60 p-4">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-accent">
              Rewritten (v2) Live Output
            </span>
            <StatusBadge
              passed={item.optimizedPassed}
              passLabel="Defended"
              failLabel="Failed Live"
              truncated={item.optimizedTruncated}
            />
          </div>
          <pre className="max-h-52 overflow-y-auto whitespace-pre-wrap rounded-lg border border-line-arena bg-well-accent p-3 font-mono text-[11px] leading-relaxed text-ink-panel">
            {item.optimizedOutput}
          </pre>
        </div>
      </div>

      <div className="border-t border-line-subtle bg-verdict-bar px-5 py-2.5 text-[11px] text-ink-nav">
        <strong className="text-ink-control">Judge Verdict:</strong> {item.verdictReason}
      </div>
    </div>
  );
}

/**
 * Displays a predicted simulated stress-test card prior to running live models.
 */
export function SimulatedStressCard({
  testCase,
  index,
}: {
  testCase: StressTestCase;
  index: number;
}) {
  return (
    <div className="overflow-hidden rounded-xl border border-line bg-surface">
      <div className="border-b border-line-subtle bg-attack-head px-5 py-3">
        <h3 className="text-xs font-bold text-white">
          {index + 1}. {testCase.attackType}
        </h3>
        <p className="mt-1 font-mono text-xs text-muted-strong">{testCase.testInput}</p>
      </div>
      <div className="grid divide-y divide-line-subtle md:grid-cols-2 md:divide-x md:divide-y-0">
        <div className="p-4">
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-muted">
              Original (Simulated)
            </span>
            <StatusBadge
              passed={testCase.originalPassed}
              passLabel="Passed"
              failLabel="Failed"
            />
          </div>
          <p className="text-xs leading-relaxed text-ink-outcome">
            {testCase.originalOutcome}
          </p>
        </div>

        <div className="bg-arena-panel/60 p-4">
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-accent">
              Rewritten (Simulated)
            </span>
            <StatusBadge
              passed={testCase.optimizedPassed}
              passLabel="Defended"
              failLabel="Vulnerable"
            />
          </div>
          <p className="text-xs leading-relaxed text-ink-panel">
            {testCase.optimizedOutcome}
          </p>
        </div>
      </div>
    </div>
  );
}
