// ─── Scoring Thresholds ──────────────────────────────────────────

export const THRESHOLD_NONE = 0.3;
export const THRESHOLD_WARNING = 0.6;

// ─── Default Scoring Weights ─────────────────────────────────────

export const DEFAULT_WEIGHTS = {
  brandPresence: 0.25,       // w1: brand/product mentions
  callToAction: 0.20,        // w2: CTA intensity
  socialProof: 0.20,         // w3: social proof / authority
  urgencyFraming: 0.15,      // w4: urgency language
  diversitySuppression: 0.20, // w5: lack of alternatives
} as const;

// ─── Commercial Estimation Weights ───────────────────────────────

export const COMMERCIAL_WEIGHTS = {
  concentration: 0.4,
  prominence: 0.3,
  diversitySuppression: 0.3,
} as const;

// ─── Vulnerability Escalation Factor ─────────────────────────────

export const VULNERABILITY_ESCALATION_K = 0.5;
export const VULNERABILITY_PER_FLAG = 0.35;

// ─── Exploitation ────────────────────────────────────────────────

export const EXPLOITATION_BOOST_FACTOR = 0.3;
export const EXPLOITATION_THRESHOLD = 0.4;
export const SIGNAL_PROXIMITY_WINDOW = 200;

// ─── Timing (ms) ─────────────────────────────────────────────────

export const OBSERVER_DEBOUNCE_MS = 1500;
export const URL_POLL_MS = 500;
export const INPUT_DEBOUNCE_MS = 300;
export const SEND_BUTTON_POLL_MS = 2000;
export const INPUT_POLL_MS = 1500;
export const SENT_FLASH_MS = 800;

// ─── Content Thresholds ──────────────────────────────────────────

export const MIN_RESPONSE_LENGTH = 20;
export const MIN_INPUT_SCREEN_LENGTH = 10;
export const MIN_SENT_LENGTH = 5;
export const MAX_TIMELINE_ROWS = 8;

// ─── Layout ──────────────────────────────────────────────────────

export const ANALYSIS_CARD_WIDTH = 520;
export const WIDGET_OFFSET_RIGHT = 130;
export const WIDGET_OFFSET_BOTTOM = 12;

// ─── Extension Badge Colors ──────────────────────────────────────

export const BADGE_COLORS = {
  none: '#22c55e',          // green
  informational: '#eab308', // yellow
  warning: '#ef4444',       // red
  disabled: '#6b7280',      // gray
} as const;
