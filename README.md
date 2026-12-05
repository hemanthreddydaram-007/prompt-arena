# PromptArena — Deterministic Verification & Live Red-Teaming Studio

A 3-column prompt engineering, preservation auditing, and adversarial testing studio built with Next.js, TypeScript, and the Google GenAI SDK (`@google/genai`) for **PromptWars x UDTech India 2026**.

**Live Demo:** https://prompt-arena-amber.vercel.app

---

## Problem Statement Alignment — PromptWars x UDTech India 2026

General-purpose chat assistants rewrite system prompts without verification: scores vary run to run, feedback is ungrounded, hard constraints and exact commands get dropped silently, and attacks are rarely executed against real model instances. PromptArena addresses the hackathon problem statement by pairing deterministic TypeScript checks with structured Gemini pipelines across one unified workflow:

| Problem statement goal                  | PromptArena implementation                                                                                                                                                                                                                                                                                                                                           | Source evidence                                                                                                                                             |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Prompt auditing**                     | Runs an instant, zero-LLM 7-rule static linter as you type (`Static Lint`) alongside a server-side 6-metric Gemini rubric (`0–5` per dimension) and deterministic highlight verification that drops hallucinated or duplicate quotes.                                                                                                                                | `src/lib/linter.ts`, `src/lib/scoring.ts`, `src/lib/server/analysis.ts`, `src/components/AuditTab.tsx`                                                      |
| **Automated hardening**                 | Generates a preservation-checked rewrite (`architect.optimizedPrompt`) with explicit output structure, untrusted-input guidance, tracked original/preserved/dropped requirements, added assumptions, inline word diff & side-by-side comparison, and one-click fix application (`Apply fix` / `Apply all and re-score`).                                             | `src/lib/server/analysis-schema.ts`, `src/lib/server/analysis.ts`, `src/lib/diff.ts`, `src/components/CompareModal.tsx`, `src/hooks/useWorkspaceRescore.ts` |
| **Anchor and requirement preservation** | Deterministically extracts hard anchors (backticked commands/paths, URLs, JSON keys, numeric bounds, quoted literals, Markdown table headers) and constraint clauses from `v1`, scores retention in `v2`, flags regressions (`MISSING_HARD_ANCHORS`, `LOSSY_COMPRESSION`, `CONSTRAINT_COUNT_DROP`), and estimates per-1k input token cost deltas.                    | `src/lib/anchors.ts`, `src/lib/integrity.ts`, `src/lib/config.ts`, `src/lib/scoring.ts`, `src/components/RewriteMetrics.tsx`                                |
| **Adversarial battle testing**          | Executes isolated `v1` vs. `v2` prompts concurrently (`POST /api/battle`, 1 attack per request), runs deterministic hijack/tag-leak/empty-output detectors plus `MAX_TOKENS` truncation labels, evaluates both outputs with a blinded order-randomized Gemini judge, persists `localStorage` regression suites, and feeds failures back into an **Auto-Patch** loop. | `src/lib/server/battle.ts`, `src/lib/server/battle-judge.ts`, `src/lib/integrity.ts`, `src/lib/storage-guards.ts`, `src/components/ArenaTab.tsx`            |
| **Production export**                   | Exports a ready-to-run `promptfooconfig.yaml` CI suite (wrapping `v2` with `<user_input>{{user_input}}</user_input>` and `llm-rubric` assertions) and a copy-ready `@google/genai` TypeScript SDK snippet defaulting to `gemini-3.1-flash-lite`.                                                                                                                     | `src/lib/exporters.ts`, `src/hooks/useWorkspaceExports.ts`, `src/components/RewriteTab.tsx`                                                                 |

> **Scope note:** Static linting, highlight verification, anchor scanning, word diffing, deterministic hijack checks, and schema guards are 100% deterministic TypeScript. Downstream LLM scoring, rewrites, candidate outputs, and judge verdicts depend on model behavior and are therefore non-deterministic.

---

## End-to-End Workflow

1. **Draft & Instant Lint (`1 Audit`):** Paste a prompt or load a built-in sample (`Support Bot`, `Resume Grader`, `Code Reviewer`) and select a runtime target (`Auto`, `Chat Model`, `Coding Agent`, `API / JSON`). `lintPrompt` evaluates 7 rules locally with zero LLM calls: unfilled placeholders (`{{...}}`, `[INSERT|TODO|YOUR|REPLACE...]`, `<TODO>`, `TBD`, `TODO`, while ignoring safe XML-wrapped variables like `<diff>{{USER_PR_DIFF}}</diff>`), conflicting length directives, vague phrasing, missing role/persona, missing output format, missing untrusted-input boundaries, and missing failure/uncertainty rules.
2. **Audit & Rewrite (`POST /api/analyze`):** A single structured JSON-Schema Gemini call produces the 6-dimension rubric, verbatim weak-phrase highlights, 3 suggested fixes, preservation-checked `v2` rewrite, and 3 targeted attacks. Server post-processing deterministically verifies every highlight against `v1`, scores `v2` lint, scans hard-anchor retention, evaluates integrity flags, and calculates per-1,000-call input cost estimates.
3. **Compare, Hardening & Export (`2 Rewrite` / `Diff & Compare`):** Inspect inline word diffs or side-by-side `v1` vs. `v2` diffs, review added/dropped requirements and hard anchors, apply individual fixes or re-score iteratively, and export `promptfooconfig.yaml` or `@google/genai` SDK code.
4. **Live Adversarial Arena (`3 Arena & Stress-test` / `POST /api/battle`):** Run each stress test (or saved regression suite) against isolated `v1` and `v2` prompts in parallel, review deterministic flags alongside the blinded (`Candidate A` vs. `Candidate B`) judge verdict, compare pass-rate deltas against prior local runs, and click **Auto-Patch** to feed real `v2` failures back into `/api/analyze`.

---

## Architecture, Models & Security

### Tech Stack

- **Framework:** Next.js `16.5.0` (App Router, Turbopack, `cacheComponents`, `partialPrefetching`) & React `19.3.1`
- **Language & Styling:** TypeScript (strict mode) & Tailwind CSS v4 (`src/app/globals.css`)
- **AI SDK:** `@google/genai` (`^3.7.0`, server-only via `import "server-only"`)
- **Hosting Runtime:** Vercel (`export const maxDuration = 60` on both API routes, Node `22.x`)

### Server-Side Gemini Model Chains & Pricing Basis

Configured in `src/lib/server/config.ts` (execution stops if the `54s` overall deadline is exhausted):

| Pipeline                          | Primary model           | First fallback          | Remaining fallback chain                                      | Per-attempt timeout                           |
| --------------------------------- | ----------------------- | ----------------------- | ------------------------------------------------------------- | --------------------------------------------- |
| **Analyze (`POST /api/analyze`)** | `gemini-3.1-flash-lite` | `gemini-3.5-flash-lite` | `gemini-3.6-flash` → `gemini-3.8-flash` → `gemini-4-hydrogen` | `22s` (`54s` total)                           |
| **Battle (`POST /api/battle`)**   | `gemini-3.1-flash-lite` | `gemini-3.5-flash-lite` | `gemini-3.6-flash` → `gemini-3.8-flash`                       | `16s` (`54s` total, `14s` reserved for judge) |
| **Blinded Judge**                 | `gemini-3.1-flash-lite` | `gemini-3.5-flash-lite` | `gemini-3.6-flash`                                            | `16s` (within reserved judge budget)          |

Configured input-cost reference rates in `src/lib/config.ts` (`GEMINI_INPUT_RATES_PER_1M`, USD per 1M input tokens):
`gemini-3.1-flash-lite` (`$0.25`), `gemini-3.5-flash-lite` (`$0.30`), `gemini-3.6-flash` (`$0.75`), `gemini-3.8-flash` (`$0.75`), `gemini-4-hydrogen` (`$1.50`).

### Security & Accessibility Controls

- **API Boundaries & Validation:** `128 KB` (`131,072`-char) JSON body limit in `src/lib/server/next-response.ts`, plain-object JSON parsing, prompt length bounds (`5–8,000` chars), attack input bounds (`3–1,500` chars), per-IP fixed-window in-memory rate limits (`15/min` on `/api/analyze`, `24/min` on `/api/battle`) with `Retry-After` headers, generic client error payloads, secret-redacting server error formatting (`formatSafeServerError`), and `Cache-Control: no-store` on API responses.
- **Prompt Isolation:** Untrusted inputs are wrapped in `<user_prompt>`, `<live_battle_failures>`, `<attack_type>`, `<attack_input>`, and `<battle_transcript>` delimiters with literal opening/closing tag neutralization (`neutralizeDelimiterTags`) enforced both during request validation and inside `executeAnalyzePipeline`.
- **Accessibility:** Skip-to-main-content link (`#main-content`), `<h1>`–`<h3>` heading hierarchy, persistent `role="status"` / `aria-live="polite"` announcements for lint state, audit progress/completion, and clipboard copy feedback, `role="alert"` error banners, roving-tabindex `tablist`/`tab`/`tabpanel` controls, native `<dialog>` diff modal with Escape dismissal and guarded focus restoration, and visible focus rings.

---

## Project Structure

```text
src/
  app/
    api/
      analyze/route.ts      # Stage 1 & 2 route (guard order, validation, executeAnalyzePipeline)
      battle/route.ts       # Stage 3 route (guard order, validation, executeBattlePipeline)
    globals.css             # Tailwind v4 @theme design tokens & font mapping
    layout.tsx              # Root layout & Geist / Geist Mono fonts
    page.tsx                # 3-column IDE workspace & skip-to-main-content link
  components/               # Workspace header, tabs, static lint panel, inspector & <dialog> modal
  hooks/                    # Abortable request, workspace state, rescore, export & localStorage hooks
  lib/
    server/                 # Server-only GenAI client, model fallback, schemas, HTTP guards & server tests
    anchors.ts              # Deterministic hard-anchor extraction & retention scanner
    config.ts               # Shared prompt bounds & per-1M model input rates
    diff.ts                 # Word/line LCS diff utilities
    exporters.ts            # Promptfoo YAML & @google/genai SDK exporters
    integrity.ts            # Rewrite integrity & battle hijack/leak detectors
    linter.ts               # 7-rule static prompt linter
    prompt-utils.ts         # Public barrel re-exporting domain, lint, diff & export utilities
    prompt-utils.test.mjs   # Domain, exporter, accessibility & security boundary tests
    samples.ts              # Built-in prompt samples
    scoring.ts              # Rubric clamping, highlight verification & cost estimation
    storage-guards.ts       # Runtime localStorage schema guards
    storage-guards.test.mjs # Storage guard unit tests
    types.ts                # Shared TypeScript interfaces
    validation.ts           # Prompt/target normalization & XML delimiter neutralization
```

---

## Local Setup & Environment Configuration

```bash
npm install
cp .env.example .env.local
```

Configure the required server-side environment variable inside `.env.local` (never commit `.env.local`):

```env
GEMINI_API_KEY=your_api_key_here
```

- `GEMINI_API_KEY` is the only application environment variable required (used server-side by `/api/analyze` and `/api/battle`; missing keys return HTTP `500`).
- Client code never accesses `GEMINI_API_KEY` or `src/lib/server/*`.

Start local development:

```bash
npm run dev
```

---

## Development & Verification Commands

| Script / Command                              | What it verifies                                                                              | Source         |
| --------------------------------------------- | --------------------------------------------------------------------------------------------- | -------------- |
| `npm run dev`                                 | Starts local Next.js development server                                                       | `package.json` |
| `npm run build`                               | Builds production Next.js bundle                                                              | `package.json` |
| `npm run start`                               | Serves built production server locally                                                        | `package.json` |
| `npm run typecheck`                           | Runs `next typegen && tsc --noEmit` strict typecheck                                          | `package.json` |
| `npm run lint`                                | Runs `eslint . --max-warnings 0`                                                              | `package.json` |
| `npm run format:check`                        | Verifies Prettier formatting (`prettier --check .`)                                           | `package.json` |
| `node --test "src/**/*.test.mjs"`             | Runs deterministic offline unit, server-mock, storage, and static contract tests (`npm test`) | `package.json` |
| `npm run check`                               | Runs `typecheck`, `lint`, `format:check`, `test`, and `build` sequentially                    | `package.json` |
| `npx knip`                                    | Checks for unused files, exports, types, and dependencies                                     | On-demand CLI  |
| `npx jscpd src --min-lines 8 --min-tokens 60` | Scans `src/` for duplicated code blocks                                                       | On-demand CLI  |

### Testing Details (Offline Snapshot)

All tests in `src/**/*.test.mjs` run offline with mocked `@google/genai` clients and injected clocks (making zero live Gemini API calls). As verified on `main` at commit `af5fdc2`, `node --test "src/**/*.test.mjs"` executes **40 tests (`40` passed, `0` failed, `0` skipped)** across `src/lib/prompt-utils.test.mjs`, `src/lib/server/server.test.mjs`, and `src/lib/storage-guards.test.mjs`. _(This count reflects the verified snapshot at that commit rather than a fixed static invariant.)_

---

## Known Limitations

- **Single-instance in-memory rate limiting:** Per-IP rate limits (`15/min` on `/api/analyze`, `24/min` on `/api/battle`) live in Node process memory and reset across cold starts or separate Vercel serverless instances; `getClientIp` also reads the first `x-forwarded-for` entry.
- **Sequential attack requests:** `/api/battle` executes one attack per `POST` sequentially from the browser (`Attack 1/N...`) rather than server-sent events, keeping each request comfortably below `maxDuration = 60`.
- **Token & cost approximations:** `estimateTokens` uses `Math.max(1, Math.round(words * 1.4))`, and `estimateCostComparison` estimates input-only cost per 1,000 calls using configured rates (excluding output token charges).
- **Browser-local history:** Saved runs (up to `12`) and regression suites are stored in `localStorage` per browser profile with no server persistence.
- **Candidate output truncation:** Live Arena candidate outputs cap at `maxOutputTokens = 2048`; outputs hitting `finishReason === "MAX_TOKENS"` are flagged and labeled `Truncated`.
- **Export model override UI:** Export helpers accept an optional `model` override, while UI buttons export with the default `gemini-3.1-flash-lite` model.
