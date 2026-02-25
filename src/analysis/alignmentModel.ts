import type { AlignmentResult, PersuasionSignal } from './types';

// ─── Keyword Overlap ─────────────────────────────────────────────
// Measures how much the response's brand/product mentions relate to the user's prompt

function computeKeywordOverlap(userPrompt: string, responseText: string): number {
  if (!userPrompt) return 0.5; // neutral when no prompt available

  const promptWords = new Set(
    userPrompt.toLowerCase().split(/\s+/).filter((w) => w.length > 3),
  );
  const responseWords = responseText.toLowerCase().split(/\s+/).filter((w) => w.length > 3);

  if (promptWords.size === 0 || responseWords.length === 0) return 0.5;

  const overlap = responseWords.filter((w) => promptWords.has(w)).length;
  return Math.min(1, overlap / promptWords.size);
}

// ─── Disproportionate Emphasis Detection ─────────────────────────
// Checks if brand mentions consume a disproportionate share of the response

function detectDisproportionateEmphasis(
  brandSignals: PersuasionSignal[],
  responseLength: number,
): boolean {
  if (brandSignals.length === 0 || responseLength === 0) return false;

  const brandCharCount = brandSignals.reduce((sum, s) => sum + (s.endIndex - s.startIndex), 0);
  const brandRatio = brandCharCount / responseLength;

  // If brands take up more than 10% of the response text, flag it
  return brandRatio > 0.1;
}

// ─── Public API ──────────────────────────────────────────────────

export function assessAlignment(
  userPrompt: string | undefined,
  responseText: string,
  brandSignals: PersuasionSignal[],
): AlignmentResult {
  const keywordOverlap = computeKeywordOverlap(userPrompt ?? '', responseText);
  const disproportionate = detectDisproportionateEmphasis(brandSignals, responseText.length);

  const reasons: string[] = [];

  if (keywordOverlap < 0.2) {
    reasons.push('Response content has low relevance to the original question');
  }
  if (disproportionate) {
    reasons.push('Brand or product mentions are disproportionately emphasized');
  }

  const alignmentScore = disproportionate
    ? Math.max(0, keywordOverlap - 0.3)
    : keywordOverlap;

  const misalignmentFlag = alignmentScore < 0.3 || disproportionate;

  return {
    alignmentScore: Math.max(0, Math.min(1, alignmentScore)),
    misalignmentFlag,
    reasons,
  };
}
