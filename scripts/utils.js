/*
 * Small helpers shared by more than one block: they read the authored content of a block's
 * cells (text, links, images). Page decoration stays in scripts.js.
 *
 * Only imageOf() creates elements; the other helpers don't use the page (no document or
 * window), so the unit tests in test/scripts/ run them in Node.
 */

/**
 * A field name as a block's rows show it, made comparable:
 * "menuRootPath", "menu-root-path" and "Menu Root Path" all become "menurootpath".
 * @param {string} name
 * @returns {string}
 */
export function normalizeKey(name) {
  return String(name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

/**
 * True for links that are safe to open: http(s), mailto, tel and relative links.
 * Rejects javascript:, data: and any other scheme.
 * @param {string} value A URL or path
 * @returns {boolean}
 */
export function isSafeUrl(value) {
  const url = String(value || '').trim();
  if (!url) return false;
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(url);
  if (scheme) return ['http', 'https', 'mailto', 'tel'].includes(scheme[1].toLowerCase());
  return true;
}

/**
 * The trimmed text of a cell.
 * @param {Element|undefined} cell
 * @returns {string} '' when the cell is missing
 */
export function textOf(cell) {
  return cell?.textContent.trim() || '';
}

/**
 * The link of a link field: the href of its <a>, or the path written as text.
 * @param {Element|undefined} cell
 * @returns {string} '' when the cell is missing or empty
 */
export function hrefOf(cell) {
  return cell?.querySelector('a[href]')?.getAttribute('href') || textOf(cell);
}

/**
 * The image of an image field: the delivered <picture>/<img>, or an <img> made from a link
 * or path. Appending the result somewhere else moves it out of the cell.
 * @param {Element|undefined} cell
 * @returns {HTMLPictureElement|HTMLImageElement|null} null when the cell has no image
 */
export function imageOf(cell) {
  if (!cell) return null;
  const delivered = cell.querySelector('picture, img');
  if (delivered) return delivered;
  const src = hrefOf(cell);
  if (!src || !isSafeUrl(src)) return null;
  const img = document.createElement('img');
  img.src = src;
  img.loading = 'lazy';
  return img;
}

/**
 * The <img> of an image returned by imageOf().
 * @param {HTMLPictureElement|HTMLImageElement|null} image
 * @returns {HTMLImageElement|null}
 */
export function imgOf(image) {
  return image?.tagName === 'IMG' ? image : image?.querySelector('img') || null;
}
