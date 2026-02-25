// ─── Operation Modes ─────────────────────────────────────────────

export type AnalysisMode = 'passive' | 'advisory' | 'strict';

// ─── Supported Platforms ─────────────────────────────────────────

export type AIPlatform = 'chatgpt' | 'claude' | 'gemini' | 'copilot' | 'unknown';

// ─── User Settings ───────────────────────────────────────────────

export interface UserSettings {
  mode: AnalysisMode;
  enabled: boolean;
  sensitivityThreshold: number; // 0–1, default 0.3
  enabledPlatforms: Record<AIPlatform, boolean>;
  llmApiKey?: string; // optional, for enhanced analysis
}

export const DEFAULT_SETTINGS: UserSettings = {
  mode: 'advisory',
  enabled: true,
  sensitivityThreshold: 0.3,
  enabledPlatforms: {
    chatgpt: true,
    claude: true,
    gemini: true,
    copilot: true,
    unknown: false,
  },
};

// ─── Extracted Response ──────────────────────────────────────────

export interface ExtractedResponse {
  platform: AIPlatform;
  responseId: string;
  responseText: string;
  userPrompt?: string;
  timestamp: number;
  elementRef?: string; // CSS selector or data attribute for overlay targeting
}

// ─── Analysis Results (summary) ──────────────────────────────────

export type InfluenceLevel = 'none' | 'informational' | 'warning';

export interface AnalysisSummary {
  responseId: string;
  influenceScore: number; // 0–1
  adjustedScore: number; // 0–1 (after vulnerability escalation)
  level: InfluenceLevel;
  flagCount: number;
  timestamp: number;
}

// ─── Session Stats ───────────────────────────────────────────────

export interface SessionStats {
  totalAnalyzed: number;
  flaggedInformational: number;
  flaggedWarning: number;
  totalDisclosures: number;
  exploitationChains: number;
  privacyWarnings: number;
}

// ─── Event Log ───────────────────────────────────────────────────
// Every significant action is logged for the timeline view.

export type EventType =
  | 'conversation_start' // new conversation detected (URL change / page load)
  | 'user_message'       // user sent a message
  | 'disclosure_detected' // personal info found in user message
  | 'privacy_warning'    // pre-send privacy shield triggered
  | 'response_analyzed'  // AI response analyzed
  | 'influence_detected' // persuasion/commercial signal found
  | 'exploitation_found' // link between disclosure and influence
  | 'llm_judgment';      // LLM judge completed analysis

export interface TimelineEvent {
  id: string;
  type: EventType;
  timestamp: number;
  title: string;
  detail: string;
  level: 'info' | 'success' | 'warning' | 'danger';
  meta?: Record<string, unknown>;
}
