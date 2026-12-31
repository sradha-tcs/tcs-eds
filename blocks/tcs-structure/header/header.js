import { getMetadata } from '../../../scripts/aem.js';
import { loadFragment } from '../../tcs-containers/fragment/fragment.js';
import {
  classesOf, isBrandBar, isNavPage, keyOf, normalizeHeaderConfig,
} from './header-config.js';

/*
 * Two layouts:
 * - Logo bar (TCS Design System V2 "Brand bars"): the TCS and TATA logos and, below
 *   1200px, a round menu button. Settings come from a Header block with logo bar
 *   properties (header-config.js): the block itself when it sits in a page section
 *   (for example on the navigation page), else the first such Header on the
 *   navigation page. The menu panel is not built yet: the button is its placeholder.
 * - Navigation (before the logo bar): the navigation page's brand, sections and tools,
 *   used when the navigation page has no Header with logo bar properties.
 */

// media query match that indicates mobile/tablet width
// keep in sync with the desktop media query in header.css (56.25rem = 900px)
const isDesktop = window.matchMedia('(min-width: 56.25rem)');

// Headers placed in a page section (not the site header): their navs and a running count,
// for unique ids and landmark labels
const sectionNavs = new WeakSet();
let sectionNavCount = 0;

function closeOnEscape(e) {
  if (e.code === 'Escape') {
    // the menu that has focus (a Header can also sit in a section), else the site header's
    const nav = document.activeElement?.closest('.header nav') || document.getElementById('nav');
    if (!nav) return;
    const navSections = nav.querySelector('.nav-sections');
    if (!navSections) return;
    const navSectionExpanded = navSections.querySelector('[aria-expanded="true"]');
    if (navSectionExpanded && isDesktop.matches) {
      // eslint-disable-next-line no-use-before-define
      toggleAllNavSections(navSections);
      navSectionExpanded.focus();
    } else if (!isDesktop.matches) {
      // eslint-disable-next-line no-use-before-define
      toggleMenu(nav, navSections);
      nav.querySelector('button').focus();
    }
  }
}

function closeOnFocusLost(e) {
  const nav = e.currentTarget;
  if (!nav.contains(e.relatedTarget)) {
    const navSections = nav.querySelector('.nav-sections');
    if (!navSections) return;
    const navSectionExpanded = navSections.querySelector('[aria-expanded="true"]');
    if (navSectionExpanded && isDesktop.matches) {
      // eslint-disable-next-line no-use-before-define
      toggleAllNavSections(navSections, false);
    } else if (!isDesktop.matches) {
      // eslint-disable-next-line no-use-before-define
      toggleMenu(nav, navSections, false);
    }
  }
}

function openOnKeydown(e) {
  const focused = document.activeElement;
  const isNavDrop = focused.className === 'nav-drop';
  if (isNavDrop && (e.code === 'Enter' || e.code === 'Space')) {
    const dropExpanded = focused.getAttribute('aria-expanded') === 'true';
    // eslint-disable-next-line no-use-before-define
    toggleAllNavSections(focused.closest('.nav-sections'));
    focused.setAttribute('aria-expanded', dropExpanded ? 'false' : 'true');
  }
}

function focusNavSection() {
  document.activeElement.addEventListener('keydown', openOnKeydown);
}

/**
 * Toggles all nav sections
 * @param {Element} sections The container element
 * @param {Boolean} expanded Whether the element should be expanded or collapsed
 */
function toggleAllNavSections(sections, expanded = false) {
  if (!sections) return;
  sections.querySelectorAll('.nav-sections .default-content-wrapper > ul > li').forEach((section) => {
    section.setAttribute('aria-expanded', expanded);
  });
}

/**
 * Toggles the entire nav
 * @param {Element} nav The container element
 * @param {Element} navSections The nav sections within the container element
 * @param {*} forceExpanded Optional param to force nav expand behavior when not null
 */
function toggleMenu(nav, navSections, forceExpanded = null) {
  const expanded = forceExpanded !== null ? !forceExpanded : nav.getAttribute('aria-expanded') === 'true';
  const button = nav.querySelector('.nav-hamburger button');
  // only the site header's full-screen mobile menu locks page scrolling
  if (!sectionNavs.has(nav)) {
    document.body.style.overflowY = (expanded || isDesktop.matches) ? '' : 'hidden';
  }
  nav.setAttribute('aria-expanded', expanded ? 'false' : 'true');
  toggleAllNavSections(navSections, expanded || isDesktop.matches ? 'false' : 'true');
  button.setAttribute('aria-label', expanded ? 'Open navigation' : 'Close navigation');
  // enable nav dropdown keyboard accessibility
  if (navSections) {
    const navDrops = navSections.querySelectorAll('.nav-drop');
    if (isDesktop.matches) {
      navDrops.forEach((drop) => {
        if (!drop.hasAttribute('tabindex')) {
          drop.setAttribute('tabindex', 0);
          drop.addEventListener('focus', focusNavSection);
        }
      });
    } else {
      navDrops.forEach((drop) => {
        drop.removeAttribute('tabindex');
        drop.removeEventListener('focus', focusNavSection);
      });
    }
  }

  // enable menu collapse on escape keypress
  if (!expanded || isDesktop.matches) {
    // collapse menu on escape press
    window.addEventListener('keydown', closeOnEscape);
    // collapse menu on focus lost
    nav.addEventListener('focusout', closeOnFocusLost);
  } else {
    window.removeEventListener('keydown', closeOnEscape);
    nav.removeEventListener('focusout', closeOnFocusLost);
  }
}

/**
 * The rows of a key-value Header block (property | value), keyed by keyOf().
 * @param {Element} block
 * @returns {Object<string, Element>} the value cell of each property
 */
function rowsOf(block) {
  const rows = {};
  [...block.children].forEach((row) => {
    const [name, value] = row.children;
    if (name && value) rows[keyOf(name.textContent)] = value;
  });
  return rows;
}

/** one logo: the authored image, in a link when there is a link target */
function logoOf(cell, { alt, href, name }) {
  const media = cell?.querySelector('picture') || cell?.querySelector('img');
  if (!media) {
    // eslint-disable-next-line no-console
    console.warn(`[header] the ${name.toUpperCase()} logo has no image`);
    return null;
  }
  const img = media.tagName === 'IMG' ? media : media.querySelector('img');
  if (img) {
    img.alt = alt;
    img.classList.add('header-bar-logo-image');
  }
  const logo = document.createElement(href ? 'a' : 'span');
  logo.className = `header-bar-logo header-bar-logo-${name}`;
  if (href) logo.href = href;
  logo.append(media);
  return logo;
}

/**
 * Light or dark. A Header in a section follows its section. The site header follows
 * the page's first section when it overlays it, else the page (light).
 */
function themeOf(block, siteHeader, display) {
  const dark = '.theme-dark, .section.dark';
  if (!siteHeader) return block.closest(dark) ? 'dark' : 'light';
  if (display !== 'overlay') return 'light';
  return document.querySelector('main > .section')?.matches(dark) ? 'dark' : 'light';
}

/**
 * Renders the logo bar into the block.
 * @param {Element} block the Header block to render into
 * @param {Object<string, Element>} rows the settings (rowsOf), from this or another Header
 * @param {boolean} siteHeader whether the block is the site header (body > header)
 */
function renderBrandBar(block, rows, siteHeader) {
  const raw = Object.fromEntries(Object.entries(rows).map(([name, cell]) => [
    name, cell.querySelector('a')?.getAttribute('href') ?? cell.textContent,
  ]));
  const config = normalizeHeaderConfig(raw);

  const logos = document.createElement('div');
  logos.className = 'header-bar-logos';
  logos.append(...[
    logoOf(rows.tcslogo, { alt: config.tcsLogoAlt, href: config.tcsLogoLink, name: 'tcs' }),
    logoOf(rows.tatalogo, { alt: config.tataLogoAlt, href: config.tataLogoLink, name: 'tata' }),
  ].filter(Boolean));

  // placeholder for the menu panel (not built yet), so no aria-expanded / aria-controls
  const menuButton = document.createElement('button');
  menuButton.type = 'button';
  menuButton.className = 'header-bar-menu';
  menuButton.setAttribute('aria-label', 'Open menu');
  menuButton.innerHTML = '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false"><path d="M2 4h12M2 8h12M2 12h12" stroke="currentcolor" stroke-width="1.5" stroke-linecap="round"/></svg>';

  const inner = document.createElement('div');
  inner.className = 'header-bar-inner';
  inner.append(logos, menuButton);

  // theme-light / theme-dark (global.css) switch the colour tokens; header.css sets the background
  const bar = document.createElement('div');
  bar.className = `header-bar theme-${themeOf(block, siteHeader, config.display)}`;
  bar.append(inner);

  block.classList.add(...classesOf(config, { siteHeader }));
  block.replaceChildren(bar);
}

/**
 * loads and decorates the header: the logo bar, or the nav of the navigation page
 * @param {Element} block The header block element
 */
export default async function decorate(block) {
  // A Header in a fragment (for example on the navigation page itself) would load the nav
  // fragment inside itself again and again. Fragments are decorated before they are
  // attached to the page, so a detached Header renders nothing (and keeps its rows, which
  // the site header reads below).
  if (!block.isConnected) return;
  const inSection = !block.closest('header');

  // a Header with logo bar settings of its own renders them
  const ownRows = rowsOf(block);
  if (isBrandBar(ownRows)) {
    renderBrandBar(block, ownRows, !inSection);
    return;
  }

  // load nav as fragment
  const navMeta = getMetadata('nav');
  const navPath = navMeta ? new URL(navMeta, window.location).pathname : '/references/header-references/nav';
  const fragment = await loadFragment(navPath);
  if (!fragment) return;

  // the navigation page's Header with logo bar settings, if any, replaces the nav
  const brandRows = [...fragment.querySelectorAll('div.header')].map(rowsOf).find(isBrandBar);
  if (brandRows) {
    // On the navigation page itself its own Header block shows the logo bar (and is the
    // one authors edit); a second bar in the site header would overlap it.
    if (!inSection && isNavPage(window.location.pathname, navPath)) return;
    renderBrandBar(block, brandRows, !inSection);
    return;
  }

  // decorate nav DOM
  block.textContent = '';
  const nav = document.createElement('nav');
  if (inSection) {
    // a copy of the site navigation: its own id and a landmark label that tells it apart
    sectionNavCount += 1;
    nav.id = `nav-section-${sectionNavCount}`;
    nav.setAttribute('aria-label', sectionNavCount > 1 ? `Site navigation ${sectionNavCount}` : 'Site navigation');
    sectionNavs.add(nav);
  } else {
    nav.id = 'nav';
  }
  while (fragment.firstElementChild) nav.append(fragment.firstElementChild);

  const classes = ['brand', 'sections', 'tools'];
  classes.forEach((c, i) => {
    const section = nav.children[i];
    if (section) section.classList.add(`nav-${c}`);
  });

  const navBrand = nav.querySelector('.nav-brand');
  const brandLink = navBrand?.querySelector('.button');
  if (brandLink) {
    brandLink.className = '';
    // decorateButtons() wraps buttons in p.button-wrapper (older code used .button-container)
    const wrapper = brandLink.closest('.button-wrapper, .button-container');
    if (wrapper) wrapper.className = '';
  }

  const navSections = nav.querySelector('.nav-sections');
  if (navSections) {
    navSections.querySelectorAll(':scope .default-content-wrapper > ul > li').forEach((navSection) => {
      if (navSection.querySelector('ul')) navSection.classList.add('nav-drop');
      navSection.addEventListener('click', () => {
        if (isDesktop.matches) {
          const expanded = navSection.getAttribute('aria-expanded') === 'true';
          toggleAllNavSections(navSections);
          navSection.setAttribute('aria-expanded', expanded ? 'false' : 'true');
        }
      });
    });
  }

  // hamburger for mobile
  const hamburger = document.createElement('div');
  hamburger.classList.add('nav-hamburger');
  hamburger.innerHTML = `<button type="button" aria-controls="${nav.id}" aria-label="Open navigation">
      <span class="nav-hamburger-icon"></span>
    </button>`;
  hamburger.addEventListener('click', () => toggleMenu(nav, navSections));
  nav.prepend(hamburger);
  nav.setAttribute('aria-expanded', 'false');
  // prevent mobile nav behavior on window resize
  toggleMenu(nav, navSections, isDesktop.matches);
  isDesktop.addEventListener('change', () => toggleMenu(nav, navSections, isDesktop.matches));

  const navWrapper = document.createElement('div');
  navWrapper.className = 'nav-wrapper';
  navWrapper.append(nav);
  block.append(navWrapper);
}
