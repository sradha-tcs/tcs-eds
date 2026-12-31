import { createOptimizedPicture } from '../../../scripts/aem.js';
import { isEditor, moveInstrumentation } from '../../../scripts/scripts.js';
import {
  LABELS, autoplayInterval, canOptimizeImage, shouldAutoplay, wrapIndex,
} from './carousel-config.js';

/*
 * Carousel: one slide at a time, with previous/next buttons, a slide picker (dots),
 * native swipe (CSS scroll snap) and optional automatic rotation with a pause button
 * (WCAG 2.2.2). Follows the WAI-ARIA APG carousel pattern: the block is a region with
 * aria-roledescription "carousel", each slide a group "n of m"; slides that aren't
 * shown are inert, so they can't be focused or read (not in Universal Editor, where
 * authors need every slide).
 *
 * Content contract: one row per Slide (carousel-slide item). Its cells are an image
 * (picture), a heading (h2-h6 from Heading level), rich text and a button link
 * (p > strong|em > a, already a button from decorateButtons). Any cell may be empty
 * or missing; the cell with the picture becomes the media, the rest the text panel.
 * Options (block classes): autoplay-off (default), autoplay-5s, autoplay-8s,
 * autoplay-12s ("Automatic rotation"), plus the shared Additional properties.
 *
 * Rotation never starts in the editor or for visitors who prefer reduced motion
 * (they can start it with the button). It pauses while the pointer is over the
 * carousel or the carousel is off screen, and stops for good when keyboard focus
 * moves into it, until the visitor presses play again (APG).
 */

// same renditions as proxy-section.js (the createOptimizedPicture defaults)
const IMAGE_BREAKPOINTS = [
  { media: '(min-width: 600px)', width: '2000' },
  { width: '750' },
];
// a swipe has settled when no scroll event came for this long (browsers without scrollend)
const SCROLL_SETTLE_MS = 120;

// static, developer-written SVG (no authored data): allowed with innerHTML (JS-04)
const ICON_ATTRS = 'viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false"';
const STROKE = 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';
const ICONS = {
  previous: `<svg ${ICON_ATTRS}><path d="M15 5l-7 7 7 7" ${STROKE}/></svg>`,
  next: `<svg ${ICON_ATTRS}><path d="M9 5l7 7-7 7" ${STROKE}/></svg>`,
  pause: `<svg ${ICON_ATTRS}><rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor"/><rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor"/></svg>`,
  play: `<svg ${ICON_ATTRS}><path d="M8 5v14l11-7z" fill="currentColor"/></svg>`,
};

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

// idempotency (JS-09): each block element is decorated once; the editor replaces the
// element on every update, so a new element is decorated again
const decorated = new WeakSet();
let carouselCount = 0;

/**
 * A control button with an accessible name and an optional icon.
 * @param {string} className
 * @param {string} label Accessible name
 * @param {string} [icon] Static SVG markup
 * @returns {HTMLButtonElement}
 */
function createButton(className, label, icon) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = className;
  button.setAttribute('aria-label', label);
  if (icon) button.innerHTML = icon;
  return button;
}

/**
 * Re-renders an authored image in the sizes a full-width slide needs. Images that
 * aren't site media (e.g. another host) keep their delivered picture.
 * @param {HTMLImageElement} img
 * @param {boolean} eager First slide of the first section (possible LCP image)
 */
function optimizeImage(img, eager) {
  if (!canOptimizeImage(img.src, window.location.origin)) {
    img.loading = eager ? 'eager' : 'lazy';
    return;
  }
  const { pathname } = new URL(img.src, window.location.href);
  const picture = createOptimizedPicture(pathname, img.alt, eager, IMAGE_BREAKPOINTS);
  moveInstrumentation(img, picture.querySelector('img'));
  (img.closest('picture') || img).replaceWith(picture);
}

/**
 * Turns one authored row into a slide: a media cell (the picture) and a text panel
 * (the other cells, moved as they are so their editor attributes stay).
 * @param {Element} row
 * @param {number} index
 * @param {number} total
 * @param {boolean} eager
 */
function decorateSlide(row, index, total, eager) {
  row.classList.add('carousel-slide');
  row.setAttribute('role', 'group');
  row.setAttribute('aria-roledescription', LABELS.slide);
  row.setAttribute('aria-label', LABELS.slideOf(index + 1, total));

  const cells = [...row.children];
  const media = cells.find((cell) => cell.querySelector('picture, img'));
  const body = document.createElement('div');
  body.className = 'carousel-slide-body';
  body.append(...cells.filter((cell) => cell !== media));

  if (media) {
    media.className = 'carousel-slide-media';
    const img = media.querySelector('img');
    if (img) optimizeImage(img, eager);
    row.replaceChildren(media, body);
  } else {
    row.classList.add('carousel-slide-no-media');
    row.replaceChildren(body);
  }
}

/**
 * Loads and decorates the carousel.
 * @param {Element} block The block element
 */
export default function decorate(block) {
  const slides = [...block.children];
  if (decorated.has(block) || !slides.length) return;
  decorated.add(block);

  carouselCount += 1;
  const id = `carousel-${carouselCount}`;
  const editor = isEditor();
  const total = slides.length;
  const eager = block.closest('.section') === document.querySelector('body > main > .section');

  block.setAttribute('role', 'region');
  block.setAttribute('aria-roledescription', 'carousel');
  block.setAttribute('aria-label', LABELS.carousel);

  const track = document.createElement('div');
  track.className = 'carousel-slides';
  track.id = `${id}-slides`;
  slides.forEach((slide, index) => {
    decorateSlide(slide, index, total, eager && index === 0);
    slide.id = `${id}-slide-${index + 1}`;
  });
  track.append(...slides);
  block.replaceChildren(track);
  if (total < 2) {
    block.classList.add('carousel-single');
    return;
  }

  /* controls: [rotation] previous, picker, next; a live region for manual changes */
  const interval = autoplayInterval(block.classList);
  const controls = document.createElement('div');
  controls.className = 'carousel-controls';
  const rotation = interval && !editor ? createButton('carousel-rotation', LABELS.stop) : null;
  const previous = createButton('carousel-previous', LABELS.previous, ICONS.previous);
  const next = createButton('carousel-next', LABELS.next, ICONS.next);
  const picker = document.createElement('div');
  picker.className = 'carousel-picker';
  picker.setAttribute('role', 'group');
  picker.setAttribute('aria-label', LABELS.picker);
  const dots = slides.map((slide, index) => {
    const dot = createButton('carousel-dot', LABELS.goTo(index + 1));
    dot.setAttribute('aria-controls', slide.id);
    dot.dataset.index = index;
    return dot;
  });
  picker.append(...dots);
  previous.setAttribute('aria-controls', track.id);
  next.setAttribute('aria-controls', track.id);
  controls.append(...[rotation, previous, picker, next].filter(Boolean));

  const status = document.createElement('div');
  status.className = 'carousel-status visually-hidden';
  status.setAttribute('aria-live', 'polite');
  status.setAttribute('aria-atomic', 'true');
  block.append(controls, status);

  /* state */
  let current = -1;
  let playing = false;
  let hovered = false;
  let visible = false;
  let timer;
  let settleTimer;

  const setCurrent = (index) => {
    if (index === current) return;
    const announce = current !== -1 && !playing;
    current = index;
    slides.forEach((slide, i) => {
      if (!editor) slide.inert = i !== index;
    });
    dots.forEach((dot, i) => {
      if (i === index) dot.setAttribute('aria-current', 'true');
      else dot.removeAttribute('aria-current');
    });
    if (announce) {
      const heading = slides[index].querySelector('h1, h2, h3, h4, h5, h6');
      status.textContent = LABELS.status(index + 1, total, heading?.textContent.trim());
    }
  };

  const goTo = (index) => {
    const target = wrapIndex(index, total);
    const direction = getComputedStyle(track).direction === 'rtl' ? -1 : 1;
    setCurrent(target);
    track.scrollTo({
      left: direction * target * track.clientWidth,
      behavior: reducedMotion.matches ? 'auto' : 'smooth',
    });
  };

  // after a swipe (or a resize re-snap), the slide in view becomes current
  const syncFromScroll = () => {
    clearTimeout(settleTimer);
    if (!track.clientWidth) return;
    setCurrent(wrapIndex(Math.round(Math.abs(track.scrollLeft) / track.clientWidth), total));
  };
  track.addEventListener('scroll', () => {
    clearTimeout(settleTimer);
    settleTimer = setTimeout(syncFromScroll, SCROLL_SETTLE_MS);
  }, { passive: true });
  track.addEventListener('scrollend', syncFromScroll);

  /* automatic rotation */
  let observer;
  const schedule = () => {
    clearTimeout(timer);
    if (!block.isConnected) {
      observer?.disconnect();
      return;
    }
    if (!playing || hovered || !visible) return;
    timer = setTimeout(() => {
      goTo(current + 1);
      schedule();
    }, interval);
  };

  const setPlaying = (value) => {
    playing = value;
    if (!rotation) return;
    rotation.setAttribute('aria-label', playing ? LABELS.stop : LABELS.start);
    rotation.innerHTML = playing ? ICONS.pause : ICONS.play;
    schedule();
  };

  controls.addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button === rotation) setPlaying(!playing);
    else if (button === previous) goTo(current - 1);
    else if (button === next) goTo(current + 1);
    else if (button.dataset.index) goTo(Number(button.dataset.index));
    if (button !== rotation) schedule();
  });

  setCurrent(0);
  if (!rotation) return;

  // focus inside stops rotation (except on the rotation button, which toggles it)
  block.addEventListener('focusin', (event) => {
    if (playing && event.target !== rotation) setPlaying(false);
  });
  block.addEventListener('mouseenter', () => {
    hovered = true;
    schedule();
  });
  block.addEventListener('mouseleave', () => {
    hovered = false;
    schedule();
  });
  observer = new IntersectionObserver((entries) => {
    visible = entries.some((entry) => entry.isIntersecting);
    schedule();
  });
  observer.observe(block);

  setPlaying(shouldAutoplay({
    interval, slideCount: total, reducedMotion: reducedMotion.matches, editor,
  }));
}
