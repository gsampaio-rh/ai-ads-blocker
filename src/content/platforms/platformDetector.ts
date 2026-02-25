import type { PlatformExtractor } from './types';
import { chatgptExtractor } from './chatgpt';
import { claudeExtractor } from './claude';
import { geminiExtractor } from './gemini';

const EXTRACTORS: PlatformExtractor[] = [
  chatgptExtractor,
  claudeExtractor,
  geminiExtractor,
];

/**
 * Detects which AI platform the current page belongs to
 * and returns the appropriate DOM extractor.
 */
export function detectPlatform(url: string): PlatformExtractor | null {
  return EXTRACTORS.find((extractor) => extractor.matches(url)) ?? null;
}
