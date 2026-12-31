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

export function stepIndex(inView, current) {
  if (inView.size === 0) return current;
  const indices = Array.from(inView).sort((a, b) => a - b);
  return indices[Math.floor(indices.length / 2)] || current;
}
