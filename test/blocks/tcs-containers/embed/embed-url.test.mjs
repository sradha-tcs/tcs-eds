/*
 * Unit tests of the Embed URL allowlist (blocks/tcs-containers/embed/embed-url.js).
 * Run: node --test test/
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseUrl, resolveEmbed, vimeoEmbedUrl, youtubeEmbedUrl, youtubeId,
} from '../../../../blocks/tcs-containers/embed/embed-url.js';

describe('YouTube', () => {
  it('watch, share, shorts and embed URLs give the privacy-enhanced player', () => {
    [
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      'https://youtu.be/dQw4w9WgXcQ',
      'https://youtube.com/shorts/dQw4w9WgXcQ',
      'https://www.youtube.com/embed/dQw4w9WgXcQ',
      'https://m.youtube.com/watch?v=dQw4w9WgXcQ&t=10',
    ].forEach((href) => {
      const embed = resolveEmbed(href);
      assert.equal(embed.provider, 'youtube', href);
      assert.equal(embed.src, 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0', href);
    });
  });
  it('autoplay after Play is muted', () => {
    const src = new URL(resolveEmbed('https://youtu.be/dQw4w9WgXcQ', { autoplay: true }).src);
    assert.equal(src.searchParams.get('autoplay'), '1');
    assert.equal(src.searchParams.get('muted'), '1');
  });
  it('no or invalid video id: not embedded', () => {
    assert.equal(resolveEmbed('https://www.youtube.com/'), null);
    assert.equal(youtubeId(new URL('https://www.youtube.com/watch?v=<script>')), '');
    assert.equal(youtubeEmbedUrl(new URL('https://www.youtube.com/feed')), '');
  });
});

describe('Vimeo', () => {
  it('public and unlisted videos, with do-not-track', () => {
    assert.equal(resolveEmbed('https://vimeo.com/76979871').src, 'https://player.vimeo.com/video/76979871?dnt=1');
    assert.equal(vimeoEmbedUrl(new URL('https://vimeo.com/76979871/abc123')), 'https://player.vimeo.com/video/76979871?h=abc123&dnt=1');
    assert.equal(resolveEmbed('https://player.vimeo.com/video/76979871?h=ff00').src, 'https://player.vimeo.com/video/76979871?h=ff00&dnt=1');
  });
  it('no numeric id: not embedded', () => {
    assert.equal(resolveEmbed('https://vimeo.com/channels/staffpicks'), null);
  });
});

describe('X (Twitter)', () => {
  it('post URLs on x.com and twitter.com', () => {
    assert.equal(resolveEmbed('https://x.com/adobe/status/1234567890').src, 'https://twitter.com/adobe/status/1234567890');
    assert.equal(resolveEmbed('https://twitter.com/adobe/status/1234567890').provider, 'twitter');
  });
  it('profiles are not embedded', () => {
    assert.equal(resolveEmbed('https://x.com/adobe'), null);
  });
});

describe('allowlist and safety', () => {
  it('other hosts are never embedded', () => {
    [
      'https://www.example.com/video',
      'https://youtube.com.evil.example/watch?v=dQw4w9WgXcQ',
      'https://evil.example/?u=youtube.com/watch?v=dQw4w9WgXcQ',
      'https://notvimeo.com/76979871',
      'https://maps.google.com/?q=Mumbai',
    ].forEach((href) => assert.equal(resolveEmbed(href), null, href));
  });
  it('only https URLs', () => {
    assert.equal(parseUrl('http://www.youtube.com/watch?v=dQw4w9WgXcQ'), null);
    assert.equal(parseUrl(['javascript', 'alert(1)'].join(':')), null);
    assert.equal(parseUrl('not a url'), null);
    assert.equal(resolveEmbed(''), null);
  });
});
