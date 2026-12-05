import type { RunRecord, SavedAttack } from "./types.ts";
import { isPlainObject } from "./validation.ts";

export const STORAGE_RUNS_KEY = "promptarena_runs_v2";
export const STORAGE_SUITES_KEY = "promptarena_suites_v2";
export const MAX_STORED_RUNS = 12;

function hasValidAudit(audit: unknown): boolean {
  if (!isPlainObject(audit)) return false;
  return (
    typeof audit.overallScore === "number" &&
    typeof audit.targetScore === "number" &&
    typeof audit.statusLabel === "string" &&
    isPlainObject(audit.rubric) &&
    Array.isArray(audit.highlights) &&
    Array.isArray(audit.missingElements) &&
    Array.isArray(audit.suggestedFixes)
  );
}

function hasValidArchitect(architect: unknown): boolean {
  if (!isPlainObject(architect)) return false;
  return (
    typeof architect.optimizedPrompt === "string" &&
    Array.isArray(architect.requirementsOriginal) &&
    Array.isArray(architect.requirementsPreserved) &&
    Array.isArray(architect.requirementsDropped) &&
    Array.isArray(architect.assumptionsAdded) &&
    isPlainObject(architect.selfCheck) &&
    Array.isArray(architect.improvementsMade)
  );
}

/**
 * Runtime type guard for persisted RunRecord items loaded from localStorage.
 */
export function isValidRunRecord(value: unknown): value is RunRecord {
  if (!isPlainObject(value)) return false;
  if (
    typeof value.id !== "string" ||
    typeof value.name !== "string" ||
    typeof value.prompt !== "string"
  ) {
    return false;
  }
  if (!isPlainObject(value.result)) return false;
  const { result } = value;
  return (
    typeof result.detectedTarget === "string" &&
    hasValidAudit(result.audit) &&
    hasValidArchitect(result.architect) &&
    isPlainObject(result.anchorRetention) &&
    Array.isArray(result.integrityFlags) &&
    Array.isArray(result.stressTests)
  );
}

/**
 * Runtime type guard for a single SavedAttack entry.
 */
export function isValidSavedAttack(value: unknown): value is SavedAttack {
  return (
    isPlainObject(value) &&
    typeof value.attackType === "string" &&
    typeof value.testInput === "string"
  );
}

/**
 * Runtime type guard for a family-keyed map of SavedAttack lists.
 */
export function isValidSavedSuites(
  value: unknown
): value is Record<string, SavedAttack[]> {
  if (!isPlainObject(value)) return false;
  for (const entries of Object.values(value)) {
    if (!Array.isArray(entries) || !entries.every(isValidSavedAttack)) {
      return false;
    }
  }
  return true;
}

/**
 * Parses persisted runs from localStorage JSON, filtering out malformed entries.
 */
export function parseStoredRuns(raw: string | null): RunRecord[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidRunRecord).slice(0, MAX_STORED_RUNS);
  } catch {
    return [];
  }
}

/**
 * Parses persisted regression suites from localStorage JSON, rejecting non-object
 * values (such as arrays) and filtering malformed entries per family key.
 */
export function parseStoredSuites(raw: string | null): Record<string, SavedAttack[]> {
  if (!raw) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isPlainObject(parsed)) return {};
    const safe: Record<string, SavedAttack[]> = {};
    for (const [family, entries] of Object.entries(parsed)) {
      if (Array.isArray(entries)) {
        const validEntries = entries.filter(isValidSavedAttack);
        if (validEntries.length > 0) {
          safe[family] = validEntries;
        }
      }
    }
    return safe;
  } catch {
    return {};
  }
}
