/**
 * Experimental resolver for current DTube watch links.
 *
 * The current public URL exposes only a video ID. The legacy emb.d.tube
 * player requires an author and a legacy permlink, so we do not guess those
 * values or construct a legacy URL. For the first browser test, try the
 * current watch page in an iframe and keep the original URL unchanged.
 */
const D_TUBE_ID_RE = /^[a-zA-Z0-9_-]{8,100}$/;

export function resolve(url) {
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }

  const host = parsed.hostname.replace(/^www\\./, '').toLowerCase();
  if (host !== 'd.tube') return null;

  const match = parsed.pathname.match(/^\\/watch\\/([^/]+)\\/?$/);
  if (!match || !D_TUBE_ID_RE.test(match[1])) return null;

  return {
    provider: 'dtube',
    type: 'iframe',
    id: match[1],
    embedUrl: parsed.toString(),
    stability: 'experimental',
  };
}
