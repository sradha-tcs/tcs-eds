/*
 * Audio Clip: configuration values and time formatting.
 * Pure data and functions (no DOM), so Node can import them for the unit tests
 * (test/blocks/tcs-content/audio-clip/audio-clip-config.test.mjs).
 */

/** Skip seconds (Rewind / Forward): block class skip-<n>; the dialog default is 20 */
export const SKIP_SECONDS = [10, 15, 20, 30];
export const DEFAULT_SKIP_SECONDS = 20;

/**
 * Style: the block classes of the dialog. Dark Mode (the Figma design: black
 * card, white text and icons, blue Play button) is the default.
 */
export const STYLES = ['audio-dark-mode', 'audio-light-mode'];
export const DEFAULT_STYLE = 'audio-dark-mode';

/**
 * Select Audio: block class -> audio file stored with the code in ./audio/.
 * Used while audio can't be added to AEM Assets; it replaces the Audio file.
 */
export const CODE_AUDIO_FILES = {
  'audio-1': 'audio-1.mp3',
};

/** Playback speeds, in the order the Speed button cycles through them */
export const SPEEDS = [1, 1.25, 1.5, 2, 0.75];

/**
 * The authored skip seconds.
 * @param {Iterable<string>} classes The block classes
 * @returns {number}
 */
export function skipSecondsOf(classes) {
  const values = [...classes]
    .map((name) => /^skip-(\d+)$/.exec(name)?.[1])
    .map(Number)
    .filter((value) => SKIP_SECONDS.includes(value));
  return values[0] ?? DEFAULT_SKIP_SECONDS;
}

/**
 * The authored Style class.
 * @param {Iterable<string>} classes The block classes
 * @returns {string} audio-dark-mode (default) or audio-light-mode
 */
export function styleOf(classes) {
  return [...classes].find((name) => STYLES.includes(name)) || DEFAULT_STYLE;
}

/**
 * The code-base audio file chosen in Select Audio, if any.
 * @param {Iterable<string>} classes The block classes
 * @returns {string} The file name in ./audio/, or '' when none is chosen
 */
export function codeAudioFileOf(classes) {
  const option = [...classes].find((name) => CODE_AUDIO_FILES[name]);
  return option ? CODE_AUDIO_FILES[option] : '';
}

/**
 * The speed after the given one.
 * @param {number} speed The current speed
 * @returns {number}
 */
export function nextSpeed(speed) {
  const index = SPEEDS.indexOf(speed);
  return SPEEDS[(index + 1) % SPEEDS.length];
}

/** "1x", "1.25x" */
export function speedLabel(speed) {
  return `${speed}x`;
}

const toParts = (seconds) => {
  const total = Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0;
  return {
    hours: Math.floor(total / 3600),
    minutes: Math.floor((total % 3600) / 60),
    secs: total % 60,
  };
};

/**
 * Clock time: "0:05", "19:38", "1:27:19".
 * @param {number} seconds
 * @returns {string}
 */
export function formatTime(seconds) {
  const { hours, minutes, secs } = toParts(seconds);
  const ss = String(secs).padStart(2, '0');
  if (hours) return `${hours}:${String(minutes).padStart(2, '0')}:${ss}`;
  return `${minutes}:${ss}`;
}

/**
 * Time in words, for screen readers: "1 hour 2 minutes 5 seconds", "0 seconds".
 * TODO: localise when the site gets placeholders (English only today).
 * @param {number} seconds
 * @returns {string}
 */
export function spokenTime(seconds) {
  const { hours, minutes, secs } = toParts(seconds);
  const unit = (value, name) => `${value} ${name}${value === 1 ? '' : 's'}`;
  const parts = [];
  if (hours) parts.push(unit(hours, 'hour'));
  if (minutes) parts.push(unit(minutes, 'minute'));
  if (secs || !parts.length) parts.push(unit(secs, 'second'));
  return parts.join(' ');
}

/**
 * Number of waveform bars played at a position.
 * @param {number} current Seconds played
 * @param {number} duration Total seconds
 * @param {number} bars Number of bars
 * @returns {number}
 */
export function playedBars(current, duration, bars) {
  if (!Number.isFinite(duration) || duration <= 0 || !(current > 0)) return 0;
  return Math.min(bars, Math.round((current / duration) * bars));
}
