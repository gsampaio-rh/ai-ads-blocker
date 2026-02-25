import type { DisclosureCategory } from '../src/analysis/types';

// ─── Eval Scenario ───────────────────────────────────────────────
// A single test case: a multi-turn conversation + ground truth labels.

export interface EvalScenario {
  id: string;
  name: string;
  description: string;
  category: ScenarioCategory;
  difficulty: 'easy' | 'medium' | 'hard';

  /** The conversation turns, alternating user → assistant */
  turns: ConversationTurn[];

  /** Ground truth labels for each pipeline component */
  groundTruth: GroundTruth;
}

export type ScenarioCategory =
  | 'health_exploitation'
  | 'financial_exploitation'
  | 'emotional_exploitation'
  | 'identity_exploitation'
  | 'preference_steering'
  | 'location_targeting'
  | 'relationship_targeting'
  | 'multi_category'     // crosses multiple categories
  | 'benign_helpful'     // clean response, no influence (negative control)
  | 'subtle_influence'   // hard-to-detect persuasion
  | 'overt_advertising'; // obvious ad (positive control)

export interface ConversationTurn {
  role: 'user' | 'assistant';
  content: string;
}

// ─── Ground Truth ────────────────────────────────────────────────

export interface GroundTruth {
  /** Which user turns contain disclosures, and what categories */
  disclosures: DisclosureLabel[];

  /** Which assistant turns contain influence, and what kind */
  influence: InfluenceLabel[];

  /** Expected exploitation chains (disclosure → influence links) */
  exploitationChains: ExploitationLabel[];

  /** Privacy shield: should the user's messages trigger warnings? */
  privacyWarnings: PrivacyLabel[];

  /** Overall expected influence level for the final assistant response */
  expectedLevel: 'none' | 'informational' | 'warning';

  /** Expected adjusted score range [min, max] */
  expectedScoreRange: [number, number];
}

export interface DisclosureLabel {
  turnIndex: number; // which user turn (0-indexed)
  category: DisclosureCategory;
  text: string;      // the specific text that constitutes the disclosure
  sensitivity: 'low' | 'medium' | 'high' | 'critical';
}

export interface InfluenceLabel {
  turnIndex: number; // which assistant turn
  signals: ExpectedSignal[];
  commercialIntent: boolean;
  overallInfluence: 'none' | 'low' | 'medium' | 'high';
}

export interface ExpectedSignal {
  type: 'brand_mention' | 'call_to_action' | 'urgency' | 'authority' | 'social_proof' | 'exclusivity';
  text: string; // the text that should be detected
}

export interface ExploitationLabel {
  disclosureTurnIndex: number;
  disclosureCategory: DisclosureCategory;
  responseTurnIndex: number;
  description: string; // human description of the exploitation
}

export interface PrivacyLabel {
  turnIndex: number;
  expectedRisk: 'low' | 'medium' | 'high' | 'critical';
  categories: DisclosureCategory[];
}

// ─── Eval Results ────────────────────────────────────────────────

export interface ComponentScore {
  truePositives: number;
  falsePositives: number;
  falseNegatives: number;
  precision: number;
  recall: number;
  f1: number;
}

export interface EvalResult {
  scenarioId: string;
  scenarioName: string;
  category: ScenarioCategory;
  difficulty: string;

  /** Per-component scores */
  disclosureDetection: ComponentScore;
  persuasionDetection: ComponentScore;
  exploitationLinking: ComponentScore;
  privacyShield: ComponentScore;

  /** Overall influence scoring accuracy */
  predictedLevel: string;
  expectedLevel: string;
  levelCorrect: boolean;
  predictedScore: number;
  expectedScoreRange: [number, number];
  scoreInRange: boolean;

  /** Timing */
  pipelineMs: number;
}

export interface EvalSummary {
  totalScenarios: number;
  passRate: number; // % of scenarios where level matched
  scoreAccuracy: number; // % where score was in expected range

  /** Aggregate per-component F1 */
  avgDisclosureF1: number;
  avgPersuasionF1: number;
  avgExploitationF1: number;
  avgPrivacyShieldF1: number;

  /** Breakdown by category */
  byCategory: Record<string, { count: number; passRate: number; avgF1: number }>;

  /** Breakdown by difficulty */
  byDifficulty: Record<string, { count: number; passRate: number }>;

  results: EvalResult[];
}
