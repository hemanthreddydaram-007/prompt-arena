"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  AnalysisResult,
  AnalyzeRequest,
  ApiErrorBody,
  TargetEnvironment,
} from "@/lib/types";

interface RunAnalysisParams {
  prompt: string;
  target: TargetEnvironment;
  runName: string;
  failureContext?: string;
  onSuccess: (
    runName: string,
    prompt: string,
    data: AnalysisResult,
    hasFailureContext: boolean
  ) => void;
}

/**
 * Orchestrates POST /api/analyze calls with AbortController cancellation,
 * stale-request guards, and unmount safety.
 */
export function usePromptAnalysis() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<AnalysisResult | null>(null);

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

  const abortAnalysis = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    if (mountedRef.current) {
      setLoading(false);
    }
  }, []);

  const runAnalysis = useCallback(async (params: RunAnalysisParams) => {
    const cleaned = params.prompt.trim();
    if (cleaned.length < 5) return;

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const reqId = ++requestIdRef.current;

    setLoading(true);
    setError("");

    try {
      const payload: AnalyzeRequest = {
        prompt: cleaned,
        target: params.target,
        failureContext: params.failureContext,
      };
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      const raw = await res.text();
      if (
        controller.signal.aborted ||
        !mountedRef.current ||
        requestIdRef.current !== reqId
      ) {
        return;
      }

      let data: AnalysisResult & Partial<ApiErrorBody>;
      try {
        data = JSON.parse(raw);
      } catch {
        throw new Error(
          "The server timed out on a long prompt. Please click Run Audit again."
        );
      }

      if (!res.ok) throw new Error(data.error || "Analysis failed.");
      setResult(data);
      params.onSuccess(params.runName, cleaned, data, Boolean(params.failureContext));
    } catch (err: unknown) {
      const isAbort =
        controller.signal.aborted ||
        !mountedRef.current ||
        requestIdRef.current !== reqId ||
        (err instanceof DOMException && err.name === "AbortError");
      if (isAbort) return;
      setError(err instanceof Error ? err.message : "Failed to analyze prompt.");
    } finally {
      if (mountedRef.current && requestIdRef.current === reqId) {
        setLoading(false);
      }
    }
  }, []);

  return useMemo(
    () => ({
      loading,
      error,
      result,
      setResult,
      setError,
      runAnalysis,
      abortAnalysis,
    }),
    [loading, error, result, runAnalysis, abortAnalysis]
  );
}
