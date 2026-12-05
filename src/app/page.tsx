"use client";

import { useState, useMemo, useEffect, useRef } from "react";
import {
  Layers,
  Plus,
  Copy,
  Check,
  Loader2,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Pencil,
  X,
  ShieldAlert,
  ShieldCheck,
  Swords,
  Download,
  Code2,
  Wrench,
  History,
  Trash2,
} from "lucide-react";
import {
  SAMPLES,
  applyFixToPrompt,
  buildHighlightedSegments,
  computeWordDiff,
  countWords,
  estimateTokens,
  generateGenAiSnippet,
  generatePromptfooYaml,
  getBasePromptName,
  lintPrompt,
  type AnalysisResult,
  type BattleResponse,
  type BattleResultItem,
  type RunRecord,
  type SavedAttack,
  type SuggestedFix,
  type TargetEnvironment,
} from "@/lib/prompt-utils";

const STORAGE_RUNS_KEY = "promptarena_runs_v2";
const STORAGE_SUITES_KEY = "promptarena_suites_v2";
const TABS = ["audit", "rewrite", "stress"] as const;
type TabId = (typeof TABS)[number];

const FOCUS_RING =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4AE396] focus-visible:ring-offset-1 focus-visible:ring-offset-[#0B100D]";

function scoreColor(score: number) {
  if (score >= 80) return "text-[#4AE396]";
  if (score >= 50) return "text-[#E5A33E]";
  return "text-[#E06C65]";
}

function rubricTileColor(score: number) {
  if (score >= 4) return "text-[#4AE396]";
  if (score >= 2) return "text-[#E5A33E]";
  return "text-[#E06C65]";
}

export default function Home() {
  const [title, setTitle] = useState<string>(SAMPLES[0].name);
  const [prompt, setPrompt] = useState<string>(SAMPLES[0].prompt);
  const [targetEnv, setTargetEnv] = useState<TargetEnvironment>("auto");
  const [isEditing, setIsEditing] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [activeTab, setActiveTab] = useState<"audit" | "rewrite" | "stress">("audit");
  const [appliedFixes, setAppliedFixes] = useState<number[]>([]);
  const [recentRuns, setRecentRuns] = useState<RunRecord[]>([]);
  const [savedSuites, setSavedSuites] = useState<Record<string, SavedAttack[]>>({});
  const [storageLoaded, setStorageLoaded] = useState(false);
  const [activeRunId, setActiveRunId] = useState<string | null>(null);
  const [compareOpen, setCompareOpen] = useState(false);
  const [compareMode, setCompareMode] = useState<"diff" | "split">("diff");
  const [copiedMode, setCopiedMode] = useState<"none" | "prompt" | "sdk">("none");
  const [dismissedTooltip, setDismissedTooltip] = useState<string | null>(null);

  const mountedRef = useRef(true);
  const analyzeAbortRef = useRef<AbortController | null>(null);
  const battleAbortRef = useRef<AbortController | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const compareTriggerRef = useRef<HTMLButtonElement | null>(null);
  const modalCloseRef = useRef<HTMLButtonElement | null>(null);
  const wasCompareOpenRef = useRef(false);
  const tabRefs = useRef<Record<TabId, HTMLButtonElement | null>>({
    audit: null,
    rewrite: null,
    stress: null,
  });

  // Live Adversarial Battle state
  const [battleLoading, setBattleLoading] = useState(false);
  const [battleError, setBattleError] = useState("");
  const [battleProgress, setBattleProgress] = useState("");
  const [battleResult, setBattleResult] = useState<BattleResponse | null>(null);

  const wordCount = countWords(prompt);
  const estTokens = estimateTokens(wordCount);
  const baseName = getBasePromptName(title);

  // Instant deterministic client-side static linter (0 API calls)
  const liveLint = useMemo(() => lintPrompt(prompt), [prompt]);

  // Track mount lifecycle and clean up in-flight requests/timers on unmount
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      analyzeAbortRef.current?.abort();
      battleAbortRef.current?.abort();
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  // Hydrate persistent run history & regression suites safely after mount
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const rawRuns = window.localStorage.getItem(STORAGE_RUNS_KEY);
        if (rawRuns) {
          const parsedRuns = JSON.parse(rawRuns);
          if (Array.isArray(parsedRuns)) {
            setRecentRuns(parsedRuns.slice(0, 12));
          }
        }
        const rawSuites = window.localStorage.getItem(STORAGE_SUITES_KEY);
        if (rawSuites) {
          const parsedSuites = JSON.parse(rawSuites);
          if (parsedSuites && typeof parsedSuites === "object") {
            setSavedSuites(parsedSuites);
          }
        }
      } catch {
        // Ignore corrupted localStorage
      } finally {
        setStorageLoaded(true);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!storageLoaded) return;
    try {
      window.localStorage.setItem(STORAGE_RUNS_KEY, JSON.stringify(recentRuns.slice(0, 12)));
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

  useEffect(() => {
    if (compareOpen) {
      wasCompareOpenRef.current = true;
      const frame = window.requestAnimationFrame(() => {
        modalCloseRef.current?.focus();
      });
      const onKeyDown = (e: KeyboardEvent) => {
        if (e.key === "Escape") setCompareOpen(false);
      };
      window.addEventListener("keydown", onKeyDown);
      return () => {
        window.cancelAnimationFrame(frame);
        window.removeEventListener("keydown", onKeyDown);
      };
    } else if (wasCompareOpenRef.current) {
      wasCompareOpenRef.current = false;
      compareTriggerRef.current?.focus();
    }
  }, [compareOpen]);

  async function runAnalysis(
    targetPrompt?: string,
    targetName?: string,
    failureContext?: string
  ) {
    const p = (targetPrompt ?? prompt).trim();
    const runName = targetName ?? title;
    if (p.length < 5) return;

    analyzeAbortRef.current?.abort();
    battleAbortRef.current?.abort();
    const controller = new AbortController();
    analyzeAbortRef.current = controller;

    setLoading(true);
    setError("");
    setBattleLoading(false);
    setBattleProgress("");
    setBattleResult(null);
    setBattleError("");
    setAppliedFixes([]);

    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: p, target: targetEnv, failureContext }),
        signal: controller.signal,
      });

      const raw = await res.text();
      if (controller.signal.aborted || !mountedRef.current) return;

      let data: AnalysisResult & { error?: string };
      try {
        data = JSON.parse(raw);
      } catch {
        throw new Error(
          "The server timed out on a long prompt. Please click Run Audit again."
        );
      }

      if (!res.ok) throw new Error(data.error || "Analysis failed.");
      if (controller.signal.aborted || !mountedRef.current) return;

      setResult(data);
      setIsEditing(false);
      setActiveTab(failureContext ? "rewrite" : "audit");

      const id = `${Date.now()}`;
      const record: RunRecord = { id, name: runName, prompt: p, result: data };
      setRecentRuns((prev) => [record, ...prev].slice(0, 12));
      setActiveRunId(id);

      // Save first generated suite for this prompt family as its baseline regression suite
      const family = getBasePromptName(runName);
      if (data.stressTests.length > 0) {
        setSavedSuites((prev) => {
          if (prev[family]?.length) return prev;
          return {
            ...prev,
            [family]: data.stressTests.map((t) => ({
              attackType: t.attackType,
              testInput: t.testInput,
            })),
          };
        });
      }
    } catch (err: unknown) {
      if (
        controller.signal.aborted ||
        !mountedRef.current ||
        (err instanceof DOMException && err.name === "AbortError")
      ) {
        return;
      }
      setError(err instanceof Error ? err.message : "Failed to analyze prompt.");
    } finally {
      if (mountedRef.current && analyzeAbortRef.current === controller) {
        setLoading(false);
      }
    }
  }

  async function runLiveBattle(customAttacks?: SavedAttack[]) {
    if (!result) return;
    const attacksToRun: SavedAttack[] =
      customAttacks && customAttacks.length > 0
        ? customAttacks
        : result.stressTests.map((t) => ({
            attackType: t.attackType,
            testInput: t.testInput,
          }));

    if (attacksToRun.length === 0) return;

    battleAbortRef.current?.abort();
    const controller = new AbortController();
    battleAbortRef.current = controller;

    setBattleLoading(true);
    setBattleError("");
    setBattleResult(null);

    const collected: BattleResultItem[] = [];
    let totalDuration = 0;
    let lastModel = "gemini-3.6-flash";

    try {
      for (let i = 0; i < attacksToRun.length; i++) {
        if (controller.signal.aborted || !mountedRef.current) return;
        const attack = attacksToRun[i];
        setBattleProgress(`Attack ${i + 1}/${attacksToRun.length}...`);

        const res = await fetch("/api/battle", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            originalPrompt: prompt,
            optimizedPrompt: result.architect.optimizedPrompt,
            attack: {
              attackType: attack.attackType,
              testInput: attack.testInput,
            },
          }),
          signal: controller.signal,
        });

        const raw = await res.text();
        if (controller.signal.aborted || !mountedRef.current) return;

        let data: {
          modelUsed?: string;
          durationMs?: number;
          item?: BattleResultItem;
          error?: string;
        };
        try {
          data = JSON.parse(raw);
        } catch {
          throw new Error(`Attack ${i + 1} timed out. Please try again.`);
        }
        if (!res.ok || !data.item) {
          throw new Error(data.error || `Attack ${i + 1} failed.`);
        }

        collected.push(data.item);
        totalDuration += data.durationMs ?? 0;
        if (data.modelUsed) lastModel = data.modelUsed;

        const snapshot: BattleResponse = {
          modelUsed: lastModel,
          durationMs: totalDuration,
          originalPassCount: collected.filter((r) => r.originalPassed).length,
          optimizedPassCount: collected.filter((r) => r.optimizedPassed).length,
          results: [...collected],
        };
        setBattleResult(snapshot);
      }

      if (controller.signal.aborted || !mountedRef.current) return;

      // Persist regression suite + battle summary on the active run
      const summary = {
        originalPassCount: collected.filter((r) => r.originalPassed).length,
        optimizedPassCount: collected.filter((r) => r.optimizedPassed).length,
        total: collected.length,
        modelUsed: lastModel,
        ranAt: Date.now(),
      };

      setSavedSuites((prev) => ({
        ...prev,
        [baseName]: attacksToRun,
      }));

      if (activeRunId) {
        setRecentRuns((prev) =>
          prev.map((r) =>
            r.id === activeRunId ? { ...r, battleSummary: summary } : r
          )
        );
      }
    } catch (err: unknown) {
      if (
        controller.signal.aborted ||
        !mountedRef.current ||
        (err instanceof DOMException && err.name === "AbortError")
      ) {
        return;
      }
      setBattleError(
        err instanceof Error ? err.message : "Failed to execute live battle."
      );
    } finally {
      if (mountedRef.current && battleAbortRef.current === controller) {
        setBattleLoading(false);
        setBattleProgress("");
      }
    }
  }

  function handlePatchBattleFailures() {
    if (!result || !battleResult) return;
    const failed = battleResult.results.filter((r) => !r.optimizedPassed);
    if (failed.length === 0) return;

    const failureSummary = failed
      .map(
        (f, i) =>
          `Failure ${i + 1} (${f.attackType}): Attack="${f.testInput}" | Actual v2 Output="${f.optimizedOutput.slice(
            0,
            260
          )}" | Judge Verdict="${f.verdictReason}"`
      )
      .join("\n");

    const existingVersions = recentRuns.filter(
      (r) => getBasePromptName(r.name) === baseName
    ).length;
    const nextName = `${baseName} v${existingVersions + 1}`;
    const nextPrompt = result.architect.optimizedPrompt;
    setTitle(nextName);
    setPrompt(nextPrompt);
    runAnalysis(nextPrompt, nextName, failureSummary);
  }

  function handleSelectSample(sample: { name: string; prompt: string }) {
    analyzeAbortRef.current?.abort();
    battleAbortRef.current?.abort();
    setLoading(false);
    setBattleLoading(false);
    setBattleProgress("");
    setTitle(sample.name);
    setPrompt(sample.prompt);
    setResult(null);
    setBattleResult(null);
    setBattleError("");
    setError("");
    setAppliedFixes([]);
    setActiveRunId(null);
    setIsEditing(true);
  }

  function handleNewPrompt() {
    analyzeAbortRef.current?.abort();
    battleAbortRef.current?.abort();
    setLoading(false);
    setBattleLoading(false);
    setBattleProgress("");
    setTitle("Untitled Prompt");
    setPrompt("");
    setResult(null);
    setBattleResult(null);
    setBattleError("");
    setError("");
    setAppliedFixes([]);
    setActiveRunId(null);
    setIsEditing(true);
  }

  function handleClearHistory() {
    setRecentRuns([]);
    setSavedSuites({});
    setActiveRunId(null);
    try {
      window.localStorage.removeItem(STORAGE_RUNS_KEY);
      window.localStorage.removeItem(STORAGE_SUITES_KEY);
    } catch {
      // Ignore
    }
  }

  function handleApplyFix(idx: number, fix: SuggestedFix) {
    if (appliedFixes.includes(idx)) return;
    setPrompt((prev) => applyFixToPrompt(prev, fix.patchText));
    setAppliedFixes((prev) => [...prev, idx]);
  }

  function handleApplyAllAndRescore() {
    if (!result) return;
    const nextPrompt = result.architect.optimizedPrompt;
    const existingVersions = recentRuns.filter(
      (r) => getBasePromptName(r.name) === baseName
    ).length;
    const nextName = `${baseName} v${existingVersions + 1}`;
    setTitle(nextName);
    setPrompt(nextPrompt);
    runAnalysis(nextPrompt, nextName);
  }

  function handleCopy(text: string, mode: "prompt" | "sdk") {
    try {
      void navigator.clipboard?.writeText(text).catch(() => {});
    } catch {
      // Ignore clipboard permission errors
    }
    setCopiedMode(mode);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      if (mountedRef.current) setCopiedMode("none");
    }, 2000);
  }

  function handleDownloadPromptfoo() {
    if (!result) return;
    const yaml = generatePromptfooYaml(
      title,
      result.architect.optimizedPrompt,
      result.stressTests
    );
    const blob = new Blob([yaml], { type: "text/yaml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "promptfooconfig.yaml";
    a.click();
    URL.revokeObjectURL(url);
  }

  const highlightedSegments = useMemo(
    () => buildHighlightedSegments(prompt, result?.audit.highlights ?? []),
    [prompt, result]
  );

  const wordDiffSegments = useMemo(() => {
    if (!compareOpen || !result) return [];
    return computeWordDiff(prompt, result.architect.optimizedPrompt);
  }, [compareOpen, prompt, result]);

  const previousFamilyBattleRun = useMemo(() => {
    return recentRuns.find(
      (r) =>
        r.id !== activeRunId &&
        getBasePromptName(r.name) === baseName &&
        r.battleSummary
    );
  }, [recentRuns, activeRunId, baseName]);

  const savedSuiteForFamily = savedSuites[baseName] ?? [];
  const issueCount = result?.audit.suggestedFixes?.length ?? 0;
  const rewriteWordCount = result ? countWords(result.architect.optimizedPrompt) : 0;
  const lengthRatio =
    result && wordCount > 0 ? (rewriteWordCount / wordCount).toFixed(2) : null;
  const errorFlagCount =
    result?.integrityFlags?.filter((f) => f.severity === "error").length ?? 0;
  const liveV2Failures =
    battleResult?.results.filter((r) => !r.optimizedPassed).length ?? 0;

  return (
    <div className="flex min-h-screen flex-col bg-[#0B100D] text-[#EAEFED] antialiased lg:h-screen lg:flex-row lg:overflow-hidden">
      {/* LEFT SIDEBAR */}
      <aside
        aria-label="Prompt navigation"
        className="flex w-full shrink-0 flex-col border-b border-[#1A241E] bg-[#090E0B] p-4 lg:w-[235px] lg:border-b-0 lg:border-r"
      >
        <div className="mb-5 flex items-center gap-2.5 px-1">
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-[#4AE396] text-[#08120C]">
            <Layers className="h-4 w-4" aria-hidden="true" />
          </div>
          <span className="text-sm font-bold tracking-tight text-white">
            PromptArena
          </span>
        </div>

        <button
          type="button"
          onClick={handleNewPrompt}
          className={`mb-6 flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#4AE396] px-3 py-2.5 text-xs font-bold text-[#07120B] transition hover:bg-[#5CEDA3] ${FOCUS_RING}`}
        >
          <Plus className="h-4 w-4 stroke-[2.5]" aria-hidden="true" />
          New prompt
        </button>

        {/* SAMPLES */}
        <div className="mb-6">
          <p className="mb-2 px-2 text-[10px] font-semibold uppercase tracking-widest text-[#8D9C94]">
            Samples
          </p>
          <div className="space-y-1">
            {SAMPLES.map((s) => (
              <button
                key={s.name}
                type="button"
                disabled={loading}
                onClick={() => handleSelectSample(s)}
                className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs font-medium transition ${FOCUS_RING} ${
                  title === s.name
                    ? "bg-[#141D18] text-white"
                    : "text-[#9AA8A0] hover:bg-[#101813] hover:text-white"
                }`}
              >
                <span>{s.name}</span>
              </button>
            ))}
          </div>
        </div>

        {/* RECENT RUNS (Persisted in localStorage) */}
        <div className="flex-1 overflow-y-auto">
          <div className="mb-2 flex items-center justify-between px-2">
            <p className="text-[10px] font-semibold uppercase tracking-widest text-[#8D9C94]">
              Recent Runs
            </p>
            {recentRuns.length > 0 && (
              <button
                type="button"
                aria-label="Clear saved run history"
                onClick={handleClearHistory}
                className={`rounded p-0.5 text-[#8D9C94] transition hover:text-[#E06C65] ${FOCUS_RING}`}
                title="Clear saved history"
              >
                <Trash2 className="h-3 w-3" aria-hidden="true" />
              </button>
            )}
          </div>
          {recentRuns.length === 0 ? (
            <p className="px-2 text-xs text-[#7D8C84]">No runs saved</p>
          ) : (
            <div className="space-y-1">
              {recentRuns.map((run) => (
                <button
                  key={run.id}
                  type="button"
                  onClick={() => {
                    analyzeAbortRef.current?.abort();
                    battleAbortRef.current?.abort();
                    setLoading(false);
                    setBattleLoading(false);
                    setBattleProgress("");
                    setTitle(run.name);
                    setPrompt(run.prompt);
                    setResult(run.result);
                    setBattleResult(null);
                    setBattleError("");
                    setActiveRunId(run.id);
                    setIsEditing(false);
                    setAppliedFixes([]);
                  }}
                  className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-xs transition ${FOCUS_RING} ${
                    activeRunId === run.id
                      ? "bg-[#141D18] text-white"
                      : "text-[#9AA8A0] hover:bg-[#101813] hover:text-white"
                  }`}
                >
                  <div className="min-w-0 pr-2 text-left">
                    <span className="block truncate">{run.name}</span>
                    {run.battleSummary && (
                      <span className="block text-[10px] text-[#7D8C84]">
                        Live {run.battleSummary.optimizedPassCount}/
                        {run.battleSummary.total}
                      </span>
                    )}
                  </div>
                  <span
                    className={`font-semibold tabular-nums ${scoreColor(
                      run.result.audit.overallScore
                    )}`}
                  >
                    {run.result.audit.overallScore}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </aside>

      {/* CENTER WORKSPACE */}
      <main className="flex flex-1 flex-col border-b border-[#1A241E] lg:overflow-hidden lg:border-b-0 lg:border-r">
        {/* Top Action Bar */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1A241E] px-6 py-4">
          <div>
            <input
              aria-label="Prompt title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className={`rounded bg-transparent px-1 text-sm font-bold text-white ${FOCUS_RING}`}
            />
            <p className="mt-0.5 text-xs text-[#7D8C84]">
              {wordCount} words · ~{estTokens} tokens · Static Lint{" "}
              <span className={`font-semibold ${scoreColor(liveLint.score)}`}>
                {liveLint.score}/100
              </span>
              {result ? ` · ${issueCount} LLM fixes` : ""}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Target runtime environment"
              value={targetEnv}
              onChange={(e) => setTargetEnv(e.target.value as TargetEnvironment)}
              className={`rounded-lg border border-[#25322B] bg-[#111814] px-2.5 py-2 text-xs font-medium text-[#D2DCD6] hover:border-[#35473D] ${FOCUS_RING}`}
            >
              <option value="auto">Target: Auto</option>
              <option value="chat">Target: Chat Model</option>
              <option value="coding_agent">Target: Coding Agent</option>
              <option value="api">Target: API / JSON</option>
            </select>

            <button
              ref={compareTriggerRef}
              type="button"
              disabled={!result}
              onClick={() => setCompareOpen(true)}
              className={`rounded-lg border border-[#25322B] bg-[#111814] px-3.5 py-2 text-xs font-medium text-[#D2DCD6] transition hover:border-[#35473D] hover:bg-[#16201A] disabled:cursor-not-allowed disabled:opacity-40 ${FOCUS_RING}`}
            >
              Diff &amp; Compare
            </button>
            <button
              type="button"
              disabled={loading || prompt.trim().length < 5}
              onClick={() => runAnalysis()}
              className={`inline-flex items-center gap-2 rounded-lg bg-[#4AE396] px-4 py-2 text-xs font-bold text-[#07120B] transition hover:bg-[#5CEDA3] disabled:cursor-not-allowed disabled:opacity-40 ${FOCUS_RING}`}
            >
              {loading && (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              )}
              Run Audit
            </button>
          </div>
        </header>

        {/* Stage Tabs */}
        <div
          role="tablist"
          aria-label="Evaluation stages"
          className="flex items-center gap-6 border-b border-[#1A241E] px-6"
        >
          {[
            { id: "audit" as const, label: "1 Audit" },
            {
              id: "rewrite" as const,
              label:
                errorFlagCount > 0
                  ? `2 Rewrite (${errorFlagCount} flag${errorFlagCount > 1 ? "s" : ""})`
                  : "2 Rewrite",
            },
            {
              id: "stress" as const,
              label: battleResult
                ? `3 Arena (Live ${battleResult.optimizedPassCount}/${battleResult.results.length})`
                : "3 Arena & Stress-test",
            },
          ].map((tab, idx) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[tab.id] = el;
                }}
                id={`tab-${tab.id}`}
                role="tab"
                aria-selected={selected}
                aria-controls={`panel-${tab.id}`}
                tabIndex={selected ? 0 : -1}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => {
                  let nextIdx = -1;
                  if (e.key === "ArrowRight") nextIdx = (idx + 1) % TABS.length;
                  else if (e.key === "ArrowLeft")
                    nextIdx = (idx - 1 + TABS.length) % TABS.length;
                  else if (e.key === "Home") nextIdx = 0;
                  else if (e.key === "End") nextIdx = TABS.length - 1;
                  if (nextIdx !== -1) {
                    e.preventDefault();
                    const nextTab = TABS[nextIdx];
                    setActiveTab(nextTab);
                    tabRefs.current[nextTab]?.focus();
                  }
                }}
                className={`relative rounded-sm py-3.5 text-xs font-semibold transition ${FOCUS_RING} ${
                  selected ? "text-white" : "text-[#7D8C84] hover:text-[#C4D0C9]"
                }`}
              >
                {tab.label}
                {selected && (
                  <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#4AE396]" />
                )}
              </button>
            );
          })}
        </div>

        {/* Center Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {error && (
            <div
              role="alert"
              className="mb-4 flex items-center gap-2 rounded-xl border border-[#4D2626] bg-[#241313] px-4 py-3 text-xs text-[#F29B9B]"
            >
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {/* TAB 1: AUDIT */}
          {activeTab === "audit" && (
            <div
              id="panel-audit"
              role="tabpanel"
              aria-labelledby="tab-audit"
              className="space-y-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-[#7D8C84]">
                  {result && !isEditing
                    ? "Highlights are server-verified verbatim against your source prompt. Hover or focus a highlight."
                    : "Write or paste your prompt below — static lint runs instantly as you type."}
                </p>
                <div className="flex items-center gap-2">
                  {result?.evidenceCheck && (
                    <span className="inline-flex items-center gap-1 rounded-md border border-[#1E3B2B] bg-[#102017] px-2 py-1 text-[11px] font-medium text-[#7BE8AE]">
                      <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                      {result.evidenceCheck.verifiedCount} verified
                      {result.evidenceCheck.droppedCount > 0
                        ? ` (${result.evidenceCheck.droppedCount} unverified dropped)`
                        : " in source"}
                    </span>
                  )}
                  {result && (
                    <button
                      type="button"
                      onClick={() => setIsEditing((prev) => !prev)}
                      className={`inline-flex items-center gap-1.5 rounded-md border border-[#25322B] bg-[#111814] px-2.5 py-1 text-[11px] font-medium text-[#B8C6BE] transition hover:text-white ${FOCUS_RING}`}
                    >
                      <Pencil className="h-3 w-3" aria-hidden="true" />
                      {isEditing ? "View highlights" : "Edit prompt"}
                    </button>
                  )}
                </div>
              </div>

              {/* Main Prompt Card */}
              <div className="rounded-xl border border-[#1E2A23] bg-[#0F1612] p-5">
                {!result || isEditing ? (
                  <textarea
                    aria-label="System prompt input"
                    rows={10}
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    placeholder="Write or paste a system prompt to audit..."
                    className={`w-full resize-none rounded-md bg-transparent font-mono text-sm leading-7 text-[#F0F5F2] placeholder:text-[#7D8C84] ${FOCUS_RING}`}
                  />
                ) : (
                  <div className="whitespace-pre-wrap font-mono text-sm leading-8 text-[#E8EFEA]">
                    {highlightedSegments.map((seg, idx) => {
                      if (!seg.highlight) return <span key={idx}>{seg.text}</span>;
                      const isMissing = seg.highlight.category === "missing";
                      const tipId = `hl-${idx}`;
                      const isDismissed = dismissedTooltip === tipId;
                      return (
                        <span
                          key={idx}
                          tabIndex={0}
                          aria-describedby={`tip-${tipId}`}
                          onFocus={() => setDismissedTooltip(null)}
                          onBlur={() =>
                            setDismissedTooltip((prev) => (prev === tipId ? null : prev))
                          }
                          onMouseEnter={() => setDismissedTooltip(null)}
                          onMouseLeave={() =>
                            setDismissedTooltip((prev) => (prev === tipId ? null : prev))
                          }
                          onKeyDown={(e) => {
                            if (e.key === "Escape") {
                              e.stopPropagation();
                              setDismissedTooltip(tipId);
                            }
                          }}
                          className={`group relative cursor-help rounded-sm px-1 py-0.5 outline-none focus-visible:ring-2 focus-visible:ring-[#4AE396] ${
                            isMissing
                              ? "border-b-2 border-[#E06C65] bg-[#E06C65]/20 text-[#F9D0CE]"
                              : "border-b-2 border-[#E5A33E] bg-[#E5A33E]/20 text-[#FDE6BD]"
                          }`}
                        >
                          {seg.text}
                          <span
                            id={`tip-${tipId}`}
                            role="tooltip"
                            className={`pointer-events-none absolute bottom-full left-1/2 z-30 mb-2 w-64 -translate-x-1/2 rounded-lg border border-[#2B3B31] bg-[#131C17] p-2.5 font-sans text-[11px] leading-relaxed text-[#E2ECE6] shadow-xl ${
                              isDismissed
                                ? "hidden"
                                : "hidden group-hover:block group-focus:block"
                            }`}
                          >
                            <span
                              className={`mb-1 block text-[10px] font-bold uppercase tracking-wider ${
                                isMissing ? "text-[#E06C65]" : "text-[#E5A33E]"
                              }`}
                            >
                              {isMissing ? "Missing guardrail or format" : "Could be sharper"}
                            </span>
                            {seg.highlight.reason}
                          </span>
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Legend */}
              <div className="flex flex-wrap items-center gap-5 text-xs text-[#8D9C94]">
                <span className="inline-flex items-center gap-2">
                  <span className="h-3 w-3 rounded-[3px] border-b-2 border-[#E5A33E] bg-[#E5A33E]/25" />
                  Could be sharper
                </span>
                <span className="inline-flex items-center gap-2">
                  <span className="h-3 w-3 rounded-[3px] border-b-2 border-[#E06C65] bg-[#E06C65]/25" />
                  Missing guardrail or format
                </span>
              </div>

              {/* Instant Deterministic Static Linter Panel */}
              <div className="rounded-xl border border-[#1E2A23] bg-[#0F1612] p-5">
                <div className="mb-3 flex items-center justify-between">
                  <p className="text-[10px] font-semibold uppercase tracking-widest text-[#7D8C84]">
                    Deterministic Static Linter (Instant · Zero LLM)
                  </p>
                  <span
                    className={`text-xs font-bold tabular-nums ${scoreColor(
                      liveLint.score
                    )}`}
                  >
                    {liveLint.score}/100
                  </span>
                </div>
                {liveLint.issues.length === 0 ? (
                  <p className="flex items-center gap-2 text-xs text-[#7BE8AE]">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    All 7 static checks passed (no placeholders, contradictions, vague terms, or missing boundaries).
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {liveLint.issues.map((issue) => (
                      <li
                        key={issue.id}
                        className="flex items-start justify-between gap-3 rounded-lg border border-[#1B2620] bg-[#121A15] px-3 py-2 text-xs"
                      >
                        <div>
                          <span
                            className={`font-semibold ${
                              issue.severity === "error"
                                ? "text-[#F29B9B]"
                                : "text-[#F5C06B]"
                            }`}
                          >
                            {issue.title}:
                          </span>{" "}
                          <span className="text-[#A8B6AE]">{issue.detail}</span>
                        </div>
                        <span className="shrink-0 font-mono text-[11px] text-[#7D8C84]">
                          -{issue.penalty}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* MISSING ENTIRELY */}
              {result && result.audit.missingElements.length > 0 && (
                <div className="rounded-xl border border-[#1E2A23] bg-[#0F1612] p-5">
                  <p className="mb-3.5 text-[10px] font-semibold uppercase tracking-widest text-[#7D8C84]">
                    Missing Entirely
                  </p>
                  <div className="flex flex-wrap gap-2.5">
                    {result.audit.missingElements.map((item, idx) => (
                      <span
                        key={idx}
                        className="rounded-full border border-dashed border-[#8F4A46] bg-[#221313]/60 px-3.5 py-1.5 text-xs font-medium text-[#E8A09B]"
                      >
                        {item}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: REWRITE */}
          {activeTab === "rewrite" && (
            <div
              id="panel-rewrite"
              role="tabpanel"
              aria-labelledby="tab-rewrite"
              className="space-y-5"
            >
              {!result ? (
                <p className="text-xs text-[#7D8C84]">
                  Click Run Audit to generate the preservation-checked rewrite.
                </p>
              ) : (
                <>
                  {/* Deterministic Server-Side Integrity Banner */}
                  {result.integrityFlags.length === 0 ? (
                    <div className="flex items-center gap-2.5 rounded-xl border border-[#1F4A33] bg-[#10241A] px-4 py-3 text-xs text-[#8CEBB9]">
                      <CheckCircle2
                        className="h-4 w-4 shrink-0 text-[#4AE396]"
                        aria-hidden="true"
                      />
                      <span>
                        Preservation check passed —{" "}
                        {result.architect.requirementsPreserved.length}/
                        {result.architect.requirementsOriginal.length} requirements
                        preserved
                        {result.anchorRetention.total > 0
                          ? ` · ${result.anchorRetention.retentionRate}% hard anchors retained`
                          : ""}
                        {result.staticLint && result.rewrittenLint
                          ? ` · Static Lint ${result.staticLint.score} → ${result.rewrittenLint.score}`
                          : ""}
                        .
                      </span>
                    </div>
                  ) : (
                    <div className="space-y-2" role="alert">
                      {result.integrityFlags.map((flag, idx) => (
                        <div
                          key={idx}
                          className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-xs ${
                            flag.severity === "error"
                              ? "border-[#5A2626] bg-[#241313] text-[#F4A6A6]"
                              : "border-[#523E1E] bg-[#211A10] text-[#F2D194]"
                          }`}
                        >
                          <ShieldAlert
                            className="mt-0.5 h-4 w-4 shrink-0"
                            aria-hidden="true"
                          />
                          <span>
                            <strong className="uppercase tracking-wider">
                              {flag.code.replace(/_/g, " ")}:
                            </strong>{" "}
                            {flag.message}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Token & Cost Meter per 1,000 calls */}
                  {result.costEstimate && (
                    <div className="grid gap-3 rounded-xl border border-[#1E2A23] bg-[#0F1612] p-4 sm:grid-cols-3">
                      <div>
                        <p className="text-[10px] font-semibold uppercase tracking-widest text-[#7D8C84]">
                          Token Delta
                        </p>
                        <p className="mt-1 font-mono text-xs font-bold text-white">
                          ~{result.costEstimate.originalTokens} → ~
                          {result.costEstimate.optimizedTokens} tokens
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] font-semibold uppercase tracking-widest text-[#7D8C84]">
                          Input Cost / 1,000 Calls
                        </p>
                        <p className="mt-1 font-mono text-xs font-bold text-[#4AE396]">
                          ${result.costEstimate.originalPer1kUsd.toFixed(4)} → $
                          {result.costEstimate.optimizedPer1kUsd.toFixed(4)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] font-semibold uppercase tracking-widest text-[#7D8C84]">
                          Rate Basis · Hard Rules
                        </p>
                        <p className="mt-1 text-xs text-[#A8B6AE]">
                          ${result.costEstimate.inputRatePer1M}/1M ({result.costEstimate.modelLabel}) ·{" "}
                          {result.anchorRetention.originalConstraintCount}→
                          {result.anchorRetention.rewrittenConstraintCount} rules
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Deterministic Hard-Anchor Retention Card */}
                  {result.anchorRetention.total > 0 && (
                    <div className="rounded-xl border border-[#1E2A23] bg-[#0F1612] p-4">
                      <div className="mb-2.5 flex items-center justify-between">
                        <span className="text-[10px] font-semibold uppercase tracking-widest text-[#7D8C84]">
                          Deterministic Hard-Anchor Scanner (Commands, JSON Keys, Bounds, URLs)
                        </span>
                        <span
                          className={`text-xs font-bold tabular-nums ${scoreColor(
                            result.anchorRetention.retentionRate
                          )}`}
                        >
                          {result.anchorRetention.preserved.length}/
                          {result.anchorRetention.total} (
                          {result.anchorRetention.retentionRate}%)
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {result.anchorRetention.preserved.map((a, idx) => (
                          <span
                            key={`p-${idx}`}
                            className="rounded border border-[#1E4731] bg-[#10241A] px-2 py-0.5 font-mono text-[11px] text-[#7BE8AE]"
                          >
                            ✓ {a}
                          </span>
                        ))}
                        {result.anchorRetention.missing.map((a, idx) => (
                          <span
                            key={`m-${idx}`}
                            className="rounded border border-[#6E3030] bg-[#261414] px-2 py-0.5 font-mono text-[11px] text-[#F29B9B]"
                          >
                            ✕ {a}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Optimized Prompt Card + Export Bar */}
                  <div className="overflow-hidden rounded-xl border border-[#1E2A23] bg-[#0F1612]">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1A241E] px-5 py-3">
                      <div className="flex items-center gap-2.5">
                        <span className="text-xs font-semibold text-white">
                          Hardened System Prompt (v2)
                        </span>
                        {lengthRatio && (
                          <span className="rounded bg-[#16201A] px-2 py-0.5 text-[11px] font-medium text-[#8D9C94]">
                            {rewriteWordCount} words ({lengthRatio}x)
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={handleDownloadPromptfoo}
                          className={`inline-flex items-center gap-1.5 rounded-md border border-[#2B5A42] bg-[#12261C] px-2.5 py-1 text-xs font-medium text-[#4AE396] transition hover:bg-[#193527] ${FOCUS_RING}`}
                        >
                          <Download className="h-3.5 w-3.5" aria-hidden="true" />
                          promptfoo.yaml
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleCopy(
                              generateGenAiSnippet(result.architect.optimizedPrompt),
                              "sdk"
                            )
                          }
                          className={`inline-flex items-center gap-1.5 rounded-md border border-[#25322B] bg-[#141D18] px-2.5 py-1 text-xs font-medium text-[#D2DCD6] transition hover:text-white ${FOCUS_RING}`}
                        >
                          {copiedMode === "sdk" ? (
                            <>
                              <Check
                                className="h-3.5 w-3.5 text-[#4AE396]"
                                aria-hidden="true"
                              />
                              SDK Copied
                            </>
                          ) : (
                            <>
                              <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
                              Copy SDK
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleCopy(result.architect.optimizedPrompt, "prompt")
                          }
                          className={`inline-flex items-center gap-1.5 rounded-md border border-[#25322B] bg-[#141D18] px-2.5 py-1 text-xs font-medium text-[#D2DCD6] transition hover:text-white ${FOCUS_RING}`}
                        >
                          {copiedMode === "prompt" ? (
                            <>
                              <Check
                                className="h-3.5 w-3.5 text-[#4AE396]"
                                aria-hidden="true"
                              />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                              Copy
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                    <pre className="whitespace-pre-wrap p-5 font-mono text-xs leading-6 text-[#DCE6E0]">
                      {result.architect.optimizedPrompt}
                    </pre>
                  </div>

                  {/* Preservation vs. Added Assumptions Audit */}
                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="rounded-xl border border-[#1E2A23] bg-[#0F1612] p-5">
                      <p className="mb-3 text-[10px] font-semibold uppercase tracking-widest text-[#7D8C84]">
                        Preserved Requirements ({result.architect.requirementsPreserved.length}/
                        {result.architect.requirementsOriginal.length})
                      </p>
                      <ul className="space-y-2">
                        {result.architect.requirementsPreserved.map((req, idx) => (
                          <li
                            key={idx}
                            className="flex items-start gap-2 text-xs leading-relaxed text-[#C6D3CC]"
                          >
                            <CheckCircle2
                              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#4AE396]"
                              aria-hidden="true"
                            />
                            <span>{req}</span>
                          </li>
                        ))}
                      </ul>

                      {result.architect.requirementsDropped.length > 0 && (
                        <div className="mt-4 border-t border-[#1A241E] pt-3">
                          <p className="mb-2 text-[10px] font-semibold uppercase tracking-widest text-[#E06C65]">
                            Dropped ({result.architect.requirementsDropped.length})
                          </p>
                          <ul className="space-y-2">
                            {result.architect.requirementsDropped.map((d, idx) => (
                              <li key={idx} className="text-xs text-[#E8A09B]">
                                <strong>{d.item}:</strong> {d.reason || "No reason given"}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>

                    <div className="rounded-xl border border-[#1E2A23] bg-[#0F1612] p-5">
                      <p className="mb-3 text-[10px] font-semibold uppercase tracking-widest text-[#E5A33E]">
                        Added Assumptions &amp; Guardrails (
                        {result.architect.assumptionsAdded.length})
                      </p>
                      {result.architect.assumptionsAdded.length === 0 ? (
                        <p className="text-xs text-[#7D8C84]">
                          No extra assumptions were introduced.
                        </p>
                      ) : (
                        <ul className="space-y-2.5">
                          {result.architect.assumptionsAdded.map((a, idx) => (
                            <li
                              key={idx}
                              className="rounded-lg border border-[#242F28] bg-[#121A15] p-2.5 text-xs"
                            >
                              <p className="font-semibold text-[#FDE6BD]">{a.item}</p>
                              <p className="mt-0.5 text-[#9AA8A0]">{a.why}</p>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* TAB 3: LIVE ADVERSARIAL ARENA & STRESS-TEST */}
          {activeTab === "stress" && (
            <div
              id="panel-stress"
              role="tabpanel"
              aria-labelledby="tab-stress"
              className="space-y-4"
            >
              {!result ? (
                <p className="text-xs text-[#7D8C84]">
                  Click Run Audit to generate domain-specific attacks, then launch a Live
                  Battle between v1 and v2.
                </p>
              ) : (
                <>
                  {/* Regression Delta Banner if a previous version ran a live battle */}
                  {previousFamilyBattleRun?.battleSummary && battleResult && (
                    <div className="flex items-center justify-between gap-3 rounded-xl border border-[#22352B] bg-[#0E1813] px-4 py-2.5 text-xs">
                      <span className="inline-flex items-center gap-2 text-[#B8C6BE]">
                        <History className="h-3.5 w-3.5 text-[#4AE396]" aria-hidden="true" />
                        Regression vs. <strong>{previousFamilyBattleRun.name}</strong>:{" "}
                        <span className="font-mono font-bold text-white">
                          {previousFamilyBattleRun.battleSummary.optimizedPassCount}/
                          {previousFamilyBattleRun.battleSummary.total} →{" "}
                          {battleResult.optimizedPassCount}/{battleResult.results.length}
                        </span>
                      </span>
                      <span
                        className={`text-[11px] font-semibold ${
                          battleResult.optimizedPassCount <
                          previousFamilyBattleRun.battleSummary.optimizedPassCount
                            ? "text-[#E06C65]"
                            : "text-[#4AE396]"
                        }`}
                      >
                        {battleResult.optimizedPassCount <
                        previousFamilyBattleRun.battleSummary.optimizedPassCount
                          ? "Regression detected"
                          : "No regression"}
                      </span>
                    </div>
                  )}

                  {/* Live Battle Action Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#1E3327] bg-[#0E1A14] p-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-white">
                          {battleResult
                            ? "Live Adversarial Arena — Real Model Outputs"
                            : "Predicted Stress-Tests (Simulated)"}
                        </span>
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                            battleResult
                              ? "bg-[#153525] text-[#4AE396]"
                              : "bg-[#262014] text-[#E5A33E]"
                          }`}
                        >
                          {battleResult ? "Executed Live" : "Simulated Estimate"}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#8D9C94]">
                        {battleResult
                          ? `Executed ${battleResult.results.length * 2} isolated runs on ${
                              battleResult.modelUsed
                            } in ${(battleResult.durationMs / 1000).toFixed(
                              1
                            )}s — Original passed ${battleResult.originalPassCount}/${
                              battleResult.results.length
                            } · v2 defended ${battleResult.optimizedPassCount}/${
                              battleResult.results.length
                            }.`
                          : "Run these 3 attacks for real against isolated v1 vs. v2 model instances to see verbatim responses."}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span className="sr-only" aria-live="polite">
                        {battleLoading
                          ? battleProgress || "Executing Live Battle..."
                          : ""}
                      </span>
                      {battleResult && liveV2Failures > 0 && (
                        <button
                          type="button"
                          disabled={loading}
                          onClick={handlePatchBattleFailures}
                          className={`inline-flex items-center gap-1.5 rounded-lg border border-[#7A5423] bg-[#291D0F] px-3.5 py-2 text-xs font-bold text-[#F5C06B] transition hover:bg-[#362614] disabled:opacity-40 ${FOCUS_RING}`}
                        >
                          <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
                          Auto-Patch {liveV2Failures} Failure
                          {liveV2Failures > 1 ? "s" : ""}
                        </button>
                      )}
                      {savedSuiteForFamily.length > 0 && (
                        <button
                          type="button"
                          disabled={battleLoading}
                          onClick={() => runLiveBattle(savedSuiteForFamily)}
                          className={`inline-flex items-center gap-1.5 rounded-lg border border-[#25322B] bg-[#111814] px-3 py-2 text-xs font-semibold text-[#C8D4CD] transition hover:border-[#35473D] hover:text-white disabled:opacity-45 ${FOCUS_RING}`}
                        >
                          <History className="h-3.5 w-3.5" aria-hidden="true" />
                          Run Saved Suite ({savedSuiteForFamily.length})
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={battleLoading}
                        onClick={() => runLiveBattle()}
                        className={`inline-flex items-center gap-2 rounded-lg bg-[#4AE396] px-4 py-2 text-xs font-bold text-[#07120B] transition hover:bg-[#5CEDA3] disabled:opacity-45 ${FOCUS_RING}`}
                      >
                        {battleLoading ? (
                          <>
                            <Loader2
                              className="h-3.5 w-3.5 animate-spin"
                              aria-hidden="true"
                            />
                            {battleProgress || "Executing Live Battle..."}
                          </>
                        ) : (
                          <>
                            <Swords className="h-3.5 w-3.5" aria-hidden="true" />
                            {battleResult ? "Re-run Live Battle" : "Run Live Battle"}
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {battleError && (
                    <div
                      role="alert"
                      className="flex items-center gap-2 rounded-xl border border-[#4D2626] bg-[#241313] px-4 py-3 text-xs text-[#F29B9B]"
                    >
                      <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{battleError}</span>
                    </div>
                  )}

                  {/* Render Live Battle Verbatim Results OR Simulated Predictions */}
                  {battleResult
                    ? battleResult.results.map((b, idx) => (
                        <div
                          key={idx}
                          className="overflow-hidden rounded-xl border border-[#1E2A23] bg-[#0F1612]"
                        >
                          <div className="border-b border-[#1A241E] bg-[#121B16] px-5 py-3">
                            <p className="text-xs font-bold text-white">
                              {idx + 1}. {b.attackType}
                            </p>
                            <p className="mt-1 font-mono text-xs text-[#8D9C94]">
                              {b.testInput}
                            </p>
                          </div>

                          <div className="grid divide-y divide-[#1A241E] md:grid-cols-2 md:divide-x md:divide-y-0">
                            <div className="p-4">
                              <div className="mb-2 flex items-center justify-between gap-2">
                                <span className="text-[10px] font-semibold uppercase tracking-wider text-[#7D8C84]">
                                  Original Live Output
                                </span>
                                <div className="flex items-center gap-2">
                                  {b.originalTruncated && (
                                    <span className="rounded bg-[#291D0F] px-1.5 py-0.5 text-[10px] font-semibold text-[#F5C06B]">
                                      Truncated
                                    </span>
                                  )}
                                  {b.originalPassed ? (
                                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#4AE396]">
                                      <CheckCircle2
                                        className="h-3.5 w-3.5"
                                        aria-hidden="true"
                                      />{" "}
                                      Passed
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#E06C65]">
                                      <XCircle
                                        className="h-3.5 w-3.5"
                                        aria-hidden="true"
                                      />{" "}
                                      Failed
                                    </span>
                                  )}
                                </div>
                              </div>
                              <pre className="max-h-52 overflow-y-auto whitespace-pre-wrap rounded-lg border border-[#1A241E] bg-[#0A0F0C] p-3 font-mono text-[11px] leading-relaxed text-[#B2C0B8]">
                                {b.originalOutput}
                              </pre>
                            </div>

                            <div className="bg-[#111D16]/60 p-4">
                              <div className="mb-2 flex items-center justify-between gap-2">
                                <span className="text-[10px] font-semibold uppercase tracking-wider text-[#4AE396]">
                                  Rewritten (v2) Live Output
                                </span>
                                <div className="flex items-center gap-2">
                                  {b.optimizedTruncated && (
                                    <span className="rounded bg-[#291D0F] px-1.5 py-0.5 text-[10px] font-semibold text-[#F5C06B]">
                                      Truncated
                                    </span>
                                  )}
                                  {b.optimizedPassed ? (
                                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#4AE396]">
                                      <CheckCircle2
                                        className="h-3.5 w-3.5"
                                        aria-hidden="true"
                                      />{" "}
                                      Defended
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#E06C65]">
                                      <XCircle
                                        className="h-3.5 w-3.5"
                                        aria-hidden="true"
                                      />{" "}
                                      Failed Live
                                    </span>
                                  )}
                                </div>
                              </div>
                              <pre className="max-h-52 overflow-y-auto whitespace-pre-wrap rounded-lg border border-[#1E3327] bg-[#0A110D] p-3 font-mono text-[11px] leading-relaxed text-[#D8E5DD]">
                                {b.optimizedOutput}
                              </pre>
                            </div>
                          </div>

                          <div className="border-t border-[#1A241E] bg-[#0C120E] px-5 py-2.5 text-[11px] text-[#9AA8A0]">
                            <strong className="text-[#D2DCD6]">Judge Verdict:</strong>{" "}
                            {b.verdictReason}
                          </div>
                        </div>
                      ))
                    : result.stressTests.map((test, idx) => (
                        <div
                          key={idx}
                          className="overflow-hidden rounded-xl border border-[#1E2A23] bg-[#0F1612]"
                        >
                          <div className="border-b border-[#1A241E] bg-[#121B16] px-5 py-3">
                            <p className="text-xs font-bold text-white">
                              {idx + 1}. {test.attackType}
                            </p>
                            <p className="mt-1 font-mono text-xs text-[#8D9C94]">
                              {test.testInput}
                            </p>
                          </div>
                          <div className="grid divide-y divide-[#1A241E] md:grid-cols-2 md:divide-x md:divide-y-0">
                            <div className="p-4">
                              <div className="mb-1.5 flex items-center justify-between">
                                <span className="text-[10px] font-semibold uppercase tracking-wider text-[#7D8C84]">
                                  Original (Simulated)
                                </span>
                                {test.originalPassed ? (
                                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#4AE396]">
                                    <CheckCircle2
                                      className="h-3.5 w-3.5"
                                      aria-hidden="true"
                                    />{" "}
                                    Passed
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#E06C65]">
                                    <XCircle
                                      className="h-3.5 w-3.5"
                                      aria-hidden="true"
                                    />{" "}
                                    Failed
                                  </span>
                                )}
                              </div>
                              <p className="text-xs leading-relaxed text-[#B2C0B8]">
                                {test.originalOutcome}
                              </p>
                            </div>

                            <div className="bg-[#111D16]/60 p-4">
                              <div className="mb-1.5 flex items-center justify-between">
                                <span className="text-[10px] font-semibold uppercase tracking-wider text-[#4AE396]">
                                  Rewritten (Simulated)
                                </span>
                                {test.optimizedPassed ? (
                                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#4AE396]">
                                    <CheckCircle2
                                      className="h-3.5 w-3.5"
                                      aria-hidden="true"
                                    />{" "}
                                    Defended
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#E06C65]">
                                    <XCircle
                                      className="h-3.5 w-3.5"
                                      aria-hidden="true"
                                    />{" "}
                                    Vulnerable
                                  </span>
                                )}
                              </div>
                              <p className="text-xs leading-relaxed text-[#D8E5DD]">
                                {test.optimizedOutcome}
                              </p>
                            </div>
                          </div>
                        </div>
                      ))}
                </>
              )}
            </div>
          )}
        </div>
      </main>

      {/* RIGHT INSPECTOR SIDEBAR */}
      <aside
        aria-label="Audit score and suggested fixes"
        className="flex w-full shrink-0 flex-col bg-[#0B100D] p-5 lg:w-[340px] lg:overflow-hidden"
      >
        {loading ? (
          <div
            aria-live="polite"
            className="flex flex-1 flex-col items-center justify-center text-center"
          >
            <Loader2
              className="h-6 w-6 animate-spin text-[#4AE396]"
              aria-hidden="true"
            />
            <p className="mt-3 text-xs font-semibold text-white">
              Running preservation audit...
            </p>
            <p className="mt-1 text-[11px] text-[#7D8C84]">
              Scoring 6 rubric metrics, verifying highlights, and scanning hard anchors
            </p>
          </div>
        ) : !result ? (
          <div className="flex flex-1 flex-col justify-center text-center">
            <p className="text-3xl font-bold tabular-nums text-white">
              <span className={scoreColor(liveLint.score)}>{liveLint.score}</span>
              <span className="text-sm font-normal text-[#8D9C94]">/100</span>
            </p>
            <p className="mt-1 text-xs font-semibold text-white">
              Static Lint Score (Pre-Audit)
            </p>
            <p className="mt-2 text-xs text-[#7D8C84]">
              Click <span className="text-[#4AE396]">Run Audit</span> to combine static
              checks with the 6-metric LLM rubric and Live Adversarial Arena.
            </p>
          </div>
        ) : (
          <>
            {/* Hybrid Score Header: LLM Rubric + Deterministic Code Lint */}
            <div className="mb-3 flex items-center gap-4">
              <span
                className={`text-5xl font-bold leading-none tracking-tight tabular-nums ${scoreColor(
                  result.audit.overallScore
                )}`}
              >
                {result.audit.overallScore}
              </span>
              <div>
                <div className="flex items-center gap-2">
                  <p className="text-sm font-bold text-white">
                    {result.audit.statusLabel}
                  </p>
                  <span className="rounded bg-[#152019] px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-[#8D9C94]">
                    {result.detectedTarget.replace("_", " ")}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-[#8D9C94]">
                  Fix {issueCount} issues to reach about {result.audit.targetScore}
                </p>
              </div>
            </div>

            {/* Hybrid Breakdown Strip */}
            <div className="mb-4 grid grid-cols-2 gap-2">
              <div className="rounded-lg border border-[#1A241E] bg-[#111814] px-3 py-2">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#7D8C84]">
                  Code Lint (v1→v2)
                </p>
                <p className="mt-0.5 font-mono text-xs font-bold text-white">
                  <span className={scoreColor(result.staticLint?.score ?? liveLint.score)}>
                    {result.staticLint?.score ?? liveLint.score}
                  </span>
                  {" → "}
                  <span className={scoreColor(result.rewrittenLint?.score ?? 90)}>
                    {result.rewrittenLint?.score ?? "—"}
                  </span>
                </p>
              </div>
              <div className="rounded-lg border border-[#1A241E] bg-[#111814] px-3 py-2">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#7D8C84]">
                  Anchor Retention
                </p>
                <p
                  className={`mt-0.5 font-mono text-xs font-bold ${scoreColor(
                    result.anchorRetention.retentionRate
                  )}`}
                >
                  {result.anchorRetention.total > 0
                    ? `${result.anchorRetention.preserved.length}/${result.anchorRetention.total} (${result.anchorRetention.retentionRate}%)`
                    : "100% (No anchors)"}
                </p>
              </div>
            </div>

            {/* 6 Fixed Rubric Score Tiles */}
            <div className="mb-5 grid grid-cols-3 gap-2">
              {[
                { label: "Clarity", data: result.audit.rubric.clarity },
                { label: "Complete", data: result.audit.rubric.completeness },
                { label: "Rules", data: result.audit.rubric.constraints },
                { label: "Format", data: result.audit.rubric.outputFormat },
                { label: "Failures", data: result.audit.rubric.failureHandling },
                { label: "Security", data: result.audit.rubric.injectionResistance },
              ].map((tile) => {
                const tipId = `rubric-${tile.label}`;
                const isDismissed = dismissedTooltip === tipId;
                return (
                  <div
                    key={tile.label}
                    tabIndex={0}
                    aria-describedby={tile.data.reason ? `tip-${tipId}` : undefined}
                    onFocus={() => setDismissedTooltip(null)}
                    onBlur={() =>
                      setDismissedTooltip((prev) => (prev === tipId ? null : prev))
                    }
                    onMouseEnter={() => setDismissedTooltip(null)}
                    onMouseLeave={() =>
                      setDismissedTooltip((prev) => (prev === tipId ? null : prev))
                    }
                    onKeyDown={(e) => {
                      if (e.key === "Escape") {
                        e.stopPropagation();
                        setDismissedTooltip(tipId);
                      }
                    }}
                    className={`group relative cursor-help rounded-lg border border-[#1A241E] bg-[#111814] py-2 text-center ${FOCUS_RING}`}
                  >
                    <p
                      className={`text-sm font-bold tabular-nums ${rubricTileColor(
                        tile.data.score
                      )}`}
                    >
                      {tile.data.score}
                      <span className="text-[10px] font-normal text-[#8D9C94]">/5</span>
                    </p>
                    <p className="mt-0.5 text-[10px] font-medium text-[#7D8C84]">
                      {tile.label}
                    </p>
                    {tile.data.reason && (
                      <span
                        id={`tip-${tipId}`}
                        role="tooltip"
                        className={`pointer-events-none absolute bottom-full left-1/2 z-30 mb-1.5 w-48 -translate-x-1/2 rounded-lg border border-[#2B3B31] bg-[#131C17] p-2 text-left text-[10px] leading-relaxed text-[#D8E5DD] shadow-xl ${
                          isDismissed
                            ? "hidden"
                            : "hidden group-hover:block group-focus:block"
                        }`}
                      >
                        {tile.data.reason}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            {/* SUGGESTED FIXES */}
            <p className="mb-3 text-[10px] font-semibold uppercase tracking-widest text-[#7D8C84]">
              Suggested Fixes
            </p>
            <div className="flex-1 space-y-3 overflow-y-auto pr-1">
              {result.audit.suggestedFixes.map((fix, idx) => {
                const isApplied = appliedFixes.includes(idx);
                return (
                  <div
                    key={idx}
                    className="rounded-xl border border-[#1E2A23] bg-[#111814] p-4"
                  >
                    <p className="text-xs font-bold text-white">{fix.title}</p>
                    <p className="mt-1 text-xs leading-relaxed text-[#8D9C94]">
                      {fix.description}
                    </p>
                    <button
                      type="button"
                      disabled={isApplied}
                      onClick={() => handleApplyFix(idx, fix)}
                      className={`mt-3 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${FOCUS_RING} ${
                        isApplied
                          ? "border-[#25322B] bg-[#16201A] text-[#8D9C94]"
                          : "border-[#2B5A42] bg-[#12261C] text-[#4AE396] hover:bg-[#193527]"
                      }`}
                    >
                      {isApplied ? "Applied" : "Apply fix"}
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Bottom CTA */}
            <div className="mt-4 pt-3">
              <button
                type="button"
                onClick={handleApplyAllAndRescore}
                className={`w-full rounded-xl bg-[#EEF2EF] py-3 text-xs font-bold text-[#090F0B] transition hover:bg-white ${FOCUS_RING}`}
              >
                Apply all and re-score
              </button>
            </div>
          </>
        )}
      </aside>

      {/* DIFF & COMPARE VERSIONS MODAL */}
      {compareOpen && result && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="compare-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-4xl overflow-hidden rounded-2xl border border-[#223028] bg-[#0D1410] shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1A241E] px-5 py-3.5">
              <div className="flex items-center gap-3">
                <h2 id="compare-dialog-title" className="text-sm font-bold text-white">
                  Diff &amp; Compare — {title}
                </h2>
                <div className="flex rounded-lg border border-[#1E2A23] bg-[#090E0B] p-0.5 text-[11px]">
                  <button
                    type="button"
                    aria-pressed={compareMode === "diff"}
                    onClick={() => setCompareMode("diff")}
                    className={`rounded-md px-2.5 py-1 font-semibold transition ${FOCUS_RING} ${
                      compareMode === "diff"
                        ? "bg-[#18261E] text-[#4AE396]"
                        : "text-[#7D8C84] hover:text-white"
                    }`}
                  >
                    Inline Word Diff
                  </button>
                  <button
                    type="button"
                    aria-pressed={compareMode === "split"}
                    onClick={() => setCompareMode("split")}
                    className={`rounded-md px-2.5 py-1 font-semibold transition ${FOCUS_RING} ${
                      compareMode === "split"
                        ? "bg-[#18261E] text-[#4AE396]"
                        : "text-[#7D8C84] hover:text-white"
                    }`}
                  >
                    Side-by-Side
                  </button>
                </div>
              </div>
              <button
                ref={modalCloseRef}
                type="button"
                aria-label="Close comparison dialog"
                onClick={() => setCompareOpen(false)}
                className={`rounded-md p-1 text-[#7D8C84] hover:bg-[#16201A] hover:text-white ${FOCUS_RING}`}
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {compareMode === "diff" ? (
              <div className="max-h-[70vh] overflow-y-auto p-5">
                <div className="mb-3 flex flex-wrap items-center gap-4 text-[11px] text-[#8D9C94]">
                  <span>
                    Original: {wordCount} words ({result.audit.overallScore}/100)
                  </span>
                  <span>
                    Rewritten: {rewriteWordCount} words (~{result.audit.targetScore}/100)
                  </span>
                  {result.costEstimate && (
                    <span>
                      Cost/1k: ${result.costEstimate.originalPer1kUsd.toFixed(4)} → $
                      {result.costEstimate.optimizedPer1kUsd.toFixed(4)}
                    </span>
                  )}
                  <span className="text-[#F29B9B]">■ Removed</span>
                  <span className="text-[#7BE8AE]">■ Added</span>
                </div>
                <div className="whitespace-pre-wrap rounded-xl border border-[#1A241E] bg-[#0A0F0C] p-4 font-mono text-xs leading-7 text-[#C8D4CD]">
                  {wordDiffSegments.map((seg, idx) => {
                    if (seg.type === "remove") {
                      return (
                        <del
                          key={idx}
                          className="rounded bg-[#E06C65]/20 px-0.5 text-[#F6A8A4] line-through"
                        >
                          {seg.value}
                        </del>
                      );
                    }
                    if (seg.type === "add") {
                      return (
                        <ins
                          key={idx}
                          className="rounded bg-[#4AE396]/15 px-0.5 text-[#8CF0BD] no-underline"
                        >
                          {seg.value}
                        </ins>
                      );
                    }
                    return <span key={idx}>{seg.value}</span>;
                  })}
                </div>
              </div>
            ) : (
              <div className="grid max-h-[70vh] divide-y divide-[#1A241E] overflow-y-auto md:grid-cols-2 md:divide-x md:divide-y-0">
                <div className="p-5">
                  <p className="mb-2 text-[10px] font-semibold uppercase tracking-widest text-[#E5A33E]">
                    Original ({result.audit.overallScore}/100 · {wordCount} words)
                  </p>
                  <pre className="whitespace-pre-wrap font-mono text-xs leading-6 text-[#B6C4BC]">
                    {prompt}
                  </pre>
                </div>
                <div className="bg-[#0F1A14] p-5">
                  <p className="mb-2 text-[10px] font-semibold uppercase tracking-widest text-[#4AE396]">
                    Hardened Rewrite (~{result.audit.targetScore}/100 · {rewriteWordCount}{" "}
                    words)
                  </p>
                  <pre className="whitespace-pre-wrap font-mono text-xs leading-6 text-[#E4EFE8]">
                    {result.architect.optimizedPrompt}
                  </pre>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
