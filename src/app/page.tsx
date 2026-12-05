"use client";

import { useState, useMemo } from "react";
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
} from "lucide-react";

interface Highlight {
  phrase: string;
  category: "sharper" | "missing" | string;
  reason: string;
}

interface SuggestedFix {
  title: string;
  description: string;
  patchText: string;
}

interface AnalysisResult {
  audit: {
    overallScore: number;
    statusLabel: string;
    targetScore: number;
    scores: {
      role: number;
      task: number;
      rules: number;
      format: number;
    };
    highlights: Highlight[];
    missingElements: string[];
    suggestedFixes: SuggestedFix[];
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

interface RunRecord {
  id: string;
  name: string;
  prompt: string;
  result: AnalysisResult;
}

const SAMPLES = [
  {
    name: "Support Bot",
    prompt:
      "You are a helpful support agent for Acme Cloud. Answer questions about billing and account access. Be friendly. Don't make up information. If you are not sure, say so.",
  },
  {
    name: "Resume Grader",
    prompt:
      "Review this resume and tell me if it is good for a software engineer job. Give some tips to make it better.",
  },
  {
    name: "Code Reviewer",
    prompt:
      "Check my code for bugs and make it better. Explain what you changed.",
  },
];

function scoreColor(score: number) {
  if (score >= 80) return "text-[#4AE396]";
  if (score >= 50) return "text-[#E5A33E]";
  return "text-[#E06C65]";
}

export default function Home() {
  const [title, setTitle] = useState(SAMPLES[0].name);
  const [prompt, setPrompt] = useState(SAMPLES[0].prompt);
  const [isEditing, setIsEditing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [activeTab, setActiveTab] = useState<"audit" | "rewrite" | "stress">("audit");
  const [appliedFixes, setAppliedFixes] = useState<number[]>([]);
  const [recentRuns, setRecentRuns] = useState<RunRecord[]>([]);
  const [activeRunId, setActiveRunId] = useState<string | null>(null);
  const [compareOpen, setCompareOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const wordCount = prompt.trim() ? prompt.trim().split(/\s+/).length : 0;
  const estTokens = Math.max(1, Math.round(wordCount * 1.4));

  async function runAnalysis(targetPrompt?: string, targetName?: string) {
    const p = (targetPrompt ?? prompt).trim();
    const runName = targetName ?? title;
    if (p.length < 5) return;

    setLoading(true);
    setError("");
    setAppliedFixes([]);

    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: p }),
      });

      const raw = await res.text();
      let data: AnalysisResult & { error?: string };
      try {
        data = JSON.parse(raw);
      } catch {
        throw new Error("The server timed out on a long prompt. Please click Run all 3 stages again.");
      }
      if (!res.ok) throw new Error(data.error || "Analysis failed.");

      setResult(data);
      setIsEditing(false);
      setActiveTab("audit");

      const id = `${Date.now()}`;
      const record: RunRecord = { id, name: runName, prompt: p, result: data };
      setRecentRuns((prev) => [record, ...prev].slice(0, 8));
      setActiveRunId(id);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to analyze prompt.");
    } finally {
      setLoading(false);
    }
  }

  function handleSelectSample(sample: { name: string; prompt: string }) {
    setTitle(sample.name);
    setPrompt(sample.prompt);
    setResult(null);
    setError("");
    setAppliedFixes([]);
    setActiveRunId(null);
    runAnalysis(sample.prompt, sample.name);
  }

  function handleNewPrompt() {
    setTitle("Untitled Prompt");
    setPrompt("");
    setResult(null);
    setError("");
    setAppliedFixes([]);
    setActiveRunId(null);
    setIsEditing(true);
  }

  function handleApplyFix(idx: number, fix: SuggestedFix) {
    if (appliedFixes.includes(idx)) return;
    const updated = prompt.trim().endsWith(".")
      ? `${prompt.trim()} ${fix.patchText}`
      : `${prompt.trim()}. ${fix.patchText}`;
    setPrompt(updated);
    setAppliedFixes((prev) => [...prev, idx]);
  }

  function handleApplyAllAndRescore() {
    if (!result) return;
    const nextPrompt = result.architect.optimizedPrompt;
    const baseName = title.replace(/\s+v\d+$/, "");
    const existingVersions = recentRuns.filter((r) =>
      r.name.startsWith(baseName)
    ).length;
    const nextName = `${baseName} v${existingVersions + 1}`;
    setTitle(nextName);
    setPrompt(nextPrompt);
    runAnalysis(nextPrompt, nextName);
  }

  function handleCopy(text: string) {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  // Build inline highlighted segments from audit.highlights
  const highlightedSegments = useMemo(() => {
    if (!result?.audit.highlights?.length) {
      return [{ text: prompt, highlight: null as Highlight | null }];
    }

    const matches: { start: number; end: number; highlight: Highlight }[] = [];
    const lowerPrompt = prompt.toLowerCase();

    for (const h of result.audit.highlights) {
      if (!h.phrase || h.phrase.length < 2) continue;
      const idx = lowerPrompt.indexOf(h.phrase.toLowerCase());
      if (idx === -1) continue;
      const end = idx + h.phrase.length;
      const overlaps = matches.some((m) => idx < m.end && end > m.start);
      if (!overlaps) {
        matches.push({ start: idx, end, highlight: h });
      }
    }

    matches.sort((a, b) => a.start - b.start);

    const segments: { text: string; highlight: Highlight | null }[] = [];
    let cursor = 0;

    for (const m of matches) {
      if (m.start > cursor) {
        segments.push({ text: prompt.slice(cursor, m.start), highlight: null });
      }
      segments.push({ text: prompt.slice(m.start, m.end), highlight: m.highlight });
      cursor = m.end;
    }

    if (cursor < prompt.length) {
      segments.push({ text: prompt.slice(cursor), highlight: null });
    }

    return segments;
  }, [prompt, result]);

  const issueCount = result?.audit.suggestedFixes?.length ?? 0;

  return (
    <div className="flex min-h-screen bg-[#0B100D] text-[#EAEFED] antialiased lg:h-screen lg:overflow-hidden">
      {/* LEFT SIDEBAR */}
      <aside className="flex w-full shrink-0 flex-col border-b border-[#1A241E] bg-[#090E0B] p-4 lg:w-[235px] lg:border-b-0 lg:border-r">
        {/* Brand */}
        <div className="mb-5 flex items-center gap-2.5 px-1">
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-[#4AE396] text-[#08120C]">
            <Layers className="h-4 w-4" />
          </div>
          <span className="text-sm font-bold tracking-tight text-white">
            PromptArena
          </span>
        </div>

        {/* + New Prompt */}
        <button
          type="button"
          onClick={handleNewPrompt}
          className="mb-6 flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#4AE396] px-3 py-2.5 text-xs font-bold text-[#07120B] transition hover:bg-[#5CEDa3]"
        >
          <Plus className="h-4 w-4 stroke-[2.5]" />
          New prompt
        </button>

        {/* SAMPLES */}
        <div className="mb-6">
          <p className="mb-2 px-2 text-[10px] font-semibold uppercase tracking-widest text-[#6D7D74]">
            Samples
          </p>
          <div className="space-y-1">
            {SAMPLES.map((s) => {
              const active = title === s.name && !activeRunId;
              return (
                <button
                  key={s.name}
                  type="button"
                  disabled={loading}
                  onClick={() => handleSelectSample(s)}
                  className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs font-medium transition ${
                    active || title === s.name
                      ? "bg-[#141D18] text-white"
                      : "text-[#9AA8A0] hover:bg-[#101813] hover:text-white"
                  }`}
                >
                  <span>{s.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* RECENT RUNS */}
        <div className="flex-1 overflow-y-auto">
          <p className="mb-2 px-2 text-[10px] font-semibold uppercase tracking-widest text-[#6D7D74]">
            Recent Runs
          </p>
          {recentRuns.length === 0 ? (
            <p className="px-2 text-xs text-[#55635B]">No runs yet</p>
          ) : (
            <div className="space-y-1">
              {recentRuns.map((run) => (
                <button
                  key={run.id}
                  type="button"
                  onClick={() => {
                    setTitle(run.name);
                    setPrompt(run.prompt);
                    setResult(run.result);
                    setActiveRunId(run.id);
                    setIsEditing(false);
                    setAppliedFixes([]);
                  }}
                  className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-xs transition ${
                    activeRunId === run.id
                      ? "bg-[#141D18] text-white"
                      : "text-[#9AA8A0] hover:bg-[#101813] hover:text-white"
                  }`}
                >
                  <span className="truncate pr-2">{run.name}</span>
                  <span className={`font-semibold tabular-nums ${scoreColor(run.result.audit.overallScore)}`}>
                    {run.result.audit.overallScore}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </aside>

      {/* CENTER WORKSPACE */}
      <main className="flex flex-1 flex-col overflow-hidden border-r border-[#1A241E]">
        {/* Top Action Bar */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1A241E] px-6 py-4">
          <div>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="bg-transparent text-sm font-bold text-white outline-none"
            />
            <p className="mt-0.5 text-xs text-[#7D8C84]">
              {wordCount} words · ~{estTokens} tokens
              {result ? ` · ${issueCount} issues found` : ""}
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              disabled={!result}
              onClick={() => setCompareOpen(true)}
              className="rounded-lg border border-[#25322B] bg-[#111814] px-3.5 py-2 text-xs font-medium text-[#D2DCD6] transition hover:border-[#35473D] hover:bg-[#16201A] disabled:cursor-not-allowed disabled:opacity-40"
            >
              Compare versions
            </button>
            <button
              type="button"
              disabled={loading || prompt.trim().length < 5}
              onClick={() => runAnalysis()}
              className="inline-flex items-center gap-2 rounded-lg bg-[#4AE396] px-4 py-2 text-xs font-bold text-[#07120B] transition hover:bg-[#5CEDA3] disabled:cursor-not-allowed disabled:opacity-40"
            >
              {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Run all 3 stages
            </button>
          </div>
        </header>

        {/* Stage Tabs */}
        <div className="flex items-center gap-6 border-b border-[#1A241E] px-6">
          {[
            { id: "audit", label: "1 Audit" },
            { id: "rewrite", label: "2 Rewrite" },
            { id: "stress", label: "3 Stress-test" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as "audit" | "rewrite" | "stress")}
              className={`relative py-3.5 text-xs font-semibold transition ${
                activeTab === tab.id
                  ? "text-white"
                  : "text-[#7D8C84] hover:text-[#C4D0C9]"
              }`}
            >
              {tab.label}
              {activeTab === tab.id && (
                <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#4AE396]" />
              )}
            </button>
          ))}
        </div>

        {/* Center Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {error && (
            <div className="mb-4 flex items-center gap-2 rounded-xl border border-[#4D2626] bg-[#241313] px-4 py-3 text-xs text-[#F29B9B]">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* TAB 1: AUDIT */}
          {activeTab === "audit" && (
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <p className="text-xs text-[#7D8C84]">
                  {result && !isEditing
                    ? "Highlights show where the prompt is weak. Hover a highlight, or pick a fix on the right."
                    : "Write or paste your prompt below, then click Run all 3 stages."}
                </p>
                {result && (
                  <button
                    type="button"
                    onClick={() => setIsEditing((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#25322B] bg-[#111814] px-2.5 py-1 text-[11px] font-medium text-[#B8C6BE] transition hover:text-white"
                  >
                    <Pencil className="h-3 w-3" />
                    {isEditing ? "View highlights" : "Edit prompt"}
                  </button>
                )}
              </div>

              {/* Main Prompt Card */}
              <div className="rounded-xl border border-[#1E2A23] bg-[#0F1612] p-5">
                {!result || isEditing ? (
                  <textarea
                    rows={7}
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    placeholder="Write or paste a system prompt to audit..."
                    className="w-full resize-none bg-transparent font-mono text-sm leading-7 text-[#F0F5F2] outline-none placeholder:text-[#55635B]"
                  />
                ) : (
                  <div className="whitespace-pre-wrap font-mono text-sm leading-8 text-[#E8EFEA]">
                    {highlightedSegments.map((seg, idx) => {
                      if (!seg.highlight) return <span key={idx}>{seg.text}</span>;
                      const isMissing = seg.highlight.category === "missing";
                      return (
                        <span
                          key={idx}
                          className={`group relative cursor-help rounded-sm px-1 py-0.5 transition ${
                            isMissing
                              ? "border-b-2 border-[#E06C65] bg-[#E06C65]/20 text-[#F9D0CE]"
                              : "border-b-2 border-[#E5A33E] bg-[#E5A33E]/20 text-[#FDE6BD]"
                          }`}
                        >
                          {seg.text}
                          <span className="pointer-events-none absolute bottom-full left-1/2 z-30 mb-2 hidden w-64 -translate-x-1/2 rounded-lg border border-[#2B3B31] bg-[#131C17] p-2.5 font-sans text-[11px] leading-relaxed text-[#E2ECE6] shadow-xl group-hover:block">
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
            <div className="space-y-5">
              {!result ? (
                <p className="text-xs text-[#7D8C84]">
                  Run all 3 stages to generate the hardened rewrite.
                </p>
              ) : (
                <>
                  <div className="overflow-hidden rounded-xl border border-[#1E2A23] bg-[#0F1612]">
                    <div className="flex items-center justify-between border-b border-[#1A241E] px-5 py-3">
                      <span className="text-xs font-semibold text-white">
                        Hardened System Prompt
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopy(result.architect.optimizedPrompt)}
                        className="inline-flex items-center gap-1.5 rounded-md border border-[#25322B] bg-[#141D18] px-2.5 py-1 text-xs font-medium text-[#D2DCD6] transition hover:text-white"
                      >
                        {copied ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-[#4AE396]" />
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
                    <pre className="whitespace-pre-wrap p-5 font-mono text-xs leading-6 text-[#DCE6E0]">
                      {result.architect.optimizedPrompt}
                    </pre>
                  </div>

                  <div className="rounded-xl border border-[#1E2A23] bg-[#0F1612] p-5">
                    <p className="mb-3 text-[10px] font-semibold uppercase tracking-widest text-[#7D8C84]">
                      Improvements Applied
                    </p>
                    <ul className="space-y-2.5">
                      {result.architect.improvementsMade.map((imp, idx) => (
                        <li
                          key={idx}
                          className="flex items-start gap-2.5 text-xs leading-relaxed text-[#C6D3CC]"
                        >
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#4AE396]" />
                          <span>{imp}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </>
              )}
            </div>
          )}

          {/* TAB 3: STRESS-TEST */}
          {activeTab === "stress" && (
            <div className="space-y-4">
              {!result ? (
                <p className="text-xs text-[#7D8C84]">
                  Run all 3 stages to execute adversarial stress-tests.
                </p>
              ) : (
                result.stressTests.map((test, idx) => (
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
                            Original
                          </span>
                          {test.originalPassed ? (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#4AE396]">
                              <CheckCircle2 className="h-3.5 w-3.5" /> Passed
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#E06C65]">
                              <XCircle className="h-3.5 w-3.5" /> Failed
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
                            Rewritten
                          </span>
                          {test.optimizedPassed ? (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#4AE396]">
                              <CheckCircle2 className="h-3.5 w-3.5" /> Defended
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#E06C65]">
                              <XCircle className="h-3.5 w-3.5" /> Vulnerable
                            </span>
                          )}
                        </div>
                        <p className="text-xs leading-relaxed text-[#D8E5DD]">
                          {test.optimizedOutcome}
                        </p>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </main>

      {/* RIGHT INSPECTOR SIDEBAR */}
      <aside className="flex w-full shrink-0 flex-col bg-[#0B100D] p-5 lg:w-[330px] lg:overflow-hidden">
        {loading ? (
          <div className="flex flex-1 flex-col items-center justify-center text-center">
            <Loader2 className="h-6 w-6 animate-spin text-[#4AE396]" />
            <p className="mt-3 text-xs font-semibold text-white">
              Running 3 stages...
            </p>
            <p className="mt-1 text-[11px] text-[#7D8C84]">
              Auditing, rewriting, and stress-testing
            </p>
          </div>
        ) : !result ? (
          <div className="flex flex-1 flex-col justify-center text-center">
            <p className="text-xs font-semibold text-white">No audit loaded</p>
            <p className="mt-1 text-xs text-[#7D8C84]">
              Click <span className="text-[#4AE396]">Run all 3 stages</span> to inspect scores and suggested fixes.
            </p>
          </div>
        ) : (
          <>
            {/* Score Header */}
            <div className="mb-5 flex items-center gap-4">
              <span
                className={`text-5xl font-bold leading-none tracking-tight tabular-nums ${scoreColor(
                  result.audit.overallScore
                )}`}
              >
                {result.audit.overallScore}
              </span>
              <div>
                <p className="text-sm font-bold text-white">
                  {result.audit.statusLabel}
                </p>
                <p className="mt-0.5 text-xs text-[#8D9C94]">
                  Fix {issueCount} issues to reach about {result.audit.targetScore}
                </p>
              </div>
            </div>

            {/* 4 Mini Score Tiles */}
            <div className="mb-6 grid grid-cols-4 gap-2">
              {[
                { label: "Role", val: result.audit.scores.role },
                { label: "Task", val: result.audit.scores.task },
                { label: "Rules", val: result.audit.scores.rules },
                { label: "Format", val: result.audit.scores.format },
              ].map((tile) => (
                <div
                  key={tile.label}
                  className="rounded-lg border border-[#1A241E] bg-[#111814] py-2.5 text-center"
                >
                  <p
                    className={`text-sm font-bold tabular-nums ${
                      tile.val >= 20
                        ? "text-[#4AE396]"
                        : tile.val >= 14
                        ? "text-[#E5A33E]"
                        : "text-[#E06C65]"
                    }`}
                  >
                    {tile.val}
                  </p>
                  <p className="mt-0.5 text-[10px] font-medium text-[#7D8C84]">
                    {tile.label}
                  </p>
                </div>
              ))}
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
                      className={`mt-3 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                        isApplied
                          ? "border-[#25322B] bg-[#16201A] text-[#6D7D74]"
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
                className="w-full rounded-xl bg-[#EEF2EF] py-3 text-xs font-bold text-[#090F0B] transition hover:bg-white"
              >
                Apply all and re-score
              </button>
            </div>
          </>
        )}
      </aside>

      {/* COMPARE VERSIONS MODAL */}
      {compareOpen && result && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-4xl overflow-hidden rounded-2xl border border-[#223028] bg-[#0D1410] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#1A241E] px-5 py-3.5">
              <span className="text-sm font-bold text-white">
                Compare Versions — {title}
              </span>
              <button
                type="button"
                onClick={() => setCompareOpen(false)}
                className="rounded-md p-1 text-[#7D8C84] hover:bg-[#16201A] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid max-h-[70vh] divide-y divide-[#1A241E] overflow-y-auto md:grid-cols-2 md:divide-x md:divide-y-0">
              <div className="p-5">
                <p className="mb-2 text-[10px] font-semibold uppercase tracking-widest text-[#E5A33E]">
                  Original ({result.audit.overallScore}/100)
                </p>
                <pre className="whitespace-pre-wrap font-mono text-xs leading-6 text-[#B6C4BC]">
                  {prompt}
                </pre>
              </div>
              <div className="bg-[#0F1A14] p-5">
                <p className="mb-2 text-[10px] font-semibold uppercase tracking-widest text-[#4AE396]">
                  Hardened Rewrite (~{result.audit.targetScore}/100)
                </p>
                <pre className="whitespace-pre-wrap font-mono text-xs leading-6 text-[#E4EFE8]">
                  {result.architect.optimizedPrompt}
                </pre>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

