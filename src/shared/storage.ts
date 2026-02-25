import { DEFAULT_SETTINGS, type UserSettings, type SessionStats } from './types';

const SETTINGS_KEY = 'cig_settings';
const STATS_KEY = 'cig_session_stats';

// ─── Settings ────────────────────────────────────────────────────

export async function loadSettings(): Promise<UserSettings> {
  const result = await chrome.storage.local.get(SETTINGS_KEY);
  return (result[SETTINGS_KEY] as UserSettings | undefined) ?? DEFAULT_SETTINGS;
}

export async function saveSettings(settings: Partial<UserSettings>): Promise<UserSettings> {
  const current = await loadSettings();
  const updated = { ...current, ...settings };
  await chrome.storage.local.set({ [SETTINGS_KEY]: updated });
  return updated;
}

// ─── Session Stats ───────────────────────────────────────────────

const EMPTY_STATS: SessionStats = {
  totalAnalyzed: 0,
  flaggedInformational: 0,
  flaggedWarning: 0,
  totalDisclosures: 0,
  exploitationChains: 0,
  privacyWarnings: 0,
};

export async function loadSessionStats(): Promise<SessionStats> {
  const result = await chrome.storage.local.get(STATS_KEY);
  const stored = result[STATS_KEY] as Partial<SessionStats> | undefined;
  return { ...EMPTY_STATS, ...stored };
}

export async function incrementStats(
  level: 'none' | 'informational' | 'warning',
): Promise<SessionStats> {
  const stats = await loadSessionStats();
  stats.totalAnalyzed += 1;
  if (level === 'informational') stats.flaggedInformational += 1;
  if (level === 'warning') stats.flaggedWarning += 1;
  await chrome.storage.local.set({ [STATS_KEY]: stats });
  return stats;
}

export async function incrementStat(
  field: 'exploitationChains' | 'totalDisclosures' | 'privacyWarnings',
  count = 1,
): Promise<void> {
  const stats = await loadSessionStats();
  stats[field] += count;
  await chrome.storage.local.set({ [STATS_KEY]: stats });
}

export async function resetSessionStats(): Promise<void> {
  await chrome.storage.local.set({ [STATS_KEY]: EMPTY_STATS });
}

// ─── Latest Analysis Result ───────────────────────────────────

const LATEST_RESULT_KEY = 'cig_latest_result';

export async function saveLatestResult(result: {
  adjustedScore: number;
  level: string;
  summary: string;
}): Promise<void> {
  await chrome.storage.local.set({ [LATEST_RESULT_KEY]: result });
}

export async function loadLatestResult(): Promise<{
  adjustedScore: number;
  level: string;
  summary: string;
} | null> {
  const data = await chrome.storage.local.get(LATEST_RESULT_KEY);
  return (data[LATEST_RESULT_KEY] as { adjustedScore: number; level: string; summary: string } | undefined) ?? null;
}
