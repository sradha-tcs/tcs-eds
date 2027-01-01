export const STICKY_SCROLL = 'sticky-scroll';
export const STICKY_SCROLL_MEDIA = '(min-width: 75rem)';

export function scrollDrivenAllowed({
  slides, desktop, reducedMotion, editor, hidden, fits,
}) {
  return slides > 1 && desktop && !reducedMotion && !editor && !hidden && fits;
}

export function slideScrollTop({
  index, pinStart, step,
}) {
  return pinStart + (index * step);
}

export function slidesFit(slides) {
  if (!slides || slides.length === 0) return true;
  const slide = slides[0];
  const track = slide.closest('.gen-carousel-slides');
  if (!track) return true;
  const totalWidth = slides.reduce((sum, s) => sum + s.offsetWidth, 0);
  return totalWidth > track.offsetWidth;
}

/**
 * The slide to show in Complete to Scroll: the middle one of the steps crossing the
 * middle of the screen, else the current slide.
 * @param {Set<number>} inView Indices of the steps crossing the middle of the screen
 * @param {number} current The slide shown now
 * @returns {number}
 */
export function stepIndex(inView, current) {
  if (inView.size === 0) return current;
  const indices = Array.from(inView).sort((a, b) => a - b);
  // ?? not ||: slide 0 is a valid answer (|| kept the second slide when scrolling back up)
  return indices[Math.floor(indices.length / 2)] ?? current;
}
