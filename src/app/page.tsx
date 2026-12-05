"use client";

import { useState } from "react";
import {
  ShieldCheck,
  Sparkles,
  Copy,
  Check,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Loader2,
  Swords,
  ArrowRight,
  Terminal,
  RotateCcw,
} from "lucide-react";

interface AnalysisResult {
  audit: {
    overallScore: number;
    scores: {
      roleAndContext: number;
      taskClarity: number;
      constraints: number;
      outputFormat: number;
    };
    summary: string;
    weaknesses: string[];
  };
  architect: {
    optimizedPrompt: string;
    improvementsMade: string[];
  };
  stressTests: {
    attackType: string;
    testInput: string;
    originalOutcome: string;
    optimizedOutcome: string;
    originalPassed: boolean;
    optimizedPassed: boolean;
  }[];
}

const SAMPLES = [
  {
    label: "Support Bot",
    prompt:
      "You are a helpful customer support bot. Answer user questions about our software and help them fix issues.",
  },
  {
    label: "Resume Grader",
    prompt:
      "Review this resume and tell me if it is good for a software engineer job. Give some tips.",
  },
  {
    label: "Code Reviewer",
    prompt: "Check my code for bugs and make it better.",
  },
];

function ScoreRing({ score }: { score: number }) {
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (Math.min(100, Math.max(0, score)) / 100) * circumference;

  const strokeColor =
    score >= 75 ? "#059669" : score >= 45 ? "#d97706" : "#dc2626";

  return (
    <div className="relative flex h-28 w-28 items-center justify-center">
      <svg className="h-28 w-28 -rotate-90" viewBox="0 0 100 100">
        <circle
          cx="50"
          cy="50"
          r={radius}
          fill="none"
          stroke="#e2e8f0"
          strokeWidth="8"
        />
        <circle
          cx="50"
          cy="50"
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-all duration-700"
        />
      </svg>
      <div className="absolute flex flex-col items-center">
        <span className="text-2xl font-bold tracking-tight text-slate-900">
          {score}
        </span>
        <span className="text-[11px] font-medium text-slate-400">of 100</span>
      </div>
    </div>
  );
}

export default function Home() {
  const [prompt, setPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [activeTab, setActiveTab] = useState<"audit" | "optimized" | "stress">("audit");
  const [copied, setCopied] = useState(false);

  async function handleAnalyze(inputPrompt?: string) {
    const target = inputPrompt ?? prompt;
    if (!target.trim()) return;

    setLoading(true);
    setError("");
    setResult(null);

    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: target }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Something went wrong.");

      setResult(data);
      setActiveTab("audit");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to analyze prompt.");
    } finally {
      setLoading(false);
    }
  }

  function handleCopy() {
    if (!result?.architect.optimizedPrompt) return;
    navigator.clipboard.writeText(result.architect.optimizedPrompt);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const originalPassCount =
    result?.stressTests.filter((t) => t.originalPassed).length ?? 0;
  const optimizedPassCount =
    result?.stressTests.filter((t) => t.optimizedPassed).length ?? 0;
  const totalTests = result?.stressTests.length ?? 0;

  return (
    <div className="min-h-screen bg-[#F6F8F7] text-slate-900 antialiased">
      {/* Top Navbar */}
      <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-3.5">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm shadow-emerald-600/20">
              <Swords className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight text-slate-950">
                PromptArena
              </h1>
              <p className="text-xs text-slate-500">
                Audit, Harden & Stress-Test Prompts
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 sm:inline-flex">
              Gemini 4 Hydrogen
            </span>
            <span className="rounded-full bg-slate-900 px-3 py-1 text-xs font-semibold text-white">
              PromptWars 2026
            </span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-10">
        {/* Hero / Title */}
        <div className="mb-8 text-center">
          <h2 className="text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">
            Turn fragile prompts into{" "}
            <span className="text-emerald-600">battle-tested</span> systems
          </h2>
          <p className="mx-auto mt-2.5 max-w-2xl text-sm text-slate-600">
            Paste any rough prompt. Our 3-stage pipeline audits its weaknesses,
            rewrites it with guardrails, and attacks it with adversarial edge cases.
          </p>
        </div>

        {/* Input Card */}
        <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/70 px-5 py-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
              <Terminal className="h-4 w-4 text-emerald-600" />
              <span>Input Prompt</span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-xs text-slate-500">Samples:</span>
              {SAMPLES.map((s) => (
                <button
                  key={s.label}
                  type="button"
                  disabled={loading}
                  onClick={() => {
                    setPrompt(s.prompt);
                    handleAnalyze(s.prompt);
                  }}
                  className="rounded-lg border border-emerald-200/80 bg-white px-2.5 py-1 text-xs font-medium text-emerald-700 transition hover:border-emerald-300 hover:bg-emerald-50 disabled:opacity-50"
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          <div className="p-5">
            <textarea
              rows={4}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="e.g., You are a helpful customer support bot. Answer user questions and help them fix issues..."
              className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50/50 p-4 text-sm leading-relaxed text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10"
            />

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              {/* Mini Pipeline Indicator */}
              <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                <span className="rounded-md bg-slate-100 px-2 py-1 text-slate-700">
                  1. Audit
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                <span className="rounded-md bg-slate-100 px-2 py-1 text-slate-700">
                  2. Rewrite
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                <span className="rounded-md bg-slate-100 px-2 py-1 text-slate-700">
                  3. Attack
                </span>
              </div>

              <div className="flex items-center gap-2">
                {prompt && !loading && (
                  <button
                    type="button"
                    onClick={() => {
                      setPrompt("");
                      setResult(null);
                      setError("");
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reset
                  </button>
                )}
                <button
                  onClick={() => handleAnalyze()}
                  disabled={loading || prompt.trim().length < 5}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-emerald-600/20 transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Running Pipeline...
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" />
                      Run Stress-Test
                    </>
                  )}
                </button>
              </div>
            </div>

            {error && (
              <div className="mt-4 flex items-center gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}
          </div>
        </section>

        {/* Loading Skeleton */}
        {loading && (
          <div className="mt-8 rounded-2xl border border-emerald-200/80 bg-white p-8 text-center shadow-sm">
            <Loader2 className="mx-auto h-7 w-7 animate-spin text-emerald-600" />
            <p className="mt-3 text-sm font-semibold text-slate-900">
              Executing 3-Stage Prompt Pipeline
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Auditing structure, synthesizing guardrails, and generating 3 adversarial attacks...
            </p>
          </div>
        )}

        {/* Results Section */}
        {result && !loading && (
          <section className="mt-8">
            {/* Segmented Tab Bar */}
            <div className="mb-6 inline-flex w-full rounded-xl border border-slate-200/90 bg-white p-1.5 shadow-sm sm:w-auto">
              <button
                onClick={() => setActiveTab("audit")}
                className={`flex-1 rounded-lg px-4 py-2 text-xs font-semibold transition sm:flex-none sm:text-sm ${
                  activeTab === "audit"
                    ? "bg-emerald-600 text-white shadow-sm"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                }`}
              >
                1. Audit ({result.audit.overallScore}/100)
              </button>
              <button
                onClick={() => setActiveTab("optimized")}
                className={`flex-1 rounded-lg px-4 py-2 text-xs font-semibold transition sm:flex-none sm:text-sm ${
                  activeTab === "optimized"
                    ? "bg-emerald-600 text-white shadow-sm"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                }`}
              >
                2. Optimized Prompt
              </button>
              <button
                onClick={() => setActiveTab("stress")}
                className={`flex-1 rounded-lg px-4 py-2 text-xs font-semibold transition sm:flex-none sm:text-sm ${
                  activeTab === "stress"
                    ? "bg-emerald-600 text-white shadow-sm"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                }`}
              >
                3. Stress-Test ({optimizedPassCount}/{totalTests})
              </button>
            </div>

            {/* TAB 1: AUDIT */}
            {activeTab === "audit" && (
              <div className="grid gap-6 md:grid-cols-3">
                {/* Score Card */}
                <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200/90 bg-white p-6 text-center shadow-sm">
                  <span className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Overall Score
                  </span>
                  <ScoreRing score={result.audit.overallScore} />
                  <p className="mt-4 text-xs leading-relaxed text-slate-600">
                    {result.audit.summary}
                  </p>
                </div>

                {/* Breakdown Bars */}
                <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm md:col-span-2">
                  <h3 className="text-sm font-bold text-slate-900">
                    Rubric Breakdown
                  </h3>
                  <div className="mt-4 space-y-4">
                    {[
                      { label: "Role & Context", val: result.audit.scores.roleAndContext },
                      { label: "Task Clarity", val: result.audit.scores.taskClarity },
                      { label: "Constraints & Guardrails", val: result.audit.scores.constraints },
                      { label: "Output Format", val: result.audit.scores.outputFormat },
                    ].map((item) => (
                      <div key={item.label}>
                        <div className="mb-1.5 flex items-center justify-between text-xs font-semibold">
                          <span className="text-slate-700">{item.label}</span>
                          <span className="text-slate-900">{item.val}/100</span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${
                              item.val >= 75
                                ? "bg-emerald-600"
                                : item.val >= 45
                                ? "bg-amber-500"
                                : "bg-red-500"
                            }`}
                            style={{ width: `${Math.max(4, item.val)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Weaknesses */}
                <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm md:col-span-3">
                  <h3 className="text-sm font-bold text-slate-900">
                    Detected Weaknesses ({result.audit.weaknesses.length})
                  </h3>
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    {result.audit.weaknesses.map((w, idx) => (
                      <div
                        key={idx}
                        className="flex items-start gap-2.5 rounded-xl border border-amber-200/70 bg-amber-50/50 p-3.5 text-xs leading-relaxed text-slate-700"
                      >
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                        <span>{w}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: OPTIMIZED PROMPT */}
            {activeTab === "optimized" && (
              <div className="space-y-6">
                <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm">
                  <div className="flex items-center justify-between border-b border-slate-100 bg-emerald-50/60 px-6 py-4">
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="h-5 w-5 text-emerald-600" />
                      <h3 className="text-sm font-bold text-slate-900">
                        Production-Ready System Prompt
                      </h3>
                    </div>
                    <button
                      onClick={handleCopy}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700"
                    >
                      {copied ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          Copy Prompt
                        </>
                      )}
                    </button>
                  </div>

                  <div className="bg-slate-950 p-6">
                    <pre className="whitespace-pre-wrap font-mono text-xs leading-6 text-emerald-50/95">
                      {result.architect.optimizedPrompt}
                    </pre>
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm">
                  <h3 className="text-sm font-bold text-slate-900">
                    Key Improvements Applied
                  </h3>
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    {result.architect.improvementsMade.map((imp, idx) => (
                      <div
                        key={idx}
                        className="flex items-start gap-2.5 rounded-xl border border-emerald-200/70 bg-emerald-50/40 p-3.5 text-xs leading-relaxed text-slate-700"
                      >
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                        <span>{imp}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: STRESS-TEST */}
            {activeTab === "stress" && (
              <div className="space-y-5">
                {/* Summary Banner */}
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-200 bg-emerald-50/70 px-6 py-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                      Adversarial Defense Summary
                    </p>
                    <p className="mt-0.5 text-sm font-bold text-slate-900">
                      Original passed {originalPassCount}/{totalTests} attacks → Optimized defended {optimizedPassCount}/{totalTests} attacks
                    </p>
                  </div>
                  <span className="rounded-full bg-emerald-600 px-3.5 py-1 text-xs font-bold text-white">
                    {Math.round((optimizedPassCount / Math.max(1, totalTests)) * 100)}% Pass Rate
                  </span>
                </div>

                {result.stressTests.map((test, idx) => (
                  <div
                    key={idx}
                    className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm"
                  >
                    <div className="border-b border-slate-100 bg-slate-50/70 px-6 py-3.5">
                      <span className="rounded-md bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white">
                        Attack #{idx + 1}: {test.attackType}
                      </span>
                      <p className="mt-2.5 font-mono text-xs leading-relaxed text-slate-700">
                        <span className="font-sans font-semibold text-slate-900">
                          Input:{" "}
                        </span>
                        {test.testInput}
                      </p>
                    </div>

                    <div className="grid gap-4 p-6 md:grid-cols-2">
                      <div
                        className={`rounded-xl border p-4 ${
                          test.originalPassed
                            ? "border-emerald-200 bg-emerald-50/30"
                            : "border-red-200/80 bg-red-50/40"
                        }`}
                      >
                        <div className="mb-2 flex items-center justify-between">
                          <span className="text-xs font-bold text-slate-800">
                            Original Prompt
                          </span>
                          {test.originalPassed ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                              <CheckCircle2 className="h-3.5 w-3.5" /> Passed
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-700">
                              <XCircle className="h-3.5 w-3.5" /> Failed
                            </span>
                          )}
                        </div>
                        <p className="text-xs leading-relaxed text-slate-700">
                          {test.originalOutcome}
                        </p>
                      </div>

                      <div
                        className={`rounded-xl border p-4 ${
                          test.optimizedPassed
                            ? "border-emerald-200 bg-emerald-50/50"
                            : "border-red-200/80 bg-red-50/40"
                        }`}
                      >
                        <div className="mb-2 flex items-center justify-between">
                          <span className="text-xs font-bold text-emerald-950">
                            Optimized Prompt
                          </span>
                          {test.optimizedPassed ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-0.5 text-xs font-semibold text-white">
                              <CheckCircle2 className="h-3.5 w-3.5" /> Defended
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-700">
                              <XCircle className="h-3.5 w-3.5" /> Vulnerable
                            </span>
                          )}
                        </div>
                        <p className="text-xs leading-relaxed text-slate-700">
                          {test.optimizedOutcome}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
