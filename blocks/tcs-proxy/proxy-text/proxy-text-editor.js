import {
  TOOLBAR, hrefWithCodes, mergeCodes, styleOfLink, toolbarEntryOfKey, toolbarPosition,
} from './proxy-text-config.js';

/*
 * Proxy Text on-page toolbar, in Universal Editor only (loaded by
 * proxy-text.js). When an author selects text in a Proxy Text while editing it
 * on the page, a toolbar appears next to it: Colour, Text style and Paragraph
 * alignment. Published rich text keeps links but no classes or inline styles,
 * so each choice is saved as a style link (styleOfLink):
 * - text without a link: linked to its codes (#display-3+grey-600), which the
 *   page turns back into plain styled text;
 * - a real link: its address gets the tcs-style parameter, so the text can be
 *   a link and styled at the same time;
 * - an alignment: on a link of the paragraph, or the whole paragraph linked
 *   to it (#center) when it has none.
 * Edits go through the browser's editing commands, as typing does, so the
 * editor saves them. The toolbar sits outside the content, so it's never saved.
 * Keyboard: Alt+Shift+1..4 / 0 colour (and remove the colour) of the selected
 * text; Alt+F10 moves to the toolbar (arrow keys, Home, End), Escape returns
 * to the text with the selection kept.
 */

// TODO localisation: no placeholders sheet yet, so these labels are English
const LABELS = {
  toolbar: 'Style of the selected text',
  applied: (label) => `${label} applied.`,
  notEditing: 'Double-click the text to edit it, then select the text again.',
};

const CONTENT = '.proxy-text .proxy-text-content';
const PARAGRAPHS = 'p, h1, h2, h3, h4, h5, h6, li, blockquote';
// containers whose own text nodes are only the whitespace between paragraphs
const CONTAINERS = ['DIV', 'UL', 'OL'];

let toolbar;
let status;
let saved = null; // { range, content } of the last selection in a Proxy Text
let appliedAt = 0; // when the toolbar last changed the text (its own selection changes)

const elementOf = (node) => (node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement);

/** the Proxy Text rich text a range is in, if any */
function contentOf(range) {
  return elementOf(range.commonAncestorContainer)?.closest(CONTENT) || null;
}

/** the element the author is editing in place, if the range is in one */
function editableOf(range, content) {
  const element = elementOf(range.commonAncestorContainer);
  if (!element?.isContentEditable) return null;
  return element.closest('[contenteditable]:not([contenteditable="false"])') || content;
}

/** the link's style: codes, its address without style ("" = style-only link) */
function linkStyle(link) {
  const href = link.getAttribute('href');
  return styleOfLink(href, window.location.href) || { codes: {}, href };
}

function select(range) {
  const selection = window.getSelection();
  selection.removeAllRanges();
  selection.addRange(range);
}

/** runs an editing command on a range, as the author's typing would */
function exec(range, command, value) {
  select(range);
  document.execCommand(command, false, value);
}

/**
 * Changes a link's address. A real link keeps its other attributes (title,
 * target), which relinking would drop, so its href is set and the editor is
 * told about the change with an input event.
 */
function setHref(link, href, editable) {
  if (link.getAttribute('href') === href) return;
  link.setAttribute('href', href);
  editable.dispatchEvent(new InputEvent('input', { bubbles: true }));
}

/** a style-only link's new style: relinked, or unlinked when none is left */
function restyleStyleLink(link, codes, editable) {
  const href = hrefWithCodes('', codes);
  if (href) {
    setHref(link, href, editable);
    return;
  }
  const range = document.createRange();
  range.selectNodeContents(link);
  exec(range, 'unlink');
}

/**
 * Publishing drops the text of a link that is only whitespace, so style-only
 * links left with nothing but spaces (after a part of them was restyled) lose
 * their style and keep their spaces.
 */
function unlinkBlankStyleLinks(content) {
  [...content.querySelectorAll('a[href]')]
    .filter((link) => !link.textContent.trim() && !link.querySelector('img') && !linkStyle(link).href)
    .forEach((link) => {
      const range = document.createRange();
      range.selectNodeContents(link);
      exec(range, 'unlink');
    });
}

/** character offset of a boundary within the content (text is never changed) */
function offsetOf(content, node, offset) {
  const range = document.createRange();
  range.selectNodeContents(content);
  range.setEnd(node, offset);
  return range.toString().length;
}

/** the boundary at a character offset within the content */
function boundaryAt(content, target) {
  const walker = document.createTreeWalker(content, NodeFilter.SHOW_TEXT);
  let passed = 0;
  let last = null;
  while (walker.nextNode()) {
    last = walker.currentNode;
    if (passed + last.length >= target) return [last, target - passed];
    passed += last.length;
  }
  return last ? [last, last.length] : [content, content.childNodes.length];
}

/**
 * The selected text, in runs that belong to the same link (or to no link),
 * in the same paragraph, in document order: { range, link, paragraph }.
 */
function runsOf(range, content) {
  const walker = document.createTreeWalker(content, NodeFilter.SHOW_TEXT);
  const runs = [];
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const start = node === range.startContainer ? range.startOffset : 0;
    const end = node === range.endContainer ? range.endOffset : node.length;
    const inside = range.intersectsNode(node) && start < end
      && !CONTAINERS.includes(node.parentElement.tagName);
    if (inside) {
      const found = node.parentElement.closest('a[href]');
      const link = found && content.contains(found) ? found : null;
      const paragraph = node.parentElement.closest(PARAGRAPHS);
      const last = runs[runs.length - 1];
      const same = last && last.link === link && last.paragraph === paragraph;
      if (same && (link || !last.closed)) {
        last.range.setEnd(node, end);
      } else {
        const run = document.createRange();
        run.setStart(node, start);
        run.setEnd(node, end);
        runs.push({ range: run, link, paragraph });
      }
    } else if (runs.length && range.intersectsNode(node)) {
      runs[runs.length - 1].closed = true;
    }
  }
  return runs;
}

/** the paragraphs (p, headings, list items, quotes) the selection is in */
function paragraphsOf(range, content) {
  const paragraphs = [];
  runsOf(range, content).forEach(({ paragraph }) => {
    if (paragraph && content.contains(paragraph) && !paragraphs.includes(paragraph)) {
      paragraphs.push(paragraph);
    }
  });
  return paragraphs;
}

/** the links whose closest paragraph is this one */
function linksOf(paragraph) {
  return [...paragraph.querySelectorAll('a[href]')]
    .filter((link) => link.closest(PARAGRAPHS) === paragraph);
}

/** colour or text style for the selected text */
function applyToText(kind, value, range, content, editable) {
  const changes = { [kind]: value };
  const realLinks = [];
  // from the end, so earlier runs keep their offsets
  runsOf(range, content).reverse().forEach(({ range: run, link }) => {
    const style = link ? linkStyle(link) : null;
    if (style?.href) {
      if (!realLinks.includes(link)) realLinks.push(link);
      return;
    }
    // a new link replaces the selected part of a style-only link (the rest
    // keeps its style); unlinking keeps the text, without a style
    const href = hrefWithCodes('', mergeCodes(style?.codes, changes));
    if (href) exec(run, 'createLink', href);
    else if (link) exec(run, 'unlink');
  });
  // a real link is styled as a whole and keeps its address
  realLinks.forEach((link) => {
    const { codes, href } = linkStyle(link);
    setHref(link, hrefWithCodes(href, mergeCodes(codes, changes)), editable);
  });
}

/** alignment for the paragraphs of the selection */
function applyToParagraphs(value, range, content, editable) {
  paragraphsOf(range, content).reverse().forEach((paragraph) => {
    linksOf(paragraph).forEach((link) => {
      const { codes, href } = linkStyle(link);
      if (!codes.align) return;
      const rest = mergeCodes(codes, { align: '' });
      if (href) setHref(link, hrefWithCodes(href, rest), editable);
      else restyleStyleLink(link, rest, editable);
    });
    if (!value) return;
    const [carrier] = linksOf(paragraph);
    if (carrier) {
      const { codes, href } = linkStyle(carrier);
      const next = mergeCodes(codes, { align: value });
      if (href) setHref(carrier, hrefWithCodes(href, next), editable);
      else restyleStyleLink(carrier, next, editable);
      return;
    }
    const whole = document.createRange();
    whole.selectNodeContents(paragraph);
    exec(whole, 'createLink', hrefWithCodes('', { align: value }));
  });
}

/** the value of each kind shared by all the selected text, for aria-pressed */
function currentOf(range, content) {
  const values = { color: new Set(), style: new Set(), align: new Set() };
  runsOf(range, content).forEach(({ link }) => {
    const { codes } = link ? linkStyle(link) : { codes: {} };
    values.color.add(codes.color || '');
    values.style.add(codes.style || '');
  });
  paragraphsOf(range, content).forEach((paragraph) => {
    const carrier = linksOf(paragraph).find((link) => linkStyle(link).codes.align);
    values.align.add(carrier ? linkStyle(carrier).codes.align : '');
  });
  return Object.fromEntries(Object.entries(values)
    .map(([kind, set]) => [kind, set.size === 1 ? [...set][0] : undefined]));
}

function say(message) {
  // cleared first, so the same message is announced again
  status.textContent = '';
  requestAnimationFrame(() => { status.textContent = message; });
}

function hide() {
  if (toolbar) toolbar.hidden = true;
}

function place() {
  if (!saved || toolbar.hidden) return;
  const rect = saved.range.getBoundingClientRect();
  if (!rect.width && !rect.height) {
    hide();
    return;
  }
  const { top, left } = toolbarPosition(
    rect,
    { width: toolbar.offsetWidth, height: toolbar.offsetHeight },
    { width: window.innerWidth, height: window.innerHeight },
  );
  toolbar.style.insetBlockStart = `${top}px`;
  toolbar.style.insetInlineStart = `${left}px`;
}

/** marks the buttons of the selection's current values */
function showCurrent() {
  if (!saved) return;
  const current = currentOf(saved.range, saved.content);
  toolbar.querySelectorAll('button').forEach((button) => {
    const value = current[button.dataset.kind];
    button.setAttribute('aria-pressed', String(value !== undefined && value !== '' && value === button.dataset.value));
  });
}

/** applies a toolbar entry to the saved selection */
function apply({ kind, value, label }) {
  if (!saved) return;
  const { range, content } = saved;
  const editable = editableOf(range, content);
  if (!editable) {
    say(LABELS.notEditing);
    return;
  }
  const start = offsetOf(content, range.startContainer, range.startOffset);
  const end = offsetOf(content, range.endContainer, range.endOffset);
  editable.focus({ preventScroll: true });
  if (kind === 'align') applyToParagraphs(value, range, content, editable);
  else applyToText(kind, value, range, content, editable);
  unlinkBlankStyleLinks(content);

  // the same text stays selected, so another style can follow
  const restored = document.createRange();
  restored.setStart(...boundaryAt(content, start));
  restored.setEnd(...boundaryAt(content, end));
  select(restored);
  saved = { range: restored.cloneRange(), content };
  appliedAt = performance.now();
  say(LABELS.applied(label));
  showCurrent();
  place();
}

function onSelectionChange() {
  const selection = window.getSelection();
  if (!selection.rangeCount || selection.isCollapsed) {
    // a click on the toolbar keeps the selection (mousedown is cancelled)
    if (!toolbar.contains(document.activeElement)) hide();
    return;
  }
  const range = selection.getRangeAt(0);
  const content = contentOf(range);
  if (!content) {
    if (!toolbar.contains(document.activeElement)) hide();
    return;
  }
  saved = { range: range.cloneRange(), content };
  // a new selection by the author: the last message no longer applies
  if (performance.now() - appliedAt > 300) status.textContent = '';
  toolbar.hidden = false;
  showCurrent();
  place();
}

/** back to the text, with the saved selection */
function returnToText() {
  if (!saved) return;
  const editable = editableOf(saved.range, saved.content);
  editable?.focus({ preventScroll: true });
  select(saved.range);
}

function onKeyDown(event) {
  const selection = window.getSelection();
  const inText = selection.rangeCount && !selection.isCollapsed
    && contentOf(selection.getRangeAt(0));
  if (event.key === 'F10' && event.altKey && inText && !toolbar.hidden) {
    event.preventDefault();
    const buttons = [...toolbar.querySelectorAll('button')];
    (buttons.find((button) => button.tabIndex === 0) || buttons[0]).focus();
    return;
  }
  if (event.key === 'Escape' && !toolbar.contains(document.activeElement)) {
    hide();
    return;
  }
  const entry = toolbarEntryOfKey(event);
  if (!entry || !inText) return;
  event.preventDefault();
  const range = selection.getRangeAt(0);
  saved = { range: range.cloneRange(), content: contentOf(range) };
  apply(entry);
}

/** arrow keys, Home and End move between the buttons; Escape returns to the text */
function onToolbarKeyDown(event) {
  const buttons = [...toolbar.querySelectorAll('button')];
  const index = buttons.indexOf(document.activeElement);
  const moves = {
    ArrowRight: index + 1,
    ArrowDown: index + 1,
    ArrowLeft: index - 1,
    ArrowUp: index - 1,
    Home: 0,
    End: buttons.length - 1,
  };
  if (event.key === 'Escape') {
    event.preventDefault();
    event.stopPropagation();
    returnToText();
    return;
  }
  if (!(event.key in moves) || index < 0) return;
  event.preventDefault();
  const next = buttons[(moves[event.key] + buttons.length) % buttons.length];
  buttons.forEach((button) => { button.tabIndex = button === next ? 0 : -1; });
  next.focus();
}

function build() {
  toolbar = document.createElement('div');
  toolbar.className = 'proxy-text-toolbar';
  toolbar.setAttribute('role', 'toolbar');
  toolbar.setAttribute('aria-label', LABELS.toolbar);
  toolbar.hidden = true;
  TOOLBAR.forEach((group) => {
    const element = document.createElement('div');
    element.className = `proxy-text-toolbar-group proxy-text-toolbar-${group.kind}`;
    element.setAttribute('role', 'group');
    element.setAttribute('aria-label', group.label);
    group.entries.forEach((item) => {
      const entry = { kind: group.kind, value: item.value, label: item.label };
      const button = document.createElement('button');
      button.type = 'button';
      button.tabIndex = -1;
      button.dataset.kind = group.kind;
      button.dataset.value = item.value;
      button.className = group.kind === 'color'
        ? `proxy-text-toolbar-swatch proxy-text-toolbar-swatch-${item.value || 'remove'}`
        : 'proxy-text-toolbar-button';
      if (item.short) button.textContent = item.short;
      button.setAttribute('aria-label', item.label);
      if (item.key) button.setAttribute('aria-keyshortcuts', `Alt+Shift+${item.key}`);
      button.title = item.key ? `${item.label} (Alt+Shift+${item.key})` : item.label;
      button.addEventListener('click', () => apply(entry));
      element.append(button);
    });
    toolbar.append(element);
  });
  toolbar.querySelector('button').tabIndex = 0;
  status = document.createElement('p');
  status.className = 'proxy-text-toolbar-status';
  status.setAttribute('role', 'status');
  toolbar.append(status);
  // keep the author's selection and editing focus when the toolbar is clicked
  toolbar.addEventListener('mousedown', (event) => event.preventDefault());
  toolbar.addEventListener('keydown', onToolbarKeyDown);
  document.body.append(toolbar);
}

/**
 * Adds the on-page toolbar for selected text (once per page).
 */
export default function installToolbar() {
  if (toolbar) return;
  build();
  document.addEventListener('selectionchange', onSelectionChange);
  document.addEventListener('keydown', onKeyDown, true);
  window.addEventListener('scroll', () => requestAnimationFrame(place), { passive: true, capture: true });
  window.addEventListener('resize', () => requestAnimationFrame(place), { passive: true });
}
