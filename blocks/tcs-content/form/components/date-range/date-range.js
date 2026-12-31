/**
 * Date Range (Start / End), a site component (Date Input with `fd:viewType: date-range`,
 * property `dateRange` start / end): a Start date is today or later; an End date after the
 * nearest Start date above it in the same panel, else today or later (tcs-dates.js). The date
 * picker starts at the first allowed day; a changed Start date checks its End dates again.
 */
import {
  dateProblem, dateRangeKind, dateValueOf, minDateFor, parseISODate, toISODate,
} from '../../tcs-dates.js';
import { addValidator, t } from '../../tcs-utils.js';
import { updateOrCreateInvalidMsg } from '../../util.js';

function nearestStart(element) {
  let sibling = element.previousElementSibling;
  while (sibling) {
    if (sibling.dataset?.dateRange === 'start') return sibling.querySelector('input');
    sibling = sibling.previousElementSibling;
  }
  return null;
}

/**
 * @param {HTMLElement} element The field wrapper
 * @param {object} fd The field definition
 * @param {HTMLElement} container The parent container (form or panel)
 */
export default function decorate(element, fd, container) {
  const input = element.querySelector('input');
  if (!input) return element;
  const kind = dateRangeKind({ ...fd, ':type': 'date-range' }) || 'start';
  element.dataset.dateRange = kind;
  const authoredMin = input.min || '';

  const check = () => {
    const today = toISODate(new Date());
    const start = kind === 'end' ? dateValueOf(nearestStart(element)) : '';
    const min = minDateFor(kind, start, today);
    input.min = authoredMin > min ? authoredMin : min;
    if (input.disabled) return true;
    const problem = dateProblem(kind, dateValueOf(input), start, today);
    if (problem) {
      const startDate = parseISODate(start);
      const lang = document.documentElement.lang || undefined;
      const shown = startDate ? startDate.toLocaleDateString(lang) : start;
      const message = t(problem, { start: shown });
      input.setCustomValidity(message);
      updateOrCreateInvalidMsg(input, message);
    } else if (input.dataset.dateProblem) {
      input.setCustomValidity('');
      updateOrCreateInvalidMsg(input, '');
    }
    input.dataset.dateProblem = problem || '';
    return !problem;
  };

  // checked again after the rules engine has applied the change (it clears field messages)
  const checkSoon = () => { check(); window.setTimeout(check, 300); };
  input.addEventListener('change', checkSoon);
  input.addEventListener('focus', check, { once: true });
  const form = container?.closest?.('form') || container;
  if (kind === 'end') {
    form?.addEventListener('change', (event) => {
      if (event.target !== input && event.target === nearestStart(element)) checkSoon();
    });
  }
  addValidator(form, check);
  check();
  return element;
}
