// eslint-disable-next-line import/prefer-default-export
export function getPlaceholders() {
  const placeholders = {
    carousel: 'Carousel',
    carouselRole: 'carousel',
    slideRole: 'slide',
    slideOf: '{n} of {total}',
    viewAll: 'View all',
    pauseSlides: 'Pause slides',
    playSlides: 'Play slides',
    previousSlide: 'Previous slide',
    nextSlide: 'Next slide',
    showSlide: 'Show slide {n} of {total}',
  };
  return Promise.resolve(placeholders);
}
