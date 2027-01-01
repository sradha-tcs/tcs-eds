/*
 * Unit tests of the Audio Clip configuration and time formatting
 * (blocks/tcs-content/audio-clip/audio-clip-config.js). Run: node --test test/
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  SPEEDS, codeAudioFileOf, formatTime, nextSpeed, playedBars, skipSecondsOf, speedLabel,
  spokenTime, styleOf,
} from '../../../../blocks/tcs-content/audio-clip/audio-clip-config.js';

describe('skipSecondsOf', () => {
  it('reads every dialog option', () => {
    [10, 15, 20, 30].forEach((n) => assert.equal(skipSecondsOf(['audio-clip', `skip-${n}`]), n));
  });
  it('defaults to 20 when missing or not an option', () => {
    assert.equal(skipSecondsOf(['audio-clip']), 20);
    assert.equal(skipSecondsOf(['skip-45']), 20);
    assert.equal(skipSecondsOf(['skip-x']), 20);
  });
});

describe('styleOf', () => {
  it('reads the Style option', () => {
    assert.equal(styleOf(['audio-clip', 'audio-dark-mode']), 'audio-dark-mode');
    assert.equal(styleOf(['audio-clip', 'audio-light-mode']), 'audio-light-mode');
  });
  it('defaults to Dark Mode', () => assert.equal(styleOf(['audio-clip', 'theme-dark']), 'audio-dark-mode'));
});

describe('codeAudioFileOf', () => {
  it('returns the Select Audio file', () => assert.equal(codeAudioFileOf(['audio-1']), 'audio-1.mp3'));
  it('returns nothing without a choice', () => {
    assert.equal(codeAudioFileOf(['audio-clip', 'skip-20']), '');
    assert.equal(codeAudioFileOf(['audio-9']), '');
  });
});

describe('speed', () => {
  it('cycles through every speed and back to 1', () => {
    let speed = 1;
    const seen = [];
    SPEEDS.forEach(() => { seen.push(speed); speed = nextSpeed(speed); });
    assert.deepEqual(seen, SPEEDS);
    assert.equal(speed, 1);
  });
  it('restarts from the first speed when the current one is unknown', () => {
    assert.equal(nextSpeed(3), SPEEDS[0]);
  });
  it('labels', () => assert.equal(speedLabel(1.25), '1.25x'));
});

describe('formatTime', () => {
  it('minutes and seconds', () => {
    assert.equal(formatTime(0), '0:00');
    assert.equal(formatTime(5.9), '0:05');
    assert.equal(formatTime(1178), '19:38');
  });
  it('hours', () => assert.equal(formatTime(5239), '1:27:19'));
  it('invalid values are 0:00', () => {
    assert.equal(formatTime(NaN), '0:00');
    assert.equal(formatTime(Infinity), '0:00');
    assert.equal(formatTime(-3), '0:00');
  });
});

describe('spokenTime', () => {
  it('words with singular and plural', () => {
    assert.equal(spokenTime(0), '0 seconds');
    assert.equal(spokenTime(1), '1 second');
    assert.equal(spokenTime(65), '1 minute 5 seconds');
    assert.equal(spokenTime(120), '2 minutes');
    assert.equal(spokenTime(3601), '1 hour 1 second');
    assert.equal(spokenTime(NaN), '0 seconds');
  });
});

describe('playedBars', () => {
  it('scales the position to the bars', () => {
    assert.equal(playedBars(0, 100, 62), 0);
    assert.equal(playedBars(50, 100, 62), 31);
    assert.equal(playedBars(100, 100, 62), 62);
    assert.equal(playedBars(120, 100, 62), 62);
  });
  it('no bars without a known duration', () => {
    assert.equal(playedBars(10, NaN, 62), 0);
    assert.equal(playedBars(10, 0, 62), 0);
  });
});
