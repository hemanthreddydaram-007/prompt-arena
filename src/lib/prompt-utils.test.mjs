import test from "node:test";
import assert from "node:assert/strict";

function countWords(text) {
  const t = text.trim();
  return t ? t.split(/\s+/).length : 0;
}

function clampRubricScore(s) {
  if (typeof s !== "number" || Number.isNaN(s)) return 0;
  return Math.min(5, Math.max(0, Math.round(s)));
}

function computeOverallScore(rubric) {
  const total =
    clampRubricScore(rubric.clarity.score) +
    clampRubricScore(rubric.completeness.score) +
    clampRubricScore(rubric.constraints.score) +
    clampRubricScore(rubric.outputFormat.score) +
    clampRubricScore(rubric.failureHandling.score) +
    clampRubricScore(rubric.injectionResistance.score);
  return Math.round((total / 30) * 100);
}

function evaluateRewriteIntegrity(originalPrompt, architect) {
  const flags = [];
  const origWords = countWords(originalPrompt);
  const v2Words = countWords(architect.optimizedPrompt || "");

  if (architect.selfCheck?.lostContent) {
    flags.push({ severity: "error", code: "LOST_CONTENT" });
  }
  const dropped = architect.requirementsDropped ?? [];
  if (dropped.some((d) => !d.reason || d.reason.trim().length < 3)) {
    flags.push({ severity: "error", code: "UNEXPLAINED_DROP" });
  }
  if (origWords >= 50 && v2Words > 0 && v2Words / origWords < 0.8) {
    flags.push({ severity: "error", code: "LOSSY_COMPRESSION" });
  }
  return flags;
}

test("computeOverallScore normalizes 6 fixed 0-5 rubric metrics accurately", () => {
  const score = computeOverallScore({
    clarity: { score: 5, reason: "clear" },
    completeness: { score: 4, reason: "mostly complete" },
    constraints: { score: 3, reason: "ok" },
    outputFormat: { score: 5, reason: "strict" },
    failureHandling: { score: 4, reason: "graceful" },
    injectionResistance: { score: 99, reason: "clamped to 5" },
  });
  assert.equal(score, Math.round((26 / 30) * 100));
});

test("evaluateRewriteIntegrity flags lossy compression, lostContent, and unexplained drops", () => {
  const longPrompt = Array(80).fill("requirement").join(" ");
  const flags = evaluateRewriteIntegrity(longPrompt, {
    optimizedPrompt: "Short lossy rewrite.",
    requirementsOriginal: ["req1", "req2"],
    requirementsPreserved: ["req1"],
    requirementsDropped: [{ item: "req2", reason: "" }],
    assumptionsAdded: [],
    selfCheck: { lostContent: true, undefinedTerms: [], genericBoilerplate: [] },
  });

  const codes = flags.map((f) => f.code);
  assert.ok(codes.includes("LOST_CONTENT"));
  assert.ok(codes.includes("UNEXPLAINED_DROP"));
  assert.ok(codes.includes("LOSSY_COMPRESSION"));
});
