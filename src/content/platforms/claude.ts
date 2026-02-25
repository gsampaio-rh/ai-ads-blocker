import type { PlatformExtractor } from './types';
import { hashCode } from '../../shared/utils';

export const claudeExtractor: PlatformExtractor = {
  platform: 'claude',

  matches(url: string): boolean {
    return url.includes('claude.ai');
  },

  getResponseContainerSelector(): string {
    // Claude uses a font-claude-message class for assistant messages
    return '[data-is-streaming], .font-claude-message';
  },

  extractResponseText(element: Element): string | null {
    return element.textContent?.trim() ?? null;
  },

  extractUserPrompt(responseElement: Element): string | null {
    const parent = responseElement.parentElement;
    if (!parent) return null;

    const siblings = Array.from(parent.children);
    const idx = siblings.indexOf(responseElement);

    // Look for the previous human message
    for (let i = idx - 1; i >= 0; i--) {
      const el = siblings[i];
      if (el.querySelector('[data-is-human-message]') || el.classList.contains('font-user-message')) {
        return el.textContent?.trim() ?? null;
      }
    }

    return null;
  },

  getResponseId(element: Element): string {
    return `claude-${hashCode(element.textContent ?? '')}`;
  },

  getOverlayAnchor(element: Element): Element | null {
    return element;
  },

  getInputElement(): HTMLElement | null {
    return document.querySelector('[contenteditable="true"]') as HTMLElement | null;
  },

  getSendButton(): HTMLElement | null {
    return document.querySelector('button[aria-label="Send Message"]') as HTMLElement | null;
  },

  getInputContainer(): HTMLElement | null {
    const input = this.getInputElement();
    return input?.closest('form') as HTMLElement | null
      ?? input?.parentElement ?? null;
  },
};
