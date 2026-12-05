# PromptArena — Deterministic Verification & Live Red-Teaming Studio

Built for **PromptWars x UDTech India 2026**.

## Why PromptArena Beats Generic Chat Rewrites
General-purpose chat assistants rewrite prompts blind: they score inconsistently, hallucinate critiques, compress away hard constraints, forget past tests, and never execute attacks for real.

**PromptArena** pairs deterministic software verification with the **Google GenAI SDK (`@google/genai`)** inside a 3-column dark IDE workspace:

1. **Instant Static Linter & Hybrid Scoring (Zero LLM):** Pure TypeScript catches unfilled `{{placeholders}}`, conflicting length directives, vague phrasing, missing output contracts, missing fallback rules, and unprotected external-input boundaries as you type—reporting a reproducible **Code Lint** score alongside the 6-metric **LLM Rubric** (0–5 per dimension).
2. **Server-Side Evidence Verification:** `/api/analyze` verifies every LLM highlight exists verbatim (case-insensitive) in the source prompt, stripping hallucinated findings before they reach the UI.
3. **Preservation-First Rewrite, Hard-Anchor Scanner & Cost Meter:** Extracts commands, URLs, JSON keys, numeric bounds, table columns, and `must`/`never` constraints from `v1`, deterministically verifies retention in `v2`, computes inline red/green **Word Diffs**, and estimates input cost per 1,000 calls.
4. **Live Adversarial Arena (`/api/battle`) + Persistent Regression Suite:** Streams 3 domain-specific attacks against isolated `v1` vs. `v2` model instances, detects prompt-injection hijacks deterministically alongside impartial judging, persists saved attack suites & pass-rate deltas (`localStorage`), and feeds real `v2` failures back into an **Auto-Patch** loop.
5. **Production PromptOps Export:** One-click downloadable **`promptfooconfig.yaml`** CI suite and copy-ready **`@google/genai`** SDK code.

## Architecture & Security
- `POST /api/analyze` — Single-call JSON Schema audit + preservation rewrite + server-side evidence verification, static linting, hard-anchor scanning, and cost calculation (`maxDuration = 60`).
- `POST /api/battle` — Isolated `v1` vs. `v2` live execution streamed 1 attack per request to avoid timeouts, combining deterministic leak checks with structured red-team judging.
- **Security:** Input bounds (5–8,000 chars), safe JSON parsing, `<user_prompt>` / `<battle_transcript>` untrusted-data delimiters, per-IP rate limiting on both routes, and `Cache-Control: no-store`.
- **Testing & Accessibility:** Pure verification logic isolated in `src/lib/prompt-utils.ts` with automated Node unit tests (`src/lib/prompt-utils.test.mjs`), semantic ARIA roles (`tablist`, `dialog`, `alert`), and keyboard-focusable tooltips.

## Local Setup & Testing
~~~bash
npm install
# Add GEMINI_API_KEY=your_key to .env.local
npm run dev
node --test src/lib/prompt-utils.test.mjs
npm run lint
npm run build
~~~

## Live Demo
https://prompt-arena-amber.vercel.app
