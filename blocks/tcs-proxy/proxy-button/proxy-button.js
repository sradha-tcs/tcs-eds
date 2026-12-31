import { isEditor } from '../../../scripts/scripts.js';
import {
  iconOf, isUnderlined, linkClasses, normalizeConfig, normalizeHref, opensInModal, settingOf,
} from './proxy-button-config.js';

/*
 * Proxy Button: one link shown as a button (Figma Button 1:621, with its trailing
 * arrow), an icon-only button, or a text link (Figma Link Button 1:791, with its
 * chevron). A key-value block, not Adobe's default content button: that one can
 * only carry the link, text, title and bold / italic.
 *
 * Content contract (key-value rows): link (an <a>, or plain text when AEM can't
 * resolve it, e.g. www.google.com), linkLabel and linkTooltip (Text and Title,
 * rows of their own; older buttons have linkText / linkTitle collapsed into
 * the <a>), linkTarget (default / newWindow / modal),
 * linkView, linkStyle, linkIcon, linkAlignment, textDecoration. Runs once per
 * element (data-proxy-button-ready). The authored <a> is kept, so its href stays
 * in the delivered HTML.
 */

// TODO localisation: no placeholders sheet yet, so these labels are English
const LABELS = {
  newWindow: ' (opens in a new window)',
  icons: {
    'arrow-right': 'Next',
    'chevron-right': 'Next',
    'chevron-down': 'Show more',
    search: 'Search',
  },
  empty: 'Proxy Button: add a Link and a Text.',
};

const SAFE_PROTOCOLS = ['http:', 'https:', 'mailto:', 'tel:'];

/** the authored values by setting name, and the authored link element */
function readRows(block) {
  const values = {};
  let anchor = null;
  [...block.children].forEach((row) => {
    const [keyCell, valueCell] = row.children;
    const name = keyCell && valueCell ? settingOf(keyCell.textContent) : undefined;
    if (!name) return;
    if (name === 'link') {
      anchor = valueCell.querySelector('a[href]');
      values.link = anchor ? anchor.getAttribute('href') : valueCell.textContent.trim();
    } else {
      values[name] = valueCell.textContent.trim();
    }
  });
  return { values, anchor };
}

/** only web, mail and phone addresses (and relative paths) become links */
function isSafe(href) {
  try {
    return SAFE_PROTOCOLS.includes(new URL(href, window.location.href).protocol);
  } catch {
    return false;
  }
}

function hiddenText(text) {
  const span = document.createElement('span');
  span.className = 'visually-hidden';
  span.textContent = text;
  return span;
}

/** Button Type Modal: the page opens in the site's modal */
function openInModal(link) {
  link.setAttribute('aria-haspopup', 'dialog');
  link.addEventListener('click', async (event) => {
    if (event.defaultPrevented || event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const { openModal } = await import('../../tcs-content/modal/modal.js');
    openModal(link.href, { opener: link });
  });
}

/**
 * loads and decorates the block
 * @param {Element} block The Proxy Button block
 */
export default function decorate(block) {
  if (block.dataset.proxyButtonReady === 'true') return;
  block.dataset.proxyButtonReady = 'true';

  const { values, anchor } = readRows(block);
  const { config, warnings } = normalizeConfig(values);
  // eslint-disable-next-line no-console
  warnings.forEach((warning) => console.warn(`Proxy Button: ${warning}`));

  const href = normalizeHref(values.link);
  // the anchor's own text is its address when AEM had no Text to put in it
  const anchorText = anchor && anchor.textContent.trim() !== anchor.getAttribute('href')
    ? anchor.textContent : '';
  const text = (values.linkText || anchorText || '').trim();
  if (!href || !isSafe(href)) {
    block.replaceChildren();
    if (isEditor()) {
      const note = document.createElement('p');
      note.className = 'proxy-button-empty';
      note.textContent = LABELS.empty;
      block.append(note);
    }
    return;
  }

  // the authored link keeps its attributes (and editor instrumentation)
  const link = anchor || document.createElement('a');
  // decorateButtons() copies a link's text into its title: that one isn't authored
  const anchorTitle = anchor && anchor.title.trim() !== anchor.textContent.trim() ? anchor.title : '';
  link.setAttribute('href', href);
  link.className = linkClasses(config).join(' ');
  const title = (values.linkTitle || anchorTitle || '').trim();
  // a tooltip that repeats the text adds nothing for anyone
  if (title && title !== text) link.title = title;
  else link.removeAttribute('title');

  const icon = document.createElement('span');
  icon.className = `proxy-button-icon proxy-button-icon-${iconOf(config)}`;
  icon.setAttribute('aria-hidden', 'true');

  if (config.linkView === 'icon') {
    const name = text || title || LABELS.icons[config.linkIcon];
    link.replaceChildren(hiddenText(name), icon);
  } else {
    const label = document.createElement('span');
    label.className = 'proxy-button-label';
    label.textContent = text || href;
    link.replaceChildren(label, icon);
  }

  if (config.linkTarget === 'newWindow') {
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.append(hiddenText(LABELS.newWindow));
  } else {
    link.removeAttribute('target');
    if (config.linkTarget === 'modal') {
      if (opensInModal(link.href, window.location.origin)) openInModal(link);
      // eslint-disable-next-line no-console
      else console.warn('Proxy Button: Modal needs a page of this site; the link opens normally.');
    }
  }

  block.classList.add(`proxy-button-align-${config.linkAlignment}`);
  if (isUnderlined(config)) block.classList.add('proxy-button-underline');

  const wrapper = document.createElement('p');
  wrapper.className = 'button-wrapper';
  wrapper.append(link);
  block.replaceChildren(wrapper);
}
