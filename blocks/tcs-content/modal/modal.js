import {
  buildBlock, decorateBlock, loadCSS, toClassName,
} from '../../../scripts/aem.js';
import {
  getBlockPath, isEditor, loadBlock, moveInstrumentation,
} from '../../../scripts/scripts.js';
import { loadFragment } from '../../tcs-containers/fragment/fragment.js';

/*
 * Modal: shows a fragment page in a native <dialog>.
 * Based on the Adobe Block Collection Modal, adapted for TCS.
 * - Authored Modal block: its link (to a fragment page) becomes a button that
 *   opens the page's content full screen. A <button>, not a link, so it also
 *   opens the dialog in the Universal Editor preview (the editor follows links).
 * - Links to a /modal/ path open as a modal too (scripts/scripts.js, loadLazy).
 * - Other blocks can use createModal() and openModal().
 *
 * Accessibility: showModal() makes the rest of the page inert and moves focus
 * into the dialog; Esc and the Close button close it; a click on the backdrop
 * closes it; focus returns to the element that opened it. The dialog is named
 * by its first heading, else "Dialog".
 *
 * Content contract: one cell with the link (fields link, linkText).
 * Runs once per element (loadBlock); a second call leaves the button unchanged.
 */

let titleCount = 0;

/**
 * Keeps the dialog in the visible part of the page. In a frame taller than what
 * shows (the page in Universal Editor) the viewport isn't what the visitor sees:
 * the visible part is where the page intersects the screen. The dialog is hidden
 * until measured, and wheel scrolling outside it or past its content doesn't
 * scroll the frame's container. At the top level CSS uses the viewport.
 * @param {HTMLDialogElement} dialog
 * @returns {() => void} stops tracking
 */
function trackVisibleArea(dialog) {
  if (window.self === window.top || !('IntersectionObserver' in window)) return () => {};
  dialog.dataset.measuring = '';
  const observer = new IntersectionObserver(([entry]) => {
    const { top, height } = entry.intersectionRect;
    if (height >= 1) {
      dialog.style.setProperty('--modal-top', `${Math.round(top)}px`);
      dialog.style.setProperty('--modal-height', `${Math.round(height)}px`);
    }
    delete dialog.dataset.measuring;
  }, { threshold: Array.from({ length: 101 }, (_, i) => i / 100) });
  observer.observe(document.documentElement);

  const onWheel = (e) => {
    const {
      left, right, top, bottom,
    } = dialog.getBoundingClientRect();
    const outside = e.clientX < left || e.clientX > right || e.clientY < top || e.clientY > bottom;
    const atTop = e.deltaY < 0 && dialog.scrollTop <= 0;
    const atEnd = e.deltaY > 0 && dialog.scrollTop + dialog.clientHeight >= dialog.scrollHeight - 1;
    if (outside || atTop || atEnd) e.preventDefault();
  };
  document.addEventListener('wheel', onWheel, { passive: false });
  return () => {
    observer.disconnect();
    document.removeEventListener('wheel', onWheel);
  };
}

/**
 * A modal dialog with the content nodes.
 * @param {Node[]} contentNodes
 * @param {{ fullScreen?: boolean }} [options] fullScreen: the dialog covers the screen
 * @returns {Promise<{ block: Element, dialog: HTMLDialogElement, showModal: Function }>}
 */
export async function createModal(contentNodes, { fullScreen = false } = {}) {
  await loadCSS(`${window.hlx.codeBasePath}/blocks/${getBlockPath('modal')}/modal.css`);
  const dialog = document.createElement('dialog');
  const content = document.createElement('div');
  content.className = 'modal-content';
  content.append(...contentNodes);
  dialog.append(content);

  // the dialog's name: its first heading, else a generic one
  const heading = content.querySelector('h1, h2, h3, h4, h5, h6');
  if (heading) {
    titleCount += 1;
    heading.id = heading.id || `modal-title-${titleCount}`;
    dialog.setAttribute('aria-labelledby', heading.id);
  } else {
    dialog.setAttribute('aria-label', 'Dialog');
  }

  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'button tertiary modal-close';
  close.setAttribute('aria-label', 'Close');
  close.addEventListener('click', () => dialog.close());
  dialog.prepend(close);

  const block = buildBlock('modal', '');
  if (fullScreen) block.classList.add('full-screen');
  document.querySelector('main').append(block);
  decorateBlock(block);
  await loadBlock(block);

  // a click on the backdrop (the dialog itself, outside its box) closes it;
  // keyboard clicks inside have no position
  dialog.addEventListener('click', (e) => {
    if (e.target !== dialog) return;
    const {
      left, right, top, bottom,
    } = dialog.getBoundingClientRect();
    const { clientX, clientY } = e;
    if (clientX < left || clientX > right || clientY < top || clientY > bottom) dialog.close();
  });

  let opener = null;
  let stopTracking = () => {};
  dialog.addEventListener('close', () => {
    stopTracking();
    document.body.classList.remove('modal-open');
    block.remove();
    opener?.focus();
  });

  block.replaceChildren(dialog);

  return {
    block,
    dialog,
    showModal: (from) => {
      // the element that opened it (Safari doesn't focus a clicked button)
      opener = from || document.activeElement;
      stopTracking = trackVisibleArea(dialog);
      dialog.showModal();
      // start at the top of the content
      setTimeout(() => { dialog.scrollTop = 0; }, 0);
      document.body.classList.add('modal-open');
    },
  };
}

// the fragments being opened: a double click opens one dialog
const opening = new Set();

/**
 * Opens a fragment page in a full-screen modal.
 * @param {string} fragmentUrl The page path or URL (same site)
 * @param {{ opener?: Element }} [options] opener: focus returns to it on close
 */
export async function openModal(fragmentUrl, { opener } = {}) {
  const path = new URL(fragmentUrl, window.location.href).pathname;
  if (opening.has(path)) return;
  opening.add(path);
  try {
    const fragment = await loadFragment(path);
    if (!fragment) return;
    const { block, showModal } = await createModal([...fragment.childNodes], { fullScreen: true });
    block.dataset.modalPath = toClassName(path);
    showModal(opener);
  } finally {
    opening.delete(path);
  }
}

/**
 * Authored Modal block: its link becomes a button opening the page in the modal.
 * @param {Element} block The block element
 */
export default function decorate(block) {
  if (block.querySelector(':scope dialog, :scope .modal-open-button')) return;
  const link = block.querySelector('a[href]');
  if (!link) {
    block.replaceChildren();
    if (isEditor()) {
      const hint = document.createElement('p');
      hint.className = 'modal-empty';
      hint.textContent = 'Modal: choose the page it opens, and its button text.';
      block.append(hint);
    }
    return;
  }
  const href = link.getAttribute('href');
  const text = link.textContent.trim();
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'button primary modal-open-button';
  // a link without its own text shows its URL: use a generic label instead
  button.textContent = text && text !== href && text !== link.href ? text : 'Open';
  button.setAttribute('aria-haspopup', 'dialog');
  moveInstrumentation(link, button);
  button.addEventListener('click', () => openModal(href, { opener: button }));
  const wrapper = document.createElement('p');
  wrapper.className = 'button-wrapper';
  wrapper.append(button);
  block.replaceChildren(wrapper);
}
