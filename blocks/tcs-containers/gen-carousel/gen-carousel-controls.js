export const ARROW_STYLES = {
  'arrow-inline': { prev: 'chevron-left', next: 'chevron-right', type: 'icon' },
  'arrow-block': { prev: 'arrow-left', next: 'arrow-right', type: 'icon' },
};

export function readArrowStyle(classList) {
  const styles = Object.entries(ARROW_STYLES);
  for (let i = 0; i < styles.length; i += 1) {
    const [key] = styles[i];
    if (classList.contains(key)) return key;
  }
  return 'arrow-inline';
}

export function controlsLayout() {
  return {
    arrows: 'inline',
    dots: true,
    loop: false,
    hideEnds: true,
  };
}

export function controlsExtras() {
  return {};
}
