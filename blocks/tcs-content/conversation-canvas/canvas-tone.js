/*
 * Light or dark: the tone of what is behind a floating search bar, so the bar can
 * switch to its dark glass over dark sections and pictures. Pure functions.
 */

export const LIGHT = 'light';
export const DARK = 'dark';

/** Relative luminance where white and black text have the same contrast (WCAG). */
const DARK_BELOW = 0.179;
/** Backgrounds more transparent than this have no tone of their own. */
const OPAQUE = 0.5;

/**
 * Reads a computed `rgb()` / `rgba()` colour (comma or space separated).
 * @param {string} value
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
 * @param {{ r: number, g: number, b: number }} color
 * @returns {number} 0 (black) to 1 (white)
 */
export function luminance({ r, g, b }) {
  const channel = (v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

/** True when white text contrasts better than black text on the colour. */
export const isDark = (color) => luminance(color) < DARK_BELOW;

/**
 * The tone of one page band.
 * A picture is read by the text designed for it: dark text means a light picture.
 * @param {Object} band
 * @param {string} band.backgroundColor Computed background colour
 * @param {boolean} [band.media] True when a picture covers the band
 * @param {string} [band.textColor] Computed colour of the band's first text
 * @returns {string|null} LIGHT, DARK, or null when the band has no tone of its own
 */
export function toneOf({ backgroundColor, media = false, textColor = '' }) {
  if (media) {
    const text = parseColor(textColor);
    if (!text) return DARK;
    return isDark(text) ? LIGHT : DARK;
  }
  const background = parseColor(backgroundColor);
  if (background && background.a >= OPAQUE) return isDark(background) ? DARK : LIGHT;
  return null;
}

/**
 * The tone at a point: the last band (the innermost) that contains it, else the base.
 * Edges are half-open (top/left inside, bottom/right outside) so touching bands don't overlap.
 * @param {Array<{ top: number, bottom: number, left: number, right: number,
 *   tone: string }>} bands In document order
 * @param {number} x
 * @param {number} y
 * @param {string} [base] The page tone
 * @returns {string}
 */
export function toneAt(bands, x, y, base = LIGHT) {
  for (let i = bands.length - 1; i >= 0; i -= 1) {
    const band = bands[i];
    if (y >= band.top && y < band.bottom && x >= band.left && x < band.right) return band.tone;
  }
  return base;
}
