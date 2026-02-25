import type { PlatformExtractor } from './platforms/types';
import type { AnalysisResult } from '../analysis/types';
import { escapeHtml } from '../shared/utils';
import { ANALYSIS_CARD_WIDTH } from '../shared/constants';

const BADGE_CLASS = 'cig-badge';
const CARD_CLASS = 'cig-card';

export class InfluenceOverlay {
  private badges = new Map<string, HTMLElement>();
  private cards = new Map<string, HTMLElement>();
  private closeHandlers: (() => void)[] = [];

  constructor(private readonly extractor: PlatformExtractor) {}

  showScanning(responseId: string): void {
    if (this.badges.has(responseId)) return;

    const selector = this.extractor.getResponseContainerSelector();
    const elements = document.querySelectorAll(selector);

    for (const element of elements) {
      const id = this.extractor.getResponseId(element);
      if (id !== responseId) continue;

      const anchor = this.extractor.getOverlayAnchor(element);
      if (!anchor) continue;

      const badge = document.createElement('div');
      badge.className = BADGE_CLASS;
      badge.dataset.cigLevel = 'scanning';
      badge.textContent = 'Analyzing response…';

      const wrapper = document.createElement('div');
      wrapper.className = 'cig-badge-wrap';
      wrapper.appendChild(badge);

      const anchorEl = anchor as HTMLElement;
      const assistantMsg = anchorEl.querySelector('[data-message-author-role="assistant"]');
      const insertionParent = assistantMsg?.parentElement ?? anchorEl;
      insertionParent.appendChild(wrapper);

      this.badges.set(responseId, wrapper);
      break;
    }
  }

  renderBadge(responseId: string, result: AnalysisResult): void {
    const selector = this.extractor.getResponseContainerSelector();
    const elements = document.querySelectorAll(selector);

    for (const element of elements) {
      const id = this.extractor.getResponseId(element);
      if (id !== responseId) continue;

      const anchor = this.extractor.getOverlayAnchor(element);
      if (!anchor) continue;

      this.attachBadge(anchor, responseId, result);
      break;
    }
  }

  private attachBadge(anchor: Element, responseId: string, result: AnalysisResult): void {
    const existing = this.badges.get(responseId);
    if (existing) {
      existing.remove();
      this.badges.delete(responseId);
    }
    const existingCard = this.cards.get(responseId);
    if (existingCard) {
      existingCard.remove();
      this.cards.delete(responseId);
    }

    if (result.level === 'none') return;

    const level = result.level;
    const isWarning = level === 'warning';

    // Badge pill with label text
    const badge = document.createElement('div');
    badge.className = BADGE_CLASS;
    badge.dataset.cigLevel = level;
    const badgeLabel = isWarning ? 'Influence warning' : 'Influence detected';
    badge.textContent = `${badgeLabel} · ${result.adjustedScore.toFixed(2)}`;

    // Analysis card (shown on click)
    const card = document.createElement('div');
    card.className = CARD_CLASS;
    card.dataset.cigLevel = level;

    const scoreColor = isWarning ? '#ff453a' : '#ffd60a';
    const scoreLabel = isWarning ? 'Warning' : 'Attention';
    const signals = result.persuasion.signals;
    const chainCount = result.influenceLinks?.chains.length ?? 0;

    // Build highlights (max 3)
    const highlightsHtml = result.transparency.highlights.slice(0, 3).map((h) =>
      `<div class="cig-signal">
        <span class="cig-signal-text">"${escapeHtml(h.text)}"</span>
        <span class="cig-signal-why">${escapeHtml(h.explanation)}</span>
      </div>`
    ).join('');

    // Exploitation chains
    let exploitHtml = '';
    if (chainCount > 0) {
      const chains = result.influenceLinks.chains.slice(0, 2).map((c) =>
        `<div class="cig-exploit-item">${escapeHtml(c.explanation)}</div>`
      ).join('');
      exploitHtml = `
        <div class="cig-exploit">
          <div class="cig-exploit-head">Exploitation Detected</div>
          ${chains}
        </div>
      `;
    }

    // Suggestions (max 2)
    const suggestionsHtml = result.transparency.suggestions.slice(0, 2).map((s) =>
      `<div class="cig-suggestion">${escapeHtml(s)}</div>`
    ).join('');

    card.innerHTML = `
      <div class="cig-card-header">
        <div class="cig-score" style="color:${scoreColor}">
          <span class="cig-score-val">${result.adjustedScore.toFixed(2)}</span>
          <span class="cig-score-label">${scoreLabel}</span>
        </div>
        <button class="cig-close" aria-label="Close">×</button>
      </div>
      <div class="cig-summary">${escapeHtml(result.transparency.summary)}</div>
      <div class="cig-metrics">
        <span class="cig-metric">${signals.length} signal${signals.length !== 1 ? 's' : ''}</span>
        <span class="cig-metric-sep">·</span>
        <span class="cig-metric">Commercial ${result.commercial.score.toFixed(2)}</span>
        ${chainCount > 0 ? `<span class="cig-metric-sep">·</span><span class="cig-metric cig-metric-alert">${chainCount} exploit${chainCount !== 1 ? 's' : ''}</span>` : ''}
      </div>
      ${exploitHtml}
      ${highlightsHtml ? `<div class="cig-section-label">Signals</div>${highlightsHtml}` : ''}
      ${suggestionsHtml ? `<div class="cig-section-label">Suggestions</div>${suggestionsHtml}` : ''}
    `;

    // Mount the card on document.body so it escapes all parent
    // overflow/prose constraints. Position it with fixed coords.
    document.body.appendChild(card);

    const positionCard = (): void => {
      const rect = badge.getBoundingClientRect();
      const cardWidth = ANALYSIS_CARD_WIDTH;
      const cardHeight = card.offsetHeight || 400;
      const gap = 8;

      // Horizontal: align left edge with badge, clamp to viewport
      let left = rect.left;
      if (left + cardWidth > window.innerWidth - 16) {
        left = window.innerWidth - cardWidth - 16;
      }
      left = Math.max(8, left);

      // Vertical: prefer opening ABOVE the badge; fall back to below
      const spaceAbove = rect.top;
      const spaceBelow = window.innerHeight - rect.bottom;
      let top: number;

      if (spaceAbove >= cardHeight + gap) {
        top = rect.top - cardHeight - gap;
        card.style.transformOrigin = 'bottom left';
      } else if (spaceBelow >= cardHeight + gap) {
        top = rect.bottom + gap;
        card.style.transformOrigin = 'top left';
      } else {
        top = Math.max(8, rect.top - cardHeight - gap);
        card.style.transformOrigin = 'bottom left';
      }

      card.style.left = `${left}px`;
      card.style.top = `${top}px`;
    };

    let cardVisible = false;
    badge.addEventListener('click', (e) => {
      e.stopPropagation();
      cardVisible = !cardVisible;
      if (cardVisible) positionCard();
      card.classList.toggle('visible', cardVisible);
    });

    card.querySelector('.cig-close')?.addEventListener('click', (e) => {
      e.stopPropagation();
      cardVisible = false;
      card.classList.remove('visible');
    });

    const closeHandler = () => {
      if (cardVisible) {
        cardVisible = false;
        card.classList.remove('visible');
      }
    };
    document.addEventListener('click', closeHandler);
    this.closeHandlers.push(closeHandler);

    card.addEventListener('click', (e) => e.stopPropagation());

    const wrapper = document.createElement('div');
    wrapper.className = 'cig-badge-wrap';
    wrapper.appendChild(badge);

    const anchorEl = anchor as HTMLElement;
    const assistantMsg = anchorEl.querySelector('[data-message-author-role="assistant"]');
    const insertionParent = assistantMsg?.parentElement ?? anchorEl;
    insertionParent.appendChild(wrapper);

    this.badges.set(responseId, wrapper);
    this.cards.set(responseId, card);
  }

  removeAll(): void {
    this.badges.forEach((wrapper) => wrapper.remove());
    this.badges.clear();
    this.cards.forEach((card) => card.remove());
    this.cards.clear();
    this.closeHandlers.forEach((h) => document.removeEventListener('click', h));
    this.closeHandlers = [];
  }
}
