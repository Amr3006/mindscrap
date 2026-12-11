// Platform registry and deterministic media-format hints.

// ---- Platform registry: add one row to support a new site ----
export const PLATFORMS: [string, string, RegExp][] = [
  ['youtube', 'YouTube', /(^|\.)(youtube\.com|youtu\.be)$/],
  ['facebook', 'Facebook', /(^|\.)(facebook\.com|fb\.com|fb\.watch)$/],
  ['instagram', 'Instagram', /(^|\.)instagram\.com$/],
  ['tiktok', 'TikTok', /(^|\.)tiktok\.com$/],
  ['reddit', 'Reddit', /(^|\.)(reddit\.com|redd\.it)$/],
  ['x', 'X', /(^|\.)(x\.com|twitter\.com|t\.co)$/],
  ['github', 'GitHub', /(^|\.)github\.com$/],
  ['pinterest', 'Pinterest', /(^|\.)(pinterest\.[a-z.]+|pin\.it)$/],
];

export const platformOf = (url: string | null) => {
  if (!url) return null;
  try {
    const h = new URL(url).hostname.toLowerCase();
    return PLATFORMS.find((p) => p[2].test(h))?.[0] || 'web';
  } catch {
    return null;
  }
};

// Deterministic media-format hints; otherwise the AI picks the format.
export const fmtHint = (url: string | null, kind: string) => {
  if (kind === 'pdf') return 'document';
  if (!url) return '';
  try {
    const u = new URL(url);
    if (/(^|\.)youtube\.com$/.test(u.hostname) && u.pathname.startsWith('/shorts/')) return 'short';
    if (/(^|\.)github\.com$/.test(u.hostname) && /^\/[^/]+\/[^/]+\/?$/.test(u.pathname)) return 'repository';
  } catch {}
  return '';
};
