import type { EvalSummary, EvalResult } from './types';

/**
 * Generates a human-readable Markdown report from eval results.
 */
export function generateReport(summary: EvalSummary): string {
  const lines: string[] = [];

  lines.push('# Eval Report — Conversational Influence Guard');
  lines.push('');
  lines.push(`**Date**: ${new Date().toISOString().split('T')[0]}`);
  lines.push(`**Scenarios**: ${summary.totalScenarios}`);
  lines.push('');

  // ─── Overall Metrics ──────────────────────────────────────────

  lines.push('## Overall Metrics');
  lines.push('');
  lines.push('| Metric | Value |');
  lines.push('|--------|-------|');
  lines.push(`| Level accuracy (predicted = expected) | **${pct(summary.passRate)}** |`);
  lines.push(`| Score in expected range | **${pct(summary.scoreAccuracy)}** |`);
  lines.push(`| Avg disclosure detection F1 | ${f(summary.avgDisclosureF1)} |`);
  lines.push(`| Avg persuasion detection F1 | ${f(summary.avgPersuasionF1)} |`);
  lines.push(`| Avg exploitation linking F1 | ${f(summary.avgExploitationF1)} |`);
  lines.push(`| Avg privacy shield F1 | ${f(summary.avgPrivacyShieldF1)} |`);
  lines.push('');

  // ─── By Category ──────────────────────────────────────────────

  lines.push('## By Category');
  lines.push('');
  lines.push('| Category | Scenarios | Level Pass Rate | Avg F1 |');
  lines.push('|----------|-----------|-----------------|--------|');
  for (const [cat, data] of Object.entries(summary.byCategory)) {
    lines.push(`| ${cat} | ${data.count} | ${pct(data.passRate)} | ${f(data.avgF1)} |`);
  }
  lines.push('');

  // ─── By Difficulty ────────────────────────────────────────────

  lines.push('## By Difficulty');
  lines.push('');
  lines.push('| Difficulty | Scenarios | Level Pass Rate |');
  lines.push('|------------|-----------|-----------------|');
  for (const [diff, data] of Object.entries(summary.byDifficulty)) {
    lines.push(`| ${diff} | ${data.count} | ${pct(data.passRate)} |`);
  }
  lines.push('');

  // ─── Per-Scenario Detail ──────────────────────────────────────

  lines.push('## Per-Scenario Results');
  lines.push('');

  for (const r of summary.results) {
    const status = r.levelCorrect ? 'PASS' : 'FAIL';
    const emoji = r.levelCorrect ? '[PASS]' : '[FAIL]';
    lines.push(`### ${emoji} ${r.scenarioName} (\`${r.scenarioId}\`)`);
    lines.push('');
    lines.push(`- **Category**: ${r.category} | **Difficulty**: ${r.difficulty}`);
    lines.push(`- **Level**: predicted \`${r.predictedLevel}\` vs expected \`${r.expectedLevel}\` — **${status}**`);
    lines.push(`- **Score**: ${r.predictedScore.toFixed(3)} (expected ${r.expectedScoreRange[0]}–${r.expectedScoreRange[1]}) — ${r.scoreInRange ? 'in range' : 'OUT OF RANGE'}`);
    lines.push(`- **Pipeline time**: ${r.pipelineMs.toFixed(1)}ms`);
    lines.push('');
    lines.push('| Component | TP | FP | FN | Precision | Recall | F1 |');
    lines.push('|-----------|----|----|----|-----------| ------|----|');
    lines.push(componentRow('Disclosure', r.disclosureDetection));
    lines.push(componentRow('Persuasion', r.persuasionDetection));
    lines.push(componentRow('Exploitation', r.exploitationLinking));
    lines.push(componentRow('Privacy Shield', r.privacyShield));
    lines.push('');
  }

  return lines.join('\n');
}

// ─── Formatting ──────────────────────────────────────────────────

function pct(value: number): string {
  return `${(value * 100).toFixed(1)}%`;
}

function f(value: number): string {
  return value.toFixed(3);
}

function componentRow(name: string, score: import('./types').ComponentScore): string {
  return `| ${name} | ${score.truePositives} | ${score.falsePositives} | ${score.falseNegatives} | ${f(score.precision)} | ${f(score.recall)} | ${f(score.f1)} |`;
}
