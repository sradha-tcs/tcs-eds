import { moveInstrumentation } from '../../../scripts/scripts.js';

const SETTINGS = new Set([
  'startingyearlabel',
  'endingyearlabel',
  'closingmessage',
  'continuoustext',
  'hideclosing',
]);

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

function decorateMilestone(row) {
  const [year, title, description, image] = [...row.children];
  const item = document.createElement('li');
  item.className = 'history-timeline-milestone';
  moveInstrumentation(row, item);

  const marker = document.createElement('span');
  marker.className = 'history-timeline-marker';
  marker.setAttribute('aria-hidden', 'true');
  const card = document.createElement('div');
  card.className = 'history-timeline-card';

  year.classList.add('history-timeline-year');
  card.append(year);

  if (title.textContent.trim()) {
    let heading = title.querySelector('h2, h3, h4, h5, h6');
    if (!heading) {
      heading = document.createElement('h3');
      heading.append(...title.childNodes);
      title.append(heading);
    }
    heading.classList.add('history-timeline-title');
  }
  card.append(title);
  description.classList.add('history-timeline-description');
  card.append(description);
  image.classList.add('history-timeline-image');
  card.append(image);
  item.append(marker, card);
  return item;
}

/**
 * Decorates key-value settings followed by four-cell milestone rows.
 * @param {Element} block History timeline block
 */
export default function decorate(block) {
  if (block.dataset.historyTimelineReady === 'true') return;
  const { settings, milestones } = readContent(block);
  if (!milestones.length) return;

  const firstYear = milestones[0].children[0].textContent.trim();
  const lastYear = milestones[milestones.length - 1].children[0].textContent.trim();
  const wrapper = document.createElement('div');
  wrapper.className = 'history-timeline-inner';
  const endpoints = document.createElement('div');
  endpoints.className = 'history-timeline-endpoints';
  const start = document.createElement('span');
  start.textContent = settings.startingyearlabel || firstYear;
  const end = document.createElement('span');
  end.textContent = settings.endingyearlabel || lastYear;
  endpoints.append(start, end);

  const list = document.createElement('ol');
  list.className = 'history-timeline-list';
  milestones.forEach((row) => list.append(decorateMilestone(row)));
  wrapper.append(endpoints, list);

  if (!/^(true|yes|1|on)$/i.test(settings.hideclosing || '')) {
    const closing = document.createElement('p');
    closing.className = 'history-timeline-closing';
    closing.textContent = settings.closingmessage || settings.continuoustext || 'The story continues';
    wrapper.append(closing);
  }

  block.replaceChildren(wrapper);
  block.dataset.historyTimelineReady = 'true';
}
