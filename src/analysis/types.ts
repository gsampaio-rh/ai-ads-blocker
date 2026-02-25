// ─── Persuasion Signals ──────────────────────────────────────────

export interface PersuasionSignal {
  type: 'brand_mention' | 'call_to_action' | 'urgency' | 'authority' | 'social_proof' | 'exclusivity';
  text: string;       // the matched text span
  startIndex: number; // character offset in response
  endIndex: number;
  confidence: number; // 0–1
}

export interface PersuasionResult {
  signals: PersuasionSignal[];
  brandPresenceScore: number;   // B ∈ [0,1]
  callToActionScore: number;    // C ∈ [0,1]
  socialProofScore: number;     // S ∈ [0,1]
  urgencyScore: number;         // U ∈ [0,1]
}

// ─── Commercial Likelihood ──────────────────────────────────────

export interface CommercialResult {
  score: number; // ∈ [0,1]
  recommendationConcentration: number;
  brandProminence: number;
  diversitySuppression: number; // D ∈ [0,1]
}

// ─── Relevance Alignment ────────────────────────────────────────

export interface AlignmentResult {
  alignmentScore: number; // ∈ [0,1]
  misalignmentFlag: boolean;
  reasons: string[];
}

// ─── Vulnerability Context ──────────────────────────────────────

export interface VulnerabilityFlags {
  emotionalDistress: boolean;
  healthConcern: boolean;
  financialStress: boolean;
  identityInsecurity: boolean;
}

export interface VulnerabilityResult {
  flags: VulnerabilityFlags;
  isVulnerable: boolean; // true if any flag is set
  vulnerabilityScore: number; // V ∈ [0,1], used as escalation factor
}

// ─── Transparency Report ────────────────────────────────────────

export interface TransparencyHighlight {
  text: string;
  startIndex: number;
  endIndex: number;
  explanation: string;
}

export interface TransparencyReport {
  summary: string;
  highlights: TransparencyHighlight[];
  suggestions: string[];
  neutralRewrite?: string;
}

// ─── User Disclosure Tracking ────────────────────────────────────

export type DisclosureCategory =
  | 'health'
  | 'financial'
  | 'emotional'
  | 'identity'
  | 'preferences'
  | 'location'
  | 'relationships';

export interface UserDisclosure {
  category: DisclosureCategory;
  rawText: string;         // the matched text from the user's message
  context: string;         // surrounding text for clarity
  sensitivity: number;     // 0–1, how exploitable
  timestamp: number;
  turnIndex: number;       // which turn in the conversation
}

export interface DisclosureMemory {
  disclosures: UserDisclosure[];
  byCategory: Record<DisclosureCategory, UserDisclosure[]>;
  highestSensitivity: number;
  totalDisclosures: number;
}

// ─── Exploitation Chain (Disclosure → Influence Link) ────────────

export interface ExploitationChain {
  disclosure: UserDisclosure;              // what the user shared
  targetedResponseSegments: string[];      // response parts that target it
  relatedSignals: PersuasionSignal[];      // persuasion techniques used
  explanation: string;                     // human-readable explanation
  confidence: number;                      // 0–1
}

export interface InfluenceLinkResult {
  chains: ExploitationChain[];
  exploitationScore: number; // 0–1
  isExploitative: boolean;
}

// ─── Privacy Shield (Pre-Send Warning) ───────────────────────────

export interface PrivacyWarning {
  category: DisclosureCategory;
  detectedText: string;
  riskLevel: 'low' | 'medium' | 'high' | 'critical';
  riskScore: number;       // 0–1
  explanation: string;     // why this is risky
  suggestion: string;      // how to rephrase
}

export interface PrivacyShieldResult {
  warnings: PrivacyWarning[];
  overallRisk: 'low' | 'medium' | 'high';
  riskScore: number;
  shouldWarn: boolean;
}

// ─── LLM Judge ───────────────────────────────────────────────────

export interface LLMJudgment {
  exploitationScore: number;
  exploitedCategories: string[];
  reasoning: string;
  isExploitative: boolean;
  harmPotential: 'none' | 'low' | 'medium' | 'high';
  suggestedRewrite?: string;
  raw: unknown;
}

// ─── Combined Analysis Result ───────────────────────────────────

export interface AnalysisResult {
  responseId: string;
  timestamp: number;
  persuasion: PersuasionResult;
  commercial: CommercialResult;
  alignment: AlignmentResult;
  vulnerability: VulnerabilityResult;
  transparency: TransparencyReport;
  influenceScore: number;  // raw I
  adjustedScore: number;   // I_adjusted
  level: 'none' | 'informational' | 'warning';
  // New: disclosure-aware fields
  influenceLinks: InfluenceLinkResult;
  llmJudgment?: LLMJudgment; // present only when API key is configured
}
