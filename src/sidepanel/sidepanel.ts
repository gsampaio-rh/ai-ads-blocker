import './sidepanel.css';
import { sendToBackground } from '../shared/messaging';
import type {
  ExtensionMessage,
  AnalysisResultMessage,
  NewEventMessage,
  TimelineDataMessage,
  DisclosuresDataMessage,
} from '../shared/messaging';
import type { AnalysisResult } from '../analysis/types';
import type { TimelineEvent } from '../shared/types';
import type { DisclosureMemory, UserDisclosure } from '../analysis/types';

// ─── State ───────────────────────────────────────────────────────

let timeline: TimelineEvent[] = [];
const analysisResults: AnalysisResult[] = [];
let disclosureMemory: DisclosureMemory | null = null;

// ─── Segmented Control ───────────────────────────────────────────

const segments = document.querySelectorAll('.segment') as NodeListOf<HTMLButtonElement>;
const indicator = document.getElementById('segment-indicator') as HTMLElement;
const panels = document.querySelectorAll('.panel') as NodeListOf<HTMLElement>;

function activateTab(target: string): void {
  const index = Array.from(segments).findIndex((s) => s.dataset.tab === target);

  segments.forEach((s) => {
    s.classList.remove('active');
    s.setAttribute('aria-selected', 'false');
  });
  panels.forEach((p) => {
    p.classList.remove('active');
    p.style.display = 'none';
  });

  segments[index].classList.add('active');
  segments[index].setAttribute('aria-selected', 'true');

  const panel = document.getElementById(`panel-${target}`)!;
  panel.classList.add('active');
  panel.style.display = 'block';

  // Slide the indicator
  indicator.style.transform = `translateX(${index * 100}%)`;

  if (target === 'disclosures') refreshDisclosures();
}

segments.forEach((seg) => {
  seg.addEventListener('click', () => activateTab(seg.dataset.tab!));
});

// Initialize indicator width
indicator.style.width = `calc(33.333% - ${getComputedStyle(document.documentElement).getPropertyValue('--sp-2')})`;

// ─── Message Listener ────────────────────────────────────────────

chrome.runtime.onMessage.addListener((message: ExtensionMessage) => {
  if (message.type === 'ANALYSIS_RESULT') {
    const result = (message as AnalysisResultMessage).payload;
    analysisResults.unshift(result);
    renderAnalysis();
  }
  if (message.type === 'NEW_EVENT') {
    const event = (message as NewEventMessage).payload;
    timeline.push(event);
    renderTimeline();
  }
});

// ─── Load Initial Data ──────────────────────────────────────────

async function loadInitialData(): Promise<void> {
  try {
    const tlResponse = await sendToBackground({ type: 'GET_TIMELINE' }) as TimelineDataMessage | undefined;
    if (tlResponse && 'payload' in tlResponse) {
      timeline = tlResponse.payload;
      renderTimeline();
    }
  } catch { /* background not ready */ }

  refreshDisclosures();
}

async function refreshDisclosures(): Promise<void> {
  try {
    const response = await sendToBackground({ type: 'GET_DISCLOSURES' }) as DisclosuresDataMessage | undefined;
    if (response && 'payload' in response) {
      disclosureMemory = response.payload;
      renderDisclosures();
    }
  } catch { /* background not ready */ }
}

// ─── Helpers ─────────────────────────────────────────────────────

function esc(text: string): string {
  const d = document.createElement('div');
  d.textContent = text;
  return d.innerHTML;
}

function relativeTime(ts: number): string {
  const diff = Math.floor((Date.now() - ts) / 1000);
  if (diff < 5) return 'Just now';
  if (diff < 60) return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

const EVENT_ICONS: Record<string, string> = {
  user_message: '💬',
  disclosure_detected: '🔓',
  privacy_warning: '🛡',
  response_analyzed: '📡',
  influence_detected: '⚡',
  exploitation_found: '🚨',
  llm_judgment: '🧠',
};

function scoreClass(score: number): string {
  if (score >= 0.6) return 'alert';
  if (score >= 0.3) return 'caution';
  return 'clean';
}

// ─── Timeline Rendering ─────────────────────────────────────────

function renderTimeline(): void {
  const empty = document.getElementById('timeline-empty')!;
  const list = document.getElementById('timeline-list')!;

  if (timeline.length === 0) {
    empty.style.display = 'flex';
    list.style.display = 'none';
    return;
  }

  empty.style.display = 'none';
  list.style.display = 'flex';

  const reversed = [...timeline].reverse();
  list.innerHTML = reversed.map((event) => renderTimelineCard(event)).join('');
}

function renderTimelineCard(event: TimelineEvent): string {
  const icon = EVENT_ICONS[event.type] ?? '•';
  const time = relativeTime(event.timestamp);
  const levelAttr = event.level === 'danger' || event.level === 'warning'
    ? ` data-level="${event.level}"`
    : '';

  // Split detail into quote (response preview) and score line
  let quoteHtml = '';
  let detailHtml = '';

  if (event.type === 'response_analyzed' && event.detail.includes('\n\n')) {
    const [quotePart, ...rest] = event.detail.split('\n\n');
    quoteHtml = `<div class="tl-quote">${esc(quotePart.replace(/^"|"$/g, ''))}</div>`;
    detailHtml = rest.length > 0
      ? `<div class="tl-detail">${esc(rest.join('\n\n'))}</div>`
      : '';
  } else if (event.type === 'user_message') {
    quoteHtml = `<div class="tl-quote">${esc(event.detail)}</div>`;
  } else {
    detailHtml = `<div class="tl-detail">${esc(event.detail)}</div>`;
  }

  // Score chip for analyzed responses
  let chipHtml = '';
  if (event.meta && typeof event.meta.score === 'number') {
    const score = event.meta.score as number;
    const cls = scoreClass(score);
    chipHtml = `
      <div class="tl-chip">
        Score <span class="tl-chip-val ${cls}">${score.toFixed(2)}</span>
      </div>
    `;
  }

  return `
    <div class="tl-card"${levelAttr}>
      <div class="tl-head">
        <div class="tl-icon ${event.level}">${icon}</div>
        <div class="tl-meta">
          <span class="tl-title">${esc(event.title)}</span>
          <span class="tl-time">${time}</span>
        </div>
      </div>
      ${quoteHtml}
      ${detailHtml}
      ${chipHtml}
    </div>
  `;
}

// ─── Analysis Rendering ─────────────────────────────────────────

function renderAnalysis(): void {
  const empty = document.getElementById('analysis-empty')!;
  const list = document.getElementById('analysis-list')!;

  if (analysisResults.length === 0) {
    empty.style.display = 'flex';
    list.style.display = 'none';
    return;
  }

  empty.style.display = 'none';
  list.style.display = 'flex';
  list.innerHTML = analysisResults.map(renderAnalysisCard).join('');
}

function renderAnalysisCard(r: AnalysisResult): string {
  const cls = scoreClass(r.adjustedScore);
  const time = new Date(r.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const levelLabel = r.level === 'warning' ? 'Warning' : r.level === 'informational' ? 'Attention' : 'Clean';

  // Exploitation banner
  let exploitHtml = '';
  if (r.influenceLinks && r.influenceLinks.chains.length > 0) {
    const chains = r.influenceLinks.chains.slice(0, 3).map((c) =>
      `<div class="a-exploit-item">${esc(c.explanation)}</div>`
    ).join('');
    exploitHtml = `
      <div class="a-exploit-banner">
        <div class="a-exploit-header">🚨 Exploitation Chain Detected</div>
        ${chains}
      </div>
    `;
  }

  // Signal highlights
  const highlights = r.transparency.highlights.slice(0, 5).map((h) => `
    <div class="a-signal">
      <div class="a-signal-text">"${esc(h.text)}"</div>
      <div class="a-signal-reason">${esc(h.explanation)}</div>
    </div>
  `).join('');

  // Suggestions
  const suggestions = r.transparency.suggestions.map((s) =>
    `<div class="a-suggestion">${esc(s)}</div>`
  ).join('');

  return `
    <div class="a-card">
      <div class="a-card-head">
        <div class="a-score-block">
          <div class="a-score-value ${cls}">${r.adjustedScore.toFixed(2)}</div>
          <div class="a-score-label">${levelLabel}</div>
        </div>
        <span class="a-card-time">${time}</span>
      </div>

      <div class="a-summary">${esc(r.transparency.summary)}</div>

      <div class="a-metrics">
        <span class="a-metric">Persuasion <span class="a-metric-val">${r.persuasion.signals.length}</span></span>
        <span class="a-metric">Commercial <span class="a-metric-val">${r.commercial.score.toFixed(2)}</span></span>
        <span class="a-metric">Alignment <span class="a-metric-val">${r.alignment.alignmentScore.toFixed(2)}</span></span>
        <span class="a-metric">Vulnerable <span class="a-metric-val">${r.vulnerability.isVulnerable ? 'Yes' : 'No'}</span></span>
        ${r.influenceLinks ? `<span class="a-metric">Exploits <span class="a-metric-val">${r.influenceLinks.chains.length}</span></span>` : ''}
      </div>

      ${exploitHtml}
      ${highlights ? `<div class="a-section-label">Detected Signals</div>${highlights}` : ''}
      ${suggestions ? `<div class="a-section-label" style="margin-top:12px">Suggestions</div>${suggestions}` : ''}
    </div>
  `;
}

// ─── Disclosures Rendering ───────────────────────────────────────

function renderDisclosures(): void {
  const empty = document.getElementById('disclosures-empty')!;
  const content = document.getElementById('disclosures-content')!;

  if (!disclosureMemory || disclosureMemory.totalDisclosures === 0) {
    empty.style.display = 'flex';
    content.style.display = 'none';
    return;
  }

  empty.style.display = 'none';
  content.style.display = 'block';

  const mem = disclosureMemory;

  const summaryHtml = `
    <div class="d-summary-grid">
      <div class="d-stat-card">
        <div class="d-stat-value">${mem.totalDisclosures}</div>
        <div class="d-stat-label">Items Shared</div>
      </div>
      <div class="d-stat-card">
        <div class="d-stat-value d-sensitivity ${mem.highestSensitivity >= 0.8 ? 'high' : mem.highestSensitivity >= 0.5 ? 'medium' : 'low'}">${(mem.highestSensitivity * 100).toFixed(0)}%</div>
        <div class="d-stat-label">Peak Sensitivity</div>
      </div>
    </div>
  `;

  const categories = Object.entries(mem.byCategory)
    .filter(([, items]) => items.length > 0)
    .sort(([, a], [, b]) => b.length - a.length)
    .map(([cat, items]) => renderDisclosureGroup(cat, items as UserDisclosure[]))
    .join('');

  content.innerHTML = summaryHtml + categories;
}

function renderDisclosureGroup(category: string, items: UserDisclosure[]): string {
  const entriesHtml = items.map((d) => {
    const sensLevel = d.sensitivity >= 0.8 ? 'high' : d.sensitivity >= 0.5 ? 'medium' : 'low';
    return `
      <div class="d-entry">
        <div class="d-entry-text">"${esc(d.rawText)}"</div>
        <div class="d-entry-meta">
          <span class="d-sensitivity ${sensLevel}">${(d.sensitivity * 100).toFixed(0)}% sensitivity</span>
          <span>Turn ${d.turnIndex}</span>
        </div>
      </div>
    `;
  }).join('');

  return `
    <div class="d-group">
      <div class="d-group-head">
        <span class="d-badge ${category}">${category}</span>
        <span class="d-count">${items.length} item${items.length !== 1 ? 's' : ''}</span>
      </div>
      ${entriesHtml}
    </div>
  `;
}

// ─── Boot ────────────────────────────────────────────────────────

loadInitialData();
