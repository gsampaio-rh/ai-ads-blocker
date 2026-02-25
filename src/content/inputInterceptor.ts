import type { PlatformExtractor } from './platforms/types';
import type { PrivacyShieldResult } from '../analysis/types';
import type { WidgetState } from './privacyWidget';
import { analyzePromptPrivacy } from '../analysis/privacyShield';
import { PrivacyWidget } from './privacyWidget';
import { SubmitGuard } from './submitGuard';
import {
  INPUT_DEBOUNCE_MS,
  INPUT_POLL_MS,
  SENT_FLASH_MS,
  MIN_INPUT_SCREEN_LENGTH,
  MIN_SENT_LENGTH,
} from '../shared/constants';

/**
 * Orchestrator: wires input polling, privacy screening,
 * the shield widget UI, and submit interception together.
 */
export class InputInterceptor {
  private debounceTimer: ReturnType<typeof setTimeout> | null = null;
  private pollTimer: ReturnType<typeof setInterval> | null = null;
  private inputObserver: MutationObserver | null = null;
  private bypassNextCheck = false;
  private lastScreenedText = '';
  private lastResult: PrivacyShieldResult | null = null;
  private currentInput: HTMLElement | null = null;

  private readonly widget: PrivacyWidget;
  private readonly guard: SubmitGuard;

  constructor(
    private readonly extractor: PlatformExtractor,
    private readonly onPromptSent: (promptText: string) => void,
  ) {
    this.widget = new PrivacyWidget(extractor, {
      onToggleCard: () => this.toggleCard(),
      onEditMessage: () => {
        this.widget.hideCard();
        this.currentInput?.focus();
      },
      onSendAnyway: () => {
        this.widget.hideCard();
        this.bypassNextCheck = true;
        this.handleSent();
        const platformSendBtn = this.extractor.getSendButton();
        if (platformSendBtn) {
          platformSendBtn.click();
        } else if (this.currentInput) {
          this.currentInput.dispatchEvent(new KeyboardEvent('keydown', {
            key: 'Enter', code: 'Enter', bubbles: true,
          }));
        }
      },
    });

    this.guard = new SubmitGuard(
      extractor,
      () => this.screenBeforeSend(),
      () => this.handleSent(),
    );
  }

  start(): void {
    this.pollForInput();
    this.guard.start();
    window.addEventListener('scroll', this.handleReposition, true);
    window.addEventListener('resize', this.handleReposition);
  }

  stop(): void {
    this.inputObserver?.disconnect();
    if (this.pollTimer) clearInterval(this.pollTimer);
    if (this.debounceTimer) clearTimeout(this.debounceTimer);
    this.guard.stop();
    this.widget.destroy();
    window.removeEventListener('scroll', this.handleReposition, true);
    window.removeEventListener('resize', this.handleReposition);
  }

  private handleReposition = (): void => {
    this.widget.reposition(this.currentInput);
  };

  private pollForInput(): void {
    this.pollTimer = setInterval(() => {
      const inputEl = this.extractor.getInputElement();
      if (!inputEl) {
        this.widget.hide();
        return;
      }

      if (inputEl !== this.currentInput) {
        this.currentInput = inputEl;
        this.attachInputListener(inputEl);

        if (!this.widget.isMounted) {
          this.widget.mount();
        } else {
          this.widget.show();
        }
      }

      this.widget.reposition(this.currentInput);
    }, INPUT_POLL_MS);
  }

  private attachInputListener(inputEl: HTMLElement): void {
    this.inputObserver?.disconnect();

    const handleInput = () => {
      const text = getInputText(inputEl);

      if (text.length < MIN_INPUT_SCREEN_LENGTH) {
        this.widget.setState('idle');
        this.lastResult = null;
        this.widget.hideCard();
        return;
      }

      if (text === this.lastScreenedText) return;

      this.lastScreenedText = text;
      this.widget.setState('scanning');
      this.debounceScreening(text);
    };

    inputEl.addEventListener('input', handleInput);
    this.inputObserver = new MutationObserver(handleInput);
    this.inputObserver.observe(inputEl, { childList: true, subtree: true, characterData: true });
  }

  private debounceScreening(text: string): void {
    if (this.debounceTimer) clearTimeout(this.debounceTimer);

    this.debounceTimer = setTimeout(() => {
      const result = analyzePromptPrivacy(text);
      this.lastResult = result;

      if (result.shouldWarn) {
        const state: WidgetState = result.overallRisk === 'high' ? 'danger' : 'warning';
        this.widget.setState(state, result.warnings.length);
        this.widget.updateCard(result, false);
      } else {
        this.widget.setState('clean');
        this.widget.hideCard();
      }
    }, INPUT_DEBOUNCE_MS);
  }

  private screenBeforeSend(): boolean {
    if (this.bypassNextCheck) {
      this.bypassNextCheck = false;
      return false;
    }

    const inputEl = this.currentInput ?? this.extractor.getInputElement();
    if (!inputEl) return false;

    const text = getInputText(inputEl);
    if (text.length < MIN_INPUT_SCREEN_LENGTH) return false;

    const result = analyzePromptPrivacy(text);
    this.lastResult = result;

    if (result.shouldWarn) {
      const state: WidgetState = result.overallRisk === 'high' ? 'danger' : 'warning';
      this.widget.setState(state, result.warnings.length);
      this.widget.updateCard(result, true);
      this.widget.showCard();
      return true;
    }

    return false;
  }

  private handleSent(): void {
    const inputEl = this.currentInput ?? this.extractor.getInputElement();
    if (!inputEl) return;

    const text = getInputText(inputEl);
    if (text.length < MIN_SENT_LENGTH) return;

    this.onPromptSent(text);
    this.widget.hideCard();
    this.lastScreenedText = '';
    this.lastResult = null;
    this.widget.setState('sent');
    setTimeout(() => this.widget.setState('idle'), SENT_FLASH_MS);
  }

  private toggleCard(): void {
    if (this.widget.isCardVisible) {
      this.widget.hideCard();
    } else if (this.lastResult && this.lastResult.shouldWarn) {
      this.widget.showCard();
    }
  }
}

function getInputText(inputEl: HTMLElement): string {
  if (inputEl instanceof HTMLTextAreaElement) {
    return inputEl.value.trim();
  }
  return inputEl.textContent?.trim() ?? '';
}
