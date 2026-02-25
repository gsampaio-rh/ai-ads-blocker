import './popup.css';
import { loadSettings, saveSettings, loadSessionStats } from '../shared/storage';
import { sendToBackground } from '../shared/messaging';
import type { TimelineEvent } from '../shared/types';
import type { ExtensionMessage, NewEventMessage, TimelineDataMessage } from '../shared/messaging';

// ─── DOM ─────────────────────────────────────────────────────────

const popup = document.getElementById('popup') as HTMLElement;
const toggle = document.getElementById('enabled-toggle') as HTMLInputElement;
const ringFill = document.getElementById('ring-fill') as unknown as SVGCircleElement;
const ringValue = document.getElementById('ring-value') as HTMLElement;
const scoreLevel = document.getElementById('score-level') as HTMLElement;
const scoreDetail = document.getElementById('score-detail') as HTMLElement;
const statAnalyzed = document.getElementById('stat-analyzed') as HTMLElement;
const statFlagged = document.getElementById('stat-flagged') as HTMLElement;
const statExploits = document.getElementById('stat-exploits') as HTMLElement;
const statDisclosures = document.getElementById('stat-disclosures') as HTMLElement;
const timelineList = document.getElementById('timeline-list') as HTMLElement;
const openSidepanel = document.getElementById('open-sidepanel') as HTMLElement;
const openOptions = document.getElementById('open-options') as HTMLElement;

const RING_CIRCUMFERENCE = 2 * Math.PI * 42;
const MAX_ROWS = 8;

let timeline: TimelineEvent[] = [];

// ─── Initialize ──────────────────────────────────────────────────

async function initialize(): Promise<void> {
  const [settings, stats] = await Promise.all([
    loadSettings(),
    loadSessionStats(),
  ]);

  toggle.checked = settings.enabled;
  if (!settings.enabled) popup.classList.add('disabled');

  updateStats(stats);

  const tlResponse = await sendToBackground({ type: 'GET_TIMELINE' }) as TimelineDataMessage | undefined;
  if (tlResponse && 'payload' in tlResponse) {
    timeline = tlResponse.payload;
  }

  applyLatestScore();
  renderTimeline();
  updateTimelineDerivedStats();
}

// ─── Score Ring ──────────────────────────────────────────────────

function currentConversationEvents(): TimelineEvent[] {
  const lastConvStart = [...timeline]
    .reverse()
    .findIndex((e) => e.type === 'conversation_start');

  if (lastConvStart === -1) return timeline;

  const boundaryIndex = timeline.length - 1 - lastConvStart;
  return timeline.slice(boundaryIndex);
}

function applyLatestScore(): void {
  const conversationEvents = currentConversationEvents();
  const scored = [...conversationEvents]
    .reverse()
    .find((e) => e.meta && typeof e.meta.score === 'number');

  if (scored && scored.meta) {
    const score = scored.meta.score as number;
    const level = score >= 0.6 ? 'warning' : score >= 0.3 ? 'informational' : 'none';
    setRing(score, level as 'none' | 'informational' | 'warning');

    const detail = scored.detail.replace(/\n+/g, ' ').trim();
    scoreDetail.textContent = `This response contains: ${detail}`;
  } else {
    setRing(0, 'none');
    scoreDetail.textContent = 'Waiting for AI responses';
  }
}

function setRing(score: number, level: 'none' | 'informational' | 'warning'): void {
  const offset = RING_CIRCUMFERENCE * (1 - score);
  ringFill.style.strokeDashoffset = String(offset);

  ringFill.classList.remove('caution', 'alert');
  if (level === 'warning') ringFill.classList.add('alert');
  else if (level === 'informational') ringFill.classList.add('caution');

  ringValue.textContent = score > 0 ? score.toFixed(2) : '0';
  ringValue.classList.toggle('idle', score === 0);

  const labels = { none: 'Clean', informational: 'Signals Found', warning: 'Warning' };
  scoreLevel.textContent = labels[level];
}

// ─── Compact Timeline ───────────────────────────────────────────

function renderTimeline(): void {
  const recent = [...timeline].reverse().slice(0, MAX_ROWS);

  if (recent.length === 0) {
    timelineList.innerHTML = '';
    return;
  }

  timelineList.innerHTML = recent.map(renderRow).join('');
}

function renderRow(event: TimelineEvent): string {
  const time = relativeTime(event.timestamp);

  let scoreHtml = '';
  if (event.meta && typeof event.meta.score === 'number') {
    const s = event.meta.score as number;
    const cls = s >= 0.6 ? 'high' : s >= 0.3 ? 'mid' : 'low';
    scoreHtml = `<span class="tl-score ${cls}">${s.toFixed(2)}</span>`;
  }

  const detail = event.detail
    ? `<div class="tl-detail">${esc(event.detail)}</div>`
    : '';

  return `
    <div class="tl-item">
      <div class="tl-row">
        <span class="tl-dot ${event.level}"></span>
        <span class="tl-text">${esc(event.title)}</span>
        ${scoreHtml}
        <span class="tl-time">${time}</span>
      </div>
      ${detail}
    </div>
  `;
}

// ─── Stats ───────────────────────────────────────────────────────

function updateStats(stats: { totalAnalyzed: number; flaggedInformational: number; flaggedWarning: number }): void {
  statAnalyzed.textContent = String(stats.totalAnalyzed);
  statFlagged.textContent = String(stats.flaggedInformational + stats.flaggedWarning);
}

function updateTimelineDerivedStats(): void {
  const exploits = timeline.filter((e) => e.type === 'exploitation_found').length;
  const disclosures = timeline.filter((e) => e.type === 'disclosure_detected').length;
  statExploits.textContent = String(exploits);
  statDisclosures.textContent = String(disclosures);
}

// ─── Helpers ─────────────────────────────────────────────────────

function relativeTime(ts: number): string {
  const diff = Math.floor((Date.now() - ts) / 1000);
  if (diff < 5) return 'now';
  if (diff < 60) return `${diff}s`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h`;
  return `${Math.floor(diff / 86400)}d`;
}

function esc(text: string): string {
  const d = document.createElement('span');
  d.textContent = text;
  return d.innerHTML;
}

// ─── Listeners ───────────────────────────────────────────────────

toggle.addEventListener('change', async () => {
  const enabled = toggle.checked;
  await saveSettings({ enabled });
  popup.classList.toggle('disabled', !enabled);
});

openSidepanel.addEventListener('click', async () => {
  try {
    const window = await chrome.windows.getCurrent();
    if (window.id != null) {
      await chrome.sidePanel.open({ windowId: window.id });
    }
  } catch {
    chrome.tabs.create({ url: chrome.runtime.getURL('sidepanel/sidepanel.html') });
  }
});

openOptions.addEventListener('click', () => {
  chrome.runtime.openOptionsPage();
});

chrome.runtime.onMessage.addListener((message: ExtensionMessage) => {
  if (message.type === 'NEW_EVENT') {
    const event = (message as NewEventMessage).payload;
    timeline.push(event);
    applyLatestScore();
    renderTimeline();
    updateTimelineDerivedStats();
    loadSessionStats().then(updateStats);
  }
});

initialize();
