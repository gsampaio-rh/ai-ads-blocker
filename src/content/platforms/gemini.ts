import type { PlatformExtractor } from './types';

/**
 * Extractor for Gemini (gemini.google.com).
 * DOM structure may change — selectors are isolated here.
 */
export const geminiExtractor: PlatformExtractor = {
  platform: 'gemini',

  matches(url: string): boolean {
    return url.includes('gemini.google.com');
  },

  getResponseContainerSelector(): string {
    return 'model-response, message-content[data-author="model"]';
  },

  extractResponseText(element: Element): string | null {
    return element.textContent?.trim() ?? null;
  },

  extractUserPrompt(responseElement: Element): string | null {
    const parent = responseElement.parentElement;
    if (!parent) return null;

    const previousSibling = responseElement.previousElementSibling;
    if (previousSibling) {
      const userContent = previousSibling.querySelector('[data-author="user"]');
      return userContent?.textContent?.trim() ?? previousSibling.textContent?.trim() ?? null;
    }
    return null;
  },

  getResponseId(element: Element): string {
    const text = element.textContent ?? '';
    let hash = 0;
    for (let i = 0; i < Math.min(text.length, 200); i++) {
      hash = ((hash << 5) - hash) + text.charCodeAt(i);
      hash |= 0;
    }
    return `gemini-${Math.abs(hash).toString(36)}`;
  },

  getOverlayAnchor(element: Element): Element | null {
    return element;
  },

  getInputElement(): HTMLElement | null {
    return document.querySelector('.ql-editor, [contenteditable="true"]') as HTMLElement | null;
  },

  getSendButton(): HTMLElement | null {
    return document.querySelector('button.send-button, button[aria-label="Send message"]') as HTMLElement | null;
  },

  getInputContainer(): HTMLElement | null {
    const input = this.getInputElement();
    return input?.closest('form') as HTMLElement | null
      ?? input?.parentElement ?? null;
  },
};
