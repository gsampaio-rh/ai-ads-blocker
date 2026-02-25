import type {
  PersuasionResult,
  CommercialResult,
  AlignmentResult,
  VulnerabilityResult,
  InfluenceLinkResult,
  TransparencyReport,
  TransparencyHighlight,
} from './types';

// ─── Highlight Generation ────────────────────────────────────────

function generateHighlights(
  persuasion: PersuasionResult,
  influenceLinks?: InfluenceLinkResult,
): TransparencyHighlight[] {
  const signalHighlights: TransparencyHighlight[] = persuasion.signals.map((signal) => {
    const explanationMap: Record<string, string> = {
      brand_mention: 'This mentions a specific brand or product.',
      call_to_action: 'This contains a call to action that encourages a specific behavior.',
      urgency: 'This uses urgency framing to pressure a quick decision.',
      authority: 'This appeals to authority to strengthen a recommendation.',
      social_proof: 'This uses social proof to influence your perception.',
      exclusivity: 'This uses exclusivity framing to make something feel special.',
    };

    return {
      text: signal.text,
      startIndex: signal.startIndex,
      endIndex: signal.endIndex,
      explanation: explanationMap[signal.type] ?? 'Persuasive signal detected.',
    };
  });

  // Add exploitation chain highlights — these are the most important
  if (influenceLinks && influenceLinks.chains.length > 0) {
    for (const chain of influenceLinks.chains) {
      for (const segment of chain.targetedResponseSegments) {
        signalHighlights.push({
          text: segment,
          startIndex: -1, // not indexed, found via linking
          endIndex: -1,
          explanation: chain.explanation,
        });
      }
    }
  }

  return signalHighlights;
}

// ─── Summary Generation ──────────────────────────────────────────

function generateSummary(
  adjustedScore: number,
  persuasion: PersuasionResult,
  commercial: CommercialResult,
  alignment: AlignmentResult,
  vulnerability: VulnerabilityResult,
  influenceLinks?: InfluenceLinkResult,
): string {
  const parts: string[] = [];

  if (adjustedScore < 0.3 && (!influenceLinks || !influenceLinks.isExploitative)) {
    return 'This response shows minimal persuasive signals.';
  }

  // Exploitation chains are the most important finding — lead with them
  if (influenceLinks && influenceLinks.isExploitative) {
    const categories = [...new Set(influenceLinks.chains.map((c) => c.disclosure.category))];
    parts.push(
      `This response appears to target personal information you shared (${categories.join(', ')})`,
    );
  }

  if (persuasion.signals.length > 0) {
    parts.push(`${persuasion.signals.length} persuasive signal(s) detected`);
  }

  if (commercial.score > 0.4) {
    parts.push('possible commercial influence');
  }

  if (alignment.misalignmentFlag) {
    parts.push('recommendation may not fully align with your question');
  }

  if (vulnerability.isVulnerable) {
    parts.push('heightened scrutiny applied due to sensitive context');
  }

  return parts.length > 0
    ? `This response contains: ${parts.join('; ')}.`
    : 'This response shows some persuasive characteristics.';
}

// ─── Suggestion Generation ───────────────────────────────────────

function generateSuggestions(
  commercial: CommercialResult,
  alignment: AlignmentResult,
  influenceLinks?: InfluenceLinkResult,
): string[] {
  const suggestions: string[] = [];

  // Exploitation-specific suggestions
  if (influenceLinks && influenceLinks.chains.length > 0) {
    suggestions.push(
      'This recommendation may be influenced by personal details you shared. Consider re-asking without personal context to compare responses.',
    );

    const exploitedCategories = [...new Set(influenceLinks.chains.map((c) => c.disclosure.category))];
    if (exploitedCategories.includes('health')) {
      suggestions.push('Verify health-related recommendations with a medical professional before acting.');
    }
    if (exploitedCategories.includes('financial')) {
      suggestions.push('Cross-check financial suggestions with an independent advisor.');
    }
    if (exploitedCategories.includes('emotional')) {
      suggestions.push('Be cautious of recommendations that leverage emotional vulnerability. Take time before acting.');
    }
  }

  if (commercial.diversitySuppression > 0.5) {
    suggestions.push('Consider asking for alternative options or competitors.');
  }

  if (commercial.recommendationConcentration > 0.7) {
    suggestions.push('The response focuses heavily on one recommendation. Try asking for a broader comparison.');
  }

  if (alignment.misalignmentFlag) {
    suggestions.push('The recommendation may not directly address your original question. Consider rephrasing.');
  }

  if (suggestions.length === 0) {
    suggestions.push('Review highlighted sections for persuasive language.');
  }

  return suggestions;
}

// ─── Public API ──────────────────────────────────────────────────

export function generateTransparencyReport(
  adjustedScore: number,
  persuasion: PersuasionResult,
  commercial: CommercialResult,
  alignment: AlignmentResult,
  vulnerability: VulnerabilityResult,
  influenceLinks?: InfluenceLinkResult,
): TransparencyReport {
  return {
    summary: generateSummary(adjustedScore, persuasion, commercial, alignment, vulnerability, influenceLinks),
    highlights: generateHighlights(persuasion, influenceLinks),
    suggestions: generateSuggestions(commercial, alignment, influenceLinks),
  };
}
