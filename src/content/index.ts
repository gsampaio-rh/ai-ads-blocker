import { detectPlatform } from './platforms/platformDetector';
import { ResponseObserver } from './observer';
import { InfluenceOverlay } from './overlay';
import { InputInterceptor } from './inputInterceptor';
import { sendToBackground } from '../shared/messaging';
import type { AnalysisResultMessage, ExtensionMessage } from '../shared/messaging';
import type { ExtractedResponse } from '../shared/types';

/**
 * Content script entry point.
 *
 * Injected into supported AI chat pages. Two directions of protection:
 *
 * 1. FORWARD SHIELD: Watches what the user types, warns about
 *    exploitable personal info BEFORE it's sent.
 *
 * 2. BACKWARD TRACE: Analyzes AI responses, links detected influence
 *    back to personal info the user previously shared.
 */
function initialize(): void {
  const extractor = detectPlatform(window.location.href);
  if (!extractor) return;

  const overlay = new InfluenceOverlay(extractor);

  // Forward Shield: intercept user input for privacy screening
  const inputInterceptor = new InputInterceptor(extractor, handlePromptSent);
  inputInterceptor.start();

  // Backward Trace: observe AI responses for influence analysis
  const observer = new ResponseObserver(extractor, handleNewResponse);
  observer.start();

  // Listen for results from background
  chrome.runtime.onMessage.addListener((message: ExtensionMessage) => {
    if (message.type === 'ANALYSIS_RESULT') {
      const result = (message as AnalysisResultMessage).payload;
      overlay.renderBadge(result.responseId, result);
    }
    // PRIVACY_WARNING messages are handled by InputInterceptor directly
  });
}

function handleNewResponse(extracted: ExtractedResponse): void {
  sendToBackground({
    type: 'ANALYZE_RESPONSE',
    payload: extracted,
  });
}

function handlePromptSent(promptText: string): void {
  sendToBackground({
    type: 'TRACK_DISCLOSURE',
    payload: { userMessage: promptText },
  });
}

initialize();
