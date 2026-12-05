# PromptArena — Deterministic Verification & Live Red-Teaming Studio

Built for **PromptWars x UDTech India 2026**.

## The Problem

General-purpose chat assistants rewrite prompts blind: they score inconsistently, hallucinate critiques, compress away hard constraints, forget past tests, and never execute attacks for real.

**PromptArena** pairs deterministic software verification with the **Google GenAI SDK (`@google/genai`)** inside a 3-column dark IDE workspace:

1. **Instant Static Linter (7 Checks, Zero LLM):** Pure TypeScript catches (1) unfilled `{{placeholders}}` / `TODO` / `TBD` (ignoring valid XML-wrapped variables such as `<diff>{{USER_PR_DIFF}}</diff>`), (2) conflicting length directives, (3) vague phrasing, (4) missing explicit role/persona, (5) missing output contracts, (6) unprotected untrusted-input boundaries, and (7) missing failure/uncertainty rules as you type—reporting a reproducible **Code Lint** score alongside the 6-metric **LLM Rubric** (0–5 per dimension).
2. **Server-Side Evidence Verification:** `/api/analyze` verifies every LLM highlight exists verbatim (case-insensitive) in the source prompt, stripping hallucinated or duplicate findings (`verifiedCount` / `droppedCount`) before they reach the UI.
3. **Preservation-First Rewrite, Hard-Anchor Scanner & Cost Meter:** Extracts commands, URLs, JSON keys, numeric bounds, table columns, and `must`/`never` constraints from `v1`, deterministically verifies retention in `v2`, computes inline red/green **Word Diffs**, and estimates input token cost per 1,000 calls.
4. **Live Adversarial Arena (`/api/battle`) + Persistent Regression Suite:** Progressively streams 1 attack per request against isolated `v1` vs. `v2` model instances, detects prompt-injection hijacks deterministically alongside a blinded, order-randomized (`Candidate A` vs. `Candidate B`) Gemini judge (`gemini-3.1-flash-lite` primary, `gemini-3.5-flash-lite` first fallback, `gemini-3.6-flash` final fallback), labels `MAX_TOKENS` truncations explicitly, persists saved attack suites & pass-rate deltas (`localStorage`), and feeds real `v2` failures back into an **Auto-Patch** loop.
5. **Production PromptOps Export:** One-click downloadable **`promptfooconfig.yaml`** CI suite and copy-ready **`@google/genai`** SDK code.

## Tech Stack

- **Framework:** Next.js 16 (App Router) & React 19
- **Language:** TypeScript
- **Styling:** Tailwind CSS v4
- **AI SDK:** `@google/genai` (Primary `gemini-3.1-flash-lite`, first fallback `gemini-3.5-flash-lite`; remaining fallbacks: `gemini-3.6-flash`, `gemini-3.8-flash`, and `gemini-4-hydrogen` on `/api/analyze`, `gemini-3.6-flash` and `gemini-3.8-flash` on `/api/battle`, `gemini-3.6-flash` on judge)
- **Hosting:** Vercel (`maxDuration = 60`)

## 3-Stage Architecture & Security

- **Stage 1 & 2 (`POST /api/analyze`):** Single structured JSON-Schema call (`maxDuration = 60`, 54s overall deadline with shrinking per-attempt timeouts up to 22s) producing the 6-metric rubric audit, preservation-first rewrite, and 3 targeted stress tests, followed by deterministic server-side highlight verification, static linting, hard-anchor retention scanning, and cost calculation.
- **Stage 3 (`POST /api/battle`):** Executes isolated `v1` vs. `v2` runs in parallel via `Promise.all` (16s per-call cap within a 54s overall deadline), runs deterministic hijack/leak detection, and evaluates both outputs via a blinded, order-randomized judge.
- **Security:** Plain-object JSON validation, strict input bounds (5–8,000 chars), XML delimiter wrapping (`<user_prompt>`, `<live_battle_failures>`, `<battle_transcript>`, `<attack_type>`, `<attack_input>`) with literal closing/opening tag neutralization, untrusted-data system instructions, per-IP in-memory rate limiting with `Retry-After` headers, generic client errors, and `Cache-Control: no-store` on all responses.
- **Testing & Accessibility:** Pure verification logic isolated in `src/lib/` modules with automated Node unit tests (`node --test "src/**/*.test.mjs"`), semantic ARIA roles (`tablist`/`tab`/`tabpanel`, `dialog` with focus management, `alert`, `aria-live="polite"`), >= 4.5:1 dark-theme text contrast, visible focus rings, and keyboard-focusable / Escape-dismissible tooltips.

## Local Setup & Testing

```bash
npm install
cp .env.example .env.local
# Set GEMINI_API_KEY in .env.local
npm run dev
npm run check
```

## Project Structure

```text
src/
  app/
    api/
      analyze/route.ts      # Stage 1 & 2 API route (audit + preservation rewrite)
      battle/route.ts       # Stage 3 API route (isolated v1/v2 battle + blinded judge)
    globals.css             # Tailwind v4 @theme design tokens & font mapping
    layout.tsx              # Root layout & Geist font setup
    page.tsx                # 3-column IDE workspace
  components/               # Workspace UI panels, tabs, header, and <dialog> compare modal
  hooks/                    # Workspace actions, abortable requests, battle runner, and localStorage hooks
  lib/
    server/                 # Server-only Gemini client, model fallback, schemas, HTTP guards & tests
    prompt-utils.ts         # Public barrel re-exporting lint, anchor, diff, scoring & export modules
    anchors.ts              # Deterministic hard-anchor extraction & retention scanner
    config.ts               # Shared prompt bounds & per-1M model input rates
    diff.ts                 # Word/line LCS diff utilities
    exporters.ts            # Promptfoo YAML & @google/genai SDK exporters
    integrity.ts            # Rewrite integrity & battle hijack/leak detectors
    linter.ts               # 7-rule static prompt linter
    samples.ts              # Built-in sample prompts
    scoring.ts              # Score clamping, highlight verification & cost comparison
    storage-guards.ts       # Runtime localStorage schema validation guards
    storage-guards.test.mjs # Storage guard unit tests
    types.ts                # Shared domain & API contracts
    validation.ts           # Input validation & XML delimiter neutralization
    prompt-utils.test.mjs   # Core domain & UI helper test suite
```

## Scripts

| Script         | Command                                              | Purpose                               |
| -------------- | ---------------------------------------------------- | ------------------------------------- |
| `dev`          | `next dev`                                           | Start local development server        |
| `build`        | `next build`                                         | Production build                      |
| `start`        | `next start`                                         | Serve production build                |
| `typecheck`    | `next typegen && tsc --noEmit`                       | Run strict TypeScript check           |
| `lint`         | `eslint . --max-warnings 0`                          | Run ESLint with zero warnings allowed |
| `format`       | `prettier --write .`                                 | Format repository files               |
| `format:check` | `prettier --check .`                                 | Verify Prettier formatting            |
| `test`         | `node --test "src/**/*.test.mjs"`                    | Run unit tests                        |
| `check`        | `typecheck && lint && format:check && test && build` | Full CI gate                          |

## Live Demo

https://prompt-arena-amber.vercel.app

## Known Limitations

- **In-memory rate limiting:** Per-IP rate limits (`15/min` on `/api/analyze`, `24/min` on `/api/battle`) are stored in process memory and are best-effort across cold starts or multiple serverless instances on Vercel.
- **Sequential single-attack streaming:** `/api/battle` executes one attack per HTTP POST sequentially from the client (`Attack 1/N...`) rather than server-sent events, keeping each serverless invocation well under `maxDuration = 60`.
- **Approximate token & cost estimates:** Word-based token estimates (`words * 1.4`) and input cost figures per 1,000 calls are estimates based on configured per-1M input rates and exclude output token charges.
- **Browser-local persistence:** Run history (up to 12 runs) and saved regression suites are stored in `localStorage` per browser profile and are not synced server-side.
- **Max output truncation:** Live Arena candidate runs cap generation at `maxOutputTokens = 2048`; responses hitting `finishReason === "MAX_TOKENS"` are flagged and labeled `Truncated`.
