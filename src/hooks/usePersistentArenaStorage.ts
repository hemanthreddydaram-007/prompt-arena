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
      try {
        setRecentRuns(parseStoredRuns(window.localStorage.getItem(STORAGE_RUNS_KEY)));
        setSavedSuites(
          parseStoredSuites(window.localStorage.getItem(STORAGE_SUITES_KEY))
        );
      } catch {
        // Ignore storage access errors
      } finally {
        setStorageLoaded(true);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!storageLoaded) return;
    try {
      window.localStorage.setItem(
        STORAGE_RUNS_KEY,
        JSON.stringify(recentRuns.slice(0, MAX_STORED_RUNS))
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [recentRuns, storageLoaded]);

  useEffect(() => {
    if (!storageLoaded) return;
    try {
      window.localStorage.setItem(STORAGE_SUITES_KEY, JSON.stringify(savedSuites));
    } catch {
      // Ignore storage quota errors
    }
  }, [savedSuites, storageLoaded]);

  const recordAnalysisRun = useCallback(
    (name: string, prompt: string, result: AnalysisResult) => {
      const id = `${Date.now()}`;
      const record: RunRecord = { id, name, prompt, result };
      setRecentRuns((prev) => [record, ...prev].slice(0, MAX_STORED_RUNS));
      setActiveRunId(id);

      const family = getBasePromptName(name);
      if (result.stressTests.length > 0) {
        setSavedSuites((prev) => {
          if (prev[family]?.length) return prev;
          return {
            ...prev,
            [family]: result.stressTests.map((t) => ({
              attackType: t.attackType,
              testInput: t.testInput,
            })),
          };
        });
      }
    },
    []
  );

  const saveSuiteForFamily = useCallback((family: string, attacks: SavedAttack[]) => {
    setSavedSuites((prev) => ({
      ...prev,
      [family]: attacks,
    }));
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
    try {
      window.localStorage.removeItem(STORAGE_RUNS_KEY);
      window.localStorage.removeItem(STORAGE_SUITES_KEY);
    } catch {
      // Ignore storage removal errors
    }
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
