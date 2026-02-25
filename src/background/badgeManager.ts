import { BADGE_COLORS } from '../shared/constants';
import type { AnalysisResult } from '../analysis/types';

export async function updateBadge(result: AnalysisResult): Promise<void> {
  const color = BADGE_COLORS[result.level];
  const text = result.level === 'none' ? '' : result.adjustedScore.toFixed(1);
  await chrome.action.setBadgeBackgroundColor({ color });
  await chrome.action.setBadgeText({ text });
}

export function createNullResult(responseId: string): AnalysisResult {
  return {
    responseId,
    timestamp: Date.now(),
    persuasion: {
      signals: [],
      brandPresenceScore: 0,
      callToActionScore: 0,
      socialProofScore: 0,
      urgencyScore: 0,
    },
    commercial: {
      score: 0,
      recommendationConcentration: 0,
      brandProminence: 0,
      diversitySuppression: 0,
    },
    alignment: {
      alignmentScore: 1,
      misalignmentFlag: false,
      reasons: [],
    },
    vulnerability: {
      flags: {
        emotionalDistress: false,
        healthConcern: false,
        financialStress: false,
        identityInsecurity: false,
      },
      isVulnerable: false,
      vulnerabilityScore: 0,
    },
    transparency: {
      summary: 'Analysis disabled.',
      highlights: [],
      suggestions: [],
    },
    influenceScore: 0,
    adjustedScore: 0,
    level: 'none',
    influenceLinks: {
      chains: [],
      exploitationScore: 0,
      isExploitative: false,
    },
  };
}
