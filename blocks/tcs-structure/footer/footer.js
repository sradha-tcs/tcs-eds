/*
 * Footer: the site footer.
 *
 * Authors fill a Footer block on the footer page (/references/footer-references/footer, or
 * the page set in the "footer" metadata). It is a key-value block: one row per field
 * (field name | value), followed by one row per Footer Link and Footer Social Media item.
 *
 * The footer shows, from top to bottom:
 * - the Conversation Canvas of the page in "Conversation Canvas Page" (optional);
 * - Flyout style only: the TCS and TATA logos; then the social media icons;
 * - a divider, the copyright ({year} becomes the current year) and the footer links.
 *
 * See README.md for the content model and the rendered DOM.
 */
import { getMetadata } from '../../../scripts/aem.js';
import { moveInstrumentation } from '../../../scripts/scripts.js';
import {
  hrefOf, imageOf, imgOf, isSafeUrl, normalizeKey, textOf,
} from '../../../scripts/utils.js';
import { loadFragment } from '../../tcs-containers/fragment/fragment.js';
import {
  DEFAULT_FOOTER_PATH, FIELDS, FLYOUT, ITEMS, LABELS, isSwitchedOn, siteName, withCurrentYear,
} from './footer-config.js';

/* ------------------------------------------------------------------ authored content */

/**
 * True for a field row: two cells, the field name (plain text) and its value.
 * Item rows start with a link or an image instead.
 * @param {HTMLElement} row
 */
function isFieldRow(row) {
  const cells = [...row.children];
  if (row.dataset.aueModel || cells.length !== 2) return false;
  return FIELDS.includes(normalizeKey(cells[0].textContent))
    && !cells[0].querySelector('a, picture, img');
}

/**
 * Splits the block's rows into field values, Footer Links and Footer Social Media items.
 * Without Universal Editor attributes, a social media item is the item with an image.
 * @param {HTMLElement} block
 * @returns {{ fields: Object<string, HTMLElement>, links: HTMLElement[],
 *   socials: HTMLElement[] }} fields: the value cell of each field
 */
function readRows(block) {
  const fields = {};
  const links = [];
  const socials = [];
  [...block.children].forEach((row) => {
    const model = row.dataset.aueModel;
    if (isFieldRow(row)) {
      const [nameCell, valueCell] = row.children;
      fields[normalizeKey(nameCell.textContent)] = valueCell;
    } else if (model === ITEMS.SOCIAL || (!model && row.querySelector('picture, img'))) {
      socials.push(row);
    } else if (model === ITEMS.LINK || row.querySelector('a[href]')) {
      links.push(row);
    }
  });
  return { fields, links, socials };
}

/**
 * True when the Footer has anything authored: a field value or an item.
 * @param {{ fields: Object<string, HTMLElement>, links: HTMLElement[],
 *   socials: HTMLElement[] }} rows The result of readRows()
 */
function hasContent({ fields, links, socials }) {
  const isFilled = (cell) => textOf(cell) !== '' || cell.querySelector('img') !== null;
  return Object.values(fields).some(isFilled) || links.length > 0 || socials.length > 0;
}

/**
 * The entries of a multifield (Secondary Footer Links, Social Media Links). Universal Editor
 * delivers entries of one element (e.g. only a link) as a list, and entries of several
 * elements (e.g. a link and its toggle) one after another, separated by <hr>.
 * @param {HTMLElement|undefined} cell The multifield's value cell
 * @returns {HTMLElement[]} one element per entry, holding the entry's parts
 */
function multifieldEntries(cell) {
  if (!cell) return [];
  const list = cell.querySelector(':scope > ul');
  if (list) return [...list.children];

  const entries = [];
  let entry = null;
  [...cell.children].forEach((part) => {
    if (part.tagName === 'HR') {
      entry = null;
      return;
    }
    if (!entry) {
      entry = document.createElement('div');
      entries.push(entry);
    }
    entry.append(part);
  });
  return entries;
}

/* ------------------------------------------------------------------ footer parts */

/**
 * A link. With "Open in New Window" it opens a new tab and says so to screen readers.
 * @param {string} href
 * @param {boolean} newWindow
 * @returns {HTMLAnchorElement}
 */
function createLink(href, newWindow) {
  const link = document.createElement('a');
  link.href = href;
  if (newWindow) {
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
  }
  return link;
}

/**
 * Adds the hidden "(opens in a new tab)" hint to a link that opens a new tab.
 * @param {HTMLAnchorElement} link
 */
function addNewWindowHint(link) {
  if (link.target !== '_blank') return;
  const hint = document.createElement('span');
  hint.className = 'visually-hidden';
  hint.textContent = LABELS.newWindow;
  link.append(hint);
}

/**
 * The Conversation Canvas of the "Conversation Canvas Page": the page's sections, loaded as
 * a fragment. Only pages of this site are loaded.
 * @param {HTMLElement|undefined} cell The Conversation Canvas Page field
 * @returns {Promise<HTMLDivElement|null>} null when no page is set or it can't be loaded
 */
async function buildCanvas(cell) {
  const href = hrefOf(cell);
  if (!href) return null;
  const url = new URL(href, window.location.href);
  if (url.origin !== window.location.origin) return null;
  const fragment = await loadFragment(url.pathname);
  if (!fragment) return null;
  const canvas = document.createElement('div');
  canvas.className = 'footer-canvas';
  canvas.append(...fragment.children);
  return canvas;
}

/**
 * One logo, with its link when one is set.
 * @param {Object} logo
 * @param {HTMLElement|undefined} logo.imageCell The logo field
 * @param {HTMLElement|undefined} logo.altCell The alt text field
 * @param {HTMLElement|undefined} logo.linkCell The link field
 * @param {string} logo.defaultAlt The alt text when none is authored
 * @param {string} logo.name "tcs" or "tata", for the class name
 * @returns {HTMLElement|null} null without an image
 */
function buildLogo({
  imageCell, altCell, linkCell, defaultAlt, name,
}) {
  const image = imageOf(imageCell);
  if (!image) return null;
  const img = imgOf(image);
  img.alt = textOf(altCell) || img.getAttribute('alt') || defaultAlt;

  const href = hrefOf(linkCell);
  const logo = href && isSafeUrl(href) ? createLink(href, false) : document.createElement('span');
  logo.className = `footer-logo footer-logo-${name}`;
  logo.append(image);
  return logo;
}

/**
 * The TCS and TATA logos (Flyout style).
 * @param {Object<string, HTMLElement>} fields
 * @returns {HTMLDivElement|null} null when neither logo is authored
 */
function buildLogos(fields) {
  const logos = document.createElement('div');
  logos.className = 'footer-logos';
  const tcs = buildLogo({
    imageCell: fields.tcslogo,
    altCell: fields.tcslogoalt,
    linkCell: fields.tcslogolink,
    defaultAlt: LABELS.tcsLogo,
    name: 'tcs',
  });
  const tata = buildLogo({
    imageCell: fields.tatalogo,
    altCell: fields.tatalogoalt,
    linkCell: fields.tatalogolink,
    defaultAlt: LABELS.tataLogo,
    name: 'tata',
  });
  logos.append(...[tcs, tata].filter(Boolean));
  return logos.children.length ? logos : null;
}

/**
 * True when an entry's "Open in New Window" toggle is on: one of its parts (a cell, or a
 * paragraph of a multifield entry) is the text "true".
 * @param {HTMLElement} entry
 */
function opensNewWindow(entry) {
  return [...entry.children].some((part) => isSwitchedOn(textOf(part)));
}

/**
 * One social media icon link, from a Footer Social Media row or a Social Media Links entry:
 * the icon (with its alt text), the link and the "Open in New Window" toggle.
 * @param {HTMLElement} entry
 * @returns {HTMLLIElement|null} null without an icon or a safe link
 */
function buildSocialItem(entry) {
  const image = imageOf(entry);
  const href = entry.querySelector('a[href]')?.getAttribute('href');
  if (!image || !isSafeUrl(href)) return null;

  // the icon is the link's only content, so its alt text names the link
  const img = imgOf(image);
  img.alt = img.getAttribute('alt') || siteName(href) || href;
  const link = createLink(href, opensNewWindow(entry));
  link.append(image);
  addNewWindowHint(link);

  const item = document.createElement('li');
  moveInstrumentation(entry, item);
  item.append(link);
  return item;
}

/**
 * The social media icons, as a named list.
 * @param {HTMLElement[]} entries Social Media Links entries and Footer Social Media rows
 * @returns {HTMLUListElement|null} null when no icon can be shown
 */
function buildSocialList(entries) {
  const list = document.createElement('ul');
  list.className = 'footer-social';
  list.setAttribute('aria-label', LABELS.socialMedia);
  list.append(...entries.map(buildSocialItem).filter(Boolean));
  return list.children.length ? list : null;
}

/**
 * The logos (Flyout style) and the social media icons.
 * @returns {HTMLDivElement|null} null when there is neither
 */
function buildBrand(fields, socialEntries, isFlyout) {
  const logos = isFlyout ? buildLogos(fields) : null;
  const social = buildSocialList(socialEntries);
  if (!logos && !social) return null;
  const brand = document.createElement('div');
  brand.className = 'footer-brand';
  brand.append(...[logos, social].filter(Boolean));
  return brand;
}

/**
 * The copyright, with its formatting kept and {year} replaced by the current year.
 * @param {HTMLElement|undefined} cell The Copyright Text field
 * @returns {HTMLDivElement|null} null when no copyright is authored
 */
function buildCopyright(cell) {
  if (!textOf(cell)) return null;
  const copyright = document.createElement('div');
  copyright.className = 'footer-copyright';
  copyright.append(...cell.childNodes);

  const year = new Date().getFullYear();
  const texts = document.createTreeWalker(copyright, NodeFilter.SHOW_TEXT);
  while (texts.nextNode()) {
    texts.currentNode.nodeValue = withCurrentYear(texts.currentNode.nodeValue, year);
  }
  return copyright;
}

/**
 * One footer link, from a Footer Link row or a Secondary Footer Links entry: the link (with
 * its title as text) and the "Open in New Window" toggle.
 * @param {HTMLElement} entry
 * @returns {HTMLLIElement|null} null without a title or a safe link
 */
function buildLinkItem(entry) {
  const authored = entry.querySelector('a[href]');
  const href = authored?.getAttribute('href');
  const title = textOf(authored);
  if (!title || !isSafeUrl(href)) return null;

  // a new link, so the button styles that page decoration may have added are not kept
  const link = createLink(href, opensNewWindow(entry));
  link.textContent = title;
  addNewWindowHint(link);

  const item = document.createElement('li');
  moveInstrumentation(entry, item);
  item.append(link);
  return item;
}

/**
 * The footer links, in a navigation landmark named "Footer".
 * @param {HTMLElement[]} entries Secondary Footer Links entries and Footer Link rows
 * @returns {HTMLElement|null} null when no link can be shown
 */
function buildLinks(entries) {
  const list = document.createElement('ul');
  list.append(...entries.map(buildLinkItem).filter(Boolean));
  if (!list.children.length) return null;
  const nav = document.createElement('nav');
  nav.className = 'footer-links';
  nav.setAttribute('aria-label', LABELS.links);
  nav.append(list);
  return nav;
}

/**
 * The copyright and the footer links, below the divider.
 * @returns {HTMLDivElement|null} null when there is neither
 */
function buildLegal(fields, linkEntries) {
  const copyright = buildCopyright(fields.copyright);
  const links = buildLinks(linkEntries);
  if (!copyright && !links) return null;
  const legal = document.createElement('div');
  legal.className = 'footer-legal';
  legal.append(...[copyright, links].filter(Boolean));
  return legal;
}

/* ------------------------------------------------------------------ decoration */

/**
 * Builds the footer from a Footer block's rows.
 * @param {HTMLElement} block The block to fill
 * @param {HTMLElement} source The authored Footer block (the block itself, or the one on
 *   the footer page)
 */
async function renderFooter(block, source) {
  const { fields, links, socials } = readRows(source);
  const isFlyout = source.classList.contains(FLYOUT);
  // the multifield entries of the dialog first, then the items added with Add
  const linkEntries = [...multifieldEntries(fields.secondaryfooterlinks), ...links];
  const socialEntries = [...multifieldEntries(fields.socialmedialinks), ...socials];

  const strip = document.createElement('div');
  strip.className = 'footer-strip content-layout';
  const brand = buildBrand(fields, socialEntries, isFlyout);
  const legal = buildLegal(fields, linkEntries);
  strip.append(...[brand, legal].filter(Boolean));

  const canvas = await buildCanvas(fields.conversationcanvaspath);
  block.replaceChildren(...[canvas, strip].filter(Boolean));
}

/**
 * A footer page without a Footer block (authored before the block had fields): its content
 * is shown as it is.
 * @param {HTMLElement} block
 * @param {HTMLElement} fragment The footer page
 */
function renderPageContent(block, fragment) {
  const content = document.createElement('div');
  content.className = 'footer-strip content-layout';
  content.append(...fragment.children);
  block.replaceChildren(content);
}

/**
 * Loads and decorates the footer.
 * - In <footer> (added to every page by loadFooter()) the block is empty: it shows the
 *   Footer of the footer page.
 * - A Footer authored in a page section shows its own fields, or the site footer when
 *   nothing is authored.
 * @param {HTMLElement} block The footer block element
 */
export default async function decorate(block) {
  // The footer page itself is loaded as a fragment, which is decorated before it is added
  // to the page. Its Footer is left as it is: the site footer reads its rows.
  if (!block.isConnected) return;

  if (hasContent(readRows(block))) {
    await renderFooter(block, block);
    return;
  }

  const footerMeta = getMetadata('footer');
  const footerPage = footerMeta
    ? new URL(footerMeta, window.location).pathname
    : DEFAULT_FOOTER_PATH;
  const fragment = await loadFragment(footerPage);
  if (!fragment) return;

  const authoredFooter = fragment.querySelector('.footer');
  if (authoredFooter) await renderFooter(block, authoredFooter);
  else renderPageContent(block, fragment);
}
