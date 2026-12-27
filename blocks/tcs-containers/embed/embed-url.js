/*
 * Embed URLs: the provider allowlist of the Embed block and the player URLs it
 * builds. Pure (no DOM), so Node can import it (node --test).
 *
 * Only https URLs on these exact hosts are embedded; anything else is not
 * embedded (the block shows a plain link instead). Hosts are compared exactly,
 * never with a substring test, so "youtube.com.example.org" or a query string
 * containing "youtube.com" is not treated as YouTube.
 */

const YOUTUBE_HOSTS = ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be', 'www.youtube-nocookie.com'];
const VIMEO_HOSTS = ['vimeo.com', 'www.vimeo.com', 'player.vimeo.com'];
const TWITTER_HOSTS = ['twitter.com', 'www.twitter.com', 'x.com', 'www.x.com'];

const VIDEO_ID = /^[\w-]{6,20}$/;

/**
 * Parses an authored URL.
 * @param {string} href
 * @returns {URL|null} the URL, when it is an https URL
 */
export function parseUrl(href) {
  try {
    const url = new URL(String(href || '').trim());
    return url.protocol === 'https:' ? url : null;
  } catch {
    return null;
  }
}

/**
 * The video id of a YouTube watch, share, shorts, live or embed URL.
 * @param {URL} url
 * @returns {string} '' when there is none
 */
export function youtubeId(url) {
  const id = url.hostname === 'youtu.be'
    ? url.pathname.split('/')[1]
    : url.pathname.match(/^\/(?:embed|shorts|live)\/([^/?#]+)/)?.[1] || url.searchParams.get('v');
  return VIDEO_ID.test(id || '') ? id : '';
}

/**
 * The privacy-enhanced YouTube player URL (youtube-nocookie.com: no cookies
 * until the video plays).
 * @param {URL} url
 * @param {Object<string, string>} [params] player parameters, e.g. { autoplay: '1' }
 * @returns {string} '' when the URL has no video id
 */
export function youtubeEmbedUrl(url, params = {}) {
  const id = youtubeId(url);
  if (!id) return '';
  const src = new URL(`https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}`);
  src.searchParams.set('rel', '0');
  Object.entries(params).forEach(([key, value]) => src.searchParams.set(key, value));
  return src.href;
}

/**
 * The Vimeo player URL (dnt: Vimeo doesn't track the session). The id is the
 * numeric path segment; an unlisted video's hash follows it or is ?h=.
 * @param {URL} url
 * @param {Object<string, string>} [params]
 * @returns {string} '' when the URL has no video id
 */
export function vimeoEmbedUrl(url, params = {}) {
  const parts = url.pathname.split('/').filter(Boolean);
  const at = parts.findIndex((part) => /^\d+$/.test(part));
  if (at < 0) return '';
  const src = new URL(`https://player.vimeo.com/video/${parts[at]}`);
  const hash = url.searchParams.get('h') || (/^[\da-f]+$/i.test(parts[at + 1] || '') ? parts[at + 1] : '');
  if (hash && /^[\da-f]+$/i.test(hash)) src.searchParams.set('h', hash);
  src.searchParams.set('dnt', '1');
  Object.entries(params).forEach(([key, value]) => src.searchParams.set(key, value));
  return src.href;
}

/**
 * The embed for an authored URL.
 * @param {string} href The authored URL
 * @param {{ autoplay?: boolean }} [options] autoplay: muted autoplay (after a Play click)
 * @returns {{ provider: 'youtube'|'vimeo'|'twitter', url: URL, src: string, source: string }|null}
 *   src: the player URL (the post URL for X/Twitter); source: the host shown in the
 *   frame's name; null when the URL is not on the allowlist
 */
export function resolveEmbed(href, { autoplay = false } = {}) {
  const url = parseUrl(href);
  if (!url) return null;
  const host = url.hostname.toLowerCase();
  const params = autoplay ? { autoplay: '1', muted: '1' } : {};
  if (YOUTUBE_HOSTS.includes(host)) {
    const src = youtubeEmbedUrl(url, params);
    return src ? {
      provider: 'youtube', url, src, source: 'YouTube',
    } : null;
  }
  if (VIMEO_HOSTS.includes(host)) {
    const src = vimeoEmbedUrl(url, params);
    return src ? {
      provider: 'vimeo', url, src, source: 'Vimeo',
    } : null;
  }
  if (TWITTER_HOSTS.includes(host) && /^\/[^/]+\/status\/\d+/.test(url.pathname)) {
    const src = `https://twitter.com${url.pathname}`;
    return {
      provider: 'twitter', url, src, source: 'X',
    };
  }
  return null;
}
