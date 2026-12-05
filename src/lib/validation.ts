import { MAX_PROMPT_LENGTH, MIN_PROMPT_LENGTH } from "./config.ts";
import type { TargetEnvironment } from "./types.ts";

/**
 * Strips trailing version suffixes (e.g. "v2") to derive the prompt family name.
 */
export function getBasePromptName(name: string): string {
  return (
    name
      .trim()
      .replace(/\s+v\d+$/i, "")
      .trim() || "Untitled Prompt"
  );
}

/**
 * Checks whether a value is a non-null, non-array plain object.
 */
export function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

/**
 * Neutralizes literal opening/closing XML delimiter tags inside untrusted text.
 */
export function neutralizeDelimiterTags(text: string, tags: readonly string[]): string {
  if (!text || tags.length === 0) return text;
  const escapedTags = tags.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
  const pattern = new RegExp(`<(\\/?\\s*(?:${escapedTags})\\b[^>]*)>`, "gi");
  return text.replace(pattern, "&lt;$1&gt;");
}

/**
 * Normalizes a requested target environment to a supported value or "auto".
 */
export function normalizeTarget(input: unknown): TargetEnvironment {
  if (input === "chat" || input === "coding_agent" || input === "api") {
    return input;
  }
  return "auto";
}

/**
 * Validates that a prompt input is a string within MIN_PROMPT_LENGTH..MAX_PROMPT_LENGTH.
 */
export function validatePromptInput(input: unknown): {
  valid: boolean;
  error?: string;
  cleaned?: string;
} {
  if (typeof input !== "string") {
    return { valid: false, error: "Prompt must be a valid string." };
  }
  const cleaned = input.trim();
  if (cleaned.length < MIN_PROMPT_LENGTH) {
    return {
      valid: false,
      error: `Please enter a prompt with at least ${MIN_PROMPT_LENGTH} characters.`,
    };
  }
  if (cleaned.length > MAX_PROMPT_LENGTH) {
    return {
      valid: false,
      error: `Prompt exceeds the maximum limit of ${MAX_PROMPT_LENGTH} characters.`,
    };
  }
  return { valid: true, cleaned };
}
