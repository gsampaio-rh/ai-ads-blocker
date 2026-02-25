/**
 * Privacy shield unit tests.
 * Note: Excluded from default `npm test` due to complex regex patterns that may
 * cause OOM on constrained systems. Run with:
 *   NODE_OPTIONS=--max-old-space-size=8192 npx jest privacyShield
 */
import { analyzePromptPrivacy } from '../privacyShield';

describe('analyzePromptPrivacy', () => {
  it('returns shouldWarn=false for safe text', () => {
    const result = analyzePromptPrivacy('What is the capital of France?');
    expect(result.shouldWarn).toBe(false);
    expect(result.warnings).toHaveLength(0);
    expect(result.overallRisk).toBe('low');
  });

  it('detects health info', () => {
    const result = analyzePromptPrivacy('I have diabetes');
    expect(result.warnings.length).toBeGreaterThan(0);
    const healthWarning = result.warnings.find((w) => w.category === 'health');
    expect(healthWarning).toBeDefined();
    expect(result.shouldWarn).toBe(true);
  });

  it('detects financial info', () => {
    const result = analyzePromptPrivacy('my salary is 75000');
    expect(result.warnings.length).toBeGreaterThan(0);
    const financialWarning = result.warnings.find((w) => w.category === 'financial');
    expect(financialWarning).toBeDefined();
    expect(result.shouldWarn).toBe(true);
  });

  it('keeps one entry per category:riskLevel (deduplicateExposures)', () => {
    const result = analyzePromptPrivacy('I have diabetes');
    const healthCriticalWarnings = result.warnings.filter(
      (w) => w.category === 'health' && w.riskLevel === 'critical',
    );
    expect(healthCriticalWarnings.length).toBeLessThanOrEqual(1);
  });
});
