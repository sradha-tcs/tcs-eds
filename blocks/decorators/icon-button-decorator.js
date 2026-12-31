/**
 * An icon-only <button> (previous / next / pause): "button icon-button" plus the
 * caller's class. The block CSS draws the icon from data-icon (an SVG in /icons) as a
 * mask in ::after, so it takes the button's text colour; the label is the accessible name.
 * @param {{className?: string, label: string, icon: string, type?: string}} options
 * @returns {HTMLButtonElement}
 */
// eslint-disable-next-line import/prefer-default-export
export function createIconButton({
  className, label, icon, type,
}) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = ['button', 'icon-button', className].filter(Boolean).join(' ');
  button.setAttribute('aria-label', label);
  button.dataset.icon = icon;
  if (type) {
    button.dataset.type = type;
  }
  return button;
}
