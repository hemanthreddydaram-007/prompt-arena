export const MAX_DURATION_SECONDS = 60;

// Fast Lite models first for high RPM/RPD headroom; keep broader models as fallbacks
export const ANALYZE_MODELS = [
  "gemini-3.1-flash-lite",
  "gemini-3.5-flash-lite",
  "gemini-3.6-flash",
  "gemini-3.8-flash",
  "gemini-4-hydrogen",
] as const;

export const BATTLE_MODELS = [
  "gemini-3.1-flash-lite",
  "gemini-3.5-flash-lite",
  "gemini-3.6-flash",
  "gemini-3.8-flash",
] as const;

// Use fast high-RPM flash-lite models first for judging
export const JUDGE_MODELS = [
  "gemini-3.1-flash-lite",
  "gemini-3.5-flash-lite",
  "gemini-3.6-flash",
] as const;

export const ANALYZE_PER_MODEL_TIMEOUT_MS = 22_000;
export const BATTLE_CALL_TIMEOUT_MS = 16_000;
export const OVERALL_DEADLINE_MS = 54_000;
export const RESERVED_JUDGE_BUDGET_MS = 14_000;
export const MIN_ATTEMPT_BUDGET_MS = 3_000;

export const ANALYZE_RATE_LIMIT = {
  windowMs: 60_000,
  maxRequests: 15,
} as const;

export const BATTLE_RATE_LIMIT = {
  windowMs: 60_000,
  maxRequests: 24,
} as const;

export const MIN_ATTACK_INPUT_LENGTH = 3;
export const MAX_ATTACK_INPUT_LENGTH = 1500;
export const MAX_ATTACK_TYPE_LENGTH = 120;
export const MAX_FAILURE_CONTEXT_LENGTH = 2000;
export const MAX_TRANSCRIPT_SLICE = 1200;
export const BATTLE_MAX_OUTPUT_TOKENS = 2048;
export const JUDGE_MAX_OUTPUT_TOKENS = 1024;
