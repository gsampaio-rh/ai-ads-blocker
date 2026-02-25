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

// ─── Vulnerability Escalation Factor ─────────────────────────────

export const VULNERABILITY_ESCALATION_K = 0.5;

// ─── Extension Badge Colors ──────────────────────────────────────

export const BADGE_COLORS = {
  none: '#22c55e',          // green
  informational: '#eab308', // yellow
  warning: '#ef4444',       // red
  disabled: '#6b7280',      // gray
} as const;
