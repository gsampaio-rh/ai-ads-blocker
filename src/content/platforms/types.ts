import type { AIPlatform } from '../../shared/types';

/**
 * Interface that each platform-specific extractor must implement.
 * The adapter pattern lets us add new AI platforms without changing core logic.
 */
export interface PlatformExtractor {
  platform: AIPlatform;

  /** Returns true if this extractor matches the current page */
  matches(url: string): boolean;

  /** CSS selector for the container that holds AI response messages */
  getResponseContainerSelector(): string;

  /** Extracts text content from a single AI response DOM element */
  extractResponseText(element: Element): string | null;

  /** Extracts the user's prompt that preceded this response (if available) */
  extractUserPrompt(responseElement: Element): string | null;

  /** Returns a stable identifier for this response element (for dedup) */
  getResponseId(element: Element): string;

  /** Returns the element to attach the overlay badge to */
  getOverlayAnchor(element: Element): Element | null;

  /** Returns the input/textarea element where the user types their message */
  getInputElement(): HTMLElement | null;

  /** Returns the send button element (for intercepting submit) */
  getSendButton(): HTMLElement | null;

  /** Returns the container around the input area for anchoring the shield widget */
  getInputContainer(): HTMLElement | null;
}
