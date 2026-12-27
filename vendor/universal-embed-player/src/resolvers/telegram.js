/**
 * Telegram public-post widget resolver.
 * Topic-aware links use the channel and final message ID, matching Telegram's
 * official embed snippet.
 */
const CHANNEL_RE = /^[A-Za-z0-9_]{5,32}$/;
const POST_ID_RE = /^\d{1,20}$/;

export function resolve(url) {
  let parsed;
  try { parsed = new URL(url); } catch { return null; }
  const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
  if (!['t.me', 'telegram.me'].includes(host)) return null;
  const parts = parsed.pathname.split('/').filter(Boolean);
  if (parts[0] === 's') parts.shift();
  if (parts.length < 2) return null;
  const channel = parts[0];
  const postId = parts[parts.length - 1];
  if (!CHANNEL_RE.test(channel) || !POST_ID_RE.test(postId)) return null;
  return {
    provider: 'telegram',
    type: 'iframe',
    id: postId,
    channel,
    postId,
    embedUrl: 'https://t.me/' + channel + '/' + postId,
    stability: 'official-widget',
  };
}