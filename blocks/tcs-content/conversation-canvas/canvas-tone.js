/*
 * Light or dark: the tone of the page behind a floating search bar, so the bar can switch
 * to its dark look over dark sections and pictures. Pure functions; canvas-controller.js
 * reads the colours from the page.
 */

export const TONES = Object.freeze({ LIGHT: 'light', DARK: 'dark' });

/** Below this relative luminance white text contrasts better than black text (WCAG). */
const DARK_BELOW = 0.179;

/** A background more transparent than this has no tone of its own. */
const MIN_OPACITY = 0.5;

/** A picture that covers at least this share of a band gives the band its tone. */
export const MEDIA_COVER = 0.5;

/**
 * Reads a computed `rgb()` / `rgba()` colour (comma or space separated).
 * @param {string} value e.g. "rgb(10, 33, 50)" or "rgb(10 33 50 / 40%)"
 * @returns {{ r: number, g: number, b: number, a: number }|null} null for other values
 */
export function parseColor(value) {
  const match = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:\s*[,/]\s*([\d.]+)(%)?)?\s*\)$/i
    .exec(String(value || '').trim());
  if (!match) return null;
  const [, r, g, b, alpha, percent] = match;
  let a = alpha === undefined ? 1 : Number(alpha);
  if (percent) a /= 100;
  return {
    r: Number(r), g: Number(g), b: Number(b), a,
  };
}

/**
 * The relative luminance of a colour (WCAG 2 formula).
 * @param {{ r: number, g: number, b: number }} color Channels 0 to 255
 * @returns {number} 0 (black) to 1 (white)
 */
export function luminance({ r, g, b }) {
  const linear = (channel) => {
    const value = channel / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

/**
 * The tone of one page band (a section or the footer).
 * A picture covering the band is read through the text designed for it: dark text means
 * a light picture.
 * @param {Object} band
 * @param {string} band.backgroundColor Its computed background colour
 * @param {number} [band.mediaCover] Share of the band (0 to 1) covered by a picture
 * @param {string} [band.textColor] Computed colour of the band's text
 * @returns {string|null} A tone, or null when the band has no tone of its own
 */
export function toneOf({ backgroundColor, mediaCover = 0, textColor = '' }) {
  if (mediaCover >= MEDIA_COVER) {
    const text = parseColor(textColor);
    if (!text) return TONES.DARK;
    return luminance(text) < DARK_BELOW ? TONES.LIGHT : TONES.DARK;
  }
  const background = parseColor(backgroundColor);
  if (!background || background.a < MIN_OPACITY) return null;
  return luminance(background) < DARK_BELOW ? TONES.DARK : TONES.LIGHT;
}

/**
 * The tone at a point of the window: the last (innermost) band containing it, else the page
 * tone. Edges are half-open (top inside, bottom outside) so touching bands don't overlap.
 * @param {Array<{ top: number, bottom: number, tone: string }>} bands In page order
 * @param {number} y A window y coordinate
 * @param {string} [pageTone]
 * @returns {string}
 */
export function toneAt(bands, y, pageTone = TONES.LIGHT) {
  const band = bands.findLast((item) => y >= item.top && y < item.bottom);
  return band ? band.tone : pageTone;
}
