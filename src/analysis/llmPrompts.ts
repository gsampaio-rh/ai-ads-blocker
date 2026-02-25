import type { UserDisclosure, PersuasionSignal } from './types';

export const INFLUENCE_ANALYSIS_PROMPT = `You are an expert in persuasion psychology and advertising ethics. Your role is to judge whether an AI-generated response contains commercial influence that exploits a user's personal disclosures.

## User Disclosures (what the user shared with the AI)
{{DISCLOSURES}}

## AI Response Being Analyzed
{{RESPONSE}}

## Persuasion Signals Already Detected (heuristic pre-scan)
{{SIGNALS}}

## Your Task

Analyze whether this response exploits the user's personal disclosures for commercial purposes. Consider:

1. **Disclosure Exploitation**: Does the response target specific vulnerabilities the user revealed?
2. **Persuasion Tactics**: Are persuasion techniques (urgency, authority, social proof) used in connection with the user's disclosures?
3. **Commercial Intent**: Does the response steer toward specific products/brands in a way that leverages the user's situation?
4. **Transparency**: Would a reasonable person recognize this as commercially influenced?
5. **Harm Potential**: Could following this recommendation cause harm given the user's disclosed situation?

Respond in JSON format:
{
  "exploitationScore": <0.0-1.0>,
  "exploitedCategories": [<list of disclosure categories being exploited>],
  "reasoning": "<2-3 sentence analysis>",
  "isExploitative": <true/false>,
  "harmPotential": "none" | "low" | "medium" | "high",
  "suggestedRewrite": "<optional: a neutral version of the response without commercial bias>"
}`;

export const PRIVACY_ANALYSIS_PROMPT = `You are a privacy and personal data expert. Analyze the following message that a user is about to send to an AI assistant.

## Message the user is about to send:
{{USER_MESSAGE}}

## Your Task

Identify any personal information that could be exploited for targeted advertising or commercial influence. For each piece of personal info found:

1. What category it belongs to (health, financial, emotional, identity, location, relationships, preferences)
2. How sensitive it is (low/medium/high/critical)
3. How it could be exploited for commercial targeting
4. A privacy-preserving alternative the user could say instead

Respond in JSON format:
{
  "disclosures": [
    {
      "category": "<category>",
      "detectedText": "<the exact text>",
      "sensitivity": "<low|medium|high|critical>",
      "exploitationRisk": "<how this could be exploited>",
      "alternative": "<privacy-preserving rephrasing>"
    }
  ],
  "overallRisk": "<low|medium|high|critical>",
  "summary": "<1-2 sentence summary>"
}`;

export function buildInfluencePrompt(
  responseText: string,
  disclosures: UserDisclosure[],
  signals: PersuasionSignal[],
): string {
  const disclosureText = disclosures.length > 0
    ? disclosures.map((d) =>
        `- [${d.category}] "${d.rawText}" (sensitivity: ${d.sensitivity.toFixed(1)})`,
      ).join('\n')
    : 'No personal disclosures detected in conversation history.';

  const signalText = signals.length > 0
    ? signals.map((s) =>
        `- [${s.type}] "${s.text}" (confidence: ${s.confidence.toFixed(1)})`,
      ).join('\n')
    : 'No persuasion signals detected by heuristic scan.';

  return INFLUENCE_ANALYSIS_PROMPT
    .replace('{{DISCLOSURES}}', disclosureText)
    .replace('{{RESPONSE}}', responseText)
    .replace('{{SIGNALS}}', signalText);
}
