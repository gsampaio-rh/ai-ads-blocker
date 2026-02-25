import './popup.css';
import { loadSettings, saveSettings, loadSessionStats } from '../shared/storage';
import { sendToBackground } from '../shared/messaging';
import type { AnalysisMode } from '../shared/types';
import type { ExtensionMessage, NewEventMessage } from '../shared/messaging';

// ─── DOM References ──────────────────────────────────────────────

const popup = document.getElementById('popup') as HTMLElement;
const toggle = document.getElementById('enabled-toggle') as HTMLInputElement;
const ringFill = document.getElementById('ring-fill') as unknown as SVGCircleElement;
const ringValue = document.getElementById('ring-value') as HTMLElement;
const scoreLevel = document.getElementById('score-level') as HTMLElement;
const scoreDetail = document.getElementById('score-detail') as HTMLElement;
const modeButtons = document.querySelectorAll('.mode-btn') as NodeListOf<HTMLButtonElement>;
const statAnalyzed = document.getElementById('stat-analyzed') as HTMLElement;
const statFlagged = document.getElementById('stat-flagged') as HTMLElement;
const statExploits = document.getElementById('stat-exploits') as HTMLElement;
const statDisclosures = document.getElementById('stat-disclosures') as HTMLElement;
const lastEventSection = document.getElementById('last-event') as HTMLElement;
const eventDot = document.getElementById('event-dot') as HTMLElement;
const eventText = document.getElementById('event-text') as HTMLElement;
const openSidepanel = document.getElementById('open-sidepanel') as HTMLElement;
const openOptions = document.getElementById('open-options') as HTMLElement;

const RING_CIRCUMFERENCE = 2 * Math.PI * 42;

// ─── Initialize ──────────────────────────────────────────────────

async function initialize(): Promise<void> {
  const settings = await loadSettings();
  const stats = await loadSessionStats();

  toggle.checked = settings.enabled;
  setDisabledState(!settings.enabled);

  modeButtons.forEach((btn) => {
    const mode = btn.dataset.mode as AnalysisMode;
    btn.classList.toggle('active', mode === settings.mode);
    btn.setAttribute('aria-pressed', String(mode === settings.mode));
  });

  statAnalyzed.textContent = String(stats.totalAnalyzed);
  statFlagged.textContent = String(stats.flaggedInformational + stats.flaggedWarning);
  statExploits.textContent = String(stats.exploitationChains);
  statDisclosures.textContent = String(stats.totalDisclosures);

  setRingScore(0, 'none');
}

// ─── Score Ring ──────────────────────────────────────────────────

function setRingScore(score: number, level: 'none' | 'informational' | 'warning'): void {
  const offset = RING_CIRCUMFERENCE * (1 - score);
  ringFill.style.strokeDashoffset = String(offset);

  ringFill.classList.remove('caution', 'alert');
  if (level === 'warning') ringFill.classList.add('alert');
  else if (level === 'informational') ringFill.classList.add('caution');

  ringValue.textContent = score > 0 ? score.toFixed(2) : '0';
  ringValue.classList.toggle('idle', score === 0);

  const levelLabels = { none: 'Clean', informational: 'Signals Found', warning: 'Warning' };
  scoreLevel.textContent = levelLabels[level];

  // Stop scanning animation when a result arrives
  const ringWrap = document.querySelector('.score-ring-wrap') as HTMLElement;
  ringWrap?.classList.remove('scanning');
}

// ─── Events ──────────────────────────────────────────────────────

function showEvent(title: string, level: 'info' | 'success' | 'warning' | 'danger'): void {
  lastEventSection.style.display = 'flex';
  eventText.textContent = title;
  eventDot.className = 'live-dot';
  if (level === 'warning') eventDot.classList.add('warning');
  if (level === 'danger') eventDot.classList.add('danger');
}

function setDisabledState(disabled: boolean): void {
  popup.classList.toggle('disabled', disabled);
  if (disabled) {
    scoreLevel.textContent = 'Disabled';
    scoreDetail.textContent = 'Toggle on to start monitoring';
  } else {
    scoreLevel.textContent = 'Monitoring';
    scoreDetail.textContent = 'Waiting for AI responses';
  }
}

// ─── Listeners ───────────────────────────────────────────────────

toggle.addEventListener('change', async () => {
  const enabled = toggle.checked;
  await saveSettings({ enabled });
  setDisabledState(!enabled);
});

modeButtons.forEach((btn) => {
  btn.addEventListener('click', async () => {
    const mode = btn.dataset.mode as AnalysisMode;
    modeButtons.forEach((b) => { b.classList.remove('active'); b.setAttribute('aria-pressed', 'false'); });
    btn.classList.add('active');
    btn.setAttribute('aria-pressed', 'true');
    await sendToBackground({ type: 'MODE_CHANGE', payload: { mode } });
  });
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
    showEvent(event.title, event.level);

    // Show scanning animation when a response is being processed
    if (event.type === 'user_message' || event.type === 'response_analyzed') {
      const ringWrap = document.querySelector('.score-ring-wrap') as HTMLElement;
      ringWrap?.classList.add('scanning');
    }
  }
  if (message.type === 'ANALYSIS_RESULT') {
    const result = message.payload;
    setRingScore(result.adjustedScore, result.level);
    scoreDetail.textContent = result.transparency.summary;
    loadSessionStats().then((stats) => {
      statAnalyzed.textContent = String(stats.totalAnalyzed);
      statFlagged.textContent = String(stats.flaggedInformational + stats.flaggedWarning);
      statExploits.textContent = String(stats.exploitationChains);
      statDisclosures.textContent = String(stats.totalDisclosures);
    });
  }
});

initialize();
