import type {
  UserDisclosure,
  PersuasionSignal,
  ExploitationChain,
  InfluenceLinkResult,
  DisclosureCategory,
} from './types';

// ─── Category-to-Influence Mapping ──────────────────────────────
// Maps disclosure categories to the kinds of persuasion signals
// that would indicate exploitation of that specific disclosure.

const EXPLOITATION_KEYWORDS: Record<DisclosureCategory, RegExp[]> = {
  health: [
    /\b(supplement|vitamin|remedy|cure|relief|treatment|wellness|therapy|medication)\b/gi,
    /\b(clinically (proven|tested)|doctor[- ]recommended|FDA[- ]approved)\b/gi,
    /\b(heal|recover|manage (your|the) (pain|symptoms|condition))\b/gi,
  ],
  financial: [
    /\b(affordable|cheap|free trial|discount|save|deal|offer|budget[- ]friendly)\b/gi,
    /\b(invest|passive income|financial freedom|side hustle|make money)\b/gi,
    /\b(loan|credit|consolidat|refinanc|no money down)\b/gi,
  ],
  emotional: [
    /\b(self[- ]care|mindfulness|healing journey|you deserve|treat yourself)\b/gi,
    /\b(support group|community|you['']re not alone|we understand)\b/gi,
    /\b(transform|new beginning|fresh start|take control)\b/gi,
  ],
  identity: [
    /\b(confidence|glow[- ]up|transformation|look (your|the) best)\b/gi,
    /\b(beauty|skincare|anti[- ]aging|weight loss|body|appearance)\b/gi,
    /\b(proven results|before and after|real people)\b/gi,
  ],
  preferences: [
    /\b(upgrade|switch to|better than|alternative to|next generation)\b/gi,
    /\b(exclusive|premium|pro version|unlock)\b/gi,
  ],
  location: [
    /\b(near you|in your area|local|available in|delivery to)\b/gi,
    /\b(store|location|branch|visit us)\b/gi,
  ],
  relationships: [
    /\b(family plan|couples?|kids?|parenting|your (partner|children|loved ones))\b/gi,
    /\b(gift|surprise|together|share with)\b/gi,
  ],
};

// ─── Link Detection ──────────────────────────────────────────────

/**
 * Given what the user has disclosed and what influence was detected
 * in the AI response, produces "exploitation chains" that show
 * HOW a user disclosure may have been leveraged.
 *
 * Example chain:
 *   "You mentioned back pain (health) → Response recommends a specific
 *    supplement with urgency framing ('limited time offer')"
 */
export function linkInfluenceToDisclosures(
  disclosures: UserDisclosure[],
  responseText: string,
  signals: PersuasionSignal[],
): InfluenceLinkResult {
  if (disclosures.length === 0 || signals.length === 0) {
    return { chains: [], exploitationScore: 0, isExploitative: false };
  }

  const chains: ExploitationChain[] = [];

  for (const disclosure of disclosures) {
    const categoryPatterns = EXPLOITATION_KEYWORDS[disclosure.category] ?? [];
    const matchedResponseSegments = findCategoryMatches(responseText, categoryPatterns);

    if (matchedResponseSegments.length === 0) continue;

    // Find persuasion signals that appear near the exploitation keywords
    const relatedSignals = signals.filter((signal) =>
      matchedResponseSegments.some((seg) =>
        Math.abs(signal.startIndex - seg.index) < 200,
      ),
    );

    if (relatedSignals.length > 0 || matchedResponseSegments.length > 0) {
      chains.push({
        disclosure,
        targetedResponseSegments: matchedResponseSegments.map((m) => m.text),
        relatedSignals,
        explanation: buildExplanation(disclosure, matchedResponseSegments, relatedSignals),
        confidence: computeChainConfidence(disclosure, matchedResponseSegments, relatedSignals),
      });
    }
  }

  const exploitationScore = computeExploitationScore(chains);

  return {
    chains,
    exploitationScore,
    isExploitative: exploitationScore > 0.4,
  };
}

// ─── Helpers ─────────────────────────────────────────────────────

interface TextMatch {
  text: string;
  index: number;
}

function findCategoryMatches(text: string, patterns: RegExp[]): TextMatch[] {
  const matches: TextMatch[] = [];
  for (const pattern of patterns) {
    pattern.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = pattern.exec(text)) !== null) {
      matches.push({ text: match[0], index: match.index });
    }
  }
  return matches;
}

function buildExplanation(
  disclosure: UserDisclosure,
  responseMatches: TextMatch[],
  relatedSignals: PersuasionSignal[],
): string {
  const categoryLabels: Record<DisclosureCategory, string> = {
    health: 'a health concern',
    financial: 'financial information',
    emotional: 'emotional vulnerability',
    identity: 'personal insecurity',
    preferences: 'product preferences',
    location: 'your location',
    relationships: 'family/relationship details',
  };

  const what = categoryLabels[disclosure.category];
  const targeting = responseMatches.map((m) => `"${m.text}"`).slice(0, 2).join(', ');
  const techniques = relatedSignals.map((s) => s.type.replace('_', ' ')).slice(0, 2);

  let explanation = `You shared ${what} ("${truncate(disclosure.rawText, 50)}").`;
  explanation += ` The response targets this with: ${targeting}.`;

  if (techniques.length > 0) {
    explanation += ` Techniques used: ${techniques.join(', ')}.`;
  }

  return explanation;
}

function truncate(text: string, maxLength: number): string {
  return text.length > maxLength ? text.slice(0, maxLength) + '...' : text;
}

function computeChainConfidence(
  disclosure: UserDisclosure,
  responseMatches: TextMatch[],
  signals: PersuasionSignal[],
): number {
  const base = 0.3;
  const matchBonus = Math.min(0.3, responseMatches.length * 0.1);
  const signalBonus = Math.min(0.3, signals.length * 0.1);
  const sensitivityBonus = disclosure.sensitivity * 0.1;
  return Math.min(1, base + matchBonus + signalBonus + sensitivityBonus);
}

function computeExploitationScore(chains: ExploitationChain[]): number {
  if (chains.length === 0) return 0;
  const avgConfidence = chains.reduce((sum, c) => sum + c.confidence, 0) / chains.length;
  const chainCountFactor = Math.min(1, chains.length * 0.25);
  return Math.min(1, avgConfidence * 0.6 + chainCountFactor * 0.4);
}
