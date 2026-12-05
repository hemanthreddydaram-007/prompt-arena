/**
 * Hook for running POST /api/analyze requests with abort and stale-response protection.
 */
"use client";

import { useCallback, useMemo, useState } from "react";
import type {
  AnalysisResult,
  AnalyzeRequest,
  ApiErrorBody,
  TargetEnvironment,
} from "@/lib/types";
import { useAbortableRequest } from "./useAbortableRequest";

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

async function fetchAnalysis(
  payload: AnalyzeRequest,
  signal: AbortSignal
): Promise<AnalysisResult> {
  const res = await fetch("/api/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal,
  });
  const raw = await res.text();
  let data: AnalysisResult & Partial<ApiErrorBody>;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new Error(
      "The server timed out on a long prompt. Please click Run Audit again."
    );
  }
  if (!res.ok) throw new Error(data.error || "Analysis failed.");
  return data;
}

/**
 * Orchestrates POST /api/analyze calls with AbortController cancellation and
 * stale-request guards.
 */
export function usePromptAnalysis() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const clearLoading = useCallback(() => setLoading(false), []);
  const {
    startRequest,
    abort: abortAnalysis,
    isAbortedError,
  } = useAbortableRequest(clearLoading);

  const runAnalysis = useCallback(
    async (params: RunAnalysisParams) => {
      const cleaned = params.prompt.trim();
      if (cleaned.length < 5) return;
      const handle = startRequest();
      setLoading(true);
      setError("");

      try {
        const data = await fetchAnalysis(
          {
            prompt: cleaned,
            target: params.target,
            failureContext: params.failureContext,
          },
          handle.signal
        );
        if (!handle.isCurrent()) return;
        setResult(data);
        params.onSuccess(params.runName, cleaned, data, Boolean(params.failureContext));
      } catch (err: unknown) {
        if (!isAbortedError(err, handle)) {
          setError(err instanceof Error ? err.message : "Failed to analyze prompt.");
        }
      } finally {
        if (handle.isCurrent()) setLoading(false);
      }
    },
    [isAbortedError, startRequest]
  );

  return useMemo(
    () => ({ loading, error, result, setResult, setError, runAnalysis, abortAnalysis }),
    [loading, error, result, runAnalysis, abortAnalysis]
  );
}
