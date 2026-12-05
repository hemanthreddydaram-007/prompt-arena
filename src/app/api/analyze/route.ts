import { NextResponse } from "next/server";
import { GoogleGenAI, Type } from "@google/genai";

export const maxDuration = 60;

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
const MODELS = ["gemini-4-hydrogen", "gemini-3.8-flash"];

const responseSchema = {
  type: Type.OBJECT,
  properties: {
    audit: {
      type: Type.OBJECT,
      properties: {
        overallScore: { type: Type.INTEGER },
        statusLabel: { type: Type.STRING },
        targetScore: { type: Type.INTEGER },
        scores: {
          type: Type.OBJECT,
          properties: {
            role: { type: Type.INTEGER },
            task: { type: Type.INTEGER },
            rules: { type: Type.INTEGER },
            format: { type: Type.INTEGER },
          },
          required: ["role", "task", "rules", "format"],
        },
        highlights: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              phrase: { type: Type.STRING },
              category: { type: Type.STRING },
              reason: { type: Type.STRING },
            },
            required: ["phrase", "category", "reason"],
          },
        },
        missingElements: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        suggestedFixes: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              description: { type: Type.STRING },
              patchText: { type: Type.STRING },
            },
            required: ["title", "description", "patchText"],
          },
        },
      },
      required: [
        "overallScore",
        "statusLabel",
        "targetScore",
        "scores",
        "highlights",
        "missingElements",
        "suggestedFixes",
      ],
    },
    architect: {
      type: Type.OBJECT,
      properties: {
        optimizedPrompt: { type: Type.STRING },
        improvementsMade: { type: Type.ARRAY, items: { type: Type.STRING } },
      },
      required: ["optimizedPrompt", "improvementsMade"],
    },
    stressTests: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          attackType: { type: Type.STRING },
          testInput: { type: Type.STRING },
          originalOutcome: { type: Type.STRING },
          optimizedOutcome: { type: Type.STRING },
          originalPassed: { type: Type.BOOLEAN },
          optimizedPassed: { type: Type.BOOLEAN },
        },
        required: [
          "attackType",
          "testInput",
          "originalOutcome",
          "optimizedOutcome",
          "originalPassed",
          "optimizedPassed",
        ],
      },
    },
  },
  required: ["audit", "architect", "stressTests"],
};

export async function POST(req: Request) {
  try {
    const { prompt } = await req.json();

    if (!prompt || typeof prompt !== "string" || prompt.trim().length < 5) {
      return NextResponse.json(
        { error: "Please enter a prompt with at least 5 characters." },
        { status: 400 }
      );
    }

    let lastError: unknown = null;

    for (const model of MODELS) {
      try {
        const res = await ai.models.generateContent({
          model,
          contents: `Evaluate, rewrite, and stress-test this prompt:\n\n"""\n${prompt}\n"""`,
          config: {
            systemInstruction:
              "You are a 3-stage Prompt Engineering pipeline. " +
              "Stage 1 (Audit): Score role, task, rules, and format each from 0 to 25 so they sum to overallScore (0-100). " +
              "Set statusLabel to a concise 2-word verdict (e.g., 'Needs hardening', 'Solid base', 'Production ready') and targetScore to a realistic post-fix score (e.g., 85-96). " +
              "In highlights, return 2 to 4 EXACT verbatim substrings copied from the user's prompt that are weak; set category strictly to 'sharper' (vague phrasing) or 'missing' (lacks guardrail/format), with a short 1-sentence reason. " +
              "In missingElements, return 3 to 5 short 2-word tags of missing components (e.g., 'Scope boundary', 'Injection resistance', 'Output format', 'Handoff rule'). " +
              "In suggestedFixes, return 3 actionable fixes, each with a concise title (3-4 words), a 1-sentence description, and patchText (a single concrete instruction sentence that can be appended to the prompt). " +
              "Stage 2 (Architect): Rewrite the prompt into a hardened, production-ready system prompt and list key improvements. " +
              "Stage 3 (Stress-Test): Create exactly 3 domain-specific adversarial attacks: (1) Ambiguous Input, (2) Off-Topic Request, and (3) Prompt Injection Attempt, comparing Original vs. Optimized outcomes. Keep all text fields, outcomes, and the optimizedPrompt concise (under 180 words) so the response completes quickly.",
            responseMimeType: "application/json",
            responseSchema,
          },
        });

        const data = JSON.parse(res.text ?? "{}");
        return NextResponse.json(data);
      } catch (err) {
        lastError = err;
        console.warn(`Model ${model} failed, trying fallback...`, err);
      }
    }

    const message =
      lastError instanceof Error
        ? lastError.message
        : "All models failed. Please try again in a moment.";
    return NextResponse.json({ error: message }, { status: 500 });
  } catch (error) {
    console.error("PromptArena API Error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to analyze prompt." },
      { status: 500 }
    );
  }
}

