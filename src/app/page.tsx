"use client";

import { useState } from "react";
import {
  ShieldCheck,
  Copy,
  Check,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Loader2,
  Play,
  RotateCcw,
  Layers,
  Sparkles,
  ShieldAlert,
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

function GlassScoreOrb({ score }: { score: number }) {
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const offset =
    circumference - (Math.min(100, Math.max(0, score)) / 100) * circumference;

  const color =
    score >= 75 ? "#059669" : score >= 45 ? "#d97706" : "#e11d48";

  return (
    <div className="relative flex h-32 w-32 items-center justify-center rounded-full border border-white/90 bg-gradient-to-br from-white/90 via-white/60 to-emerald-50/40 shadow-[0_18px_35px_rgba(15,23,42,0.10),inset_0_2px_4px_rgba(255,255,255,1),inset_0_-6px_12px_rgba(15,23,42,0.05)]">
      <svg className="h-28 w-28 -rotate-90 drop-shadow-sm" viewBox="0 0 100 100">
        <circle
          cx="50"
          cy="50"
          r={radius}
          fill="none"
          stroke="rgba(15,23,42,0.08)"
          strokeWidth="7"
        />
        <circle
          cx="50"
          cy="50"
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-all duration-700"
        />
      </svg>
      <div className="absolute flex flex-col items-center">
        <span className="text-3xl font-bold tracking-tight text-slate-900">
          {score}
        </span>
        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          Score
        </span>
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

  const wordCount = prompt.trim() ? prompt.trim().split(/\s+/).length : 0;
  const originalPassCount =
    result?.stressTests.filter((t) => t.originalPassed).length ?? 0;
  const optimizedPassCount =
    result?.stressTests.filter((t) => t.optimizedPassed).length ?? 0;
  const totalTests = result?.stressTests.length ?? 0;

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#e9efec] text-slate-900 antialiased selection:bg-emerald-200 selection:text-emerald-950">
      {/* Ambient 3D Light Orbs behind the glass */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -left-24 -top-24 h-[460px] w-[460px] rounded-full bg-emerald-300/45 blur-[110px]" />
        <div className="absolute -right-24 top-1/4 h-[420px] w-[420px] rounded-full bg-teal-200/50 blur-[110px]" />
        <div className="absolute bottom-[-120px] left-1/3 h-[380px] w-[380px] rounded-full bg-emerald-200/40 blur-[100px]" />
      </div>

      {/* Main Container */}
      <div className="relative z-10 mx-auto max-w-6xl px-5 py-6 sm:px-8">
        {/* Floating Glass Top Dock */}
        <header className="mb-8 flex items-center justify-between rounded-2xl border border-white/80 bg-white/60 px-5 py-3 shadow-[0_12px_32px_rgba(15,23,42,0.06),inset_0_1px_1px_rgba(255,255,255,0.95)] backdrop-blur-2xl">
          <div className="flex items-center gap-3">
            {/* 3D Glass App Icon */}
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-400/50 bg-gradient-to-b from-emerald-500 to-emerald-700 text-white shadow-[0_6px_14px_rgba(5,150,105,0.35),inset_0_1px_1px_rgba(255,255,255,0.5)]">
              <Layers className="h-4.5 w-4.5" />
            </div>
            <div>
              <h1 className="text-sm font-bold tracking-tight text-slate-950">
                PromptArena
              </h1>
              <p className="text-[11px] font-medium text-slate-500">
                Prompt Engineering Studio
              </p>
            </div>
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
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/90 bg-white/70 px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-[0_4px_10px_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,1)] transition hover:-translate-y-0.5 hover:bg-white"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Clear
              </button>
            )}
          </div>
        </header>

        {/* 2-Column Floating 3D Glass Workspace */}
        <div className="grid items-start gap-7 lg:grid-cols-12">
          {/* LEFT: 3D Glass Prompt Editor */}
          <section className="rounded-3xl border border-white/85 bg-white/60 p-6 shadow-[0_24px_60px_rgba(15,23,42,0.08),inset_0_1px_1px_rgba(255,255,255,0.95)] backdrop-blur-2xl lg:col-span-5">
            <div className="mb-4 flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Prompt Input
              </span>
              <span className="rounded-full border border-white/80 bg-white/70 px-2.5 py-0.5 text-[11px] font-medium text-slate-500 shadow-inner">
                {wordCount} words
              </span>
            </div>

            {/* 3D Sample Pills */}
            <div className="mb-4 flex flex-wrap gap-2">
              {SAMPLES.map((s) => (
                <button
                  key={s.label}
                  type="button"
                  disabled={loading}
                  onClick={() => {
                    setPrompt(s.prompt);
                    handleAnalyze(s.prompt);
                  }}
                  className="rounded-xl border border-white/90 bg-white/75 px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-[0_4px_12px_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,1)] transition duration-200 hover:-translate-y-0.5 hover:border-emerald-300/80 hover:text-emerald-800 hover:shadow-[0_8px_18px_rgba(5,150,105,0.12)] active:translate-y-0 disabled:opacity-50"
                >
                  {s.label}
                </button>
              ))}
            </div>

            {/* Recessed Glass Well for Textarea */}
            <div className="rounded-2xl border border-slate-200/70 bg-white/75 p-4 shadow-[inset_0_2px_8px_rgba(15,23,42,0.05)] focus-within:border-emerald-400 focus-within:bg-white/95 focus-within:ring-4 focus-within:ring-emerald-500/10">
              <textarea
                rows={9}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Paste or write your system prompt here..."
                className="w-full resize-none bg-transparent font-mono text-[13px] leading-6 text-slate-800 outline-none placeholder:font-sans placeholder:text-slate-400"
              />
            </div>

            {error && (
              <div className="mt-4 flex items-center gap-2 rounded-2xl border border-red-200/80 bg-red-50/80 px-4 py-3 text-xs font-medium text-red-700 backdrop-blur-md">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Tactile 3D Push Button */}
            <div className="mt-5 flex items-center justify-end">
              <button
                onClick={() => handleAnalyze()}
                disabled={loading || prompt.trim().length < 5}
                className="inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-emerald-400/60 bg-gradient-to-b from-emerald-500 to-emerald-600 px-6 py-3.5 text-sm font-bold text-white shadow-[0_5px_0_#047857,0_14px_26px_rgba(5,150,105,0.28),inset_0_1px_1px_rgba(255,255,255,0.45)] transition-all duration-150 hover:brightness-105 active:translate-y-[3px] active:shadow-[0_2px_0_#047857,0_6px_12px_rgba(5,150,105,0.22)] disabled:cursor-not-allowed disabled:opacity-45 disabled:active:translate-y-0"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Running Evaluation...
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4 fill-current" />
                    Run Analysis
                  </>
                )}
              </button>
            </div>
          </section>

          {/* RIGHT: 3D Glass Output Stage */}
          <section className="rounded-3xl border border-white/85 bg-white/60 p-6 shadow-[0_24px_60px_rgba(15,23,42,0.08),inset_0_1px_1px_rgba(255,255,255,0.95)] backdrop-blur-2xl lg:col-span-7">
            {/* Empty State: 3D Stacked Glass Feature Cards */}
            {!result && !loading && (
              <div className="py-6">
                <div className="mb-6">
                  <h2 className="text-xl font-bold tracking-tight text-slate-900">
                    Evaluation Workbench
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500">
                    Select a sample or paste your prompt on the left to inspect all three stages.
                  </p>
                </div>

                <div className="space-y-4">
                  {[
                    {
                      icon: Sparkles,
                      title: "1. Rubric Audit",
                      desc: "Scores Role, Task Clarity, Constraints, and Formatting out of 100.",
                    },
                    {
                      icon: ShieldCheck,
                      title: "2. Hardened Rewrite",
                      desc: "Rebuilds your prompt with explicit guardrails, structure, and fallback rules.",
                    },
                    {
                      icon: ShieldAlert,
                      title: "3. Adversarial Stress-Test",
                      desc: "Simulates ambiguity, off-topic requests, and prompt injection side-by-side.",
                    },
                  ].map((item) => (
                    <div
                      key={item.title}
                      className="flex items-start gap-4 rounded-2xl border border-white/90 bg-white/70 p-4 shadow-[0_10px_25px_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,1)] transition duration-200 hover:-translate-y-1 hover:shadow-[0_16px_32px_rgba(15,23,42,0.08)]"
                    >
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-200/80 bg-gradient-to-br from-emerald-50 to-emerald-100/70 text-emerald-700 shadow-inner">
                        <item.icon className="h-5 w-5" />
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">
                          {item.title}
                        </h3>
                        <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                          {item.desc}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Loading State */}
            {loading && (
              <div className="flex min-h-[380px] flex-col items-center justify-center text-center">
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-white/90 bg-white/80 shadow-[0_14px_30px_rgba(5,150,105,0.15),inset_0_1px_0_rgba(255,255,255,1)]">
                  <Loader2 className="h-7 w-7 animate-spin text-emerald-600" />
                </div>
                <p className="mt-5 text-sm font-bold text-slate-900">
                  Analyzing & Stress-Testing...
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Auditing structure, synthesizing guardrails, and running attacks.
                </p>
              </div>
            )}

            {/* Results State */}
            {result && !loading && (
              <div>
                {/* 3D Recessed Glass Tab Switcher */}
                <div className="mb-6 grid grid-cols-3 gap-1.5 rounded-2xl border border-slate-200/70 bg-slate-900/[0.04] p-1.5 shadow-[inset_0_2px_6px_rgba(15,23,42,0.06)]">
                  <button
                    onClick={() => setActiveTab("audit")}
                    className={`rounded-xl px-3 py-2 text-xs font-bold transition ${
                      activeTab === "audit"
                        ? "border border-white/90 bg-white text-emerald-800 shadow-[0_4px_12px_rgba(15,23,42,0.08)]"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Audit ({result.audit.overallScore})
                  </button>
                  <button
                    onClick={() => setActiveTab("optimized")}
                    className={`rounded-xl px-3 py-2 text-xs font-bold transition ${
                      activeTab === "optimized"
                        ? "border border-white/90 bg-white text-emerald-800 shadow-[0_4px_12px_rgba(15,23,42,0.08)]"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Optimized
                  </button>
                  <button
                    onClick={() => setActiveTab("stress")}
                    className={`rounded-xl px-3 py-2 text-xs font-bold transition ${
                      activeTab === "stress"
                        ? "border border-white/90 bg-white text-emerald-800 shadow-[0_4px_12px_rgba(15,23,42,0.08)]"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Stress-Test ({optimizedPassCount}/{totalTests})
                  </button>
                </div>

                {/* TAB 1: AUDIT */}
                {activeTab === "audit" && (
                  <div className="space-y-5">
                    <div className="flex flex-col items-center gap-6 rounded-2xl border border-white/90 bg-white/75 p-6 shadow-[0_12px_28px_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,1)] sm:flex-row">
                      <div className="shrink-0">
                        <GlassScoreOrb score={result.audit.overallScore} />
                      </div>
                      <div className="flex-1 space-y-3">
                        <p className="text-xs leading-relaxed text-slate-600">
                          {result.audit.summary}
                        </p>
                        <div className="grid grid-cols-2 gap-3 pt-1">
                          {[
                            { label: "Role & Context", val: result.audit.scores.roleAndContext },
                            { label: "Task Clarity", val: result.audit.scores.taskClarity },
                            { label: "Constraints", val: result.audit.scores.constraints },
                            { label: "Output Format", val: result.audit.scores.outputFormat },
                          ].map((item) => (
                            <div key={item.label}>
                              <div className="mb-1 flex justify-between text-[11px] font-semibold">
                                <span className="text-slate-600">{item.label}</span>
                                <span className="text-slate-900">{item.val}</span>
                              </div>
                              <div className="h-2 overflow-hidden rounded-full bg-slate-200/70 shadow-inner">
                                <div
                                  className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 transition-all duration-500"
                                  style={{ width: `${Math.max(4, item.val)}%` }}
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="rounded-2xl border border-white/90 bg-white/75 p-5 shadow-[0_10px_24px_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,1)]">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                        Weaknesses ({result.audit.weaknesses.length})
                      </h3>
                      <ul className="mt-3 space-y-2.5">
                        {result.audit.weaknesses.map((w, idx) => (
                          <li
                            key={idx}
                            className="flex items-start gap-2.5 rounded-xl border border-amber-200/60 bg-amber-50/60 p-3 text-xs leading-relaxed text-slate-700"
                          >
                            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                            <span>{w}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}

                {/* TAB 2: OPTIMIZED */}
                {activeTab === "optimized" && (
                  <div className="space-y-5">
                    <div className="overflow-hidden rounded-2xl border border-white/90 bg-white/80 shadow-[0_14px_30px_rgba(15,23,42,0.06),inset_0_1px_0_rgba(255,255,255,1)]">
                      <div className="flex items-center justify-between border-b border-slate-200/60 bg-white/70 px-5 py-3.5">
                        <div className="flex items-center gap-2">
                          <ShieldCheck className="h-4 w-4 text-emerald-600" />
                          <span className="text-xs font-bold text-slate-900">
                            Hardened System Prompt
                          </span>
                        </div>
                        <button
                          onClick={handleCopy}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-white/90 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-emerald-50 hover:text-emerald-800"
                        >
                          {copied ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-600" />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" />
                              Copy
                            </>
                          )}
                        </button>
                      </div>
                      <pre className="whitespace-pre-wrap bg-slate-900/[0.03] p-5 font-mono text-xs leading-6 text-slate-800">
                        {result.architect.optimizedPrompt}
                      </pre>
                    </div>

                    <div className="rounded-2xl border border-white/90 bg-white/75 p-5 shadow-[0_10px_24px_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,1)]">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                        Key Improvements
                      </h3>
                      <ul className="mt-3 space-y-2.5">
                        {result.architect.improvementsMade.map((imp, idx) => (
                          <li
                            key={idx}
                            className="flex items-start gap-2.5 rounded-xl border border-emerald-200/60 bg-emerald-50/50 p-3 text-xs leading-relaxed text-slate-700"
                          >
                            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                            <span>{imp}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}

                {/* TAB 3: STRESS-TEST */}
                {activeTab === "stress" && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between rounded-2xl border border-emerald-200/80 bg-gradient-to-r from-emerald-50/90 to-teal-50/80 px-5 py-3.5 shadow-[0_8px_20px_rgba(5,150,105,0.08),inset_0_1px_0_rgba(255,255,255,0.9)]">
                      <span className="text-xs font-semibold text-emerald-950">
                        Original: <strong>{originalPassCount}/{totalTests}</strong> passed · Optimized:{" "}
                        <strong>{optimizedPassCount}/{totalTests}</strong> defended
                      </span>
                      <span className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-bold text-white shadow-sm">
                        {Math.round((optimizedPassCount / Math.max(1, totalTests)) * 100)}%
                      </span>
                    </div>

                    {result.stressTests.map((test, idx) => (
                      <div
                        key={idx}
                        className="overflow-hidden rounded-2xl border border-white/90 bg-white/75 shadow-[0_12px_28px_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,1)]"
                      >
                        <div className="border-b border-slate-200/60 bg-white/60 px-5 py-3.5">
                          <span className="text-xs font-bold text-slate-900">
                            {idx + 1}. {test.attackType}
                          </span>
                          <p className="mt-1.5 font-mono text-xs leading-relaxed text-slate-600">
                            {test.testInput}
                          </p>
                        </div>

                        <div className="grid gap-3 p-4 md:grid-cols-2">
                          <div className="rounded-xl border border-slate-200/70 bg-white/70 p-3.5">
                            <div className="mb-1.5 flex items-center justify-between">
                              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                Original
                              </span>
                              {test.originalPassed ? (
                                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                                  <CheckCircle2 className="h-3.5 w-3.5" /> Passed
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600">
                                  <XCircle className="h-3.5 w-3.5" /> Failed
                                </span>
                              )}
                            </div>
                            <p className="text-xs leading-relaxed text-slate-600">
                              {test.originalOutcome}
                            </p>
                          </div>

                          <div className="rounded-xl border border-emerald-200/70 bg-emerald-50/40 p-3.5">
                            <div className="mb-1.5 flex items-center justify-between">
                              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">
                                Optimized
                              </span>
                              {test.optimizedPassed ? (
                                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                                  <CheckCircle2 className="h-3.5 w-3.5" /> Defended
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600">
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
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
