/**
 * Shared utility functions used across popup, sidepanel, content scripts,
 * and platform extractors. Extracted to eliminate duplication.
 */

export function relativeTime(ts: number): string {
  const diff = Math.floor((Date.now() - ts) / 1000);
  if (diff < 5) return 'now';
  if (diff < 60) return `${diff}s`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h`;
  return `${Math.floor(diff / 86400)}d`;
}

export function escapeHtml(text: string): string {
  if (typeof document !== 'undefined') {
    const el = document.createElement('span');
    el.textContent = text;
    return el.innerHTML;
  }
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Fast deterministic hash for short strings.
 * Used to generate stable IDs from response text when no DOM ID is available.
 */
export function hashCode(str: string, maxLen = 200): string {
  let hash = 0;
  const len = Math.min(str.length, maxLen);
  for (let i = 0; i < len; i++) {
    hash = ((hash << 5) - hash) + str.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash).toString(36);
}
