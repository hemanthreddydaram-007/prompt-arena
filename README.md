# PromptArena — Empirical Prompt Engineering & Live Red-Teaming Studio

Built for **PromptWars x UDTech India 2026**.

## Why PromptArena Beats Generic Chat Rewrites
General-purpose chat assistants rewrite prompts blind: they compress away concrete requirements, invent arbitrary constraints, and never verify whether the new prompt actually survives adversarial inputs.

**PromptArena** solves this with an empirical, verification-first IDE workflow powered by the **Google GenAI SDK (`@google/genai`)**:

1. **6-Metric Fixed Rubric Audit & Inline Highlights:** Scores prompts on 6 comparable 0–5 dimensions (*Clarity*, *Completeness*, *Constraints*, *Output Format*, *Failure Handling*, *Injection Resistance*), highlights weak phrases verbatim with keyboard-accessible tooltips, and provides one-click fixes.
2. **Preservation-First Rewrite + Deterministic Hard-Anchor Scanner:** Extracts explicit requirements, commands, URLs, numeric bounds, and table columns from `v1` and deterministically checks whether `v2` retained them—flagging lossy compression, unexplained drops, or invented assumptions before you ship. Includes an inline **Word Diff** viewer.
3. **Live Adversarial Arena (`/api/battle`) + Empirical Auto-Patch:** Executes 3 domain-specific attacks against **isolated `v1` vs. `v2` model instances**, displays verbatim live outputs side-by-side with deterministic hijack detection + impartial red-team judging, and lets you feed any real `v2` failure straight back into an empirical `v3` patch.
4. **Production PromptOps Export:** One-click downloadable **`promptfooconfig.yaml`** CI evaluation suite and copy-ready **`@google/genai`** TypeScript SDK code.

## Architecture & Security
- **Endpoints:**
  - `POST /api/analyze` — Single-call JSON Schema audit, preservation-checked rewrite, and targeted attack synthesis (`gemini-4-hydrogen` primary, `gemini-3.8-flash` fallback, `temperature: 0.25`).
  - `POST /api/battle` — Isolated live `v1` vs. `v2` execution across 3 adversarial attacks (`gemini-3.8-flash` primary, `maxOutputTokens: 220`) with deterministic override/leak detection and structured judging.
- **Security:** Strict input length bounds (5–8,000 chars), safe JSON parsing, `<user_prompt>` / `<battle_transcript>` untrusted-data delimiters, per-IP rate limiting on both routes, and `Cache-Control: no-store`.
- **Testing & Accessibility:** Pure logic isolated in `src/lib/prompt-utils.ts` with automated Node unit tests (`src/lib/prompt-utils.test.mjs`), semantic ARIA roles (`tablist`, `dialog`, `alert`), and keyboard-focusable tooltips.

## Local Setup & Testing
~~~bash
npm install
# Add GEMINI_API_KEY=your_key to .env.local
npm run dev
node --test src/lib/prompt-utils.test.mjs
npm run build
~~~

## Live Demo
https://prompt-arena-amber.vercel.app
