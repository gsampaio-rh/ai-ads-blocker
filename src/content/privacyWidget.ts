import type { PlatformExtractor } from './platforms/types';
import type { PrivacyShieldResult, PrivacyWarning } from '../analysis/types';
import { escapeHtml } from '../shared/utils';
import { WIDGET_OFFSET_RIGHT, WIDGET_OFFSET_BOTTOM } from '../shared/constants';

export type WidgetState = 'idle' | 'scanning' | 'clean' | 'warning' | 'danger' | 'sent';

const SHIELD_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>`;
const CHECK_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`;

export interface WidgetCallbacks {
  onToggleCard: () => void;
  onEditMessage: () => void;
  onSendAnyway: () => void;
}

/**
 * Manages the shield icon UI, warning card rendering, and viewport positioning.
 * Mounted on document.body with position:fixed.
 */
export class PrivacyWidget {
  private widgetEl: HTMLElement | null = null;
  private iconBtn: HTMLButtonElement | null = null;
  private cardEl: HTMLElement | null = null;
  private countEl: HTMLElement | null = null;
  private closeCardHandler: (() => void) | null = null;
  private cardVisible = false;
  private mounted = false;

  constructor(
    private readonly extractor: PlatformExtractor,
    private readonly callbacks: WidgetCallbacks,
  ) {}

  get isMounted(): boolean {
    return this.mounted;
  }

  get isCardVisible(): boolean {
    return this.cardVisible;
  }

  mount(): void {
    this.widgetEl?.remove();
    this.cardEl?.remove();

    this.widgetEl = document.createElement('div');
    this.widgetEl.className = 'cig-shield';

    this.iconBtn = document.createElement('button');
    this.iconBtn.className = 'cig-shield-icon';
    this.iconBtn.setAttribute('data-state', 'idle');
    this.iconBtn.setAttribute('aria-label', 'Privacy Shield');
    this.iconBtn.innerHTML = SHIELD_SVG;

    this.countEl = document.createElement('span');
    this.countEl.className = 'cig-shield-count';
    this.countEl.style.display = 'none';
    this.iconBtn.appendChild(this.countEl);

    this.cardEl = document.createElement('div');
    this.cardEl.className = 'cig-shield-card';

    this.iconBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.callbacks.onToggleCard();
    });
    this.cardEl.addEventListener('click', (e) => e.stopPropagation());
    this.closeCardHandler = () => this.hideCard();
    document.addEventListener('click', this.closeCardHandler);

    this.widgetEl.appendChild(this.iconBtn);
    document.body.appendChild(this.widgetEl);
    document.body.appendChild(this.cardEl);

    this.mounted = true;
  }

  destroy(): void {
    if (this.closeCardHandler) document.removeEventListener('click', this.closeCardHandler);
    this.widgetEl?.remove();
    this.cardEl?.remove();
    this.mounted = false;
  }

  show(): void {
    if (this.widgetEl) this.widgetEl.style.display = '';
  }

  hide(): void {
    if (this.widgetEl) this.widgetEl.style.display = 'none';
  }

  setState(state: WidgetState, warningCount = 0): void {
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

  showCard(): void {
    if (!this.cardEl) return;
    this.cardEl.classList.add('visible');
    this.cardVisible = true;
    this.reposition(null);
  }

  hideCard(): void {
    if (!this.cardEl) return;
    this.cardEl.classList.remove('visible');
    this.cardVisible = false;
  }

  updateCard(result: PrivacyShieldResult, showActions: boolean): void {
    if (!this.cardEl) return;

    const isHigh = result.overallRisk === 'high';
    const accentColor = isHigh ? '#ff453a' : '#ffd60a';
    const allCategories = [...new Set(result.warnings.map((w) => w.category))];
    const warningsHtml = result.warnings.map((w) => renderWarningItem(w)).join('');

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
        this.callbacks.onEditMessage();
      });
      this.cardEl.querySelector('.cig-shield-btn-send')?.addEventListener('click', () => {
        this.callbacks.onSendAnyway();
      });
    }
  }

  reposition(currentInput: HTMLElement | null): void {
    if (!this.widgetEl || !this.cardEl) return;

    const anchor = getAnchorElement(currentInput, this.extractor);
    if (!anchor) return;

    const rect = anchor.getBoundingClientRect();
    const widgetLeft = rect.right - WIDGET_OFFSET_RIGHT;
    const widgetTop = rect.bottom - WIDGET_OFFSET_BOTTOM - 32;

    this.widgetEl.style.left = `${widgetLeft}px`;
    this.widgetEl.style.top = `${widgetTop}px`;

    this.cardEl.style.left = `${Math.max(8, widgetLeft - 340 + 32)}px`;
    this.cardEl.style.top = `${widgetTop - 10}px`;
    this.cardEl.style.transform = this.cardVisible
      ? 'translateY(-100%) scale(1)'
      : 'translateY(calc(-100% + 8px)) scale(0.96)';
  }
}

function getAnchorElement(currentInput: HTMLElement | null, extractor: PlatformExtractor): HTMLElement | null {
  if (!currentInput) return null;

  const composerSurface = currentInput.closest('[data-composer-surface]') as HTMLElement | null;
  if (composerSurface) return composerSurface;

  return extractor.getInputContainer()
    ?? currentInput.parentElement
    ?? currentInput;
}

function renderWarningItem(w: PrivacyWarning): string {
  return `
    <div class="cig-shield-warning-item">
      <span class="cig-shield-warning-cat ${w.category}">${w.category}</span>
      <div class="cig-shield-warning-text">${escapeHtml(w.explanation)}</div>
      <div class="cig-shield-warning-tip">${escapeHtml(w.suggestion)}</div>
    </div>
  `;
}
