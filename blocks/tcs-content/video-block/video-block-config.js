/*
 * Video Block settings and video URLs. Pure (no DOM), so Node can import it
 * (node --test).
 *
 * - normalizeConfig(): the authored properties, validated; unknown values fall
 *   back to the default with a warning, never an error.
 * - resolveVideo(): only these sources are played: YouTube and Vimeo on their
 *   exact hosts (compared exactly, never with a substring test), and MP4 / WebM
 *   files on https or on the page's own origin. Anything else returns null (the
 *   block shows a plain link instead).
 * - playerUrl(): the YouTube / Vimeo player address, built with URL APIs.
 */

export const PLAYBACK_MODES = ['click', 'autoplay', 'background'];
export const ALIGNMENTS = ['center', 'left', 'right'];
/** authored ratio → class suffix (video-block-ratio-…) */
export const RATIOS = {
  '16:9': '16-9', '4:3': '4-3', '1:1': '1-1', '21:9': '21-9', '9:16': '9-16',
};

export const DEFAULTS = {
  videoUrl: '',
  videoName: '',
  videoPosterImageAlt: '',
  videoTranscript: '',
  videoCaptionFile: '',
  captionsLanguage: '',
  captionsName: '',
  privacyMode: true,
  playback: 'click',
  muted: false,
  loop: false,
  controls: true,
  openInModal: false,
  pauseOffscreen: true,
  aspectRatio: '16:9',
  alignment: 'center',
  // square by default, as in the Figma design (Video and image blocks, 7813:14126)
  roundedCorners: false,
};

/** normalized property name ("videoURL", "Video URL", "video-url" → "videourl") → setting */
const KEYS = Object.fromEntries(Object.keys(DEFAULTS).map((name) => [name.toLowerCase(), name]));
KEYS.videotitle = 'videoName';

const BOOLEANS = Object.keys(DEFAULTS).filter((name) => typeof DEFAULTS[name] === 'boolean');

const YOUTUBE_HOSTS = ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be', 'www.youtube-nocookie.com'];
const VIMEO_HOSTS = ['vimeo.com', 'www.vimeo.com', 'player.vimeo.com'];
const YOUTUBE_ID = /^[\w-]{11}$/;
const VIDEO_FILE = /\.(mp4|webm)$/i;
const LANGUAGE = /^[a-z]{2,3}(-[a-z0-9]{2,8})*$/i;

/**
 * The setting an authored property name belongs to.
 * @param {string} name e.g. "videoURL"
 * @returns {string|undefined} e.g. "videoUrl"; undefined for unknown names
 */
export function settingOf(name) {
  return KEYS[String(name || '').toLowerCase().replace(/[^a-z0-9]/g, '')];
}

/**
 * A boolean property value ("true", "false", "on", …).
 * @param {string|boolean|undefined} value
 * @param {boolean} fallback used when the value is empty or not a boolean
 * @returns {boolean}
 */
export function parseBoolean(value, fallback) {
  const text = String(value ?? '').trim().toLowerCase();
  if (['true', 'yes', 'on', '1'].includes(text)) return true;
  if (['false', 'no', 'off', '0'].includes(text)) return false;
  return fallback;
}

/**
 * The block settings from the authored properties.
 * @param {Object<string, string>} raw property name → text value
 * @returns {{ config: typeof DEFAULTS, warnings: string[] }}
 */
export function normalizeConfig(raw = {}) {
  const config = { ...DEFAULTS };
  const warnings = [];
  Object.entries(raw).forEach(([name, value]) => {
    const setting = settingOf(name);
    if (setting) config[setting] = String(value ?? '').trim();
  });

  BOOLEANS.forEach((name) => {
    config[name] = parseBoolean(config[name], DEFAULTS[name]);
  });

  const choose = (name, allowed) => {
    if (config[name] === '' || allowed.includes(config[name])) {
      config[name] = config[name] || DEFAULTS[name];
      return;
    }
    warnings.push(`unknown ${name} "${config[name]}", using "${DEFAULTS[name]}"`);
    config[name] = DEFAULTS[name];
  };
  choose('playback', PLAYBACK_MODES);
  choose('alignment', ALIGNMENTS);
  choose('aspectRatio', Object.keys(RATIOS));

  if (config.captionsLanguage && !LANGUAGE.test(config.captionsLanguage)) {
    warnings.push(`invalid captionsLanguage "${config.captionsLanguage}", using the page language`);
    config.captionsLanguage = '';
  }

  // a background video is always muted, looping and without controls
  if (config.playback === 'background') {
    Object.assign(config, { muted: true, loop: true, controls: false });
  }
  // browsers play a video without a click only when it is muted
  if (config.playback === 'autoplay') config.muted = true;
  // the modal opens from the Play button only
  if (config.playback !== 'click') config.openInModal = false;

  return { config, warnings };
}

/**
 * A URL authors or links may use: https, or http(s) on the page's own origin.
 * @param {string} href absolute or relative
 * @param {string} base the page URL (document.baseURI)
 * @returns {URL|null}
 */
export function parseUrl(href, base) {
  const value = String(href || '').trim();
  if (!value) return null;
  try {
    const url = new URL(value, base);
    if (url.protocol === 'https:') return url;
    if (url.protocol === 'http:' && base && url.origin === new URL(base).origin) return url;
    return null;
  } catch {
    return null;
  }
}

/** the video id of a YouTube watch, share, shorts, live or embed URL, else '' */
function youtubeId(url) {
  const id = url.hostname === 'youtu.be'
    ? url.pathname.split('/')[1]
    : url.pathname.match(/^\/(?:embed|shorts|live)\/([^/?#]+)/)?.[1] || url.searchParams.get('v');
  return YOUTUBE_ID.test(id || '') ? id : '';
}

/** the numeric id and, for unlisted videos, the hash of a Vimeo URL */
function vimeoId(url) {
  const parts = url.pathname.split('/').filter(Boolean);
  const at = parts.findIndex((part) => /^\d+$/.test(part));
  if (at < 0) return null;
  const hash = url.searchParams.get('h') || parts[at + 1] || '';
  return { id: parts[at], hash: /^[\da-f]+$/i.test(hash) ? hash : '' };
}

/**
 * The video an authored URL points to.
 * @param {string} href
 * @param {string} base the page URL (document.baseURI)
 * @returns {{ type: 'youtube', id: string }
 *   | { type: 'vimeo', id: string, hash: string }
 *   | { type: 'file', url: string, mimeType: string }
 *   | null} null when the URL is not a supported video
 */
export function resolveVideo(href, base) {
  const url = parseUrl(href, base);
  if (!url) return null;
  const host = url.hostname.toLowerCase();
  if (YOUTUBE_HOSTS.includes(host)) {
    if (url.protocol !== 'https:') return null;
    const id = youtubeId(url);
    return id ? { type: 'youtube', id } : null;
  }
  if (VIMEO_HOSTS.includes(host)) {
    if (url.protocol !== 'https:') return null;
    const vimeo = vimeoId(url);
    return vimeo ? { type: 'vimeo', ...vimeo } : null;
  }
  const extension = url.pathname.match(VIDEO_FILE)?.[1];
  if (extension) {
    return { type: 'file', url: url.href, mimeType: `video/${extension.toLowerCase()}` };
  }
  return null;
}

/**
 * The player address of a YouTube or Vimeo video.
 * @param {{ type: string, id: string, hash?: string }} source from resolveVideo()
 * @param {{ autoplay?: boolean, muted?: boolean, loop?: boolean, controls?: boolean,
 *   privacyMode?: boolean, background?: boolean }} [options]
 * @returns {string} '' for a file (files play in <video>)
 */
export function playerUrl(source, {
  autoplay = false, muted = false, loop = false, controls = true,
  privacyMode = true, background = false,
} = {}) {
  const flag = (value) => (value ? '1' : '0');
  if (source?.type === 'youtube') {
    const host = privacyMode ? 'www.youtube-nocookie.com' : 'www.youtube.com';
    const src = new URL(`https://${host}/embed/${encodeURIComponent(source.id)}`);
    src.searchParams.set('rel', '0');
    src.searchParams.set('playsinline', '1');
    src.searchParams.set('autoplay', flag(autoplay));
    src.searchParams.set('mute', flag(muted));
    src.searchParams.set('controls', flag(controls));
    if (loop) {
      // YouTube loops a single video only as a one-video playlist
      src.searchParams.set('loop', '1');
      src.searchParams.set('playlist', source.id);
    }
    return src.href;
  }
  if (source?.type === 'vimeo') {
    const src = new URL(`https://player.vimeo.com/video/${encodeURIComponent(source.id)}`);
    if (source.hash) src.searchParams.set('h', source.hash);
    if (privacyMode) src.searchParams.set('dnt', '1');
    if (background) {
      // Vimeo's background mode: muted, looping, no controls
      src.searchParams.set('background', '1');
    } else {
      src.searchParams.set('autoplay', flag(autoplay));
      src.searchParams.set('muted', flag(muted));
      src.searchParams.set('loop', flag(loop));
      src.searchParams.set('controls', flag(controls));
    }
    return src.href;
  }
  return '';
}
