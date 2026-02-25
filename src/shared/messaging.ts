import type { AnalysisMode, ExtractedResponse, TimelineEvent, SessionStats } from './types';
import type { AnalysisResult, PrivacyShieldResult, DisclosureMemory } from '../analysis/types';

// ─── Message Types ───────────────────────────────────────────────

export type MessageType =
  | 'ANALYZE_RESPONSE'
  | 'ANALYSIS_RESULT'
  | 'SCREEN_PROMPT'
  | 'PRIVACY_WARNING'
  | 'TRACK_DISCLOSURE'
  | 'NEW_CONVERSATION'
  | 'MODE_CHANGE'
  | 'SETTINGS_UPDATE'
  | 'GET_STATUS'
  | 'STATUS_RESPONSE'
  | 'GET_TIMELINE'
  | 'TIMELINE_DATA'
  | 'GET_DISCLOSURES'
  | 'DISCLOSURES_DATA'
  | 'NEW_EVENT';

// ─── Message Payloads ────────────────────────────────────────────

export interface AnalyzeResponseMessage {
  type: 'ANALYZE_RESPONSE';
  payload: ExtractedResponse;
}

export interface AnalysisResultMessage {
  type: 'ANALYSIS_RESULT';
  payload: AnalysisResult;
}

/** Content script asks background to screen a prompt before the user sends it */
export interface ScreenPromptMessage {
  type: 'SCREEN_PROMPT';
  payload: { promptText: string };
}

/** Background sends privacy warnings back to the content script */
export interface PrivacyWarningMessage {
  type: 'PRIVACY_WARNING';
  payload: PrivacyShieldResult;
}

/** Content script tells background to track a user message for disclosures */
export interface TrackDisclosureMessage {
  type: 'TRACK_DISCLOSURE';
  payload: { userMessage: string };
}

export interface NewConversationMessage {
  type: 'NEW_CONVERSATION';
}

export interface ModeChangeMessage {
  type: 'MODE_CHANGE';
  payload: { mode: AnalysisMode };
}

export interface SettingsUpdateMessage {
  type: 'SETTINGS_UPDATE';
  payload: Partial<import('./types').UserSettings>;
}

export interface GetStatusMessage {
  type: 'GET_STATUS';
}

export interface StatusResponseMessage {
  type: 'STATUS_RESPONSE';
  payload: {
    enabled: boolean;
    mode: AnalysisMode;
    stats: SessionStats;
    lastAnalysis?: AnalysisResult;
  };
}

/** Side panel / popup requests full timeline */
export interface GetTimelineMessage {
  type: 'GET_TIMELINE';
}

export interface TimelineDataMessage {
  type: 'TIMELINE_DATA';
  payload: TimelineEvent[];
}

/** Side panel requests disclosure memory */
export interface GetDisclosuresMessage {
  type: 'GET_DISCLOSURES';
}

export interface DisclosuresDataMessage {
  type: 'DISCLOSURES_DATA';
  payload: DisclosureMemory;
}

/** Background pushes new events to open panels */
export interface NewEventMessage {
  type: 'NEW_EVENT';
  payload: TimelineEvent;
}

// ─── Union Type ──────────────────────────────────────────────────

export type ExtensionMessage =
  | AnalyzeResponseMessage
  | AnalysisResultMessage
  | ScreenPromptMessage
  | PrivacyWarningMessage
  | TrackDisclosureMessage
  | NewConversationMessage
  | ModeChangeMessage
  | SettingsUpdateMessage
  | GetStatusMessage
  | StatusResponseMessage
  | GetTimelineMessage
  | TimelineDataMessage
  | GetDisclosuresMessage
  | DisclosuresDataMessage
  | NewEventMessage;

// ─── Helper: Send message to background ──────────────────────────

export function sendToBackground(message: ExtensionMessage): Promise<unknown> {
  return chrome.runtime.sendMessage(message);
}

// ─── Helper: Send message to specific tab ────────────────────────

export function sendToTab(tabId: number, message: ExtensionMessage): Promise<unknown> {
  return chrome.tabs.sendMessage(tabId, message);
}
