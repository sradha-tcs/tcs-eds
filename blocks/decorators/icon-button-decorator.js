// eslint-disable-next-line import/prefer-default-export
export function createIconButton({
  className, label, icon, type,
}) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = className;
  button.setAttribute('aria-label', label);
  button.dataset.icon = icon;
  if (type) {
    button.dataset.type = type;
  }
  return button;
}
