import type {
  UserDisclosure,
  PersuasionSignal,
  LLMJudgment,
} from './types';
import { buildInfluencePrompt, PRIVACY_ANALYSIS_PROMPT } from './llmPrompts';
import { callLLM, type LLMRequestOptions } from './llmProviders';

export type { LLMRequestOptions } from './llmProviders';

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
    return null;
  }
}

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
