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

export function decorateButton(button, {
  view, type, icon, title,
}) {
  button.className = `button button-${view} button-${type}`;
  if (icon) {
    button.dataset.icon = icon;
  }
  if (title) {
    button.setAttribute('title', title);
  }
}
