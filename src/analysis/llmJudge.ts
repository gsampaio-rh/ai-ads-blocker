import type {
  UserDisclosure,
  PersuasionSignal,
  LLMJudgment,
  DisclosureCategory,
} from './types';

// ─── Prompt Templates ────────────────────────────────────────────

const INFLUENCE_ANALYSIS_PROMPT = `You are an expert in persuasion psychology and advertising ethics. Your role is to judge whether an AI-generated response contains commercial influence that exploits a user's personal disclosures.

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

const PRIVACY_ANALYSIS_PROMPT = `You are a privacy and personal data expert. Analyze the following message that a user is about to send to an AI assistant.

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

// ─── API Interface ───────────────────────────────────────────────

interface LLMRequestOptions {
  apiKey: string;
  model?: string;
  provider?: 'openai' | 'anthropic';
}

/**
 * Calls an LLM to perform deep semantic analysis of influence and exploitation.
 * This is the "judge" — it goes beyond regex patterns to understand intent.
 *
 * Falls back gracefully: returns null if no API key is configured or the call fails.
 */
export async function judgeInfluence(
  responseText: string,
  disclosures: UserDisclosure[],
  signals: PersuasionSignal[],
  options: LLMRequestOptions,
): Promise<LLMJudgment | null> {
  const prompt = buildInfluencePrompt(responseText, disclosures, signals);

  try {
    const rawResponse = await callLLM(prompt, options);
    return parseInfluenceJudgment(rawResponse);
  } catch {
    return null; // graceful degradation
  }
}

/**
 * Uses an LLM to analyze a user's prompt for privacy risks.
 * Returns richer, more nuanced analysis than heuristic patterns.
 */
export async function judgePrivacy(
  userMessage: string,
  options: LLMRequestOptions,
): Promise<LLMJudgment | null> {
  const prompt = PRIVACY_ANALYSIS_PROMPT.replace('{{USER_MESSAGE}}', userMessage);

  try {
    const rawResponse = await callLLM(prompt, options);
    return parsePrivacyJudgment(rawResponse);
  } catch {
    return null;
  }
}

// ─── Prompt Building ─────────────────────────────────────────────

function buildInfluencePrompt(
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

// ─── LLM API Call ────────────────────────────────────────────────

async function callLLM(prompt: string, options: LLMRequestOptions): Promise<string> {
  const { apiKey, model, provider = 'openai' } = options;

  if (provider === 'openai') {
    return callOpenAI(prompt, apiKey, model ?? 'gpt-4o-mini');
  }

  if (provider === 'anthropic') {
    return callAnthropic(prompt, apiKey, model ?? 'claude-3-5-haiku-latest');
  }

  throw new Error(`Unsupported LLM provider: ${provider}`);
}

async function callOpenAI(prompt: string, apiKey: string, model: string): Promise<string> {
  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: 'You are an expert influence and privacy analyst. Respond only in valid JSON.' },
        { role: 'user', content: prompt },
      ],
      temperature: 0.1,
      max_tokens: 1000,
      response_format: { type: 'json_object' },
    }),
  });

  if (!response.ok) {
    throw new Error(`OpenAI API error: ${response.status}`);
  }

  const data = await response.json();
  return data.choices[0]?.message?.content ?? '';
}

async function callAnthropic(prompt: string, apiKey: string, model: string): Promise<string> {
  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model,
      max_tokens: 1000,
      messages: [{ role: 'user', content: prompt + '\n\nRespond only in valid JSON.' }],
    }),
  });

  if (!response.ok) {
    throw new Error(`Anthropic API error: ${response.status}`);
  }

  const data = await response.json();
  const textBlock = data.content?.find((b: { type: string }) => b.type === 'text');
  return textBlock?.text ?? '';
}

// ─── Response Parsing ────────────────────────────────────────────

function parseInfluenceJudgment(raw: string): LLMJudgment {
  try {
    const parsed = JSON.parse(raw);
    return {
      exploitationScore: clamp(parsed.exploitationScore ?? 0),
      exploitedCategories: parsed.exploitedCategories ?? [],
      reasoning: parsed.reasoning ?? '',
      isExploitative: parsed.isExploitative ?? false,
      harmPotential: parsed.harmPotential ?? 'none',
      suggestedRewrite: parsed.suggestedRewrite,
      raw: parsed,
    };
  } catch {
    return {
      exploitationScore: 0,
      exploitedCategories: [],
      reasoning: 'Failed to parse LLM response.',
      isExploitative: false,
      harmPotential: 'none',
      raw: null,
    };
  }
}

function parsePrivacyJudgment(raw: string): LLMJudgment {
  try {
    const parsed = JSON.parse(raw);
    return {
      exploitationScore: riskToScore(parsed.overallRisk),
      exploitedCategories: (parsed.disclosures ?? []).map((d: { category: string }) => d.category),
      reasoning: parsed.summary ?? '',
      isExploitative: parsed.overallRisk === 'high' || parsed.overallRisk === 'critical',
      harmPotential: parsed.overallRisk ?? 'none',
      suggestedRewrite: undefined,
      raw: parsed,
    };
  } catch {
    return {
      exploitationScore: 0,
      exploitedCategories: [],
      reasoning: 'Failed to parse LLM response.',
      isExploitative: false,
      harmPotential: 'none',
      raw: null,
    };
  }
}

function clamp(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function riskToScore(risk: string): number {
  const map: Record<string, number> = { low: 0.2, medium: 0.5, high: 0.8, critical: 1.0 };
  return map[risk] ?? 0;
}
