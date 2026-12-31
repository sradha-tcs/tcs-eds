import { getMetadata } from '../../../scripts/aem.js';
import { COLOR_SCHEMES, getColorScheme, toggleColorScheme } from '../../../scripts/color-scheme.js';
import { loadFragment } from '../../tcs-containers/fragment/fragment.js';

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
 * Dark Mode switch for the site header. It starts from the page's scheme (the
 * "Dark Mode" page property, applied in loadEager) and switches the whole page
 * for this page view; the choice is not stored (scripts/color-scheme.js).
 * A switch, not a toggle button, so the visible label stays "Dark mode" and
 * the state is announced once, as on or off.
 * @returns {HTMLButtonElement} The switch
 */
function createColorSchemeSwitch() {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'nav-color-scheme';
  button.setAttribute('role', 'switch');
  const label = document.createElement('span');
  // TODO: localise when the nav fragment provides an authored label
  label.textContent = 'Dark mode';
  button.append(label);

  const showState = () => {
    button.setAttribute('aria-checked', String(getColorScheme() === COLOR_SCHEMES.DARK));
  };
  button.addEventListener('click', () => {
    toggleColorScheme();
    showState();
  });
  showState();
  return button;
}

/**
 * loads and decorates the header, mainly the nav
 * @param {Element} block The header block element
 */
export default async function decorate(block) {
  // A Header in a fragment (for example on the navigation page itself) would load the nav
  // fragment inside itself again and again. Fragments are decorated before they are
  // attached to the page, so a detached Header renders nothing.
  if (!block.isConnected) return;
  const inSection = !block.closest('header');

  // load nav as fragment
  const navMeta = getMetadata('nav');
  const navPath = navMeta ? new URL(navMeta, window.location).pathname : '/references/header-references/nav';
  const fragment = await loadFragment(navPath);
  if (!fragment) return;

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

  // Dark Mode switch: site header only (one per page), in the tools area
  if (!inSection) {
    let navTools = nav.querySelector('.nav-tools');
    if (!navTools) {
      navTools = document.createElement('div');
      navTools.className = 'nav-tools';
      nav.append(navTools);
    }
    navTools.append(createColorSchemeSwitch());
  }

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
