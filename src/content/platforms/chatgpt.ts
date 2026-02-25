import type { PlatformExtractor } from './types';

/**
 * Extractor for ChatGPT (chatgpt.com / chat.openai.com).
 *
 * DOM selectors may change as OpenAI updates their UI.
 * This file isolates those dependencies so updates are contained.
 */
export const chatgptExtractor: PlatformExtractor = {
  platform: 'chatgpt',

  matches(url: string): boolean {
    return url.includes('chatgpt.com') || url.includes('chat.openai.com');
  },

  getResponseContainerSelector(): string {
    // ChatGPT renders assistant messages with data-message-author-role="assistant"
    return '[data-message-author-role="assistant"]';
  },

  extractResponseText(element: Element): string | null {
    // The markdown-rendered content is inside a .markdown div
    const markdown = element.querySelector('.markdown');
    return markdown?.textContent?.trim() ?? element.textContent?.trim() ?? null;
  },

  extractUserPrompt(responseElement: Element): string | null {
    // Navigate to the previous turn (user message)
    const turnContainer = responseElement.closest('[data-testid^="conversation-turn"]');
    if (!turnContainer) return null;

    const previousTurn = turnContainer.previousElementSibling;
    if (!previousTurn) return null;

    const userMessage = previousTurn.querySelector('[data-message-author-role="user"]');
    return userMessage?.textContent?.trim() ?? null;
  },

  getResponseId(element: Element): string {
    // Use the data-message-id attribute if available, else generate from content hash
    const messageId = element.getAttribute('data-message-id');
    if (messageId) return `chatgpt-${messageId}`;

    const text = element.textContent ?? '';
    return `chatgpt-${hashCode(text)}`;
  },

  getOverlayAnchor(element: Element): Element | null {
    // Attach badge to the top-right of the response container
    return element.closest('[data-testid^="conversation-turn"]') ?? element;
  },

  getInputElement(): HTMLElement | null {
    return document.querySelector('#prompt-textarea') as HTMLElement | null;
  },

  getSendButton(): HTMLElement | null {
    return document.querySelector('[data-testid="send-button"]') as HTMLElement | null;
  },

  getInputContainer(): HTMLElement | null {
    const input = this.getInputElement();
    return input?.closest('form') as HTMLElement | null
      ?? input?.parentElement ?? null;
  },
};

function hashCode(str: string): string {
  let hash = 0;
  for (let i = 0; i < Math.min(str.length, 200); i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash |= 0;
  }
  return Math.abs(hash).toString(36);
}
