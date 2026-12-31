export function isAuthor() {
  return document.documentElement.classList.contains('author');
}

export function isEditing() {
  return document.documentElement.classList.contains('edit');
}

export function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function scrollBehavior() {
  if (prefersReducedMotion()) {
    return 'auto';
  }
  return 'smooth';
}
