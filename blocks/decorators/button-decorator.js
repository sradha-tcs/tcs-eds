export function createButton({ href, text, ...options }) {
  const button = document.createElement('a');
  button.href = href;
  button.textContent = text;
  button.className = 'button';
  Object.entries(options).forEach(([key, value]) => {
    if (value) button.dataset[key] = value;
  });
  return button;
}

/**
 * Applies a button view, type and icon to an existing button, keeping its own classes
 * (e.g. gen-carousel-toggle): earlier button-* classes are replaced, not added to.
 * @param {HTMLElement} button
 * @param {{view?: string, type?: string, icon?: string, title?: string}} options
 */
export function decorateButton(button, {
  view, type, icon, title,
}) {
  const own = [...button.classList].filter((name) => !name.startsWith('button-')
    && !['button', 'icon-button'].includes(name));
  button.className = [
    ...own,
    'button',
    view === 'icon' && 'icon-button',
    view && `button-${view}`,
    type && `button-${type}`,
  ].filter(Boolean).join(' ');
  if (icon) {
    button.dataset.icon = icon;
  }
  if (title) {
    button.setAttribute('title', title);
  }
}
