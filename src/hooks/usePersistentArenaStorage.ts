/**
 * Persistent localStorage hook for recent PromptArena runs and regression suites.
 */
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { getBasePromptName } from "@/lib/prompt-utils";
import {
  MAX_STORED_RUNS,
  STORAGE_RUNS_KEY,
  STORAGE_SUITES_KEY,
  parseStoredRuns,
  parseStoredSuites,
} from "@/lib/storage-guards";
import type { AnalysisResult, BattleSummary, RunRecord, SavedAttack } from "@/lib/types";

function safeReadStorage() {
  try {
    return {
      runs: parseStoredRuns(window.localStorage.getItem(STORAGE_RUNS_KEY)),
      suites: parseStoredSuites(window.localStorage.getItem(STORAGE_SUITES_KEY)),
    };
  } catch {
    return { runs: [], suites: {} };
  }
}

function safeWriteStorage(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

function safeClearStorage() {
  try {
    window.localStorage.removeItem(STORAGE_RUNS_KEY);
    window.localStorage.removeItem(STORAGE_SUITES_KEY);
  } catch {
    // Ignore storage removal errors
  }
}

function mergeBaselineSuite(
  prev: Record<string, SavedAttack[]>,
  name: string,
  result: AnalysisResult
): Record<string, SavedAttack[]> {
  const family = getBasePromptName(name);
  if (result.stressTests.length === 0 || prev[family]?.length) return prev;
  return {
    ...prev,
    [family]: result.stressTests.map((t) => ({
      attackType: t.attackType,
      testInput: t.testInput,
    })),
  };
}

/**
 * Manages localStorage-backed recent audit runs and regression attack suites.
 */
export function usePersistentArenaStorage() {
  const [recentRuns, setRecentRuns] = useState<RunRecord[]>([]);
  const [savedSuites, setSavedSuites] = useState<Record<string, SavedAttack[]>>({});
  const [storageLoaded, setStorageLoaded] = useState(false);
  const [activeRunId, setActiveRunId] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const snapshot = safeReadStorage();
      setRecentRuns(snapshot.runs);
      setSavedSuites(snapshot.suites);
      setStorageLoaded(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (storageLoaded)
      safeWriteStorage(STORAGE_RUNS_KEY, recentRuns.slice(0, MAX_STORED_RUNS));
  }, [recentRuns, storageLoaded]);

  useEffect(() => {
    if (storageLoaded) safeWriteStorage(STORAGE_SUITES_KEY, savedSuites);
  }, [savedSuites, storageLoaded]);

  const recordAnalysisRun = useCallback(
    (name: string, prompt: string, result: AnalysisResult) => {
      const id = `${Date.now()}`;
      setRecentRuns((prev) =>
        [{ id, name, prompt, result }, ...prev].slice(0, MAX_STORED_RUNS)
      );
      setActiveRunId(id);
      setSavedSuites((prev) => mergeBaselineSuite(prev, name, result));
    },
    []
  );

  const saveSuiteForFamily = useCallback((family: string, attacks: SavedAttack[]) => {
    setSavedSuites((prev) => ({ ...prev, [family]: attacks }));
  }, []);

  const attachBattleSummary = useCallback((runId: string, summary: BattleSummary) => {
    setRecentRuns((prev) =>
      prev.map((r) => (r.id === runId ? { ...r, battleSummary: summary } : r))
    );
  }, []);

  const clearHistory = useCallback(() => {
    setRecentRuns([]);
    setSavedSuites({});
    setActiveRunId(null);
    safeClearStorage();
  }, []);

  return useMemo(
    () => ({
      recentRuns,
      savedSuites,
      activeRunId,
      setActiveRunId,
      recordAnalysisRun,
      saveSuiteForFamily,
      attachBattleSummary,
      clearHistory,
    }),
    [
      recentRuns,
      savedSuites,
      activeRunId,
      recordAnalysisRun,
      saveSuiteForFamily,
      attachBattleSummary,
      clearHistory,
    ]
  );
}
