import type { PlatformExtractor } from './platforms/types';
import type { ExtractedResponse } from '../shared/types';
import { OBSERVER_DEBOUNCE_MS, MIN_RESPONSE_LENGTH } from '../shared/constants';

type ResponseCallback = (extracted: ExtractedResponse) => void;

export class ResponseObserver {
  private observer: MutationObserver | null = null;
  private processedIds = new Set<string>();
  private pendingElements = new Map<Element, NodeJS.Timeout>();

  constructor(
    private readonly extractor: PlatformExtractor,
    private readonly onResponse: ResponseCallback,
  ) {}

  start(): void {
    if (this.observer) return;

    this.observer = new MutationObserver(() => {
      this.scanForNewResponses();
    });

    this.observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
    });

    // Initial scan for any responses already on the page
    this.scanForNewResponses();
  }

  stop(): void {
    this.observer?.disconnect();
    this.observer = null;
    this.pendingElements.forEach((timeout) => clearTimeout(timeout));
    this.pendingElements.clear();
  }

  private scanForNewResponses(): void {
    const selector = this.extractor.getResponseContainerSelector();
    const elements = document.querySelectorAll(selector);

    for (const element of elements) {
      this.scheduleExtraction(element);
    }
  }

  /**
   * Debounces extraction so we capture the full streamed response,
   * not intermediate states as tokens appear.
   */
  private scheduleExtraction(element: Element): void {
    // Clear any existing timeout for this element
    const existing = this.pendingElements.get(element);
    if (existing) clearTimeout(existing);

    const timeout = setTimeout(() => {
      this.pendingElements.delete(element);
      this.extractAndEmit(element);
    }, OBSERVER_DEBOUNCE_MS);

    this.pendingElements.set(element, timeout);
  }

  private extractAndEmit(element: Element): void {
    const responseId = this.extractor.getResponseId(element);

    // Skip already-processed responses
    if (this.processedIds.has(responseId)) return;

    const responseText = this.extractor.extractResponseText(element);
    if (!responseText || responseText.length < MIN_RESPONSE_LENGTH) return;

    this.processedIds.add(responseId);

    const extracted: ExtractedResponse = {
      platform: this.extractor.platform,
      responseId,
      responseText,
      userPrompt: this.extractor.extractUserPrompt(element) ?? undefined,
      timestamp: Date.now(),
      elementRef: responseId,
    };

    this.onResponse(extracted);
  }
}
