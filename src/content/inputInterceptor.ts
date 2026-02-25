import type { PlatformExtractor } from './platforms/types';
import type { PrivacyShieldResult, PrivacyWarning } from '../analysis/types';
import { analyzePromptPrivacy } from '../analysis/privacyShield';

type WidgetState = 'idle' | 'scanning' | 'clean' | 'warning' | 'danger' | 'sent';

const DEBOUNCE_MS = 300;
const POLL_MS = 1500;
const SENT_FLASH_MS = 800;
const WIDGET_OFFSET_RIGHT = 110;
const WIDGET_OFFSET_BOTTOM = 12;

const SHIELD_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>`;
const CHECK_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`;

/**
 * Grammarly-style persistent privacy shield widget.
 *
 * Mounted on document.body with position:fixed, tracks the input
 * element's viewport position via getBoundingClientRect(). This
 * avoids overflow:clip / overflow:hidden issues in ChatGPT's
 * deeply nested container hierarchy.
 */
export class InputInterceptor {
  private debounceTimer: ReturnType<typeof setTimeout> | null = null;
  private pollTimer: ReturnType<typeof setInterval> | null = null;
  private inputObserver: MutationObserver | null = null;
  private bypassNextCheck = false;
  private lastScreenedText = '';
  private lastResult: PrivacyShieldResult | null = null;

  // DOM references
  private widgetEl: HTMLElement | null = null;
  private iconBtn: HTMLButtonElement | null = null;
  private cardEl: HTMLElement | null = null;
  private countEl: HTMLElement | null = null;
  private currentInput: HTMLElement | null = null;
  private cardVisible = false;
  private mounted = false;

  constructor(
    private readonly extractor: PlatformExtractor,
    private readonly onPromptSent: (promptText: string) => void,
  ) {}

  start(): void {
    this.pollForInput();
    this.interceptSubmit();
    window.addEventListener('scroll', () => this.repositionWidget(), true);
    window.addEventListener('resize', () => this.repositionWidget());
  }

  stop(): void {
    this.inputObserver?.disconnect();
    if (this.pollTimer) clearInterval(this.pollTimer);
    this.widgetEl?.remove();
    this.cardEl?.remove();
  }

  // ─── Input Polling & Attachment ────────────────────────────────

  private pollForInput(): void {
    this.pollTimer = setInterval(() => {
      const inputEl = this.extractor.getInputElement();
      if (!inputEl) {
        if (this.widgetEl) this.widgetEl.style.display = 'none';
        return;
      }

      if (inputEl !== this.currentInput) {
        this.currentInput = inputEl;
        this.attachInputListener(inputEl);

        if (!this.mounted) {
          this.mountWidget();
        } else if (this.widgetEl) {
          this.widgetEl.style.display = '';
        }
      }

      this.repositionWidget();
    }, POLL_MS);
  }

  private attachInputListener(inputEl: HTMLElement): void {
    this.inputObserver?.disconnect();

    const handleInput = () => {
      const text = this.getInputText(inputEl);

      if (text.length < 10) {
        this.setWidgetState('idle');
        this.lastResult = null;
        this.hideCard();
        return;
      }

      if (text === this.lastScreenedText) return;

      this.lastScreenedText = text;
      this.setWidgetState('scanning');
      this.debounceScreening(text);
    };

    inputEl.addEventListener('input', handleInput);

    this.inputObserver = new MutationObserver(handleInput);
    this.inputObserver.observe(inputEl, {
      childList: true,
      subtree: true,
      characterData: true,
    });
  }

  private getInputText(inputEl: HTMLElement): string {
    if (inputEl instanceof HTMLTextAreaElement) {
      return inputEl.value.trim();
    }
    return inputEl.textContent?.trim() ?? '';
  }

  // ─── Screening ─────────────────────────────────────────────────

  private debounceScreening(text: string): void {
    if (this.debounceTimer) clearTimeout(this.debounceTimer);

    this.debounceTimer = setTimeout(() => {
      const result = analyzePromptPrivacy(text);
      this.lastResult = result;

      if (result.shouldWarn) {
        const state: WidgetState = result.overallRisk === 'high' ? 'danger' : 'warning';
        this.setWidgetState(state, result.warnings.length);
        this.updateCard(result, false);
      } else {
        this.setWidgetState('clean');
        this.hideCard();
      }
    }, DEBOUNCE_MS);
  }

  // ─── Submit Interception ───────────────────────────────────────

  private interceptSubmit(): void {
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        const blocked = this.screenBeforeSend();
        if (blocked) {
          e.preventDefault();
          e.stopPropagation();
          e.stopImmediatePropagation();
          return;
        }
        this.handleSent();
      }
    }, true);

    this.watchSendButton();
  }

  private watchSendButton(): void {
    let currentBtn: HTMLElement | null = null;

    setInterval(() => {
      const sendBtn = this.extractor.getSendButton();
      if (!sendBtn || sendBtn === currentBtn) return;

      currentBtn = sendBtn;
      sendBtn.addEventListener('click', (e) => {
        const blocked = this.screenBeforeSend();
        if (blocked) {
          e.preventDefault();
          e.stopPropagation();
          e.stopImmediatePropagation();
          return;
        }
        this.handleSent();
      }, true);
    }, 2000);
  }

  private screenBeforeSend(): boolean {
    if (this.bypassNextCheck) {
      this.bypassNextCheck = false;
      return false;
    }

    const inputEl = this.currentInput ?? this.extractor.getInputElement();
    if (!inputEl) return false;

    const text = this.getInputText(inputEl);
    if (text.length < 10) return false;

    const result = analyzePromptPrivacy(text);
    this.lastResult = result;

    if (result.shouldWarn) {
      const state: WidgetState = result.overallRisk === 'high' ? 'danger' : 'warning';
      this.setWidgetState(state, result.warnings.length);
      this.updateCard(result, true);
      this.showCard();
      return true;
    }

    return false;
  }

  private handleSent(): void {
    const inputEl = this.currentInput ?? this.extractor.getInputElement();
    if (!inputEl) return;

    const text = this.getInputText(inputEl);
    if (text.length < 5) return;

    this.onPromptSent(text);

    this.hideCard();
    this.lastScreenedText = '';
    this.lastResult = null;

    this.setWidgetState('sent');
    setTimeout(() => this.setWidgetState('idle'), SENT_FLASH_MS);
  }

  // ─── Widget DOM (fixed on body) ────────────────────────────────

  private mountWidget(): void {
    this.widgetEl?.remove();
    this.cardEl?.remove();

    // Widget wrapper — fixed positioned, tracked to input rect
    this.widgetEl = document.createElement('div');
    this.widgetEl.className = 'cig-shield';

    // Icon button
    this.iconBtn = document.createElement('button');
    this.iconBtn.className = 'cig-shield-icon';
    this.iconBtn.setAttribute('data-state', 'idle');
    this.iconBtn.setAttribute('aria-label', 'Privacy Shield');
    this.iconBtn.innerHTML = SHIELD_SVG;

    // Count badge
    this.countEl = document.createElement('span');
    this.countEl.className = 'cig-shield-count';
    this.countEl.style.display = 'none';
    this.iconBtn.appendChild(this.countEl);

    // Detail card — also fixed, separate from widget to avoid clipping
    this.cardEl = document.createElement('div');
    this.cardEl.className = 'cig-shield-card';

    // Events
    this.iconBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.toggleCard();
    });
    this.cardEl.addEventListener('click', (e) => e.stopPropagation());
    document.addEventListener('click', () => this.hideCard());

    this.widgetEl.appendChild(this.iconBtn);
    document.body.appendChild(this.widgetEl);
    document.body.appendChild(this.cardEl);

    this.mounted = true;
    this.repositionWidget();
  }

  // ─── Dynamic Positioning ───────────────────────────────────────

  private repositionWidget(): void {
    if (!this.widgetEl || !this.cardEl) return;

    const anchor = this.getAnchorElement();
    if (!anchor) return;

    const rect = anchor.getBoundingClientRect();

    // Place widget at bottom-right of the input container
    const widgetLeft = rect.right - WIDGET_OFFSET_RIGHT;
    const widgetTop = rect.bottom - WIDGET_OFFSET_BOTTOM - 32; // 32 = icon height

    this.widgetEl.style.left = `${widgetLeft}px`;
    this.widgetEl.style.top = `${widgetTop}px`;

    // Place card above the widget, aligned right
    this.cardEl.style.left = `${Math.max(8, widgetLeft - 340 + 32)}px`;
    this.cardEl.style.top = `${widgetTop - 10}px`;
    this.cardEl.style.transform = this.cardVisible
      ? 'translateY(-100%) scale(1)'
      : 'translateY(calc(-100% + 8px)) scale(0.96)';
  }

  /**
   * Find the best visual anchor: the rounded composer surface on
   * ChatGPT, or fall back to getInputContainer / input parent.
   */
  private getAnchorElement(): HTMLElement | null {
    if (!this.currentInput) return null;

    // ChatGPT: the rounded input box with the grid layout
    const composerSurface = this.currentInput.closest('[data-composer-surface]') as HTMLElement | null;
    if (composerSurface) return composerSurface;

    return this.extractor.getInputContainer()
      ?? this.currentInput.parentElement
      ?? this.currentInput;
  }

  // ─── Widget State ──────────────────────────────────────────────

  private setWidgetState(state: WidgetState, warningCount = 0): void {
    if (!this.iconBtn || !this.countEl) return;

    this.iconBtn.setAttribute('data-state', state);

    if (state === 'clean' || state === 'sent') {
      this.iconBtn.innerHTML = CHECK_SVG;
      this.iconBtn.appendChild(this.countEl);
    } else {
      this.iconBtn.innerHTML = SHIELD_SVG;
      this.iconBtn.appendChild(this.countEl);
    }

    if ((state === 'warning' || state === 'danger') && warningCount > 0) {
      this.countEl.textContent = String(warningCount);
      this.countEl.style.display = '';
    } else {
      this.countEl.style.display = 'none';
    }
  }

  // ─── Detail Card ───────────────────────────────────────────────

  private toggleCard(): void {
    if (this.cardVisible) {
      this.hideCard();
    } else if (this.lastResult && this.lastResult.shouldWarn) {
      this.showCard();
    }
  }

  private showCard(): void {
    if (!this.cardEl) return;
    this.cardEl.classList.add('visible');
    this.cardVisible = true;
    this.repositionWidget();
  }

  private hideCard(): void {
    if (!this.cardEl) return;
    this.cardEl.classList.remove('visible');
    this.cardVisible = false;
  }

  private updateCard(result: PrivacyShieldResult, showActions: boolean): void {
    if (!this.cardEl) return;

    const isHigh = result.overallRisk === 'high';
    const accentColor = isHigh ? '#ff453a' : '#ffd60a';
    const allCategories = [...new Set(result.warnings.map((w) => w.category))];

    const warningsHtml = result.warnings.map((w) => this.renderWarningItem(w)).join('');

    const actionsHtml = showActions ? `
      <div class="cig-shield-actions">
        <button class="cig-shield-btn cig-shield-btn-edit">Edit Message</button>
        <button class="cig-shield-btn cig-shield-btn-send" style="background:${accentColor}">Send Anyway</button>
      </div>
    ` : '';

    this.cardEl.innerHTML = `
      <div class="cig-shield-card-head">
        <div class="cig-shield-card-glyph" style="background:${isHigh ? 'rgba(255,69,58,0.1)' : 'rgba(255,214,10,0.1)'}">🛡</div>
        <div>
          <div class="cig-shield-card-title">Privacy risk detected</div>
          <div class="cig-shield-card-subtitle" style="color:${accentColor}">${result.overallRisk} risk · ${allCategories.join(', ')}</div>
        </div>
      </div>
      ${warningsHtml}
      ${actionsHtml}
    `;

    if (showActions) {
      this.cardEl.querySelector('.cig-shield-btn-edit')?.addEventListener('click', () => {
        this.hideCard();
        this.currentInput?.focus();
      });

      this.cardEl.querySelector('.cig-shield-btn-send')?.addEventListener('click', () => {
        this.hideCard();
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
      });
    }

    this.repositionWidget();
  }

  private renderWarningItem(w: PrivacyWarning): string {
    return `
      <div class="cig-shield-warning-item">
        <span class="cig-shield-warning-cat ${w.category}">${w.category}</span>
        <div class="cig-shield-warning-text">${escHtml(w.explanation)}</div>
        <div class="cig-shield-warning-tip">${escHtml(w.suggestion)}</div>
      </div>
    `;
  }
}

function escHtml(text: string): string {
  const el = document.createElement('span');
  el.textContent = text;
  return el.innerHTML;
}
