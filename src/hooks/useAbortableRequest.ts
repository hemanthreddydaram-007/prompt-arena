/**
 * Shared abort/unmount/stale-request lifecycle helper for async API hooks.
 */
"use client";

import { useCallback, useEffect, useRef } from "react";

export interface RequestHandle {
  signal: AbortSignal;
  isCurrent: () => boolean;
}

/**
 * Provides AbortController management, unmount tracking, and request-ID
 * staleness checks for sequential or single-shot API hooks.
 */
export function useAbortableRequest(onAbort?: () => void) {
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

  const startRequest = useCallback((): RequestHandle => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const reqId = ++requestIdRef.current;
    return {
      signal: controller.signal,
      isCurrent: () =>
        !controller.signal.aborted &&
        mountedRef.current &&
        requestIdRef.current === reqId,
    };
  }, []);

  const abort = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    if (mountedRef.current) onAbort?.();
  }, [onAbort]);

  const isAbortedError = useCallback(
    (err: unknown, handle: RequestHandle) =>
      !handle.isCurrent() || (err instanceof DOMException && err.name === "AbortError"),
    []
  );

  return { startRequest, abort, isAbortedError };
}
