import { loadSettings, loadSessionStats, saveSettings } from '../shared/storage';
import {
  SESSION_TIMELINE_KEY,
  restoreTimelines,
  handleGetTimeline,
  cleanupTab as cleanupTimelineTab,
} from './timelineManager';
import {
  SESSION_DISCLOSURES_KEY,
  restoreDisclosures,
  handleTrackDisclosure,
  handleGetDisclosures,
  handleNewConversation,
  cleanupTab as cleanupDisclosureTab,
} from './disclosureManager';
import { handleAnalyzeResponse, handleScreenPrompt } from './analysisHandler';
import type {
  ExtensionMessage,
  AnalyzeResponseMessage,
  ScreenPromptMessage,
  TrackDisclosureMessage,
  ModeChangeMessage,
  SettingsUpdateMessage,
  MessageType,
} from '../shared/messaging';
import type { TimelineEvent } from '../shared/types';
import type { DisclosureMemory } from '../analysis/types';

// ─── Session State Restoration ────────────────────────────────────

let stateRestored = false;

async function restoreState(): Promise<void> {
  if (stateRestored) return;
  stateRestored = true;

  try {
    const data = await chrome.storage.session.get([
      SESSION_TIMELINE_KEY,
      SESSION_DISCLOSURES_KEY,
    ]);
    await restoreTimelines(
      data[SESSION_TIMELINE_KEY] as Record<string, TimelineEvent[]> | undefined,
    );
    await restoreDisclosures(
      data[SESSION_DISCLOSURES_KEY] as Record<string, DisclosureMemory> | undefined,
    );
  } catch {
    // Session storage may not be available in all contexts
  }
}

restoreState();

// ─── Tab Cleanup ──────────────────────────────────────────────────

chrome.tabs.onRemoved.addListener(async (tabId) => {
  await cleanupTimelineTab(tabId);
  await cleanupDisclosureTab(tabId);
});

// ─── Typed Handler Map ────────────────────────────────────────────

type MessageHandler = (
  message: ExtensionMessage,
  sender: chrome.runtime.MessageSender,
) => Promise<unknown>;

const handlers: Partial<Record<MessageType, MessageHandler>> = {
  ANALYZE_RESPONSE: (msg, sender) =>
    handleAnalyzeResponse((msg as AnalyzeResponseMessage).payload, sender),

  SCREEN_PROMPT: (msg, sender) =>
    handleScreenPrompt((msg as ScreenPromptMessage).payload.promptText, sender),

  TRACK_DISCLOSURE: (msg, sender) =>
    handleTrackDisclosure((msg as TrackDisclosureMessage).payload.userMessage, sender),

  NEW_CONVERSATION: (_msg, sender) =>
    handleNewConversation(sender),

  GET_STATUS: async () => {
    const settings = await loadSettings();
    const stats = await loadSessionStats();
    return { type: 'STATUS_RESPONSE', payload: { enabled: settings.enabled, mode: settings.mode, stats } };
  },

  GET_TIMELINE: (_msg, sender) =>
    handleGetTimeline(sender),

  GET_DISCLOSURES: (_msg, sender) =>
    handleGetDisclosures(sender),

  MODE_CHANGE: async (msg) => {
    await saveSettings({ mode: (msg as ModeChangeMessage).payload.mode });
  },

  SETTINGS_UPDATE: async (msg) => {
    await saveSettings((msg as SettingsUpdateMessage).payload);
  },
};

// ─── Message Router ───────────────────────────────────────────────

chrome.runtime.onMessage.addListener(
  (message: ExtensionMessage, sender, sendResponse) => {
    restoreState()
      .then(() => {
        const handler = handlers[message.type];
        if (!handler) return { error: 'Unknown message type' };
        return handler(message, sender);
      })
      .then(sendResponse);
    return true;
  },
);
