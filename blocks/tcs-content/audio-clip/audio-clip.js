import { createOptimizedPicture } from '../../../scripts/aem.js';
import { isEditor, moveInstrumentation } from '../../../scripts/scripts.js';
import {
  extensionOf, formatTime, isAudioFile, nextSpeed, playedBars, skipSecondsOf, speedLabel,
  spokenTime, styleOf,
} from './audio-clip-config.js';

/*
 * Audio Clip: an audio player card (Figma "TCS Design System V2", Audio Clip 8842:10397).
 * Built on a native <audio preload="none">: only the file's metadata (for the
 * total time) loads when the block nears the viewport, the audio itself when the visitor
 * presses Play, and nothing plays by itself.
 *
 * Content contract (Universal Editor model "audio-clip"):
 *   1. audio_filePath + audio_thumbnail (+ audio_thumbnailAlt), grouped in one
 *      cell: the audio file from AEM Assets (a link, or its path as text) and
 *      an optional picture
 *   2. audioTrackName: the track title (text), shown as the Figma heading (<h2>)
 *   3. audioDescription: the description (rich text: paragraphs, links, bold/italic)
 * Older content (file, title, picture rows) still renders.
 * Block classes: audio-dark-mode (default, the Figma card) | audio-light-mode;
 * skip-10|15|20|30 (default 20); hide-download; hide-share.
 * Layout: the title and description above the card (Figma header-body-text
 * lockup, in the section's text colours), then the player card. The card gets
 * theme-light, so the Figma action colours (Action/Primary) hold inside a dark
 * section too; its own colours are set in audio-clip.css.
 *
 * Crawlable: the title is a heading, the description visible text, the
 * thumbnail an <img> with its alt, and the <audio> keeps a real link to the
 * file as fallback content (also shown in the error message). Share is a
 * static icon: no behaviour until the design is defined (decorative, not a
 * control).
 *
 * Runs once per element: a second call leaves the player unchanged.
 * TODO: localise the English labels when the site gets placeholders.
 */

// Figma waveform (desktop frame 8842:10788): bar heights, % of the tallest bar
const WAVEFORM = [
  35, 17, 39, 31, 18, 29, 69, 56, 33, 52, 33, 28, 22, 50, 31, 41, 31, 49, 22, 28, 59,
  65, 16, 56, 94, 77, 85, 37, 31, 38, 22, 70, 22, 90, 100, 65, 80, 24, 19, 30, 32, 94,
  45, 22, 24, 51, 30, 68, 49, 41, 56, 65, 62, 30, 41, 47, 59, 30, 36, 45, 24, 41,
];

const THUMBNAIL_WIDTH = 160;
const THUMBNAIL_BREAKPOINTS = [{ width: String(THUMBNAIL_WIDTH) }];
// load the file's metadata (total time) when the block is this close to the viewport
const METADATA_ROOT_MARGIN = '200px 0px';

/** An element with a class and optional text. */
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

/** An icon-only button, named by its label (plain button: no global button styles). */
function iconButton(className, label) {
  const button = el('button', `audio-clip-icon-button ${className}`);
  button.type = 'button';
  button.setAttribute('aria-label', label);
  return button;
}

/**
 * The cell of a text row (in Universal Editor, the element with the field's
 * data-aue-prop), or null when the row is missing, empty or holds the picture.
 * @param {Element} [row]
 */
function textCell(row) {
  if (!row || row.querySelector('picture') || !row.textContent.trim()) return null;
  return row.querySelector('[data-aue-prop]') || row.firstElementChild || row;
}

/**
 * The authored values, read from the rows by position (any may be missing).
 * @param {Element} block
 */
function readContent(block) {
  const rows = [...block.children];
  // the audio link is in the first cell only (the description may have links too)
  const link = rows[0]?.querySelector('a[href]') || null;
  const pathText = rows[0]?.textContent.trim() || '';
  const path = /^(\/|https?:\/\/)\S+$/.test(pathText) ? pathText : '';
  const titleSource = textCell(rows[1]);
  return {
    link,
    authoredSrc: link?.href || path,
    titleSource,
    title: titleSource?.textContent.trim().replace(/\s+/g, ' ') || '',
    descriptionSource: textCell(rows[2]),
    picture: block.querySelector('picture'),
  };
}

/**
 * The small thumbnail, as an optimised lazy picture. createOptimizedPicture
 * builds same-origin renditions only: an image from another host keeps the
 * authored picture (made lazy). The <img> gets width and height (the square
 * rendition size) so the browser reserves its space; CSS sets the shown size.
 */
function buildThumbnail(picture) {
  const img = picture.querySelector('img');
  if (!img?.src) return null;
  const wrapper = el('div', 'audio-clip-thumbnail');
  if (new URL(img.src, window.location.href).origin === window.location.origin) {
    const optimized = createOptimizedPicture(img.src, img.alt || '', false, THUMBNAIL_BREAKPOINTS);
    moveInstrumentation(img, optimized.querySelector('img'));
    wrapper.append(optimized);
  } else {
    img.loading = 'lazy';
    wrapper.append(picture);
  }
  const shown = wrapper.querySelector('img');
  shown.width = THUMBNAIL_WIDTH;
  shown.height = THUMBNAIL_WIDTH;
  return wrapper;
}

/** The waveform with the seek slider over it. */
function buildSeek() {
  const wave = el('div', 'audio-clip-wave');
  const bars = el('div', 'audio-clip-bars');
  bars.setAttribute('aria-hidden', 'true');
  WAVEFORM.forEach((height) => {
    const bar = el('span', 'audio-clip-bar');
    bar.style.blockSize = `${height}%`;
    bars.append(bar);
  });
  const slider = el('input', 'audio-clip-seek');
  slider.type = 'range';
  slider.min = '0';
  slider.max = '0';
  slider.step = '1';
  slider.value = '0';
  slider.disabled = true;
  slider.setAttribute('aria-label', 'Playback position');
  wave.append(bars, slider);
  return { wave, bars: [...bars.children], slider };
}

/** A skip button: the arrow icon and the authored number, as in Figma. */
function skipButton(direction, seconds) {
  const label = direction === 'back' ? `Rewind ${seconds} seconds` : `Forward ${seconds} seconds`;
  const button = iconButton(`audio-clip-skip audio-clip-${direction}`, label);
  const number = el('span', 'audio-clip-skip-number', String(seconds));
  number.setAttribute('aria-hidden', 'true');
  button.append(number);
  return button;
}

/**
 * Wires the controls to the audio element.
 * @param {Element} block
 * @param {object} player
 */
function bindPlayer(block, {
  audio, src, play, back, forward, seek, mute, speed, elapsed, duration, skip, showError,
}) {
  const setPlaying = (playing) => {
    play.dataset.state = playing ? 'playing' : 'paused';
    play.setAttribute('aria-label', playing ? 'Pause' : 'Play');
  };

  // a position chosen before the first Play (the file isn't loaded yet)
  let pendingStart = 0;
  // whether the file can be seeked (checked once, on the first seek)
  let seekCheck = null;

  const render = () => {
    const total = audio.duration;
    const current = audio.readyState ? audio.currentTime : pendingStart;
    elapsed.textContent = formatTime(current);
    if (Number.isFinite(total)) {
      seek.slider.max = String(Math.floor(total));
      duration.textContent = ` / ${formatTime(total)}`;
    }
    seek.slider.value = String(Math.floor(current));
    seek.slider.setAttribute(
      'aria-valuetext',
      Number.isFinite(total) ? `${spokenTime(current)} of ${spokenTime(total)}` : spokenTime(current),
    );
    const played = playedBars(current, total, seek.bars.length);
    seek.bars.forEach((bar, index) => bar.classList.toggle('is-played', index < played));
  };

  /** Plays the file from memory (a blob URL, always seekable), from the same place. */
  const playFromMemory = async (blob) => {
    const resume = !audio.paused;
    const from = audio.currentTime;
    await new Promise((resolve) => {
      audio.addEventListener('loadedmetadata', resolve, { once: true });
      audio.src = URL.createObjectURL(blob);
    });
    audio.currentTime = from;
    if (resume) audio.play().catch(() => {});
  };

  /*
   * Seeking needs a server that answers range requests (206). One that doesn't
   * (for example the AEM author behind Universal Editor) makes the browser
   * restart the file from the beginning, so Forward would jump back. Checked
   * once with a 2-byte range request: a 200 answer is the whole file, which
   * then plays from memory. A host that can't be asked (cross-origin without
   * CORS) keeps the browser's own seeking.
   * @returns {Promise<boolean>} false when the file can't be seeked
   */
  const checkSeeking = () => {
    seekCheck = seekCheck || (async () => {
      try {
        const resp = await fetch(src, { headers: { Range: 'bytes=0-1' } });
        if (resp.status === 206) return true;
        if (!resp.ok) return false;
        await playFromMemory(await resp.blob());
        return true;
      } catch (e) {
        return true;
      }
    })();
    return seekCheck;
  };

  const seekTo = async (seconds) => {
    const total = Number.isFinite(audio.duration) ? audio.duration : Infinity;
    const target = Math.min(Math.max(seconds, 0), total);
    if (!audio.readyState) {
      // before the first Play: remembered, applied when the file loads
      pendingStart = target;
      render();
      return;
    }
    // never restart from the beginning: stay in place if the file can't be seeked
    if (!(await checkSeeking())) return;
    audio.currentTime = target;
    render();
  };

  play.addEventListener('click', () => {
    if (audio.paused) {
      audio.play().catch(() => {}); // a failed load is reported by the error event
    } else {
      audio.pause();
    }
  });
  back.addEventListener('click', () => seekTo(audio.currentTime - skip));
  forward.addEventListener('click', () => seekTo(audio.currentTime + skip));
  seek.slider.addEventListener('input', () => seekTo(Number(seek.slider.value)));
  mute.addEventListener('click', () => {
    audio.muted = !audio.muted;
    mute.setAttribute('aria-pressed', String(audio.muted));
  });
  speed.addEventListener('click', () => {
    const rate = nextSpeed(audio.playbackRate);
    // the default rate too, so the speed survives a reload of the file (loadWholeFile)
    audio.defaultPlaybackRate = rate;
    audio.playbackRate = rate;
    speed.textContent = `Speed ${speedLabel(rate)}`;
  });

  // before the first Play the duration is unknown: the skip buttons remember a
  // start position (pendingStart), the slider waits for the file
  audio.addEventListener('loadedmetadata', () => {
    seek.slider.disabled = false;
    if (pendingStart) {
      const start = pendingStart;
      pendingStart = 0;
      seekTo(start);
    }
    render();
  });
  audio.addEventListener('timeupdate', render);
  audio.addEventListener('play', () => {
    setPlaying(true);
    // one clip at a time: pause the other Audio Clips on the page
    document.querySelectorAll('.audio-clip audio').forEach((other) => {
      if (other !== audio) other.pause();
    });
  });
  audio.addEventListener('pause', () => setPlaying(false));
  audio.addEventListener('ended', () => setPlaying(false));
  audio.addEventListener('error', () => {
    setPlaying(false);
    const controls = [play, back, forward, seek.slider];
    const hadFocus = controls.includes(document.activeElement);
    controls.forEach((control) => { control.disabled = true; });
    block.classList.add('audio-clip-has-error');
    // focus isn't lost with the disabled control: it moves to the download link
    const link = showError();
    if (hadFocus) link?.focus();
  });
}

/**
 * The total time needs the file's metadata (the first kilobytes). It loads
 * when the block comes near the viewport, not with the page; the audio itself
 * still loads only on Play.
 * @param {Element} block
 * @param {HTMLAudioElement} audio
 */
function loadMetadataNearViewport(block, audio) {
  const load = () => {
    if (audio.readyState || audio.preload !== 'none') return;
    audio.preload = 'metadata';
    audio.load();
  };
  if (!('IntersectionObserver' in window)) {
    load();
    return;
  }
  const observer = new IntersectionObserver((entries) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    observer.disconnect();
    load();
  }, { rootMargin: METADATA_ROOT_MARGIN });
  observer.observe(block);
}

/**
 * loads and decorates the block
 * @param {Element} block The block element
 */
export default function decorate(block) {
  if (block.querySelector(':scope > .audio-clip-player')) return;
  const {
    link, authoredSrc: src, titleSource, title, descriptionSource, picture,
  } = readContent(block);

  // the Style class (Dark Mode when missing)
  block.classList.add(styleOf(block.classList));

  if (!src) {
    block.replaceChildren();
    if (isEditor()) {
      block.append(el('p', 'audio-clip-empty', 'Audio Clip: choose an audio file.'));
    }
    return;
  }

  // only .mp3, .m4a, .ogg and .wav: another file (image, video, page) renders no player;
  // in Universal Editor a red message names the file (the picker can't limit file types)
  if (!isAudioFile(src)) {
    block.replaceChildren();
    if (isEditor()) {
      let file = new URL(src, window.location.href).pathname.split('/').pop();
      try { file = decodeURIComponent(file); } catch (e) { /* keep the encoded name */ }
      const reason = extensionOf(src) ? `.${extensionOf(src)} isn't allowed` : 'it isn\'t an audio file';
      const invalid = el('p', 'audio-clip-invalid', `Audio Clip: "${file}" can't be used (${reason}). Choose an .mp3, .m4a, .ogg or .wav file in Audio file.`);
      invalid.setAttribute('role', 'alert');
      block.append(invalid);
    }
    return;
  }

  const skip = skipSecondsOf(block.classList);
  // the card; the light roles keep the Figma action colours in any section
  const player = el('div', 'audio-clip-player theme-light');
  const label = title || 'Audio';

  // the title (Figma heading) and description (rich text), above the card
  const heading = el('div', 'audio-clip-heading');
  if (title) {
    const h2 = el('h2', 'audio-clip-title', title);
    moveInstrumentation(titleSource, h2);
    heading.append(h2);
  }
  if (descriptionSource) {
    const description = el('div', 'audio-clip-description');
    description.append(...descriptionSource.childNodes);
    moveInstrumentation(descriptionSource, description);
    heading.append(description);
  }

  // the small thumbnail, above the Play button (not in Figma: shown only when authored)
  const thumbnail = picture ? buildThumbnail(picture) : null;
  if (thumbnail) player.append(thumbnail);

  // time, download and share
  const bar = el('div', 'audio-clip-bar-row');
  const time = el('p', 'audio-clip-time');
  const elapsed = el('span', 'audio-clip-elapsed', formatTime(0));
  const duration = el('span', 'audio-clip-duration');
  time.append(elapsed, duration);
  const utilities = el('div', 'audio-clip-utilities');
  if (!block.classList.contains('hide-download')) {
    const download = el('a', 'audio-clip-icon-button audio-clip-download');
    download.href = src;
    download.download = '';
    download.setAttribute('aria-label', `Download audio: ${label}`);
    if (link) moveInstrumentation(link, download);
    utilities.append(download);
  }
  if (!block.classList.contains('hide-share')) {
    const share = el('span', 'audio-clip-share');
    share.setAttribute('aria-hidden', 'true');
    utilities.append(share);
  }
  bar.append(time, utilities);

  // the audio, with a link to the file as fallback content
  const audio = el('audio');
  audio.preload = 'none';
  audio.src = src;
  const fallback = el('a', '', `Download audio: ${label}`);
  fallback.href = src;
  audio.append(fallback);

  // controls
  const controls = el('div', 'audio-clip-controls');
  controls.setAttribute('role', 'group');
  controls.setAttribute('aria-label', `Audio player: ${label}`);
  const play = iconButton('audio-clip-play', 'Play');
  play.dataset.state = 'paused';
  const skips = el('div', 'audio-clip-skips');
  const back = skipButton('back', skip);
  const forward = skipButton('forward', skip);
  skips.append(back, forward);
  const seek = buildSeek();
  const volume = el('div', 'audio-clip-volume');
  const mute = iconButton('audio-clip-mute', 'Mute');
  mute.setAttribute('aria-pressed', 'false');
  const speed = el('button', 'audio-clip-speed', `Speed ${speedLabel(1)}`);
  speed.type = 'button';
  volume.append(mute, speed);
  controls.append(play, skips, seek.wave, volume);

  // live region, filled if the file is missing or can't be played
  const message = el('p', 'audio-clip-message');
  message.setAttribute('role', 'status');

  player.append(bar, controls, audio, message);
  block.replaceChildren(...(heading.childElementCount ? [heading] : []), player);

  /** Fills the message once; returns its download link. */
  const showError = () => {
    if (!message.childNodes.length) {
      const messageLink = el('a', '', 'Download the audio file');
      messageLink.href = src;
      message.append('This audio can\'t be played here. ', messageLink);
    }
    return message.querySelector('a');
  };

  bindPlayer(block, {
    audio, src, play, back, forward, seek, mute, speed, elapsed, duration, skip, showError,
  });
  loadMetadataNearViewport(block, audio);
}
