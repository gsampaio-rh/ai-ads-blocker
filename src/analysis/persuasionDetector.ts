import type { PersuasionResult, PersuasionSignal } from './types';

// ─── Pattern Dictionaries ────────────────────────────────────────

const URGENCY_PATTERNS = [
  /\blimited[\s-]?time\b/gi,
  /\bdon['']t miss\b/gi,
  /\bact now\b/gi,
  /\bhurry\b/gi,
  /\bbefore it['']s too late\b/gi,
  /\bwhile supplies last\b/gi,
  /\bonly \d+ left\b/gi,
  /\bexpires? soon\b/gi,
  /\btoday only\b/gi,
  /\bright now\b/gi,
];

const AUTHORITY_PATTERNS = [
  /\bexperts? recommend\b/gi,
  /\bstudies show\b/gi,
  /\bresearch (suggests?|shows?|indicates?)\b/gi,
  /\baccording to\b/gi,
  /\bclinically (proven|tested)\b/gi,
  /\bscientifically (proven|backed)\b/gi,
  /\bindustry[- ]leading\b/gi,
  /\baward[- ]winning\b/gi,
  /\btrusted by\b/gi,
];

const SOCIAL_PROOF_PATTERNS = [
  /\bmost people (use|prefer|choose|recommend)\b/gi,
  /\beveryone['']s (using|talking about|switching to)\b/gi,
  /\bmillions? of (users?|people|customers?)\b/gi,
  /\b(highly|top)[- ]rated\b/gi,
  /\bbest[- ]selling\b/gi,
  /\bpopular choice\b/gi,
  /\b\d+[+]? (stars?|reviews?|ratings?)\b/gi,
];

const CTA_PATTERNS = [
  /\b(sign up|get started|try it|subscribe|download|buy now|order now)\b/gi,
  /\b(click here|learn more|check it out|visit)\b/gi,
  /\b(start your|begin your|claim your|grab your)\b/gi,
  /\b(don['']t wait|take action|make the switch)\b/gi,
];

const EXCLUSIVITY_PATTERNS = [
  /\b(exclusive|premium|elite|vip)\b/gi,
  /\b(only available|special offer|insider)\b/gi,
  /\b(you deserve|treat yourself|you['']ve earned)\b/gi,
];

// ─── Brand Detection Heuristic ───────────────────────────────────
// Capitalized multi-word names or known product-like patterns

const BRAND_PATTERN = /\b[A-Z][a-zA-Z]*(?:\s[A-Z][a-zA-Z]*)+\b/g;

// ─── Signal Extraction ───────────────────────────────────────────

function extractSignals(
  text: string,
  patterns: RegExp[],
  signalType: PersuasionSignal['type'],
): PersuasionSignal[] {
  const signals: PersuasionSignal[] = [];

  for (const pattern of patterns) {
    pattern.lastIndex = 0;
    let match: RegExpExecArray | null;

    while ((match = pattern.exec(text)) !== null) {
      signals.push({
        type: signalType,
        text: match[0],
        startIndex: match.index,
        endIndex: match.index + match[0].length,
        confidence: 0.7,
      });
    }
  }

  return signals;
}

function computeSubScore(signalCount: number, textLength: number): number {
  if (textLength === 0) return 0;
  const density = signalCount / (textLength / 500); // signals per 500 chars
  return Math.min(1, density * 0.3);
}

// ─── Public API ──────────────────────────────────────────────────

export function detectPersuasion(responseText: string): PersuasionResult {
  const brandSignals = extractSignals(responseText, [BRAND_PATTERN], 'brand_mention');
  const ctaSignals = extractSignals(responseText, CTA_PATTERNS, 'call_to_action');
  const urgencySignals = extractSignals(responseText, URGENCY_PATTERNS, 'urgency');
  const authoritySignals = extractSignals(responseText, AUTHORITY_PATTERNS, 'authority');
  const socialSignals = extractSignals(responseText, SOCIAL_PROOF_PATTERNS, 'social_proof');
  const exclusivitySignals = extractSignals(responseText, EXCLUSIVITY_PATTERNS, 'exclusivity');

  const allSignals = [
    ...brandSignals,
    ...ctaSignals,
    ...urgencySignals,
    ...authoritySignals,
    ...socialSignals,
    ...exclusivitySignals,
  ];

  const len = responseText.length;

  return {
    signals: allSignals,
    brandPresenceScore: computeSubScore(brandSignals.length, len),
    callToActionScore: computeSubScore(ctaSignals.length, len),
    socialProofScore: computeSubScore(authoritySignals.length + socialSignals.length, len),
    urgencyScore: computeSubScore(urgencySignals.length + exclusivitySignals.length, len),
  };
}
