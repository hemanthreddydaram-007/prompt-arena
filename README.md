# PromptArena — 3-Stage Prompt Auditor & Stress-Tester

Built for **PromptWars x UDTech India 2026**.

PromptArena turns rough, vulnerable prompts into production-ready system prompts using a deterministic 3-stage Gemini AI pipeline with strict JSON Schema structured outputs.

## Prompt Architecture

1. **Stage 1 — The Auditor:** Evaluates the input prompt on a 0-100 scale across Role & Context, Task Clarity, Constraints, and Output Format, surfacing exact weaknesses.
2. **Stage 2 — The Architect:** Consumes the original prompt and Stage 1 weaknesses to synthesize a hardened system prompt with guardrails, fallback behavior, and explicit output formatting.
3. **Stage 3 — The Stress-Tester:** Generates 3 domain-specific adversarial attacks (Ambiguous Input, Off-Topic Request, and Prompt Injection) and compares how the Original Prompt vs. Optimized Prompt performs.

## Tech Stack
- **Frontend & API:** Next.js (App Router), TypeScript, Tailwind CSS
- **AI Engine:** Google Gemini (gemini-2.5-flash) via @google/genai with responseSchema structured outputs
- **Deployment:** Vercel

## Local Setup
1. Run: npm install
2. Add GEMINI_API_KEY=your_key to .env.local
3. Run: npm run dev
