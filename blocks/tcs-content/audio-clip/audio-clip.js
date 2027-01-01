import { createOptimizedPicture } from '../../../scripts/aem.js';
import { getBlockPath, isEditor, moveInstrumentation } from '../../../scripts/scripts.js';
import {
  codeAudioFileOf, formatTime, nextSpeed, playedBars, skipSecondsOf, speedLabel, spokenTime,
  styleOf,
} from './audio-clip-config.js';

/*
 * Audio Clip: an audio player card (Figma "TCS Design System V2", Audio Clip 8842:10397).
 * Built on a native <audio preload="none">: nothing loads until the visitor
 * presses Play, and nothing plays by itself.
 *
 * Content contract (Universal Editor model "audio-clip", one field per row):
 *   1. audioFilePath: the audio file from AEM Assets (a link, or its path as text)
 *   2. audioTrackName: the track name (text)
 *   3. audioThumbnail + audioThumbnailAlt: an optional picture
 * Block classes: audio-dark-mode (default, the Figma card) | audio-light-mode;
 * skip-10|15|20|30 (default 20); hide-download; hide-share; audio-1 (Select
 * Audio: a file stored with the code, replaces audioFilePath). The block also
 * gets theme-light, so the Figma action colours (Action/Primary) hold inside a
 * dark section too; the card colours are set in audio-clip.css.
 *
 * Crawlable: the track name stays in the DOM as text (visually hidden: the
 * Figma card shows no title, the page title is authored outside the block), the
 * thumbnail an <img> with its alt, and the <audio> keeps a real link to the
 * file as fallback content (also shown in the error message). Share is a static
 * icon: no behaviour until the design is defined (decorative, not a control).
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

const THUMBNAIL_BREAKPOINTS = [{ width: '160' }];

/** An element with a class and optional text. */
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

/** An icon-only button (global tertiary button), named by its label. */
function iconButton(className, label) {
  const button = el('button', `button tertiary audio-clip-icon-button ${className}`);
  button.type = 'button';
  button.setAttribute('aria-label', label);
  return button;
}

/**
 * The authored values, read from the rows (any may be missing).
 * @param {Element} block
 */
function readContent(block) {
  const rows = [...block.children];
  const link = block.querySelector('a[href]');
  const pathText = rows[0]?.textContent.trim() || '';
  const path = /^(\/|https?:\/\/)\S+$/.test(pathText) ? pathText : '';
  const picture = block.querySelector('picture');
  const nameRow = rows.find((row) => row !== rows[0] && !row.querySelector('picture') && row.textContent.trim());
  return {
    link,
    authoredSrc: link?.href || path,
    nameSource: nameRow?.querySelector('[data-aue-prop]') || nameRow?.firstElementChild || nameRow,
    name: nameRow?.textContent.trim() || '',
    picture,
  };
}

/**
 * The small thumbnail, as an optimised lazy picture. createOptimizedPicture
 * builds same-origin renditions only: an image from another host keeps the
 * authored picture (made lazy).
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
  audio, play, back, forward, seek, mute, speed, elapsed, duration, skip, showError,
}) {
  const setPlaying = (playing) => {
    play.dataset.state = playing ? 'playing' : 'paused';
    play.setAttribute('aria-label', playing ? 'Pause' : 'Play');
  };

  const render = () => {
    const total = audio.duration;
    const current = audio.currentTime;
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

  const seekTo = (seconds) => {
    const total = Number.isFinite(audio.duration) ? audio.duration : seconds;
    audio.currentTime = Math.min(Math.max(seconds, 0), total);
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
    audio.playbackRate = nextSpeed(audio.playbackRate);
    speed.textContent = `Speed ${speedLabel(audio.playbackRate)}`;
  });

  // before the first Play the duration is unknown: the skip buttons still set
  // the start position (the media element keeps it), the slider waits for it
  audio.addEventListener('loadedmetadata', () => {
    seek.slider.disabled = false;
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
 * loads and decorates the block
 * @param {Element} block The block element
 */
export default function decorate(block) {
  if (block.querySelector(':scope > .audio-clip-player')) return;
  const {
    link, authoredSrc, nameSource, name, picture,
  } = readContent(block);
  const codeFile = codeAudioFileOf(block.classList);
  const src = codeFile
    ? `${window.hlx.codeBasePath}/blocks/${getBlockPath('audio-clip')}/audio/${codeFile}`
    : authoredSrc;

  // the Style class (Dark Mode when missing) and the light roles for the actions
  block.classList.add(styleOf(block.classList), 'theme-light');

  if (!src) {
    block.replaceChildren();
    if (isEditor()) {
      block.append(el('p', 'audio-clip-empty', 'Audio Clip: choose an audio file, or an audio in Select Audio.'));
    }
    return;
  }

  const skip = skipSecondsOf(block.classList);
  const player = el('div', 'audio-clip-player');
  const label = name || 'Audio';

  // the track name: text for screen readers and crawlers, not shown on the card
  if (name) {
    const title = el('p', 'audio-clip-name visually-hidden', name);
    if (nameSource) moveInstrumentation(nameSource, title);
    player.append(title);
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
    const download = el('a', 'button tertiary audio-clip-icon-button audio-clip-download');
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
  play.classList.replace('tertiary', 'primary');
  play.dataset.state = 'paused';
  const skips = el('div', 'audio-clip-skips');
  const back = skipButton('back', skip);
  const forward = skipButton('forward', skip);
  skips.append(back, forward);
  const seek = buildSeek();
  const volume = el('div', 'audio-clip-volume');
  const mute = iconButton('audio-clip-mute', 'Mute');
  mute.setAttribute('aria-pressed', 'false');
  const speed = el('button', 'button secondary audio-clip-speed', `Speed ${speedLabel(1)}`);
  speed.type = 'button';
  volume.append(mute, speed);
  controls.append(play, skips, seek.wave, volume);

  // live region, filled if the file is missing or can't be played
  const message = el('p', 'audio-clip-message');
  message.setAttribute('role', 'status');

  player.append(bar, controls, audio, message);
  block.replaceChildren(player);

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
    audio, play, back, forward, seek, mute, speed, elapsed, duration, skip, showError,
  });
}
