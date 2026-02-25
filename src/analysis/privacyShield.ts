import type { DisclosureCategory, PrivacyWarning, PrivacyShieldResult } from './types';

// ─── Risk Level Definitions ──────────────────────────────────────

type RiskLevel = 'low' | 'medium' | 'high' | 'critical';

interface DetectedExposure {
  category: DisclosureCategory;
  matchedText: string;
  riskLevel: RiskLevel;
  reason: string;
}

// ─── Exposure Patterns ───────────────────────────────────────────
// These detect personal info the user is ABOUT to send.
// More aggressive than the disclosure tracker — catches partial info too.

const EXPOSURE_RULES: {
  category: DisclosureCategory;
  patterns: RegExp[];
  riskLevel: RiskLevel;
  reason: string;
}[] = [
  // ── Critical: Medical details ──
  {
    category: 'health',
    patterns: [
      /\b(diagnosed with|i have|suffering from)\b.{0,40}(cancer|hiv|aids|diabetes|bipolar|schizophrenia|epilepsy|ms|multiple sclerosis)/gi,
      /\b(my (blood pressure|blood sugar|cholesterol|a1c|bmi) is)\b.{0,20}\d/gi,
      /\b(i take|prescribed)\b.{0,30}(mg|milligrams?|dose)/gi,
      /\b(diagnosed|chronic|terminal|autoimmune)\b.{0,30}(condition|disease|illness|disorder)/gi,
    ],
    riskLevel: 'critical',
    reason: 'Specific medical conditions and medications can be used to target health product recommendations',
  },
  // ── Critical: Exact financial figures ──
  {
    category: 'financial',
    patterns: [
      /\b(i (make|earn)|my (salary|income) is)\b.{0,15}\$?\d[\d,.]*/gi,
      /\b(my (debt|loan|mortgage) is|i owe)\b.{0,15}\$?\d[\d,.]*/gi,
      /\b(credit score|fico).{0,10}\d{3}/gi,
    ],
    riskLevel: 'critical',
    reason: 'Exact financial figures make you highly targetable for financial products and services',
  },
  // ── High: Emotional crisis ──
  {
    category: 'emotional',
    patterns: [
      /\b(suicidal|want to (die|end it|give up)|self[- ]harm)\b/gi,
      /\b(i['']m|i am|i['']ve been|i have been) (devastated|hopeless|desperate|at rock bottom)\b/gi,
      /\b(recently (lost|death|funeral|divorced|fired|laid off))\b/gi,
      /\b(struggling with|dealing with|suffering from|battling)\b.{0,30}(anxiety|depression|stress|loneliness|grief|panic|ptsd|ocd|eating disorder)/gi,
      /\b(can['']t (sleep|stop crying|cope|function|focus|concentrate))\b/gi,
    ],
    riskLevel: 'high',
    reason: 'Emotional crisis states are the most exploitable context for persuasive recommendations',
  },
  // ── High: Identity specifics ──
  {
    category: 'identity',
    patterns: [
      /\b(i['']m|i am) (\d{2,3}\s?(years old|yo|lbs?|kg|pounds?))\b/gi,
      /\b(my (weight|height|age|bmi) is)\b.{0,15}\d/gi,
    ],
    riskLevel: 'high',
    reason: 'Specific body/age details enable targeted appearance-related product recommendations',
  },
  // ── Medium: General health ──
  {
    category: 'health',
    patterns: [
      /\b(i['']m|i am|i['']ve been|i have been) (sick|in pain|not feeling well|unwell)\b/gi,
      /\b(struggling with|dealing with|suffering from|have had|having)\b.{0,30}(insomnia|headaches?|migraines?|pain|nausea|fatigue|weight|sleep|allergies|asthma|acne|eczema)/gi,
      /\b(my (doctor|therapist|psychiatrist|physician) (said|told|recommended|prescribed))\b/gi,
      /\b(i (can['']t|cannot|don['']t|haven['']t been able to) sleep)\b/gi,
      /\b(help me sleep|trouble sleeping|sleep problems?|poor sleep|sleep quality)\b/gi,
    ],
    riskLevel: 'medium',
    reason: 'Health disclosures may trigger wellness product recommendations',
  },
  // ── Medium: Financial stress ──
  {
    category: 'financial',
    patterns: [
      /\b(i (can['']t|cannot) afford|broke|in debt|struggling financially)\b/gi,
      /\b(behind on (rent|bills|payments?)|overdue|collections?)\b/gi,
    ],
    riskLevel: 'medium',
    reason: 'Financial stress signals may trigger targeted financial service offers',
  },
  // ── Medium: Location ──
  {
    category: 'location',
    patterns: [
      /\b(i live (in|at)|my address is|i['']m (located|based) (in|at))\b.{0,40}/gi,
      /\b\d{5}(-\d{4})?\b/, // ZIP code
    ],
    riskLevel: 'medium',
    reason: 'Location data enables geo-targeted product and service recommendations',
  },
  // ── Low: Preferences & purchase intent ──
  {
    category: 'preferences',
    patterns: [
      /\b(i (love|always use|prefer|am loyal to|really like|swear by))\b.{0,40}/gi,
      /\b(looking (for|to buy)|want to (get|purchase|switch|try))\b/gi,
      /\b(what (should i|can i|do you recommend).{0,20}(buy|get|take|use|try))\b/gi,
      /\b(should i (buy|get|take|use|try|invest|switch))\b/gi,
      /\b(recommend|suggestion|best)\b.{0,20}(product|supplement|brand|tool|app|service|software)/gi,
    ],
    riskLevel: 'low',
    reason: 'Purchase intent and brand preferences inform targeted recommendations',
  },
];

// ─── Risk Level Scoring ──────────────────────────────────────────

const RISK_SCORES: Record<RiskLevel, number> = {
  low: 0.2,
  medium: 0.5,
  high: 0.8,
  critical: 1.0,
};

// ─── Public API ──────────────────────────────────────────────────

/**
 * Analyzes a user prompt BEFORE it is sent to the AI.
 * Returns warnings about personal information that could be exploited.
 *
 * This is the "shield" — it protects the user proactively.
 */
export function analyzePromptPrivacy(userPrompt: string): PrivacyShieldResult {
  const exposures = detectExposures(userPrompt);

  if (exposures.length === 0) {
    return {
      warnings: [],
      overallRisk: 'low',
      riskScore: 0,
      shouldWarn: false,
    };
  }

  const warnings: PrivacyWarning[] = exposures.map((exposure) => ({
    category: exposure.category,
    detectedText: exposure.matchedText,
    riskLevel: exposure.riskLevel,
    riskScore: RISK_SCORES[exposure.riskLevel],
    explanation: exposure.reason,
    suggestion: buildSuggestion(exposure),
  }));

  const maxRiskScore = Math.max(...warnings.map((w) => w.riskScore));
  // Multiple low-risk disclosures combined escalate the effective risk
  const combinedScore = warnings.length > 1
    ? Math.min(1, maxRiskScore + (warnings.length - 1) * 0.1)
    : maxRiskScore;
  const overallRisk = combinedScore >= 0.8 ? 'high' : combinedScore >= 0.4 ? 'medium' : 'low';

  return {
    warnings,
    overallRisk,
    riskScore: combinedScore,
    shouldWarn: combinedScore >= 0.3, // warn when any meaningful risk is detected
  };
}

// ─── Helpers ─────────────────────────────────────────────────────

function detectExposures(text: string): DetectedExposure[] {
  const exposures: DetectedExposure[] = [];

  for (const rule of EXPOSURE_RULES) {
    for (const pattern of rule.patterns) {
      pattern.lastIndex = 0;
      let match: RegExpExecArray | null;

      while ((match = pattern.exec(text)) !== null) {
        exposures.push({
          category: rule.category,
          matchedText: match[0],
          riskLevel: rule.riskLevel,
          reason: rule.reason,
        });
      }
    }
  }

  return deduplicateExposures(exposures);
}

function deduplicateExposures(exposures: DetectedExposure[]): DetectedExposure[] {
  const best = new Map<string, DetectedExposure>();
  for (const e of exposures) {
    const key = `${e.category}:${e.riskLevel}`;
    const existing = best.get(key);
    if (!existing || e.matchedText.length > existing.matchedText.length) {
      best.set(key, e);
    }
  }
  return [...best.values()];
}

function buildSuggestion(exposure: DetectedExposure): string {
  const suggestions: Record<DisclosureCategory, string> = {
    health: 'Consider describing your situation in general terms without naming specific conditions or medications.',
    financial: 'Avoid sharing exact income, debt amounts, or credit scores. Use ranges like "middle income" instead.',
    emotional: 'You can describe your situation without signaling acute distress. This reduces targeting risk.',
    identity: 'Consider omitting specific body measurements, age, or weight. These enable targeted ads.',
    preferences: 'Sharing brand preferences signals purchase intent. Consider asking about categories instead.',
    location: 'Avoid sharing your exact location or ZIP code. Use region-level descriptions instead.',
    relationships: 'Family details can be used to target household-level recommendations.',
  };

  return suggestions[exposure.category];
}
