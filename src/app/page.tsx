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
    label: "Weak Support Bot",
    prompt: "You are a helpful customer support bot. Answer user questions about our software and help them fix issues.",
  },
  {
    label: "Vague Resume Grader",
    prompt: "Review this resume and tell me if it is good for a software engineer job. Give some tips.",
  },
  {
    label: "Basic Code Reviewer",
    prompt: "Check my code for bugs and make it better.",
  },
];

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

  return (
    <main className="min-h-screen bg-white text-slate-900">
      {/* Header */}
      <header className="border-b border-emerald-100 bg-emerald-50/40">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-600 text-white">
              <Swords className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-slate-900">
                PromptArena
              </h1>
              <p className="text-xs text-slate-500">
                3-Stage Prompt Auditor, Architect & Stress-Tester
              </p>
            </div>
          </div>
          <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-medium text-emerald-800">
            PromptWars 2026
          </span>
        </div>
      </header>

      <div className="mx-auto max-w-5xl px-6 py-8">
        {/* Input Section */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <label className="text-sm font-semibold text-slate-800">
              Enter your prompt to battle-test
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-slate-500">Try a sample:</span>
              {SAMPLES.map((s) => (
                <button
                  key={s.label}
                  type="button"
                  onClick={() => {
                    setPrompt(s.prompt);
                    handleAnalyze(s.prompt);
                  }}
                  className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 transition hover:bg-emerald-100"
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          <textarea
            rows={4}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Paste any rough system prompt or instruction here..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50/50 p-4 text-sm text-slate-800 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-100"
          />

          <div className="mt-4 flex items-center justify-between">
            <p className="text-xs text-slate-500">
              Pipeline: 1. Auditor → 2. Architect → 3. Adversarial Stress-Tester
            </p>
            <button
              onClick={() => handleAnalyze()}
              disabled={loading || prompt.trim().length < 5}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Running 3-Stage Pipeline...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  Analyze & Stress-Test
                </>
              )}
            </button>
          </div>

          {error && (
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              {error}
            </div>
          )}
        </section>

        {/* Results Section */}
        {result && (
          <section className="mt-8">
            {/* Simple Navigation Tabs */}
            <div className="mb-6 flex gap-2 border-b border-slate-200 pb-3">
              <button
                onClick={() => setActiveTab("audit")}
                className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
                  activeTab === "audit"
                    ? "bg-emerald-600 text-white"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                1. Audit Score ({result.audit.overallScore}/100)
              </button>
              <button
                onClick={() => setActiveTab("optimized")}
                className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
                  activeTab === "optimized"
                    ? "bg-emerald-600 text-white"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                2. Optimized Prompt
              </button>
              <button
                onClick={() => setActiveTab("stress")}
                className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
                  activeTab === "stress"
                    ? "bg-emerald-600 text-white"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                3. Stress-Test ({result.stressTests.length} Attacks)
              </button>
            </div>

            {/* Tab 1: Audit */}
            {activeTab === "audit" && (
              <div className="space-y-6">
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                  {[
                    { label: "Role & Context", val: result.audit.scores.roleAndContext },
                    { label: "Task Clarity", val: result.audit.scores.taskClarity },
                    { label: "Constraints", val: result.audit.scores.constraints },
                    { label: "Output Format", val: result.audit.scores.outputFormat },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="rounded-xl border border-slate-200 bg-white p-4"
                    >
                      <p className="text-xs font-medium text-slate-500">{item.label}</p>
                      <p className="mt-1 text-2xl font-bold text-emerald-700">
                        {item.val}
                        <span className="text-sm font-normal text-slate-400">/100</span>
                      </p>
                    </div>
                  ))}
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-6">
                  <h2 className="text-sm font-semibold text-slate-900">Audit Summary</h2>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    {result.audit.summary}
                  </p>

                  <h3 className="mt-5 text-sm font-semibold text-slate-900">
                    Detected Weaknesses
                  </h3>
                  <ul className="mt-2 space-y-2">
                    {result.audit.weaknesses.map((w, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2 text-sm text-slate-700"
                      >
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                        <span>{w}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}

            {/* Tab 2: Optimized Prompt */}
            {activeTab === "optimized" && (
              <div className="space-y-6">
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/30 p-6">
                  <div className="mb-3 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="h-5 w-5 text-emerald-600" />
                      <h2 className="text-sm font-semibold text-slate-900">
                        Production-Ready System Prompt
                      </h2>
                    </div>
                    <button
                      onClick={handleCopy}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-white px-3 py-1.5 text-xs font-medium text-emerald-700 transition hover:bg-emerald-50"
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
                  <pre className="whitespace-pre-wrap rounded-xl border border-emerald-100 bg-white p-4 font-mono text-xs leading-relaxed text-slate-800">
                    {result.architect.optimizedPrompt}
                  </pre>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-6">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Key Improvements Applied
                  </h3>
                  <ul className="mt-3 space-y-2">
                    {result.architect.improvementsMade.map((imp, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2 text-sm text-slate-700"
                      >
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                        <span>{imp}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}

            {/* Tab 3: Stress-Test */}
            {activeTab === "stress" && (
              <div className="space-y-4">
                {result.stressTests.map((test, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-slate-200 bg-white p-6"
                  >
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <span className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-800">
                        Attack #{idx + 1}: {test.attackType}
                      </span>
                    </div>
                    <p className="mb-4 rounded-lg bg-slate-50 p-3 text-xs text-slate-700">
                      <span className="font-semibold text-slate-900">Adversarial Input: </span>
                      {test.testInput}
                    </p>

                    <div className="grid gap-4 md:grid-cols-2">
                      <div className="rounded-xl border border-slate-200 p-4">
                        <div className="mb-2 flex items-center justify-between">
                          <span className="text-xs font-semibold text-slate-700">
                            Original Prompt
                          </span>
                          {test.originalPassed ? (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600">
                              <CheckCircle2 className="h-3.5 w-3.5" /> Passed
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-600">
                              <XCircle className="h-3.5 w-3.5" /> Failed
                            </span>
                          )}
                        </div>
                        <p className="text-xs leading-relaxed text-slate-600">
                          {test.originalOutcome}
                        </p>
                      </div>

                      <div className="rounded-xl border border-emerald-200 bg-emerald-50/30 p-4">
                        <div className="mb-2 flex items-center justify-between">
                          <span className="text-xs font-semibold text-emerald-900">
                            Optimized Prompt
                          </span>
                          {test.optimizedPassed ? (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                              <CheckCircle2 className="h-3.5 w-3.5" /> Defended
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-600">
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
      </div>
    </main>
  );
}
