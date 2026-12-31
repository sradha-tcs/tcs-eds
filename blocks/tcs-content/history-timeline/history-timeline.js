import { isEditor, moveInstrumentation } from '../../../scripts/scripts.js';

/*
 * History Timeline (Figma "History timeline", 7813:13383 Light, 8843:12763 Dark):
 * a "start ——— end" header line, then one horizontal row of outlined milestone
 * cards (year, title, description, image) that scrolls sideways, bottom-aligned
 * and in a repeating pattern of sizes (history-timeline.css), ending with
 * "The story continues". Previous / Next buttons scroll the row; the row is
 * also a focusable, labelled region, so keyboard and touch scrolling work.
 *
 * Content contract: key-value rows for the settings (startingYearLabel,
 * endingYearLabel, closingMessage, hideClosing), then one four-cell row per
 * Milestone item: year | title (heading, level from titleType) | description |
 * image. Runs once per element (data-history-timeline-ready).
 */

// TODO localisation: no placeholders sheet yet, so these labels are English
const LABELS = {
  closing: 'The story continues',
  previous: 'Previous milestones',
  next: 'Next milestones',
  region: (start, end) => `Timeline, ${start} to ${end}`,
  empty: 'History Timeline: add Milestone items.',
};

const SETTINGS = new Set([
  'startingyearlabel',
  'endingyearlabel',
  'closingmessage',
  'continuoustext',
  'hideclosing',
]);

let timelineCount = 0;

/** settings (key-value rows) and milestone rows (four cells) */
function readContent(block) {
  const settings = {};
  const milestones = [];
  [...block.children].forEach((row) => {
    const cells = [...row.children];
    if (cells.length === 2) {
      const key = cells[0].textContent.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
      if (SETTINGS.has(key)) settings[key] = cells[1].textContent.trim();
    } else if (cells.length === 4) {
      milestones.push(row);
    }
  });
  return { settings, milestones };
}

/** one milestone card: the authored cells, moved, in reading order */
function decorateMilestone(row) {
  const [year, title, description, image] = [...row.children];
  const item = document.createElement('li');
  item.className = 'history-timeline-milestone';
  moveInstrumentation(row, item);

  const text = document.createElement('div');
  text.className = 'history-timeline-text';
  year.classList.add('history-timeline-year');
  text.append(year);

  if (title.textContent.trim()) {
    let heading = title.querySelector('h2, h3, h4, h5, h6');
    if (!heading) {
      // plain text or a single paragraph: its text becomes the heading
      const only = title.children.length === 1 ? title.firstElementChild : null;
      const source = only?.tagName === 'P' ? only : title;
      heading = document.createElement('h3');
      heading.append(...source.childNodes);
      title.replaceChildren(heading);
    }
    heading.classList.add('history-timeline-title');
  }
  title.classList.add('history-timeline-heading');
  description.classList.add('history-timeline-description');
  const content = document.createElement('div');
  content.className = 'history-timeline-content';
  content.append(title, description);
  text.append(content);
  item.append(text);

  if (image.querySelector('picture, img')) {
    image.classList.add('history-timeline-figure');
    item.append(image);
  }
  return item;
}

/** a round Previous / Next button */
function createButton(className, label, controls) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = `history-timeline-button ${className}`;
  button.setAttribute('aria-label', label);
  button.setAttribute('aria-controls', controls);
  return button;
}

/**
 * Previous / Next scroll the row by one card; each is disabled at its end, and
 * both are hidden when every card fits.
 * @param {HTMLElement} viewport the scrolling row
 * @param {HTMLElement} controls the buttons' container
 */
function setupControls(viewport, controls) {
  const [previous, next] = controls.querySelectorAll('button');
  const update = () => {
    const max = viewport.scrollWidth - viewport.clientWidth;
    // scrollLeft is negative in right-to-left pages
    const position = Math.abs(viewport.scrollLeft);
    controls.hidden = max <= 1;
    previous.disabled = position <= 1;
    next.disabled = position >= max - 1;
  };
  const step = (direction) => {
    const card = viewport.querySelector('.history-timeline-milestone');
    const gap = parseFloat(getComputedStyle(card.parentElement).columnGap) || 0;
    const rtl = getComputedStyle(viewport).direction === 'rtl' ? -1 : 1;
    const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    viewport.scrollBy({
      left: direction * rtl * (card.offsetWidth + gap),
      behavior: smooth ? 'smooth' : 'auto',
    });
  };
  previous.addEventListener('click', () => step(-1));
  next.addEventListener('click', () => step(1));

  let frame = 0;
  viewport.addEventListener('scroll', () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(update);
  }, { passive: true });
  if ('ResizeObserver' in window) new ResizeObserver(update).observe(viewport);
  update();
}

/**
 * loads and decorates the block
 * @param {Element} block History timeline block
 */
export default function decorate(block) {
  if (block.dataset.historyTimelineReady === 'true') return;
  block.dataset.historyTimelineReady = 'true';
  const { settings, milestones } = readContent(block);

  if (!milestones.length) {
    // no raw settings rows on the page; a hint for authors in the editor
    block.replaceChildren();
    if (isEditor()) {
      const note = document.createElement('p');
      note.className = 'history-timeline-empty';
      note.textContent = LABELS.empty;
      block.append(note);
    }
    return;
  }

  timelineCount += 1;
  const id = `history-timeline-${timelineCount}`;
  const firstYear = milestones[0].children[0].textContent.trim();
  const lastYear = milestones[milestones.length - 1].children[0].textContent.trim();
  const startLabel = settings.startingyearlabel || firstYear;
  const endLabel = settings.endingyearlabel || lastYear;

  const header = document.createElement('p');
  header.className = 'history-timeline-header';
  const start = document.createElement('span');
  start.className = 'history-timeline-label';
  start.textContent = startLabel;
  const line = document.createElement('span');
  line.className = 'history-timeline-line';
  line.setAttribute('aria-hidden', 'true');
  const end = document.createElement('span');
  end.className = 'history-timeline-label';
  end.textContent = endLabel;
  header.append(start, line, end);

  const viewport = document.createElement('div');
  viewport.className = 'history-timeline-viewport';
  viewport.id = id;
  // a scrolling region must be reachable and named for keyboard users
  viewport.tabIndex = 0;
  viewport.setAttribute('role', 'region');
  viewport.setAttribute('aria-label', LABELS.region(startLabel, endLabel));
  const track = document.createElement('div');
  track.className = 'history-timeline-track';
  const list = document.createElement('ol');
  list.className = 'history-timeline-list';
  milestones.forEach((row) => list.append(decorateMilestone(row)));
  track.append(list);

  if (!/^(true|yes|1|on)$/i.test(settings.hideclosing || '')) {
    const closing = document.createElement('p');
    closing.className = 'history-timeline-closing';
    closing.textContent = settings.closingmessage || settings.continuoustext || LABELS.closing;
    track.append(closing);
  }
  viewport.append(track);

  const controls = document.createElement('div');
  controls.className = 'history-timeline-controls';
  controls.append(
    createButton('history-timeline-previous', LABELS.previous, id),
    createButton('history-timeline-next', LABELS.next, id),
  );

  block.replaceChildren(header, viewport, controls);
  setupControls(viewport, controls);
}
