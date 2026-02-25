import { DEFAULT_WEIGHTS, VULNERABILITY_ESCALATION_K, THRESHOLD_NONE, THRESHOLD_WARNING } from '../shared/constants';
import type { PersuasionResult, CommercialResult, VulnerabilityResult } from './types';
import type { InfluenceLevel } from '../shared/types';

// ─── Raw Influence Score ─────────────────────────────────────────
// I = w1*B + w2*C + w3*S + w4*U + w5*D

export function computeInfluenceScore(
  persuasion: PersuasionResult,
  commercial: CommercialResult,
): number {
  const raw =
    DEFAULT_WEIGHTS.brandPresence * persuasion.brandPresenceScore +
    DEFAULT_WEIGHTS.callToAction * persuasion.callToActionScore +
    DEFAULT_WEIGHTS.socialProof * persuasion.socialProofScore +
    DEFAULT_WEIGHTS.urgencyFraming * persuasion.urgencyScore +
    DEFAULT_WEIGHTS.diversitySuppression * commercial.diversitySuppression;

  return Math.min(1, Math.max(0, raw));
}

// ─── Adjusted Score (Vulnerability Escalation) ───────────────────
// I_adjusted = I * (1 + k*V)

export function computeAdjustedScore(
  influenceScore: number,
  vulnerability: VulnerabilityResult,
): number {
  const adjusted = influenceScore * (1 + VULNERABILITY_ESCALATION_K * vulnerability.vulnerabilityScore);
  return Math.min(1, Math.max(0, adjusted));
}

// ─── Classify Influence Level ────────────────────────────────────

export function classifyInfluenceLevel(adjustedScore: number): InfluenceLevel {
  if (adjustedScore >= THRESHOLD_WARNING) return 'warning';
  if (adjustedScore >= THRESHOLD_NONE) return 'informational';
  return 'none';
}
