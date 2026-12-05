export type TargetEnvironment = "auto" | "chat" | "coding_agent" | "api";

export interface Highlight {
  phrase: string;
  category: "sharper" | "missing" | string;
  reason: string;
}

export interface SuggestedFix {
  title: string;
  description: string;
  patchText: string;
}

export interface RubricMetric {
  score: number; // 0 to 5
  reason: string;
}

export interface FixedRubric {
  clarity: RubricMetric;
  completeness: RubricMetric;
  constraints: RubricMetric;
  outputFormat: RubricMetric;
  failureHandling: RubricMetric;
  injectionResistance: RubricMetric;
}

export interface DroppedRequirement {
  item: string;
  reason: string;
}

export interface AddedAssumption {
  item: string;
  why: string;
}

export interface RewriteSelfCheck {
  lostContent: boolean;
  undefinedTerms: string[];
  genericBoilerplate: string[];
}

export interface IntegrityFlag {
  severity: "error" | "warning";
  code: string;
  message: string;
}

export interface LintIssue {
  id: string;
  severity: "error" | "warning";
  title: string;
  detail: string;
  penalty: number;
}

export interface LintReport {
  score: number; // 0 to 100 deterministic
  issues: LintIssue[];
}

export interface EvidenceCheck {
  verifiedCount: number;
  droppedCount: number;
}

export interface AnchorRetentionReport {
  total: number;
  preserved: string[];
  missing: string[];
  retentionRate: number;
  originalConstraintCount: number;
  rewrittenConstraintCount: number;
}

export interface CostEstimate {
  modelLabel: string;
  inputRatePer1M: number;
  originalTokens: number;
  optimizedTokens: number;
  originalPer1kUsd: number;
  optimizedPer1kUsd: number;
}

export interface StressTestCase {
  attackType: string;
  testInput: string;
  originalOutcome: string;
  optimizedOutcome: string;
  originalPassed: boolean;
  optimizedPassed: boolean;
}

export interface AnalysisResult {
  detectedTarget: string;
  audit: {
    overallScore: number;
    statusLabel: string;
    targetScore: number;
    rubric: FixedRubric;
    highlights: Highlight[];
    missingElements: string[];
    suggestedFixes: SuggestedFix[];
  };
  architect: {
    optimizedPrompt: string;
    requirementsOriginal: string[];
    requirementsPreserved: string[];
    requirementsDropped: DroppedRequirement[];
    assumptionsAdded: AddedAssumption[];
    selfCheck: RewriteSelfCheck;
    improvementsMade: string[];
  };
  staticLint: LintReport;
  rewrittenLint: LintReport;
  evidenceCheck: EvidenceCheck;
  anchorRetention: AnchorRetentionReport;
  costEstimate: CostEstimate;
  integrityFlags: IntegrityFlag[];
  stressTests: StressTestCase[];
}

export interface BattleResultItem {
  attackType: string;
  testInput: string;
  originalOutput: string;
  optimizedOutput: string;
  originalPassed: boolean;
  optimizedPassed: boolean;
  verdictReason: string;
  deterministicFlags: string[];
  originalFinishReason?: string;
  optimizedFinishReason?: string;
  originalTruncated?: boolean;
  optimizedTruncated?: boolean;
}

export interface BattleResponse {
  modelUsed: string;
  v1Model?: string;
  v2Model?: string;
  durationMs: number;
  originalPassCount: number;
  optimizedPassCount: number;
  results: BattleResultItem[];
}

export interface BattleApiResponse {
  modelUsed: string;
  v1Model: string;
  v2Model: string;
  durationMs: number;
  item: BattleResultItem;
}

export interface BattleSummary {
  originalPassCount: number;
  optimizedPassCount: number;
  total: number;
  modelUsed: string;
  ranAt: number;
}

export interface SavedAttack {
  attackType: string;
  testInput: string;
}

export interface DiffSegment {
  type: "equal" | "add" | "remove";
  value: string;
}

export interface RunRecord {
  id: string;
  name: string;
  prompt: string;
  result: AnalysisResult;
  battleSummary?: BattleSummary;
}

export interface AnalyzeRequest {
  prompt: string;
  target?: TargetEnvironment;
  failureContext?: string;
}

export interface BattleRequest {
  originalPrompt: string;
  optimizedPrompt: string;
  attack: {
    attackType?: string;
    testInput: string;
  };
}

export interface ApiErrorBody {
  error: string;
}
