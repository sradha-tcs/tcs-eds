/**
 * Form block, Button component site properties: Link (`buttonLink`, a page or URL: the button
 * becomes a link styled as the button; AEM pages at their published path), Open in a new tab
 * (`buttonNewTab`, announced) and Button style (`buttonStyle`: Default, Primary, Secondary,
 * Tertiary, Outline). Disabled is the component's Enable Component off.
 */
import {
  announceNewTab, inEditor, isSafeUrl, propOf, toPublishedPath,
} from './tcs-utils.js';

export const BUTTON_STYLES = ['default', 'primary', 'secondary', 'tertiary', 'outline'];

/**
 * The Button style of a field definition (`default` when unset or unknown).
 * @param {object} fd
 * @returns {string}
 */
export function buttonStyleOf(fd) {
  const style = String(propOf(fd, 'buttonStyle') ?? '').trim().toLowerCase();
  return BUTTON_STYLES.includes(style) ? style : 'default';
}

/**
 * The link of a Button: its published href and whether it opens a new tab, or null when the
 * button has no (safe) Link.
 * @param {object} fd
 * @returns {{ href: string, newTab: boolean }|null}
 */
export function buttonLinkOf(fd) {
  const raw = String(propOf(fd, 'buttonLink') ?? '').trim();
  if (!raw) return null;
  const href = toPublishedPath(raw);
  if (!isSafeUrl(href, { links: true })) return null;
  const newTab = [true, 'true', 'on'].includes(propOf(fd, 'buttonNewTab'));
  return { href, newTab };
}

/**
 * Styles a rendered Button field and turns a plain button with a Link into a link.
 * Submit and reset buttons keep their behaviour (no Link).
 * @param {HTMLElement} wrapper The field wrapper
 * @param {object} fd The field definition
 */
export function styleButton(wrapper, fd) {
  const button = wrapper?.querySelector(':scope > button');
  if (!button) return;
  wrapper.classList.add(`button-style-${buttonStyleOf(fd)}`);
  const link = buttonLinkOf(fd);
  if (!link || button.type !== 'button' || inEditor(wrapper)) return;
  const anchor = document.createElement('a');
  anchor.className = button.className;
  anchor.id = button.id;
  anchor.href = link.href;
  anchor.textContent = button.textContent;
  if (button.getAttribute('aria-label')) anchor.setAttribute('aria-label', button.getAttribute('aria-label'));
  if (link.newTab) {
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
    announceNewTab(anchor);
  }
  if (button.disabled) {
    anchor.removeAttribute('href');
    anchor.setAttribute('aria-disabled', 'true');
  }
  // never in Universal Editor (see above), so there are no data-aue-* attributes to move
  button.replaceWith(anchor);
}
