// eslint-disable-next-line import/prefer-default-export
export function watchVisibility(element, callback, options = {}) {
  const { threshold = 0.5 } = options;

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      callback(entry.isIntersecting);
    });
  }, { threshold });

  observer.observe(element);
  return observer;
}
