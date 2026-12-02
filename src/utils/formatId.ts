/**
 * Shortens long IDs (such as 36-character UUIDs) for compact UI display while
 * keeping short human-readable codes (e.g. "WALKING", "STREAK_7D") intact.
 */
export function formatShortId(rawId: string | undefined | null, maxLen = 14): string {
  const id = (rawId ?? '').trim();
  if (!id) return '—';
  if (id.length <= maxLen) return id;
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    return `${id.slice(0, 8)}…${id.slice(-4)}`;
  }
  const head = Math.max(6, Math.floor((maxLen - 1) * 0.65));
  const tail = Math.max(4, maxLen - 1 - head);
  return `${id.slice(0, head)}…${id.slice(-tail)}`;
}
