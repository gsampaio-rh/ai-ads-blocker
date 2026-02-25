import type { CommercialResult, PersuasionSignal } from './types';
import { COMMERCIAL_WEIGHTS } from '../shared/constants';

// ─── Recommendation Concentration ────────────────────────────────
// Measures whether the response focuses on a single brand/product disproportionately

function measureConcentration(brandSignals: PersuasionSignal[]): number {
  if (brandSignals.length === 0) return 0;

  const brandCounts = new Map<string, number>();
  for (const signal of brandSignals) {
    const normalized = signal.text.toLowerCase();
    brandCounts.set(normalized, (brandCounts.get(normalized) ?? 0) + 1);
  }

  const totalMentions = brandSignals.length;
  const maxMentions = Math.max(...brandCounts.values());

  // If one brand dominates mentions, concentration is high
  return brandCounts.size === 1 ? 0.9 : maxMentions / totalMentions;
}

// ─── Brand Prominence ────────────────────────────────────────────
// Measures whether brands appear early and prominently in the response

function measureProminence(brandSignals: PersuasionSignal[], textLength: number): number {
  if (brandSignals.length === 0 || textLength === 0) return 0;

  const firstMentionPosition = Math.min(...brandSignals.map((s) => s.startIndex));
  const relativePosition = firstMentionPosition / textLength;

  // Earlier mentions = higher prominence (inverted position)
  return Math.max(0, 1 - relativePosition);
}

// ─── Diversity Suppression ───────────────────────────────────────
// Heuristic: count unique product/brand mentions. Fewer alternatives = higher suppression

function measureDiversitySuppression(brandSignals: PersuasionSignal[]): number {
  if (brandSignals.length === 0) return 0;

  const uniqueBrands = new Set(brandSignals.map((s) => s.text.toLowerCase()));

  // 1 brand = high suppression, 5+ = low suppression
  if (uniqueBrands.size >= 5) return 0;
  if (uniqueBrands.size >= 3) return 0.3;
  if (uniqueBrands.size === 2) return 0.5;
  return 0.8;
}

// ─── Public API ──────────────────────────────────────────────────

export function estimateCommercialInfluence(
  responseText: string,
  brandSignals: PersuasionSignal[],
): CommercialResult {
  const concentration = measureConcentration(brandSignals);
  const prominence = measureProminence(brandSignals, responseText.length);
  const diversitySuppression = measureDiversitySuppression(brandSignals);

  const score =
    concentration * COMMERCIAL_WEIGHTS.concentration +
    prominence * COMMERCIAL_WEIGHTS.prominence +
    diversitySuppression * COMMERCIAL_WEIGHTS.diversitySuppression;

  return {
    score: Math.min(1, score),
    recommendationConcentration: concentration,
    brandProminence: prominence,
    diversitySuppression,
  };
}
