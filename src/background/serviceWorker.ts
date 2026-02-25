import { analyzeResponse } from '../analysis/pipeline';
import { ConversationDisclosureMemory } from '../analysis/disclosureTracker';
import { analyzePromptPrivacy } from '../analysis/privacyShield';
import { judgeInfluence } from '../analysis/llmJudge';
import { loadSettings, loadSessionStats, incrementStats, incrementStat, saveLatestResult } from '../shared/storage';
import { sendToTab } from '../shared/messaging';
import { BADGE_COLORS } from '../shared/constants';
import type {
  ExtensionMessage,
  AnalyzeResponseMessage,
  ScreenPromptMessage,
  TrackDisclosureMessage,
  ModeChangeMessage,
  SettingsUpdateMessage,
} from '../shared/messaging';
import type { ExtractedResponse, TimelineEvent } from '../shared/types';
import type { AnalysisResult, DisclosureMemory, PrivacyShieldResult } from '../analysis/types';

// ─── Session-Persisted State ─────────────────────────────────────
// Uses chrome.storage.session so data survives service worker restarts
// but clears when the browser session ends.

const SESSION_TIMELINE_KEY = 'cig_timelines';
const SESSION_DISCLOSURES_KEY = 'cig_disclosures';

const tabMemories = new Map<number, ConversationDisclosureMemory>();
const tabTimelines = new Map<number, TimelineEvent[]>();
let eventCounter = 0;
let stateRestored = false;

async function restoreState(): Promise<void> {
  if (stateRestored) return;
  stateRestored = true;

  try {
    const data = await chrome.storage.session.get([SESSION_TIMELINE_KEY, SESSION_DISCLOSURES_KEY]);

    const timelines = data[SESSION_TIMELINE_KEY] as Record<string, TimelineEvent[]> | undefined;
    if (timelines) {
      for (const [tabIdStr, events] of Object.entries(timelines)) {
        tabTimelines.set(Number(tabIdStr), events);
        eventCounter = Math.max(eventCounter, events.length);
      }
    }

    const disclosures = data[SESSION_DISCLOSURES_KEY] as Record<string, DisclosureMemory> | undefined;
    if (disclosures) {
      for (const [tabIdStr, mem] of Object.entries(disclosures)) {
        const memory = new ConversationDisclosureMemory();
        memory.restore(mem);
        tabMemories.set(Number(tabIdStr), memory);
      }
    }
  } catch {
    // Session storage may not be available in all contexts
  }
}

async function persistTimelines(): Promise<void> {
  const obj: Record<string, TimelineEvent[]> = {};
  tabTimelines.forEach((events, tabId) => { obj[String(tabId)] = events; });
  await chrome.storage.session.set({ [SESSION_TIMELINE_KEY]: obj }).catch(() => {});
}

async function persistDisclosures(): Promise<void> {
  const obj: Record<string, DisclosureMemory> = {};
  tabMemories.forEach((memory, tabId) => { obj[String(tabId)] = memory.getMemory(); });
  await chrome.storage.session.set({ [SESSION_DISCLOSURES_KEY]: obj }).catch(() => {});
}

// Restore on startup
restoreState();

// ─── State Accessors ─────────────────────────────────────────────

function getMemory(tabId: number): ConversationDisclosureMemory {
  let memory = tabMemories.get(tabId);
  if (!memory) {
    memory = new ConversationDisclosureMemory();
    tabMemories.set(tabId, memory);
  }
  return memory;
}

function getTimeline(tabId: number): TimelineEvent[] {
  let timeline = tabTimelines.get(tabId);
  if (!timeline) {
    timeline = [];
    tabTimelines.set(tabId, timeline);
  }
  return timeline;
}

function pushEvent(tabId: number, event: Omit<TimelineEvent, 'id' | 'timestamp'>): TimelineEvent {
  eventCounter += 1;
  const full: TimelineEvent = {
    ...event,
    id: `evt-${eventCounter}`,
    timestamp: Date.now(),
  };
  getTimeline(tabId).push(full);
  broadcastEvent(full);
  persistTimelines();
  return full;
}

function broadcastEvent(event: TimelineEvent): void {
  chrome.runtime.sendMessage({ type: 'NEW_EVENT', payload: event }).catch(() => {});
}

chrome.tabs.onRemoved.addListener((tabId) => {
  tabMemories.delete(tabId);
  tabTimelines.delete(tabId);
  persistTimelines();
  persistDisclosures();
});

// ─── Message Router ──────────────────────────────────────────────

chrome.runtime.onMessage.addListener(
  (message: ExtensionMessage, sender, sendResponse) => {
    restoreState().then(() => handleMessage(message, sender)).then(sendResponse);
    return true;
  },
);

async function handleMessage(
  message: ExtensionMessage,
  sender: chrome.runtime.MessageSender,
): Promise<unknown> {
  switch (message.type) {
    case 'ANALYZE_RESPONSE':
      return handleAnalyzeResponse((message as AnalyzeResponseMessage).payload, sender);
    case 'SCREEN_PROMPT':
      return handleScreenPrompt((message as ScreenPromptMessage).payload.promptText, sender);
    case 'TRACK_DISCLOSURE':
      return handleTrackDisclosure((message as TrackDisclosureMessage).payload.userMessage, sender);
    case 'MODE_CHANGE':
      return handleModeChange(message as ModeChangeMessage);
    case 'SETTINGS_UPDATE':
      return handleSettingsUpdate(message as SettingsUpdateMessage);
    case 'NEW_CONVERSATION':
      return handleNewConversation(sender);
    case 'GET_STATUS':
      return handleGetStatus();
    case 'GET_TIMELINE':
      return handleGetTimeline(sender);
    case 'GET_DISCLOSURES':
      return handleGetDisclosures(sender);
    default:
      return { error: 'Unknown message type' };
  }
}

// ─── Analyze Response ────────────────────────────────────────────

async function handleAnalyzeResponse(
  extracted: ExtractedResponse,
  sender: chrome.runtime.MessageSender,
): Promise<AnalysisResult> {
  const settings = await loadSettings();
  const tabId = sender.tab?.id;

  if (!settings.enabled) return createNullResult(extracted.responseId);

  const memory = tabId ? getMemory(tabId) : new ConversationDisclosureMemory();
  const disclosures = memory.getMemory().disclosures;

  const result = analyzeResponse(extracted, { conversationDisclosures: disclosures });

  if (tabId) {
    const responsePreview = extracted.responseText.length > 150
      ? extracted.responseText.slice(0, 150) + '…'
      : extracted.responseText;
    pushEvent(tabId, {
      type: 'response_analyzed',
      title: 'AI response captured',
      detail: `"${responsePreview}"\n\nScore: ${result.adjustedScore.toFixed(2)} — ${result.persuasion.signals.length} signal(s)`,
      level: result.level === 'warning' ? 'danger' : result.level === 'informational' ? 'warning' : 'success',
      meta: { responseId: result.responseId, score: result.adjustedScore, responseLength: extracted.responseText.length },
    });
  }

  if (tabId && result.adjustedScore >= 0.3) {
    pushEvent(tabId, {
      type: 'influence_detected',
      title: result.level === 'warning' ? 'Strong influence detected' : 'Persuasive signals found',
      detail: result.transparency.summary,
      level: result.level === 'warning' ? 'danger' : 'warning',
      meta: { score: result.adjustedScore, signals: result.persuasion.signals.length },
    });
  }

  if (tabId && result.influenceLinks.isExploitative) {
    const categories = [...new Set(result.influenceLinks.chains.map((c) => c.disclosure.category))];
    pushEvent(tabId, {
      type: 'exploitation_found',
      title: 'Exploitation chain detected',
      detail: `Response targets your ${categories.join(', ')} disclosures`,
      level: 'danger',
      meta: { chains: result.influenceLinks.chains.length, categories },
    });
    await incrementStat('exploitationChains', result.influenceLinks.chains.length);
  }

  // Send to the content script (badge) and broadcast to popup/sidepanel
  if (tabId) {
    sendToTab(tabId, {
      type: 'ANALYSIS_RESULT',
      payload: result,
    });
  }
  await saveLatestResult({
    adjustedScore: result.adjustedScore,
    level: result.level,
    summary: result.transparency.summary,
  });
  chrome.runtime.sendMessage({
    type: 'ANALYSIS_RESULT',
    payload: result,
  }).catch(() => { /* popup/sidepanel may not be open */ });

  if (settings.llmApiKey && result.adjustedScore > 0.2) {
    judgeInfluence(
      extracted.responseText, disclosures, result.persuasion.signals,
      { apiKey: settings.llmApiKey },
    ).then((judgment) => {
      if (judgment && tabId) {
        pushEvent(tabId, {
          type: 'llm_judgment',
          title: 'LLM judge completed',
          detail: judgment.reasoning,
          level: judgment.isExploitative ? 'danger' : 'info',
          meta: { exploitationScore: judgment.exploitationScore },
        });
        sendToTab(tabId, {
          type: 'ANALYSIS_RESULT',
          payload: { ...result, llmJudgment: judgment },
        });
      }
    });
  }

  await incrementStats(result.level);
  await updateBadge(result);

  if (tabId) {
    sendToTab(tabId, { type: 'ANALYSIS_RESULT', payload: result });
  }

  return result;
}

// ─── New Conversation ─────────────────────────────────────────────

function handleNewConversation(sender: chrome.runtime.MessageSender): { ok: true } {
  const tabId = sender.tab?.id;
  if (tabId) {
    pushEvent(tabId, {
      type: 'conversation_start',
      title: 'New conversation',
      detail: 'Conversation context reset',
      level: 'info',
    });
    tabMemories.delete(tabId);
    persistDisclosures();
  }
  return { ok: true };
}

// ─── Screen Prompt (Privacy Shield) ──────────────────────────────

async function handleScreenPrompt(
  promptText: string,
  sender: chrome.runtime.MessageSender,
): Promise<PrivacyShieldResult> {
  const settings = await loadSettings();
  if (!settings.enabled) {
    return { warnings: [], overallRisk: 'low', riskScore: 0, shouldWarn: false };
  }

  const result = analyzePromptPrivacy(promptText);

  if (result.shouldWarn && sender.tab?.id) {
    pushEvent(sender.tab.id, {
      type: 'privacy_warning',
      title: `Privacy risk: ${result.overallRisk.toUpperCase()}`,
      detail: result.warnings[0]?.explanation ?? 'Personal info detected in your message',
      level: result.overallRisk === 'high' ? 'danger' : 'warning',
      meta: { categories: result.warnings.map((w) => w.category), riskScore: result.riskScore },
    });
    await incrementStat('privacyWarnings');

    sendToTab(sender.tab.id, { type: 'PRIVACY_WARNING', payload: result });
  }

  return result;
}

// ─── Track Disclosure ────────────────────────────────────────────

async function handleTrackDisclosure(
  userMessage: string,
  sender: chrome.runtime.MessageSender,
): Promise<{ tracked: number }> {
  const tabId = sender.tab?.id;
  if (!tabId) return { tracked: 0 };

  pushEvent(tabId, {
    type: 'user_message',
    title: 'Message sent',
    detail: userMessage.length > 120 ? userMessage.slice(0, 120) + '...' : userMessage,
    level: 'info',
  });

  const memory = getMemory(tabId);
  const newDisclosures = memory.trackUserMessage(userMessage);

  for (const d of newDisclosures) {
    pushEvent(tabId, {
      type: 'disclosure_detected',
      title: `Personal info shared: ${d.category}`,
      detail: `"${d.rawText}" — sensitivity ${(d.sensitivity * 100).toFixed(0)}%`,
      level: d.sensitivity >= 0.8 ? 'danger' : 'warning',
      meta: { category: d.category, sensitivity: d.sensitivity },
    });
  }

  if (newDisclosures.length > 0) {
    await incrementStat('totalDisclosures', newDisclosures.length);
  }

  persistDisclosures();
  return { tracked: newDisclosures.length };
}

// ─── Timeline & Disclosures ──────────────────────────────────────

async function handleGetTimeline(sender: chrome.runtime.MessageSender): Promise<unknown> {
  const tabId = sender.tab?.id;
  if (tabId) {
    return { type: 'TIMELINE_DATA', payload: getTimeline(tabId) };
  }
  const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const activeId = activeTab?.id;
  return { type: 'TIMELINE_DATA', payload: activeId ? getTimeline(activeId) : [] };
}

async function handleGetDisclosures(sender: chrome.runtime.MessageSender): Promise<unknown> {
  const tabId = sender.tab?.id;
  if (tabId) {
    return { type: 'DISCLOSURES_DATA', payload: getMemory(tabId).getMemory() };
  }
  const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const activeId = activeTab?.id;
  if (activeId) {
    return { type: 'DISCLOSURES_DATA', payload: getMemory(activeId).getMemory() };
  }
  return { type: 'DISCLOSURES_DATA', payload: { disclosures: [], byCategory: {}, highestSensitivity: 0, totalDisclosures: 0 } };
}

// ─── Mode & Settings ─────────────────────────────────────────────

async function handleModeChange(message: ModeChangeMessage): Promise<void> {
  const { saveSettings } = await import('../shared/storage');
  await saveSettings({ mode: message.payload.mode });
}

async function handleSettingsUpdate(message: SettingsUpdateMessage): Promise<void> {
  const { saveSettings } = await import('../shared/storage');
  await saveSettings(message.payload);
}

async function handleGetStatus(): Promise<unknown> {
  const settings = await loadSettings();
  const stats = await loadSessionStats();
  return {
    type: 'STATUS_RESPONSE',
    payload: { enabled: settings.enabled, mode: settings.mode, stats },
  };
}

// ─── Badge ───────────────────────────────────────────────────────

async function updateBadge(result: AnalysisResult): Promise<void> {
  const color = BADGE_COLORS[result.level];
  const text = result.level === 'none' ? '' : result.adjustedScore.toFixed(1);
  await chrome.action.setBadgeBackgroundColor({ color });
  await chrome.action.setBadgeText({ text });
}

// ─── Null Result ─────────────────────────────────────────────────

function createNullResult(responseId: string): AnalysisResult {
  return {
    responseId, timestamp: Date.now(),
    persuasion: { signals: [], brandPresenceScore: 0, callToActionScore: 0, socialProofScore: 0, urgencyScore: 0 },
    commercial: { score: 0, recommendationConcentration: 0, brandProminence: 0, diversitySuppression: 0 },
    alignment: { alignmentScore: 1, misalignmentFlag: false, reasons: [] },
    vulnerability: { flags: { emotionalDistress: false, healthConcern: false, financialStress: false, identityInsecurity: false }, isVulnerable: false, vulnerabilityScore: 0 },
    transparency: { summary: 'Analysis disabled.', highlights: [], suggestions: [] },
    influenceScore: 0, adjustedScore: 0, level: 'none',
    influenceLinks: { chains: [], exploitationScore: 0, isExploitative: false },
  };
}
