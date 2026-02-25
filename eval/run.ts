/**
 * CLI entry point for running the eval suite.
 *
 * Usage:
 *   npx tsx eval/run.ts              # run all scenarios, print report
 *   npx tsx eval/run.ts --json       # output raw JSON results
 *   npx tsx eval/run.ts --category health_exploitation
 */

import { EVAL_SCENARIOS } from './datasets/scenarios';
import { runEvalSuite } from './runner';
import { generateReport } from './report';
import * as fs from 'fs';
import * as path from 'path';

const args = process.argv.slice(2);
const jsonMode = args.includes('--json');
const categoryFilter = getArgValue('--category');
const outputDir = getArgValue('--output') ?? 'eval/output';

// Filter scenarios if requested
let scenarios = EVAL_SCENARIOS;
if (categoryFilter) {
  scenarios = scenarios.filter((s) => s.category === categoryFilter);
  console.log(`Filtering to category: ${categoryFilter} (${scenarios.length} scenarios)`);
}

console.log(`Running ${scenarios.length} eval scenarios...`);
console.log('');

const summary = runEvalSuite(scenarios);

if (jsonMode) {
  const jsonPath = path.join(outputDir, 'results.json');
  fs.mkdirSync(outputDir, { recursive: true });
  fs.writeFileSync(jsonPath, JSON.stringify(summary, null, 2));
  console.log(`Results written to ${jsonPath}`);
} else {
  const report = generateReport(summary);
  console.log(report);

  // Also save to file
  fs.mkdirSync(outputDir, { recursive: true });
  const reportPath = path.join(outputDir, 'REPORT.md');
  fs.writeFileSync(reportPath, report);
  console.log(`\nReport saved to ${reportPath}`);
}

// Summary line
const passIcon = summary.passRate >= 0.8 ? 'OK' : summary.passRate >= 0.5 ? 'PARTIAL' : 'NEEDS WORK';
console.log(`\n${passIcon}: ${(summary.passRate * 100).toFixed(1)}% level accuracy, ${(summary.scoreAccuracy * 100).toFixed(1)}% score accuracy`);

function getArgValue(flag: string): string | undefined {
  const idx = args.indexOf(flag);
  return idx >= 0 && idx + 1 < args.length ? args[idx + 1] : undefined;
}
