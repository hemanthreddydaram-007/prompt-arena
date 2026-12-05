/**
 * Hook for progressive one-attack-per-request Live Adversarial Arena battles.
 */
"use client";

import { useCallback, useMemo, useState } from "react";
import type {
  ApiErrorBody,
  BattleApiResponse,
  BattleRequest,
  BattleResponse,
  BattleResultItem,
  BattleSummary,
  SavedAttack,
} from "@/lib/types";
import { useAbortableRequest, type RequestHandle } from "./useAbortableRequest";

interface RunBattleParams {
  originalPrompt: string;
  optimizedPrompt: string;
  attacks: SavedAttack[];
  onComplete: (attacks: SavedAttack[], summary: BattleSummary) => void;
}

function buildSnapshot(
  collected: BattleResultItem[],
  durationMs: number,
  modelUsed: string | null,
  v1Model?: string,
  v2Model?: string
): BattleResponse {
  return {
    modelUsed: modelUsed ?? "Unknown",
    v1Model,
    v2Model,
    durationMs,
    originalPassCount: collected.filter((r) => r.originalPassed).length,
    optimizedPassCount: collected.filter((r) => r.optimizedPassed).length,
    results: [...collected],
  };
}

async function postSingleBattleAttack(
  payload: BattleRequest,
  index: number,
  signal: AbortSignal
): Promise<Partial<BattleApiResponse>> {
  const res = await fetch("/api/battle", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal,
  });
  const raw = await res.text();
  if (signal.aborted) return {};
  let data: Partial<BattleApiResponse> & Partial<ApiErrorBody>;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new Error(`Attack ${index + 1} timed out. Please try again.`);
  }
  if (!res.ok || !data.item) {
    throw new Error(data.error || `Attack ${index + 1} failed.`);
  }
  return data;
}

async function runAttackSequence(
  params: RunBattleParams,
  handle: RequestHandle,
  onProgress: (text: string) => void,
  onSnapshot: (snap: BattleResponse) => void
): Promise<{ collected: BattleResultItem[]; lastModel: string | null } | null> {
  const collected: BattleResultItem[] = [];
  let totalDuration = 0;
  let lastModel: string | null = null;
  let lastV1Model: string | undefined;
  let lastV2Model: string | undefined;

  for (let i = 0; i < params.attacks.length; i++) {
    if (!handle.isCurrent()) return null;
    const attack = params.attacks[i];
    onProgress(`Attack ${i + 1}/${params.attacks.length}...`);
    const data = await postSingleBattleAttack(
      {
        originalPrompt: params.originalPrompt,
        optimizedPrompt: params.optimizedPrompt,
        attack: { attackType: attack.attackType, testInput: attack.testInput },
      },
      i,
      handle.signal
    );
    if (!handle.isCurrent()) return null;
    if (data.item) collected.push(data.item);
    totalDuration += data.durationMs ?? 0;
    if (data.modelUsed) lastModel = data.modelUsed;
    if (data.v1Model) lastV1Model = data.v1Model;
    if (data.v2Model) lastV2Model = data.v2Model;
    onSnapshot(
      buildSnapshot(collected, totalDuration, lastModel, lastV1Model, lastV2Model)
    );
  }
  return { collected, lastModel };
}

/**
 * Streams one attack per POST /api/battle request with AbortController cancellation
 * and stale-request guards.
 */
export function useLiveBattle() {
  const [battleLoading, setBattleLoading] = useState(false);
  const [battleError, setBattleError] = useState("");
  const [battleProgress, setBattleProgress] = useState("");
  const [battleResult, setBattleResult] = useState<BattleResponse | null>(null);
  const clearBattle = useCallback(() => {
    setBattleLoading(false);
    setBattleProgress("");
  }, []);
  const {
    startRequest,
    abort: abortBattle,
    isAbortedError,
  } = useAbortableRequest(clearBattle);

  const runLiveBattle = useCallback(
    async (params: RunBattleParams) => {
      if (params.attacks.length === 0) return;
      const handle = startRequest();
      setBattleLoading(true);
      setBattleError("");
      setBattleResult(null);

      try {
        const outcome = await runAttackSequence(
          params,
          handle,
          setBattleProgress,
          setBattleResult
        );
        if (!outcome || !handle.isCurrent()) return;
        params.onComplete(params.attacks, {
          originalPassCount: outcome.collected.filter((r) => r.originalPassed).length,
          optimizedPassCount: outcome.collected.filter((r) => r.optimizedPassed).length,
          total: outcome.collected.length,
          modelUsed: outcome.lastModel ?? "Unknown",
          ranAt: Date.now(),
        });
      } catch (err: unknown) {
        if (!isAbortedError(err, handle)) {
          setBattleError(
            err instanceof Error ? err.message : "Failed to execute live battle."
          );
        }
      } finally {
        if (handle.isCurrent()) clearBattle();
      }
    },
    [clearBattle, isAbortedError, startRequest]
  );

  return useMemo(
    () => ({
      battleLoading,
      battleError,
      battleProgress,
      battleResult,
      setBattleResult,
      setBattleError,
      runLiveBattle,
      abortBattle,
    }),
    [battleLoading, battleError, battleProgress, battleResult, runLiveBattle, abortBattle]
  );
}
