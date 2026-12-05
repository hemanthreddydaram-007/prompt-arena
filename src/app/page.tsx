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
  FileText,
  SlidersHorizontal,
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
    <div className="flex min-h-screen flex-col bg-white text-neutral-900 antialiased lg:h-screen lg:overflow-hidden">
      {/* Minimal Top Bar */}
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-neutral-200 bg-white px-5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-emerald-600 text-xs font-bold text-white">
            PA
          </div>
          <span className="text-sm font-semibold tracking-tight text-neutral-950">
            PromptArena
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
              className="inline-flex items-center gap-1.5 rounded-md border border-neutral-200 px-2.5 py-1.5 text-xs font-medium text-neutral-600 transition hover:bg-neutral-50 hover:text-neutral-900"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Clear
            </button>
          )}
        </div>
      </header>

      {/* Split-Pane Workspace */}
      <div className="grid flex-1 lg:grid-cols-12 lg:overflow-hidden">
        {/* LEFT PANE: Prompt Editor */}
        <section className="flex flex-col border-b border-neutral-200 bg-white lg:col-span-5 lg:border-b-0 lg:border-r lg:overflow-hidden">
          <div className="flex items-center justify-between border-b border-neutral-100 px-5 py-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
              Prompt
            </span>
            <div className="flex items-center gap-1.5">
              {SAMPLES.map((s) => (
                <button
                  key={s.label}
                  type="button"
                  disabled={loading}
                  onClick={() => {
                    setPrompt(s.prompt);
                    handleAnalyze(s.prompt);
                  }}
                  className="rounded-md border border-neutral-200 bg-neutral-50 px-2 py-1 text-[11px] font-medium text-neutral-700 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800 disabled:opacity-50"
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-1 flex-col p-5">
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Write or paste a system prompt here..."
              className="min-h-[220px] flex-1 resize-none bg-transparent font-mono text-[13px] leading-6 text-neutral-900 outline-none placeholder:font-sans placeholder:text-neutral-400"
            />

            {error && (
              <div className="mt-3 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}
          </div>

          {/* Editor Footer */}
          <div className="flex items-center justify-between border-t border-neutral-100 bg-neutral-50/60 px-5 py-3">
            <span className="text-xs text-neutral-400">
              {wordCount} {wordCount === 1 ? "word" : "words"} · {prompt.length} chars
            </span>
            <button
              onClick={() => handleAnalyze()}
              disabled={loading || prompt.trim().length < 5}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {loading ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Analyzing...
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5 fill-current" />
                  Run Analysis
                </>
              )}
            </button>
          </div>
        </section>

        {/* RIGHT PANE: Results Inspector */}
        <section className="flex flex-col bg-neutral-50/50 lg:col-span-7 lg:overflow-hidden">
          {/* Inspector Header / Tabs */}
          <div className="flex h-[45px] shrink-0 items-center justify-between border-b border-neutral-200 bg-white px-5">
            {result ? (
              <div className="flex h-full items-center gap-6">
                <button
                  onClick={() => setActiveTab("audit")}
                  className={`relative flex h-full items-center gap-2 text-xs font-semibold transition ${
                    activeTab === "audit"
                      ? "text-emerald-700"
                      : "text-neutral-500 hover:text-neutral-900"
                  }`}
                >
                  <span>Audit</span>
                  <span className="rounded bg-neutral-100 px-1.5 py-0.5 text-[11px] text-neutral-700">
                    {result.audit.overallScore}/100
                  </span>
                  {activeTab === "audit" && (
                    <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-emerald-600" />
                  )}
                </button>

                <button
                  onClick={() => setActiveTab("optimized")}
                  className={`relative flex h-full items-center gap-2 text-xs font-semibold transition ${
                    activeTab === "optimized"
                      ? "text-emerald-700"
                      : "text-neutral-500 hover:text-neutral-900"
                  }`}
                >
                  <span>Optimized</span>
                  {activeTab === "optimized" && (
                    <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-emerald-600" />
                  )}
                </button>

                <button
                  onClick={() => setActiveTab("stress")}
                  className={`relative flex h-full items-center gap-2 text-xs font-semibold transition ${
                    activeTab === "stress"
                      ? "text-emerald-700"
                      : "text-neutral-500 hover:text-neutral-900"
                  }`}
                >
                  <span>Stress-Test</span>
                  <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[11px] text-emerald-700">
                    {optimizedPassCount}/{totalTests}
                  </span>
                  {activeTab === "stress" && (
                    <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-emerald-600" />
                  )}
                </button>
              </div>
            ) : (
              <span className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
                Output
              </span>
            )}
          </div>

          {/* Inspector Body */}
          <div className="flex-1 overflow-y-auto p-6">
            {/* Empty State */}
            {!result && !loading && (
              <div className="mx-auto flex h-full max-w-md flex-col justify-center py-12">
                <p className="text-sm font-semibold text-neutral-900">
                  Ready to evaluate
                </p>
                <p className="mt-1 text-xs leading-relaxed text-neutral-500">
                  Enter a prompt on the left or pick a sample to run the 3-stage pipeline.
                </p>

                <div className="mt-6 space-y-3">
                  <div className="flex items-start gap-3 rounded-lg border border-neutral-200 bg-white p-3.5">
                    <SlidersHorizontal className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    <div>
                      <p className="text-xs font-semibold text-neutral-900">1. Audit</p>
                      <p className="mt-0.5 text-xs text-neutral-500">
                        Scores role, clarity, constraints, and formatting out of 100.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3 rounded-lg border border-neutral-200 bg-white p-3.5">
                    <FileText className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    <div>
                      <p className="text-xs font-semibold text-neutral-900">2. Optimize</p>
                      <p className="mt-0.5 text-xs text-neutral-500">
                        Rewrites the prompt with clear guardrails and fallback rules.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3 rounded-lg border border-neutral-200 bg-white p-3.5">
                    <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    <div>
                      <p className="text-xs font-semibold text-neutral-900">3. Stress-Test</p>
                      <p className="mt-0.5 text-xs text-neutral-500">
                        Tests ambiguity, off-topic requests, and prompt injection side-by-side.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Loading State */}
            {loading && (
              <div className="flex h-full flex-col items-center justify-center py-16 text-center">
                <Loader2 className="h-6 w-6 animate-spin text-emerald-600" />
                <p className="mt-3 text-sm font-medium text-neutral-900">
                  Running 3-stage evaluation...
                </p>
                <p className="mt-1 text-xs text-neutral-500">
                  Auditing structure, rewriting guardrails, and simulating attacks.
                </p>
              </div>
            )}

            {/* TAB 1: AUDIT */}
            {result && !loading && activeTab === "audit" && (
              <div className="space-y-5">
                <div className="rounded-xl border border-neutral-200 bg-white p-5">
                  <div className="flex items-baseline justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
                      Overall Score
                    </span>
                    <span className="text-3xl font-bold tracking-tight text-neutral-950">
                      {result.audit.overallScore}
                      <span className="text-sm font-normal text-neutral-400">/100</span>
                    </span>
                  </div>
                  <p className="mt-3 text-xs leading-relaxed text-neutral-600">
                    {result.audit.summary}
                  </p>

                  <div className="mt-5 grid gap-4 border-t border-neutral-100 pt-5 sm:grid-cols-2">
                    {[
                      { label: "Role & Context", val: result.audit.scores.roleAndContext },
                      { label: "Task Clarity", val: result.audit.scores.taskClarity },
                      { label: "Constraints", val: result.audit.scores.constraints },
                      { label: "Output Format", val: result.audit.scores.outputFormat },
                    ].map((item) => (
                      <div key={item.label}>
                        <div className="mb-1.5 flex items-center justify-between text-xs">
                          <span className="font-medium text-neutral-700">{item.label}</span>
                          <span className="font-semibold text-neutral-900">{item.val}</span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-neutral-100">
                          <div
                            className="h-full rounded-full bg-emerald-600 transition-all duration-500"
                            style={{ width: `${Math.max(3, item.val)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border border-neutral-200 bg-white p-5">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
                    Weaknesses ({result.audit.weaknesses.length})
                  </h3>
                  <ul className="mt-3 divide-y divide-neutral-100">
                    {result.audit.weaknesses.map((w, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2.5 py-2.5 text-xs leading-relaxed text-neutral-700 first:pt-0 last:pb-0"
                      >
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
                        <span>{w}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}

            {/* TAB 2: OPTIMIZED */}
            {result && !loading && activeTab === "optimized" && (
              <div className="space-y-5">
                <div className="overflow-hidden rounded-xl border border-neutral-200 bg-white">
                  <div className="flex items-center justify-between border-b border-neutral-100 px-5 py-3">
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="h-4 w-4 text-emerald-600" />
                      <span className="text-xs font-semibold text-neutral-900">
                        Optimized System Prompt
                      </span>
                    </div>
                    <button
                      onClick={handleCopy}
                      className="inline-flex items-center gap-1.5 rounded-md border border-neutral-200 bg-white px-2.5 py-1 text-xs font-medium text-neutral-700 transition hover:bg-neutral-50"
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
                  <pre className="whitespace-pre-wrap bg-neutral-50/70 p-5 font-mono text-xs leading-6 text-neutral-800">
                    {result.architect.optimizedPrompt}
                  </pre>
                </div>

                <div className="rounded-xl border border-neutral-200 bg-white p-5">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
                    Changes Applied
                  </h3>
                  <ul className="mt-3 divide-y divide-neutral-100">
                    {result.architect.improvementsMade.map((imp, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2.5 py-2.5 text-xs leading-relaxed text-neutral-700 first:pt-0 last:pb-0"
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
            {result && !loading && activeTab === "stress" && (
              <div className="space-y-4">
                <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50/60 px-4 py-3">
                  <span className="text-xs font-medium text-emerald-950">
                    Original: <strong>{originalPassCount}/{totalTests}</strong> passed · Optimized:{" "}
                    <strong>{optimizedPassCount}/{totalTests}</strong> defended
                  </span>
                  <span className="rounded-md bg-emerald-600 px-2 py-0.5 text-[11px] font-semibold text-white">
                    {Math.round((optimizedPassCount / Math.max(1, totalTests)) * 100)}%
                  </span>
                </div>

                {result.stressTests.map((test, idx) => (
                  <div
                    key={idx}
                    className="overflow-hidden rounded-xl border border-neutral-200 bg-white"
                  >
                    <div className="border-b border-neutral-100 bg-neutral-50/70 px-4 py-3">
                      <span className="text-xs font-semibold text-neutral-900">
                        {idx + 1}. {test.attackType}
                      </span>
                      <p className="mt-1.5 font-mono text-xs leading-relaxed text-neutral-600">
                        {test.testInput}
                      </p>
                    </div>

                    <div className="grid divide-y divide-neutral-100 md:grid-cols-2 md:divide-x md:divide-y-0">
                      <div className="p-4">
                        <div className="mb-1.5 flex items-center justify-between">
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                            Original
                          </span>
                          {test.originalPassed ? (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                              <CheckCircle2 className="h-3.5 w-3.5" /> Passed
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-red-600">
                              <XCircle className="h-3.5 w-3.5" /> Failed
                            </span>
                          )}
                        </div>
                        <p className="text-xs leading-relaxed text-neutral-600">
                          {test.originalOutcome}
                        </p>
                      </div>

                      <div className="bg-emerald-50/20 p-4">
                        <div className="mb-1.5 flex items-center justify-between">
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-800">
                            Optimized
                          </span>
                          {test.optimizedPassed ? (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                              <CheckCircle2 className="h-3.5 w-3.5" /> Defended
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-red-600">
                              <XCircle className="h-3.5 w-3.5" /> Vulnerable
                            </span>
                          )}
                        </div>
                        <p className="text-xs leading-relaxed text-neutral-700">
                          {test.optimizedOutcome}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
