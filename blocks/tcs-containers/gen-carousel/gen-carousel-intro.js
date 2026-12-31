export const INTRO_KEYS = ['introTitle', 'introLevel', 'introDescription', 'ctaLink', 'ctaText', 'ctaStyle'];

export const CTA_STYLES = {
  primary: { view: 'button', type: 'primary' },
  secondary: { view: 'button', type: 'secondary' },
};

export function readIntro(dataset, options = {}) {
  const {
    introTitle, introLevel = 'h2', introDescription, ctaLink, ctaText, ctaStyle = 'primary',
  } = dataset;

  if (!introTitle && !introDescription && !ctaLink) {
    return null;
  }

  const intro = {
    title: introTitle || null,
    level: introLevel || 'h2',
    description: introDescription || null,
    cta: null,
  };

  if (ctaLink && (ctaText || options.ctaFallback)) {
    intro.cta = {
      href: ctaLink,
      text: ctaText || options.ctaFallback,
      style: ctaStyle,
    };
  }

  return intro.title || intro.description || intro.cta ? intro : null;
}
