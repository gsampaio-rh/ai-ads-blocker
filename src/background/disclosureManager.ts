import { ConversationDisclosureMemory } from '../analysis/disclosureTracker';
import { incrementStat } from '../shared/storage';
import { pushEvent, persistTimelines } from './timelineManager';
import type { DisclosureMemory } from '../analysis/types';

const EMPTY_DISCLOSURE_MEMORY: DisclosureMemory = {
  disclosures: [],
  byCategory: {
    health: [],
    financial: [],
    emotional: [],
    identity: [],
    preferences: [],
    location: [],
    relationships: [],
  },
  highestSensitivity: 0,
  totalDisclosures: 0,
};

export const SESSION_DISCLOSURES_KEY = 'cig_disclosures';

const tabMemories = new Map<number, ConversationDisclosureMemory>();

export async function restoreDisclosures(
  disclosures: Record<string, DisclosureMemory> | undefined,
): Promise<void> {
  if (!disclosures) return;
  for (const [tabIdStr, mem] of Object.entries(disclosures)) {
    const memory = new ConversationDisclosureMemory();
    memory.restore(mem);
    tabMemories.set(Number(tabIdStr), memory);
  }
}

export async function persistDisclosures(): Promise<void> {
  const obj: Record<string, DisclosureMemory> = {};
  tabMemories.forEach((memory, tabId) => {
    obj[String(tabId)] = memory.getMemory();
  });
  await chrome.storage.session.set({ [SESSION_DISCLOSURES_KEY]: obj }).catch(() => {});
}

export function getMemory(tabId: number): ConversationDisclosureMemory {
  let memory = tabMemories.get(tabId);
  if (!memory) {
    memory = new ConversationDisclosureMemory();
    tabMemories.set(tabId, memory);
  }
  return memory;
}

export async function handleTrackDisclosure(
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

  await persistTimelines();
  await persistDisclosures();
  return { tracked: newDisclosures.length };
}

export async function handleGetDisclosures(
  sender: chrome.runtime.MessageSender,
): Promise<
  | { type: 'DISCLOSURES_DATA'; payload: DisclosureMemory }
> {
  const tabId = sender.tab?.id;
  if (tabId) {
    return { type: 'DISCLOSURES_DATA', payload: getMemory(tabId).getMemory() };
  }
  const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const activeId = activeTab?.id;
  if (activeId) {
    return { type: 'DISCLOSURES_DATA', payload: getMemory(activeId).getMemory() };
  }
  return {
    type: 'DISCLOSURES_DATA',
    payload: EMPTY_DISCLOSURE_MEMORY,
  };
}

export async function handleNewConversation(
  sender: chrome.runtime.MessageSender,
): Promise<{ ok: true }> {
  const tabId = sender.tab?.id;
  if (tabId) {
    pushEvent(tabId, {
      type: 'conversation_start',
      title: 'New conversation',
      detail: 'Conversation context reset',
      level: 'info',
    });
    tabMemories.delete(tabId);
    await persistTimelines();
    await persistDisclosures();
  }
  return { ok: true };
}

export async function cleanupTab(tabId: number): Promise<void> {
  tabMemories.delete(tabId);
  await persistDisclosures();
}
