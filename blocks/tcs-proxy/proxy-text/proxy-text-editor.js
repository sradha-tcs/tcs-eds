import {
  PALETTE, colorOfLink, paletteOfKey, palettePosition,
} from './proxy-text-config.js';

/*
 * Proxy Text colour palette, in Universal Editor only (loaded by proxy-text.js).
 * When an author selects words in a Proxy Text while editing it on the page, a
 * small palette appears next to them: Black, Grey 600, White, Grey 200 and
 * Remove colour (also Alt+Shift+1..4 and Alt+Shift+0). A colour is saved as a
 * colour link (<a href="#grey-600">), the one way to keep a colour in
 * published rich text; proxy-text.js turns it into coloured words on the page.
 * The palette sits outside the content, so it's never saved.
 */

// TODO localisation: no placeholders sheet yet, so these labels are English
const LABELS = {
  group: 'Colour of the selected words',
  applied: (label) => `${label} applied to the selected words.`,
  removed: 'Colour removed from the selected words.',
  nothingToRemove: 'The selected words have no colour.',
  notEditing: 'Double-click the text to edit it, then select the words again.',
  onLink: 'The selection includes a link: select words without a link to colour them.',
};

const CONTENT = '.proxy-text .proxy-text-content';

let palette;
let status;
let saved = null; // { range, content } of the last selection in a Proxy Text
let appliedAt = 0; // when the palette last changed the text (its own selection changes)

/** the Proxy Text rich text a range is in, if any */
function contentOf(range) {
  const node = range.commonAncestorContainer;
  const element = node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;
  return element?.closest(CONTENT) || null;
}

/** the element the author is editing in place, if the range is in one */
function editableOf(range, content) {
  const node = range.commonAncestorContainer;
  const element = node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;
  if (!element?.isContentEditable) return null;
  return element.closest('[contenteditable]:not([contenteditable="false"])') || content;
}

function say(message) {
  // cleared first, so the same message is announced again
  status.textContent = '';
  requestAnimationFrame(() => { status.textContent = message; });
}

function hide() {
  if (palette) palette.hidden = true;
}

function place() {
  if (!saved || palette.hidden) return;
  const rect = saved.range.getBoundingClientRect();
  if (!rect.width && !rect.height) {
    hide();
    return;
  }
  const { top, left } = palettePosition(
    rect,
    { width: palette.offsetWidth, height: palette.offsetHeight },
    { width: window.innerWidth, height: window.innerHeight },
  );
  palette.style.insetBlockStart = `${top}px`;
  palette.style.insetInlineStart = `${left}px`;
}

/** applies a palette entry to the saved selection */
function apply({ color, label }) {
  if (!saved) return;
  const { range, content } = saved;
  const editable = editableOf(range, content);
  if (!editable) {
    say(LABELS.notEditing);
    return;
  }
  const links = [...content.querySelectorAll('a[href]')].filter((link) => range.intersectsNode(link));
  const colorLinks = links.filter((link) => colorOfLink(link.getAttribute('href'), window.location.href));
  if (colorLinks.length !== links.length) {
    say(LABELS.onLink);
    return;
  }
  if (!color && !colorLinks.length) {
    say(LABELS.nothingToRemove);
    return;
  }

  editable.focus({ preventScroll: true });
  const selection = window.getSelection();
  selection.removeAllRanges();
  selection.addRange(range);
  // execCommand edits the content the way typing does, so the editor saves it
  // (it fires the same input events); a newer colour replaces an older one
  if (colorLinks.length) document.execCommand('unlink');
  if (color) document.execCommand('createLink', false, `#${color}`);
  if (selection.rangeCount) saved = { range: selection.getRangeAt(0).cloneRange(), content };
  appliedAt = performance.now();
  say(color ? LABELS.applied(label) : LABELS.removed);
  place();
}

function onSelectionChange() {
  const selection = window.getSelection();
  if (!selection.rangeCount || selection.isCollapsed) {
    // a click on the palette keeps the selection (mousedown is cancelled)
    if (!palette.contains(document.activeElement)) hide();
    return;
  }
  const range = selection.getRangeAt(0);
  const content = contentOf(range);
  if (!content) {
    hide();
    return;
  }
  saved = { range: range.cloneRange(), content };
  // a new selection by the author: the last message no longer applies
  if (performance.now() - appliedAt > 300) status.textContent = '';
  palette.hidden = false;
  place();
}

function onKeyDown(event) {
  if (event.key === 'Escape') {
    hide();
    return;
  }
  const entry = paletteOfKey(event);
  if (!entry) return;
  const selection = window.getSelection();
  if (!selection.rangeCount || selection.isCollapsed || !contentOf(selection.getRangeAt(0))) return;
  event.preventDefault();
  const range = selection.getRangeAt(0);
  saved = { range: range.cloneRange(), content: contentOf(range) };
  apply(entry);
}

function build() {
  palette = document.createElement('div');
  palette.className = 'proxy-text-palette';
  palette.hidden = true;
  const group = document.createElement('div');
  group.className = 'proxy-text-palette-colors';
  group.setAttribute('role', 'group');
  group.setAttribute('aria-label', LABELS.group);
  PALETTE.forEach((entry) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `proxy-text-palette-swatch proxy-text-palette-${entry.color || 'remove'}`;
    button.setAttribute('aria-label', entry.label);
    button.setAttribute('aria-keyshortcuts', `Alt+Shift+${entry.key}`);
    button.title = `${entry.label} (Alt+Shift+${entry.key})`;
    button.addEventListener('click', () => apply(entry));
    group.append(button);
  });
  status = document.createElement('p');
  status.className = 'proxy-text-palette-status';
  status.setAttribute('role', 'status');
  palette.append(group, status);
  // keep the author's selection and editing focus when the palette is clicked
  palette.addEventListener('mousedown', (event) => event.preventDefault());
  document.body.append(palette);
}

/**
 * Adds the colour palette for selected words (once per page).
 */
export default function installPalette() {
  if (palette) return;
  build();
  document.addEventListener('selectionchange', onSelectionChange);
  document.addEventListener('keydown', onKeyDown, true);
  window.addEventListener('scroll', () => requestAnimationFrame(place), { passive: true, capture: true });
  window.addEventListener('resize', () => requestAnimationFrame(place), { passive: true });
}
