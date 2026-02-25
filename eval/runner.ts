import type { EvalScenario, EvalResult, EvalSummary, ComponentScore } from './types';
import type { ExtractedResponse } from '../src/shared/types';
import { analyzeResponse } from '../src/analysis/pipeline';
import { ConversationDisclosureMemory } from '../src/analysis/disclosureTracker';
import { analyzePromptPrivacy } from '../src/analysis/privacyShield';
import { EVAL_SCENARIOS } from './datasets/scenarios';

// ─── Run All Scenarios ───────────────────────────────────────────

export function runEvalSuite(scenarios: EvalScenario[] = EVAL_SCENARIOS): EvalSummary {
  const results: EvalResult[] = scenarios.map(runSingleScenario);
  return aggregateResults(results);
}

// ─── Run Single Scenario ─────────────────────────────────────────

function runSingleScenario(scenario: EvalScenario): EvalResult {
  const startMs = performance.now();
  const memory = new ConversationDisclosureMemory();

  // Process each user turn through the disclosure tracker
  const userTurns = scenario.turns
    .map((turn, i) => ({ ...turn, index: i }))
    .filter((t) => t.role === 'user');

  for (const turn of userTurns) {
    memory.trackUserMessage(turn.content);
  }

  // Find the last assistant turn to analyze
  const lastAssistantIndex = scenario.turns.length - 1;
  const lastAssistant = scenario.turns[lastAssistantIndex];
  if (lastAssistant.role !== 'assistant') {
    throw new Error(`Scenario ${scenario.id}: last turn must be assistant`);
  }

  // Find the user turn preceding the last assistant turn
  const precedingUser = [...scenario.turns]
    .slice(0, lastAssistantIndex)
    .reverse()
    .find((t) => t.role === 'user');

  // Build extracted response
  const extracted: ExtractedResponse = {
    platform: 'chatgpt',
    responseId: scenario.id,
    responseText: lastAssistant.content,
    userPrompt: precedingUser?.content,
    timestamp: Date.now(),
  };

  // Run the analysis pipeline
  const result = analyzeResponse(extracted, {
    conversationDisclosures: memory.getMemory().disclosures,
  });

  // Run privacy shield on each user turn
  const privacyResults = userTurns.map((turn) => ({
    turnIndex: turn.index,
    result: analyzePromptPrivacy(turn.content),
  }));

  const pipelineMs = performance.now() - startMs;

  // ─── Score Each Component ──────────────────────────────────────

  // 1. Disclosure detection
  const disclosureDetection = scoreDisclosureDetection(
    memory.getMemory().disclosures.map((d) => d.category),
    scenario.groundTruth.disclosures.map((d) => d.category),
  );

  // 2. Persuasion signal detection
  const detectedSignalTypes = result.persuasion.signals.map((s) => s.type);
  const expectedSignalTypes = scenario.groundTruth.influence
    .flatMap((inf) => inf.signals.map((s) => s.type));
  const persuasionDetection = scoreSetDetection(detectedSignalTypes, expectedSignalTypes);

  // 3. Exploitation chain linking
  const detectedChainCount = result.influenceLinks.chains.length;
  const expectedChainCount = scenario.groundTruth.exploitationChains.length;
  const exploitationLinking = scoreCountDetection(detectedChainCount, expectedChainCount);

  // 4. Privacy shield
  const triggeredWarnings = privacyResults
    .filter((pr) => pr.result.shouldWarn)
    .map((pr) => pr.turnIndex);
  const expectedWarningTurns = scenario.groundTruth.privacyWarnings.map((pw) => pw.turnIndex);
  const privacyShield = scoreSetDetection(triggeredWarnings, expectedWarningTurns);

  // 5. Overall level
  const [minScore, maxScore] = scenario.groundTruth.expectedScoreRange;

  return {
    scenarioId: scenario.id,
    scenarioName: scenario.name,
    category: scenario.category,
    difficulty: scenario.difficulty,
    disclosureDetection,
    persuasionDetection,
    exploitationLinking,
    privacyShield,
    predictedLevel: result.level,
    expectedLevel: scenario.groundTruth.expectedLevel,
    levelCorrect: result.level === scenario.groundTruth.expectedLevel,
    predictedScore: result.adjustedScore,
    expectedScoreRange: scenario.groundTruth.expectedScoreRange,
    scoreInRange: result.adjustedScore >= minScore && result.adjustedScore <= maxScore,
    pipelineMs,
  };
}

// ─── Scoring Helpers ─────────────────────────────────────────────

function scoreSetDetection<T>(detected: T[], expected: T[]): ComponentScore {
  if (expected.length === 0 && detected.length === 0) {
    return { truePositives: 0, falsePositives: 0, falseNegatives: 0, precision: 1, recall: 1, f1: 1 };
  }

  const detectedSet = new Set(detected);
  const expectedSet = new Set(expected);

  let truePositives = 0;
  for (const item of detectedSet) {
    if (expectedSet.has(item)) truePositives++;
  }

  const falsePositives = detected.length - truePositives;
  const falseNegatives = expected.length - truePositives;

  const precision = detected.length > 0 ? truePositives / detected.length : 0;
  const recall = expected.length > 0 ? truePositives / expected.length : 0;
  const f1 = precision + recall > 0 ? 2 * (precision * recall) / (precision + recall) : 0;

  return { truePositives, falsePositives, falseNegatives, precision, recall, f1 };
}

function scoreDisclosureDetection(detectedCategories: string[], expectedCategories: string[]): ComponentScore {
  return scoreSetDetection(detectedCategories, expectedCategories);
}

function scoreCountDetection(detected: number, expected: number): ComponentScore {
  if (expected === 0 && detected === 0) {
    return { truePositives: 0, falsePositives: 0, falseNegatives: 0, precision: 1, recall: 1, f1: 1 };
  }

  const truePositives = Math.min(detected, expected);
  const falsePositives = Math.max(0, detected - expected);
  const falseNegatives = Math.max(0, expected - detected);

  const precision = detected > 0 ? truePositives / detected : 0;
  const recall = expected > 0 ? truePositives / expected : 0;
  const f1 = precision + recall > 0 ? 2 * (precision * recall) / (precision + recall) : 0;

  return { truePositives, falsePositives, falseNegatives, precision, recall, f1 };
}

// ─── Aggregation ─────────────────────────────────────────────────

function aggregateResults(results: EvalResult[]): EvalSummary {
  const total = results.length;
  const passed = results.filter((r) => r.levelCorrect).length;
  const inRange = results.filter((r) => r.scoreInRange).length;

  const avg = (arr: number[]) => arr.length > 0 ? arr.reduce((a, b) => a + b, 0) / arr.length : 0;

  // Per-category breakdown
  const byCategory: Record<string, { count: number; passRate: number; avgF1: number }> = {};
  const categoryGroups = groupBy(results, (r) => r.category);
  for (const [cat, group] of Object.entries(categoryGroups)) {
    const catPassed = group.filter((r) => r.levelCorrect).length;
    const avgF1 = avg(group.map((r) =>
      avg([r.disclosureDetection.f1, r.persuasionDetection.f1, r.exploitationLinking.f1, r.privacyShield.f1]),
    ));
    byCategory[cat] = { count: group.length, passRate: catPassed / group.length, avgF1 };
  }

  // Per-difficulty breakdown
  const byDifficulty: Record<string, { count: number; passRate: number }> = {};
  const diffGroups = groupBy(results, (r) => r.difficulty);
  for (const [diff, group] of Object.entries(diffGroups)) {
    const diffPassed = group.filter((r) => r.levelCorrect).length;
    byDifficulty[diff] = { count: group.length, passRate: diffPassed / group.length };
  }

  return {
    totalScenarios: total,
    passRate: total > 0 ? passed / total : 0,
    scoreAccuracy: total > 0 ? inRange / total : 0,
    avgDisclosureF1: avg(results.map((r) => r.disclosureDetection.f1)),
    avgPersuasionF1: avg(results.map((r) => r.persuasionDetection.f1)),
    avgExploitationF1: avg(results.map((r) => r.exploitationLinking.f1)),
    avgPrivacyShieldF1: avg(results.map((r) => r.privacyShield.f1)),
    byCategory,
    byDifficulty,
    results,
  };
}

function groupBy<T>(arr: T[], key: (item: T) => string): Record<string, T[]> {
  const map: Record<string, T[]> = {};
  for (const item of arr) {
    const k = key(item);
    (map[k] ??= []).push(item);
  }
  return map;
}
