/**
 * Clipboard copy (with unmount-safe timer) and Promptfoo YAML download helpers.
 */
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { generatePromptfooYaml } from "@/lib/prompt-utils";
import type { AnalysisResult } from "@/lib/types";

/**
 * Provides clipboard copy feedback and Promptfoo YAML file export actions.
 */
export function useWorkspaceExports(title: string, result: AnalysisResult | null) {
  const [copiedMode, setCopiedMode] = useState<"none" | "prompt" | "sdk">("none");
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  const handleCopy = useCallback((text: string, mode: "prompt" | "sdk") => {
    try {
      void navigator.clipboard?.writeText(text).catch(() => {});
    } catch {
      // Ignore clipboard permission errors
    }
    setCopiedMode(mode);
    if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => setCopiedMode("none"), 2000);
  }, []);

  const handleDownloadPromptfoo = useCallback(() => {
    if (!result) return;
    const yaml = generatePromptfooYaml(
      title,
      result.architect.optimizedPrompt,
      result.stressTests
    );
    const blob = new Blob([yaml], { type: "text/yaml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "promptfooconfig.yaml";
    anchor.click();
    URL.revokeObjectURL(url);
  }, [result, title]);

  return { copiedMode, handleCopy, handleDownloadPromptfoo };
}
