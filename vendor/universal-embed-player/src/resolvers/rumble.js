/**
 * Rumble's official iframe URL resolver.
 *
 * Accepts the embed URL copied from Rumble's "Embeddable Player" dialog.
 * Ordinary rumble.com video-page slugs are intentionally not converted:
 * Rumble's public page slug is not necessarily the iframe player ID.
 */
const RUMBLE_ID_RE = /^[a-zA-Z0-9_-]+$/;

export function resolve(url) {
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }

  const host = parsed.hostname.replace(/^www\\./, '').toLowerCase();
  if (host !== 'rumble.com') return null;

  const match = parsed.pathname.match(/^\\/embed\\/([^/]+)\\/?$/);
  if (!match || !RUMBLE_ID_RE.test(match[1])) return null;

  // Keep Rumble's publisher parameter (e.g. pub=4) and any official options.
  // Do not add a start parameter: the embed should begin at the video start.
  return {
    provider: 'rumble',
    type: 'iframe',
    id: match[1],
    embedUrl: parsed.toString(),
    stability: 'experimental',
  };
}
