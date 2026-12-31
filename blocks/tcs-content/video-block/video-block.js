import { isEditor, moveInstrumentation } from '../../../scripts/scripts.js';
import { createModal } from '../modal/modal.js';
import {
  RATIOS, normalizeConfig, parseUrl, playerUrl, resolveVideo, settingOf,
} from './video-block-config.js';

/*
 * Video Block: a YouTube or Vimeo video, or an MP4 / WebM file, on a poster
 * image with a Play button (Figma "Video and image blocks": 16:9, full width of
 * the section, the poster under the media protection tint, a 48px play circle
 * in the centre).
 *
 * Playback (video-block-config.js):
 * - click (default): nothing from the video host loads until Play is pressed;
 *   the player then starts at once (or opens in a modal) and takes the focus;
 * - autoplay: muted, starts when 25% of the block is in view;
 * - background: muted, looping, no controls, hidden from assistive technology.
 * Autoplay and background show the Play button instead in the editor and when
 * the visitor prefers reduced motion. Without player controls a Pause / Play
 * button is shown (WCAG 2.2.2). MP4 / WebM files pause out of view
 * (pauseOffscreen) and get the WebVTT captions track.
 *
 * Content contract: a key-value block (one row per property: name | value).
 * The poster is the delivered <picture> (its alt is the poster alt field), the
 * caption is rich text, the video, transcript and captions file are links or
 * text. Runs once per element (data-video-block-ready).
 */

// TODO localisation: no placeholders sheet yet, so the control labels are English
const LABELS = {
  play: 'Play video',
  pause: 'Pause video',
  transcript: 'Read the transcript',
  player: 'Video player',
  empty: 'Video Block: add a YouTube or Vimeo address, or an MP4 or WebM file.',
};

/** settings whose cell holds a link: the link's address is the value */
const LINK_SETTINGS = ['videoUrl', 'videoTranscript', 'videoCaptionFile'];
/** share of the block in view that starts (and resumes) a video */
const IN_VIEW_THRESHOLD = 0.25;

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

/**
 * Reads the key-value rows: text values for the settings, and the poster
 * picture and caption cell as nodes (they are moved, never re-parsed).
 * @param {Element} block
 * @returns {{ raw: Object<string, string>, picture: Element|null, caption: Element|null }}
 */
function readRows(block) {
  const raw = {};
  let picture = null;
  let caption = null;
  [...block.children].forEach((row) => {
    const [keyCell, valueCell] = row.children;
    if (!keyCell || !valueCell) return;
    const name = keyCell.textContent.trim();
    const setting = settingOf(name);
    const normalized = name.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (normalized === 'videoposterimage') {
      picture = valueCell.querySelector('picture') || valueCell.querySelector('img');
    } else if (normalized === 'videocaption') {
      if (valueCell.textContent.trim()) caption = valueCell;
    } else if (setting) {
      const link = LINK_SETTINGS.includes(setting) && valueCell.querySelector('a[href]');
      raw[name] = link ? link.getAttribute('href') : valueCell.textContent.trim();
    }
  });
  return { raw, picture, caption };
}

/** a <video> or <iframe> player for the source */
function createPlayer(source, config, { autoplay, background }) {
  if (source.type === 'file') {
    const video = document.createElement('video');
    video.className = 'video-block-media';
    video.src = source.url;
    video.playsInline = true;
    video.preload = 'metadata';
    video.muted = config.muted;
    video.loop = config.loop;
    video.controls = config.controls;
    video.autoplay = autoplay;
    const captions = parseUrl(config.videoCaptionFile, document.baseURI);
    if (captions) {
      const track = document.createElement('track');
      track.kind = 'captions';
      track.src = captions.href;
      track.srclang = config.captionsLanguage || document.documentElement.lang || 'en';
      track.label = config.captionsName || track.srclang;
      video.append(track);
    }
    if (background) {
      video.setAttribute('aria-hidden', 'true');
    } else if (config.videoName) {
      video.setAttribute('aria-label', config.videoName);
    }
    return video;
  }

  const iframe = document.createElement('iframe');
  iframe.className = 'video-block-media';
  iframe.src = playerUrl(source, {
    autoplay,
    muted: config.muted,
    loop: config.loop,
    controls: config.controls,
    privacyMode: config.privacyMode,
    background,
  });
  iframe.title = config.videoName || LABELS.player;
  iframe.allow = 'autoplay; fullscreen; picture-in-picture; encrypted-media';
  iframe.referrerPolicy = 'strict-origin-when-cross-origin';
  if (background) {
    // decorative: not announced and not in the tab order
    iframe.setAttribute('aria-hidden', 'true');
    iframe.tabIndex = -1;
  }
  return iframe;
}

/** starts a <video>; a refused play() (e.g. no user gesture) leaves the controls */
function play(video) {
  video.play().catch((error) => {
    // eslint-disable-next-line no-console
    console.warn('[video-block] video playback failed:', error);
  });
}

/**
 * The Pause / Play button for players without controls. A file pauses and
 * resumes; a YouTube / Vimeo player is stopped (removed) and started again.
 * @param {Element} frame
 * @param {() => Element} mount creates and inserts the player, returns it
 * @param {Element} player the current player
 * @returns {HTMLButtonElement}
 */
function createToggle(frame, mount, player) {
  let current = player;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'video-block-toggle';
  const isPlaying = () => (current?.tagName === 'VIDEO' ? !current.paused : !!current?.isConnected);
  const update = () => {
    const playing = isPlaying();
    button.setAttribute('aria-label', playing ? LABELS.pause : LABELS.play);
    button.classList.toggle('is-paused', !playing);
  };
  button.addEventListener('click', () => {
    if (current?.tagName === 'VIDEO') {
      if (current.paused) play(current); else current.pause();
    } else if (current?.isConnected) {
      current.remove();
    } else {
      current = mount();
    }
    update();
  });
  if (current?.tagName === 'VIDEO') {
    current.addEventListener('play', update);
    current.addEventListener('pause', update);
  }
  update();
  return button;
}

/**
 * Plays files only while in view (pauseOffscreen), unless the visitor paused them.
 * @param {Element} block
 * @param {HTMLVideoElement} video
 * @param {boolean} pauseOffscreen
 */
function watchVisibility(block, video, pauseOffscreen) {
  if (!('IntersectionObserver' in window)) {
    if (pauseOffscreen) {
      // eslint-disable-next-line no-console
      console.warn('[video-block] off-screen playback control is unavailable in this browser.');
    }
    return;
  }
  let pausedByScroll = false;
  // a pause from the player's own controls counts as the visitor's choice
  video.addEventListener('pause', () => {
    if (!pausedByScroll) video.dataset.userPaused = 'true';
  });
  video.addEventListener('play', () => {
    pausedByScroll = false;
    video.dataset.userPaused = 'false';
  });
  const observer = new IntersectionObserver((entries) => {
    if (!block.isConnected) {
      observer.disconnect();
      return;
    }
    const visible = entries.some((entry) => entry.isIntersecting);
    if (visible && video.paused && video.dataset.userPaused !== 'true') {
      play(video);
    } else if (!visible && pauseOffscreen && !video.paused) {
      pausedByScroll = true;
      video.pause();
    }
  }, { threshold: IN_VIEW_THRESHOLD });
  observer.observe(block);
}

/** calls start() once, when the block is in view */
function whenInView(block, start) {
  if (!('IntersectionObserver' in window)) {
    start();
    return;
  }
  const observer = new IntersectionObserver((entries) => {
    if (!block.isConnected) {
      observer.disconnect();
      return;
    }
    if (!entries.some((entry) => entry.isIntersecting)) return;
    observer.disconnect();
    start();
  }, { threshold: IN_VIEW_THRESHOLD });
  observer.observe(block);
}

/** opens the video in the shared Modal block's dialog; closing it stops the video */
async function openInModal(source, config, opener) {
  const wrapper = document.createElement('div');
  // the block class scopes the frame styles (video-block.css) inside the dialog
  wrapper.className = `video-block video-block-in-modal video-block-ratio-${RATIOS[config.aspectRatio]}`;
  const frame = document.createElement('div');
  frame.className = 'video-block-frame';
  const mount = () => {
    const player = createPlayer(source, config, { autoplay: true, background: false });
    frame.append(player);
    return player;
  };
  const player = mount();
  const toggle = config.controls ? null : createToggle(frame, mount, player);
  if (toggle) frame.append(toggle);
  wrapper.append(frame);
  const { dialog, showModal } = await createModal([wrapper]);
  dialog.removeAttribute('aria-labelledby');
  dialog.setAttribute('aria-label', config.videoName || LABELS.player);
  showModal(opener);
  if (player.tagName === 'VIDEO') play(player);
  (toggle || player).focus();
}

/**
 * The Play button on the poster.
 * @param {Element} frame
 * @param {object} source
 * @param {object} config
 * @param {Element|null} picture
 */
function renderClickToPlay(frame, source, config, picture) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'video-block-play';
  const name = config.videoName || picture?.querySelector('img')?.alt.trim() || '';
  button.setAttribute('aria-label', name ? `${LABELS.play}: ${name}` : LABELS.play);
  frame.append(button);

  button.addEventListener('click', () => {
    if (config.openInModal) {
      openInModal(source, config, button);
      return;
    }
    const mount = () => {
      const player = createPlayer(source, config, { autoplay: true, background: false });
      frame.append(player);
      return player;
    };
    const player = mount();
    button.remove();
    frame.classList.add('is-playing');
    if (player.tagName === 'VIDEO') play(player);
    // the focused Play button is gone: keyboard focus continues in the player,
    // or on the Pause button when the player has no controls of its own
    if (config.controls) {
      player.focus();
    } else {
      const toggle = createToggle(frame, mount, player);
      frame.append(toggle);
      toggle.focus();
    }
  });
}

/**
 * Autoplay and background: the player loads when the block is in view.
 * @param {Element} block
 * @param {Element} frame
 * @param {object} source
 * @param {object} config
 */
function renderAutoplay(block, frame, source, config) {
  const background = config.playback === 'background';
  whenInView(block, () => {
    const mount = () => {
      const player = createPlayer(source, config, { autoplay: true, background });
      frame.append(player);
      return player;
    };
    const player = mount();
    frame.classList.add('is-playing');
    if (player.tagName === 'VIDEO') {
      play(player);
      watchVisibility(block, player, config.pauseOffscreen);
    }
    if (!config.controls) frame.append(createToggle(frame, mount, player));
  });
}

/** the caption and the transcript link under the video */
function renderMeta(caption, config, name) {
  const transcript = parseUrl(config.videoTranscript, document.baseURI);
  if (!caption && !transcript) return null;
  const meta = document.createElement('figcaption');
  meta.className = 'video-block-meta';
  if (caption) {
    const text = document.createElement('div');
    text.className = 'video-block-caption';
    moveInstrumentation(caption, text);
    text.append(...caption.childNodes);
    meta.append(text);
  }
  if (transcript) {
    const p = document.createElement('p');
    p.className = 'video-block-transcript';
    const a = document.createElement('a');
    a.href = transcript.href;
    a.textContent = name ? `${LABELS.transcript}: ${name}` : LABELS.transcript;
    p.append(a);
    meta.append(p);
  }
  return meta;
}

/** an address that isn't a supported video: a plain link, never a player */
function renderFallback(block, config) {
  const url = parseUrl(config.videoUrl, document.baseURI);
  if (url) {
    const p = document.createElement('p');
    p.className = 'video-block-fallback';
    const a = document.createElement('a');
    a.href = url.href;
    a.textContent = config.videoName || url.href;
    p.append(a);
    block.replaceChildren(p);
    return;
  }
  block.replaceChildren();
  if (isEditor()) {
    const note = document.createElement('p');
    note.className = 'video-block-fallback';
    note.textContent = LABELS.empty;
    block.append(note);
  }
}

/**
 * loads and decorates the block
 * @param {Element} block The block element
 */
export default function decorate(block) {
  if (block.dataset.videoBlockReady) return;
  block.dataset.videoBlockReady = 'true';

  const { raw, picture, caption } = readRows(block);
  const { config, warnings } = normalizeConfig(raw);
  // eslint-disable-next-line no-console
  warnings.forEach((warning) => console.warn(`[video-block] ${warning}`));

  const source = resolveVideo(config.videoUrl, document.baseURI);
  if (!source) {
    // eslint-disable-next-line no-console
    if (config.videoUrl) console.warn('[video-block] not a supported video (an https address is shown as a link):', config.videoUrl);
    renderFallback(block, config);
    return;
  }

  block.classList.add(
    `video-block-ratio-${RATIOS[config.aspectRatio]}`,
    `video-block-align-${config.alignment}`,
  );
  if (config.roundedCorners) block.classList.add('video-block-rounded');

  const figure = document.createElement('figure');
  figure.className = 'video-block-figure';
  const frame = document.createElement('div');
  frame.className = 'video-block-frame';
  figure.append(frame);

  if (picture) {
    const img = picture.querySelector('img') || picture;
    // the separate alt row, when the alt was not collapsed into the image; else decorative
    if (config.videoPosterImageAlt) img.alt = config.videoPosterImageAlt;
    else if (!img.hasAttribute('alt')) img.alt = '';
    const poster = document.createElement('div');
    poster.className = 'video-block-poster';
    poster.append(picture);
    frame.append(poster);
  }

  const name = config.videoName || picture?.querySelector('img')?.alt.trim() || '';
  const meta = renderMeta(caption, config, name);
  if (meta) figure.append(meta);
  block.replaceChildren(figure);

  // no motion the visitor didn't ask for, and no playing video while authoring
  const startsItself = config.playback !== 'click' && !reducedMotion.matches && !isEditor();
  if (startsItself) {
    renderAutoplay(block, frame, source, config);
  } else {
    renderClickToPlay(frame, source, config, picture);
  }
}
