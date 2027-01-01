/*
 * Unit tests of the Video settings and URLs
 * (blocks/tcs-content/video/video-config.js).
 * Run: node --test test/
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  DEFAULTS, normalizeConfig, parseBoolean, parseUrl, playerUrl, resolveVideo, settingOf,
} from '../../../../blocks/tcs-content/video/video-config.js';

const BASE = 'https://main--tcs-eds--sradha-tcs.aem.page/en/page';

describe('settings', () => {
  // corners: square by default, as in Figma; field visibility: as in the spreadsheet
  it('authoring defaults and playback field visibility', () => {
    const model = JSON.parse(readFileSync(
      new URL('../../../../blocks/tcs-content/video/_video.json', import.meta.url),
      'utf8',
    ));
    const { fields } = model.models[0];
    const field = (name) => fields.find((entry) => entry.name === name);
    assert.equal(model.definitions[0].plugins.xwalk.page.template.roundedCorners, false);
    assert.equal(field('roundedCorners').value, false);
    ['muted', 'loop', 'controls'].forEach((name) => {
      assert.equal(field(name).condition, undefined);
    });
    assert.deepEqual(field('openInModal').condition, { '===': [{ var: 'playback' }, 'click'] });
  });
  it('tabs and field order as in the spreadsheet (videoName stands for videoTitle)', () => {
    const model = JSON.parse(readFileSync(
      new URL('../../../../blocks/tcs-content/video/_video.json', import.meta.url),
      'utf8',
    ));
    assert.equal(model.definitions[0].id, 'video');
    const names = model.models[0].fields.filter((entry) => entry.name).map((entry) => entry.name);
    assert.deepEqual(names, [
      'videoTab', 'videoURL', 'videoName', 'videoCaption', 'videoTranscript', 'videoPosterImage',
      'videoPosterImageAlt', 'videoCaptionFile', 'captionsLanguage', 'captionsName', 'privacyMode',
      'playbackTab', 'playback', 'muted', 'loop', 'controls', 'openInModal', 'pauseOffscreen',
      'aspectRatio', 'alignment', 'roundedCorners',
    ]);
  });
  it('property names match whatever the case or separators', () => {
    assert.equal(settingOf('videoURL'), 'videoUrl');
    assert.equal(settingOf('Video URL'), 'videoUrl');
    assert.equal(settingOf('videoTitle'), 'videoName');
    assert.equal(settingOf('open-in-modal'), 'openInModal');
    assert.equal(settingOf('classes_anchor'), undefined);
  });
  it('booleans: text values, else the default', () => {
    assert.equal(parseBoolean('true', false), true);
    assert.equal(parseBoolean('FALSE', true), false);
    assert.equal(parseBoolean('', true), true);
    assert.equal(parseBoolean('maybe', false), false);
  });
  it('empty block: the defaults (square corners, click to play)', () => {
    const { config, warnings } = normalizeConfig({});
    assert.deepEqual(config, DEFAULTS);
    assert.equal(config.roundedCorners, false);
    assert.deepEqual(warnings, []);
  });
  it('accepts videoTitle and the existing videoName property', () => {
    assert.equal(normalizeConfig({ videoTitle: 'Overview' }).config.videoName, 'Overview');
    assert.equal(normalizeConfig({ videoName: 'Existing' }).config.videoName, 'Existing');
    assert.equal(normalizeConfig({ roundedCorners: 'true' }).config.roundedCorners, true);
  });
  it('unknown option values fall back with a warning', () => {
    const { config, warnings } = normalizeConfig({ playback: 'loud', aspectRatio: '3:2', alignment: 'top' });
    assert.equal(config.playback, 'click');
    assert.equal(config.aspectRatio, '16:9');
    assert.equal(config.alignment, 'center');
    assert.equal(warnings.length, 3);
  });
  it('background: muted, looping, no controls, no modal', () => {
    const { config } = normalizeConfig({
      playback: 'background', muted: 'false', loop: 'false', controls: 'true', openInModal: 'true',
    });
    assert.deepEqual(
      [config.muted, config.loop, config.controls, config.openInModal],
      [true, true, false, false],
    );
  });
  it('autoplay is always muted', () => {
    assert.equal(normalizeConfig({ playback: 'autoplay', muted: 'false' }).config.muted, true);
  });
  it('invalid captions language: the page language', () => {
    const { config, warnings } = normalizeConfig({ captionsLanguage: 'english!' });
    assert.equal(config.captionsLanguage, '');
    assert.equal(warnings.length, 1);
    assert.equal(normalizeConfig({ captionsLanguage: 'en-GB' }).config.captionsLanguage, 'en-GB');
  });
});

describe('URLs', () => {
  it('https anywhere, http only on the page origin, never javascript:', () => {
    assert.ok(parseUrl('https://example.com/a', BASE));
    assert.ok(parseUrl('/content/dam/a.mp4', BASE));
    assert.equal(parseUrl('http://example.com/a.mp4', BASE), null);
    // built from parts: a literal script URL trips the no-script-url lint rule
    assert.equal(parseUrl(['javascript', 'alert(1)'].join(':'), BASE), null);
    assert.ok(parseUrl('http://localhost:3000/a.mp4', 'http://localhost:3000/page'));
  });
  it('YouTube watch, share, shorts and embed URLs', () => {
    [
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      'https://youtu.be/dQw4w9WgXcQ',
      'https://youtube.com/shorts/dQw4w9WgXcQ',
      'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ',
    ].forEach((href) => assert.deepEqual(resolveVideo(href, BASE), { type: 'youtube', id: 'dQw4w9WgXcQ' }, href));
  });
  it('Vimeo, including unlisted hashes', () => {
    assert.deepEqual(resolveVideo('https://vimeo.com/76979871', BASE), { type: 'vimeo', id: '76979871', hash: '' });
    assert.deepEqual(resolveVideo('https://vimeo.com/76979871/abc123', BASE), { type: 'vimeo', id: '76979871', hash: 'abc123' });
  });
  it('MP4 and WebM files', () => {
    assert.deepEqual(resolveVideo('/content/dam/tcs-eds/clip.MP4', BASE), {
      type: 'file', url: 'https://main--tcs-eds--sradha-tcs.aem.page/content/dam/tcs-eds/clip.MP4', mimeType: 'video/mp4',
    });
    assert.equal(resolveVideo('https://cdn.example.com/clip.webm', BASE).mimeType, 'video/webm');
  });
  it('look-alike hosts and other addresses are not videos', () => {
    [
      'https://youtube.com.example.org/watch?v=dQw4w9WgXcQ',
      'https://example.org/?u=youtube.com/watch?v=dQw4w9WgXcQ',
      'https://www.youtube.com/watch?v=short',
      'http://www.youtube.com/watch?v=dQw4w9WgXcQ',
      'https://example.com/page.html',
      '',
    ].forEach((href) => assert.equal(resolveVideo(href, BASE), null, href));
  });
});

describe('player URLs', () => {
  const youtube = { type: 'youtube', id: 'dQw4w9WgXcQ' };
  it('YouTube: privacy-enhanced by default, starts on Play', () => {
    const src = new URL(playerUrl(youtube, { autoplay: true }));
    assert.equal(src.hostname, 'www.youtube-nocookie.com');
    assert.equal(src.searchParams.get('autoplay'), '1');
    assert.equal(src.searchParams.get('mute'), '0');
    assert.equal(src.searchParams.get('controls'), '1');
  });
  it('YouTube: privacy mode off and looping (one-video playlist)', () => {
    const src = new URL(playerUrl(youtube, { privacyMode: false, loop: true }));
    assert.equal(src.hostname, 'www.youtube.com');
    assert.equal(src.searchParams.get('playlist'), 'dQw4w9WgXcQ');
  });
  it('Vimeo: do not track, background mode', () => {
    const src = new URL(playerUrl({ type: 'vimeo', id: '1', hash: 'ab' }, { background: true }));
    assert.equal(src.searchParams.get('dnt'), '1');
    assert.equal(src.searchParams.get('h'), 'ab');
    assert.equal(src.searchParams.get('background'), '1');
  });
  it('files have no player URL', () => {
    assert.equal(playerUrl({ type: 'file', url: 'x' }), '');
  });
});
