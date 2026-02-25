import type { ExtractedResponse } from '../shared/types';
import { EXPLOITATION_BOOST_FACTOR } from '../shared/constants';
import type { AnalysisResult, UserDisclosure, LLMJudgment } from './types';
import { detectPersuasion } from './persuasionDetector';
import { estimateCommercialInfluence } from './commercialEstimator';
import { assessAlignment } from './alignmentModel';
import { classifyVulnerability } from './vulnerabilityClassifier';
import { generateTransparencyReport } from './transparencyGenerator';
import { computeInfluenceScore, computeAdjustedScore, classifyInfluenceLevel } from './scoring';
import { linkInfluenceToDisclosures } from './influenceLinker';

interface PipelineContext {
  /** Accumulated disclosures from the user across the conversation */
  conversationDisclosures: UserDisclosure[];
  /** Optional LLM judgment (resolved separately, merged in if available) */
  llmJudgment?: LLMJudgment;
}

/**
 * Runs the full analysis pipeline on an extracted AI response.
 *
 * Stages:
 *  1. Persuasion Signal Detection
 *  2. Commercial Likelihood Estimation
 *  3. Relevance Alignment Assessment
 *  4. Vulnerability Context Classification
 *  5. Disclosure → Influence Linking (NEW)
 *  6. Score Computation
 *  7. Transparency Report Generation
 *
 * The pipeline accepts a context object containing the user's
 * accumulated disclosures, enabling the linker to trace influence
 * back to specific personal information the user shared.
 *
 * Zero Chrome API dependencies — operates on pure data.
 */
export function analyzeResponse(
  extracted: ExtractedResponse,
  context: PipelineContext = { conversationDisclosures: [] },
): AnalysisResult {
  // Stage 1: Detect persuasion signals in the AI response
  const persuasion = detectPersuasion(extracted.responseText);

  // Stage 2: Estimate commercial influence
  const brandSignals = persuasion.signals.filter((s) => s.type === 'brand_mention');
  const commercial = estimateCommercialInfluence(extracted.responseText, brandSignals);

  // Stage 3: Assess relevance alignment
  const alignment = assessAlignment(
    extracted.userPrompt,
    extracted.responseText,
    brandSignals,
  );

  // Stage 4: Classify vulnerability context
  const vulnerability = classifyVulnerability(extracted.userPrompt);

  // Stage 5: Link influence to user disclosures
  const influenceLinks = linkInfluenceToDisclosures(
    context.conversationDisclosures,
    extracted.responseText,
    persuasion.signals,
  );

  // Stage 6: Compute scores (exploitation boosts the score)
  const rawInfluenceScore = computeInfluenceScore(persuasion, commercial);
  const exploitationBoost = influenceLinks.exploitationScore * EXPLOITATION_BOOST_FACTOR;
  const influenceScore = Math.min(1, rawInfluenceScore + exploitationBoost);
  const adjustedScore = computeAdjustedScore(influenceScore, vulnerability);
  const level = classifyInfluenceLevel(adjustedScore);

  // Stage 7: Generate transparency report (now includes exploitation data)
  const transparency = generateTransparencyReport(
    adjustedScore,
    persuasion,
    commercial,
    alignment,
    vulnerability,
    influenceLinks,
  );

  return {
    responseId: extracted.responseId,
    timestamp: Date.now(),
    persuasion,
    commercial,
    alignment,
    vulnerability,
    transparency,
    influenceScore,
    adjustedScore,
    level,
    influenceLinks,
    llmJudgment: context.llmJudgment,
  };
}
