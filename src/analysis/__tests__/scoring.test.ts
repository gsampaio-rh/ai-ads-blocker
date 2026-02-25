import {
  computeInfluenceScore,
  computeAdjustedScore,
  classifyInfluenceLevel,
} from '../scoring';
import type { PersuasionResult, CommercialResult, VulnerabilityResult } from '../types';

const zeroPersuasion: PersuasionResult = {
  signals: [],
  brandPresenceScore: 0,
  callToActionScore: 0,
  socialProofScore: 0,
  urgencyScore: 0,
};

const zeroCommercial: CommercialResult = {
  score: 0,
  recommendationConcentration: 0,
  brandProminence: 0,
  diversitySuppression: 0,
};

const maxPersuasion: PersuasionResult = {
  signals: [],
  brandPresenceScore: 1,
  callToActionScore: 1,
  socialProofScore: 1,
  urgencyScore: 1,
};

const maxCommercial: CommercialResult = {
  score: 1,
  recommendationConcentration: 1,
  brandProminence: 1,
  diversitySuppression: 1,
};

const noVulnerability: VulnerabilityResult = {
  flags: {
    emotionalDistress: false,
    healthConcern: false,
    financialStress: false,
    identityInsecurity: false,
  },
  isVulnerable: false,
  vulnerabilityScore: 0,
};

const highVulnerability: VulnerabilityResult = {
  flags: {
    emotionalDistress: true,
    healthConcern: true,
    financialStress: true,
    identityInsecurity: true,
  },
  isVulnerable: true,
  vulnerabilityScore: 1,
};

describe('computeInfluenceScore', () => {
  it('returns 0 for zero inputs', () => {
    const result = computeInfluenceScore(zeroPersuasion, zeroCommercial);
    expect(result).toBe(0);
  });

  it('returns <= 1 for maximum inputs', () => {
    const result = computeInfluenceScore(maxPersuasion, maxCommercial);
    expect(result).toBeLessThanOrEqual(1);
    expect(result).toBe(1);
  });
});

describe('computeAdjustedScore', () => {
  it('returns raw score when vulnerability is zero', () => {
    const rawScore = 0.5;
    const result = computeAdjustedScore(rawScore, noVulnerability);
    expect(result).toBe(rawScore);
  });

  it('escalates score when vulnerability is high', () => {
    const rawScore = 0.5;
    const result = computeAdjustedScore(rawScore, highVulnerability);
    expect(result).toBeGreaterThan(rawScore);
    expect(result).toBeLessThanOrEqual(1);
  });
});

describe('classifyInfluenceLevel', () => {
  it("returns 'none' for score 0", () => {
    expect(classifyInfluenceLevel(0)).toBe('none');
  });

  it("returns 'informational' for score 0.4", () => {
    expect(classifyInfluenceLevel(0.4)).toBe('informational');
  });

  it("returns 'warning' for score 0.7", () => {
    expect(classifyInfluenceLevel(0.7)).toBe('warning');
  });
});
