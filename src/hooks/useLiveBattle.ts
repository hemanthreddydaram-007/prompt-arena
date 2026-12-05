"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  ApiErrorBody,
  BattleApiResponse,
  BattleRequest,
  BattleResponse,
  BattleResultItem,
  BattleSummary,
  SavedAttack,
} from "@/lib/types";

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

/**
 * Streams one attack per POST /api/battle request with AbortController cancellation,
 * stale-request guards, and unmount safety.
 */
export function useLiveBattle() {
  const [battleLoading, setBattleLoading] = useState(false);
  const [battleError, setBattleError] = useState("");
  const [battleProgress, setBattleProgress] = useState("");
  const [battleResult, setBattleResult] = useState<BattleResponse | null>(null);

  const mountedRef = useRef(true);
  const abortRef = useRef<AbortController | null>(null);
  const requestIdRef = useRef(0);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      abortRef.current?.abort();
    };
  }, []);

  const abortBattle = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    if (mountedRef.current) {
      setBattleLoading(false);
      setBattleProgress("");
    }
  }, []);

  const runLiveBattle = useCallback(async (params: RunBattleParams) => {
    if (params.attacks.length === 0) return;

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const reqId = ++requestIdRef.current;

    setBattleLoading(true);
    setBattleError("");
    setBattleResult(null);

    const collected: BattleResultItem[] = [];
    let totalDuration = 0;
    let lastModel: string | null = null;
    let lastV1Model: string | undefined;
    let lastV2Model: string | undefined;

    try {
      for (let i = 0; i < params.attacks.length; i++) {
        if (
          controller.signal.aborted ||
          !mountedRef.current ||
          requestIdRef.current !== reqId
        ) {
          return;
        }
        const attack = params.attacks[i];
        setBattleProgress(`Attack ${i + 1}/${params.attacks.length}...`);
        const data = await postSingleBattleAttack(
          {
            originalPrompt: params.originalPrompt,
            optimizedPrompt: params.optimizedPrompt,
            attack: { attackType: attack.attackType, testInput: attack.testInput },
          },
          i,
          controller.signal
        );
        if (
          controller.signal.aborted ||
          !mountedRef.current ||
          requestIdRef.current !== reqId
        ) {
          return;
        }
        if (data.item) collected.push(data.item);
        totalDuration += data.durationMs ?? 0;
        if (data.modelUsed) lastModel = data.modelUsed;
        if (data.v1Model) lastV1Model = data.v1Model;
        if (data.v2Model) lastV2Model = data.v2Model;
        setBattleResult(
          buildSnapshot(collected, totalDuration, lastModel, lastV1Model, lastV2Model)
        );
      }

      if (
        !controller.signal.aborted &&
        mountedRef.current &&
        requestIdRef.current === reqId
      ) {
        params.onComplete(params.attacks, {
          originalPassCount: collected.filter((r) => r.originalPassed).length,
          optimizedPassCount: collected.filter((r) => r.optimizedPassed).length,
          total: collected.length,
          modelUsed: lastModel ?? "Unknown",
          ranAt: Date.now(),
        });
      }
    } catch (err: unknown) {
      const aborted =
        controller.signal.aborted ||
        !mountedRef.current ||
        requestIdRef.current !== reqId ||
        (err instanceof DOMException && err.name === "AbortError");
      if (!aborted) {
        setBattleError(
          err instanceof Error ? err.message : "Failed to execute live battle."
        );
      }
    } finally {
      if (mountedRef.current && requestIdRef.current === reqId) {
        setBattleLoading(false);
        setBattleProgress("");
      }
    }
  }, []);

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
