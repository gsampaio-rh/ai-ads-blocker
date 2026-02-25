import type { TimelineEvent } from '../shared/types';

export const SESSION_TIMELINE_KEY = 'cig_timelines';

const tabTimelines = new Map<number, TimelineEvent[]>();
let eventCounter = 0;

export async function restoreTimelines(
  timelines: Record<string, TimelineEvent[]> | undefined,
): Promise<void> {
  if (!timelines) return;
  for (const [tabIdStr, events] of Object.entries(timelines)) {
    tabTimelines.set(Number(tabIdStr), events);
    eventCounter = Math.max(eventCounter, events.length);
  }
}

export async function persistTimelines(): Promise<void> {
  const obj: Record<string, TimelineEvent[]> = {};
  tabTimelines.forEach((events, tabId) => {
    obj[String(tabId)] = events;
  });
  await chrome.storage.session.set({ [SESSION_TIMELINE_KEY]: obj }).catch(() => {});
}

export function getTimeline(tabId: number): TimelineEvent[] {
  let timeline = tabTimelines.get(tabId);
  if (!timeline) {
    timeline = [];
    tabTimelines.set(tabId, timeline);
  }
  return timeline;
}

export function pushEvent(
  tabId: number,
  event: Omit<TimelineEvent, 'id' | 'timestamp'>,
): TimelineEvent {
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

export function broadcastEvent(event: TimelineEvent): void {
  chrome.runtime.sendMessage({ type: 'NEW_EVENT', payload: event }).catch(() => {});
}

export async function handleGetTimeline(
  sender: chrome.runtime.MessageSender,
): Promise<{ type: 'TIMELINE_DATA'; payload: TimelineEvent[] }> {
  const tabId = sender.tab?.id;
  if (tabId) {
    return { type: 'TIMELINE_DATA', payload: getTimeline(tabId) };
  }
  const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const activeId = activeTab?.id;
  return { type: 'TIMELINE_DATA', payload: activeId ? getTimeline(activeId) : [] };
}

export async function cleanupTab(tabId: number): Promise<void> {
  tabTimelines.delete(tabId);
  await persistTimelines();
}
