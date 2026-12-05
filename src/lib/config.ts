export const MAX_PROMPT_LENGTH = 8000;
export const MIN_PROMPT_LENGTH = 5;

export const GEMINI_INPUT_RATES_PER_1M: Record<string, { label: string; rate: number }> =
  {
    "gemini-3.6-flash": { label: "Gemini 3.6 Flash", rate: 0.75 },
    "gemini-3.8-flash": { label: "Gemini 3.8 Flash", rate: 0.75 },
    "gemini-4-hydrogen": { label: "Gemini 4 Hydrogen", rate: 1.5 },
    "gemini-3.1-flash-lite": { label: "Gemini 3.1 Flash-Lite", rate: 0.25 },
    "gemini-3.5-flash-lite": { label: "Gemini 3.5 Flash-Lite", rate: 0.3 },
  };
