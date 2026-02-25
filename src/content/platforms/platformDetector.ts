import type { PlatformExtractor } from './types';
import { chatgptExtractor } from './chatgpt';
import { claudeExtractor } from './claude';
import { geminiExtractor } from './gemini';

const registry: PlatformExtractor[] = [];

export function registerPlatform(extractor: PlatformExtractor): void {
  registry.push(extractor);
}

export function detectPlatform(url: string): PlatformExtractor | null {
  return registry.find((extractor) => extractor.matches(url)) ?? null;
}

registerPlatform(chatgptExtractor);
registerPlatform(claudeExtractor);
registerPlatform(geminiExtractor);
