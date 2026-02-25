import type { PlatformExtractor } from './platforms/types';
import { SEND_BUTTON_POLL_MS } from '../shared/constants';

export type SubmitCallback = () => boolean;

/**
 * Intercepts Enter key and send button clicks to allow
 * pre-send screening. Returns cleanup function.
 */
export class SubmitGuard {
  private sendBtnPollTimer: ReturnType<typeof setInterval> | null = null;
  private currentBtn: HTMLElement | null = null;
  private currentBtnHandler: ((e: Event) => void) | null = null;

  constructor(
    private readonly extractor: PlatformExtractor,
    private readonly onBeforeSend: SubmitCallback,
    private readonly onSent: () => void,
  ) {}

  start(): void {
    document.addEventListener('keydown', this.handleKeydown, true);
    this.watchSendButton();
  }

  stop(): void {
    document.removeEventListener('keydown', this.handleKeydown, true);
    if (this.sendBtnPollTimer) clearInterval(this.sendBtnPollTimer);
    if (this.currentBtn && this.currentBtnHandler) {
      this.currentBtn.removeEventListener('click', this.currentBtnHandler, true);
    }
  }

  private handleKeydown = (e: KeyboardEvent): void => {
    if (e.key === 'Enter' && !e.shiftKey) {
      const blocked = this.onBeforeSend();
      if (blocked) {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        return;
      }
      this.onSent();
    }
  };

  private watchSendButton(): void {
    this.sendBtnPollTimer = setInterval(() => {
      const sendBtn = this.extractor.getSendButton();
      if (!sendBtn || sendBtn === this.currentBtn) return;

      if (this.currentBtn && this.currentBtnHandler) {
        this.currentBtn.removeEventListener('click', this.currentBtnHandler, true);
      }

      this.currentBtn = sendBtn;
      this.currentBtnHandler = (e: Event) => {
        const blocked = this.onBeforeSend();
        if (blocked) {
          e.preventDefault();
          e.stopPropagation();
          e.stopImmediatePropagation();
          return;
        }
        this.onSent();
      };
      sendBtn.addEventListener('click', this.currentBtnHandler, true);
    }, SEND_BUTTON_POLL_MS);
  }
}
