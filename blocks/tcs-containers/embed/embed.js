import { loadScript } from '../../../scripts/aem.js';
import { resolveEmbed } from './embed-url.js';

/*
 * Embed: a YouTube or Vimeo video, or an X (Twitter) post, from its URL.
 * Based on the Adobe Block Collection Embed, adapted for TCS:
 * - only allowlisted providers are embedded (embed-url.js); any other URL is
 *   shown as a plain link, never in an iframe;
 * - players are built with DOM APIs (no authored URL in HTML strings);
 * - YouTube uses the privacy-enhanced player, Vimeo "do not track";
 * - without a placeholder image the player loads when the block nears the
 *   viewport; with one, a Play button loads it (muted autoplay) and moves focus
 *   into the player.
 *
 * Content contract (one cell, fields embed_placeholder, embed_placeholderAlt,
 * embed_uri): an optional picture and the URL, as a link or as text.
 * Runs once per element (loadBlock); a second call leaves the block unchanged.
 */

const FRAME_ALLOW = {
  youtube: 'autoplay; fullscreen; picture-in-picture; encrypted-media',
  vimeo: 'autoplay; fullscreen; picture-in-picture; encrypted-media',
};

/**
 * A responsive, lazy-loaded player iframe.
 * @param {{ provider: string, src: string, source: string }} embed
 * @returns {HTMLDivElement}
 */
function createFrame(embed) {
  const frame = document.createElement('div');
  frame.className = 'embed-frame';
  const iframe = document.createElement('iframe');
  iframe.src = embed.src;
  iframe.title = `Content from ${embed.source}`;
  iframe.loading = 'lazy';
  iframe.allow = FRAME_ALLOW[embed.provider];
  iframe.referrerPolicy = 'strict-origin-when-cross-origin';
  frame.append(iframe);
  return frame;
}

/** An X (Twitter) post: the post link until the widget replaces it (and if it never loads). */
function createPost(embed) {
  const quote = document.createElement('blockquote');
  quote.className = 'twitter-tweet';
  const a = document.createElement('a');
  a.href = embed.src;
  a.textContent = embed.src;
  quote.append(a);
  loadScript('https://platform.twitter.com/widgets.js', { async: '' });
  return quote;
}

/** The link shown for a URL that isn't embedded. */
function createFallback(href, text) {
  const p = document.createElement('p');
  p.className = 'embed-fallback';
  const a = document.createElement('a');
  a.href = href;
  a.textContent = text || href;
  p.append(a);
  return p;
}

/**
 * Replaces the block content with the player.
 * @param {Element} block
 * @param {string} href
 * @param {{ autoplay?: boolean, focus?: boolean }} [options]
 */
function loadEmbed(block, href, { autoplay = false, focus = false } = {}) {
  if (block.classList.contains('embed-is-loaded')) return;
  const embed = resolveEmbed(href, { autoplay });
  if (!embed) return;
  block.replaceChildren(embed.provider === 'twitter' ? createPost(embed) : createFrame(embed));
  block.classList.remove('embed-pending');
  block.classList.add(`embed-${embed.provider}`, 'embed-is-loaded');
  // the focused Play button is gone: keyboard focus continues in the player
  if (focus) block.querySelector('iframe, a')?.focus();
}

/**
 * loads and decorates the block
 * @param {Element} block The block element
 */
export default function decorate(block) {
  if (block.querySelector(':scope > :is(.embed-frame, .embed-placeholder, .embed-fallback, .twitter-tweet)')) return;
  const placeholder = block.querySelector('picture');
  const link = block.querySelector('a[href]');
  const href = link?.href || block.textContent.match(/https?:\/\/\S+/)?.[0] || '';
  const text = link?.textContent.trim() || '';
  if (!href) {
    block.replaceChildren();
    return;
  }

  if (!resolveEmbed(href)) {
    // not an allowed provider: a plain link, no iframe
    block.replaceChildren(createFallback(href, text));
    return;
  }

  if (placeholder) {
    const wrapper = document.createElement('div');
    wrapper.className = 'embed-placeholder';
    const name = placeholder.querySelector('img')?.alt.trim();
    const play = document.createElement('button');
    play.type = 'button';
    play.className = 'button primary embed-play';
    play.setAttribute('aria-label', name ? `Play video: ${name}` : 'Play video');
    play.addEventListener('click', () => loadEmbed(block, href, { autoplay: true, focus: true }));
    wrapper.append(placeholder, play);
    block.replaceChildren(wrapper);
    return;
  }

  // space reserved (16:9) until the player loads
  block.replaceChildren();
  block.classList.add('embed-pending');
  if (!('IntersectionObserver' in window)) {
    loadEmbed(block, href);
    return;
  }
  const observer = new IntersectionObserver((entries) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    observer.disconnect();
    loadEmbed(block, href);
  }, { rootMargin: '200px 0px' });
  observer.observe(block);
}
