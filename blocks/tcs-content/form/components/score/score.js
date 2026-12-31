/**
 * Score (with unit), a site component (Number Input with `fd:viewType: score`, property
 * `scoreUnits`, default "CGPA, Percentage"): the number on the left half, the unit selector on
 * the right half. CGPA is checked from 0 to 10, Percentage from 0 to 100 (tcs-score.js), again
 * when the unit changes. The unit is sent as `{Name}Unit` (tcs-submit.js).
 */
import {
  rangeOf, scoreProblem, unitKey, unitsOf,
} from '../../tcs-score.js';
import { addValidator, propOf, t } from '../../tcs-utils.js';
import { updateOrCreateInvalidMsg } from '../../util.js';

/**
 * @param {HTMLElement} element The field wrapper
 * @param {object} fd The field definition
 * @param {HTMLElement} container The parent container (form or panel)
 */
export default function decorate(element, fd, container) {
  const input = element.querySelector('input');
  if (!input || element.querySelector('select.score-unit')) return element;
  element.classList.add('score-wrapper');
  const select = document.createElement('select');
  select.className = 'score-unit';
  select.id = `${input.id}-unit`;
  select.name = unitKey(fd?.name || input.name);
  unitsOf(propOf(fd, 'scoreUnits')).forEach((unit) => {
    const option = document.createElement('option');
    option.value = unit;
    option.textContent = unit.toUpperCase();
    select.append(option);
  });
  const label = document.createElement('label');
  label.className = 'visually-hidden';
  label.htmlFor = select.id;
  label.textContent = `${element.querySelector('.field-label')?.textContent || fd?.label?.value || ''} ${t('formUnit')}`.trim();
  const controls = document.createElement('div');
  controls.className = 'score-controls';
  input.replaceWith(controls);
  controls.append(input, label, select);

  const check = () => {
    const range = rangeOf(select.value);
    if (range) {
      input.min = range.min;
      input.max = range.max;
    }
    if (input.disabled) return true;
    const problem = scoreProblem(input.value, select.value);
    if (problem) {
      input.setCustomValidity(t(problem));
      updateOrCreateInvalidMsg(input, t(problem));
    } else if (input.dataset.scoreProblem) {
      input.setCustomValidity('');
      updateOrCreateInvalidMsg(input, '');
    }
    input.dataset.scoreProblem = problem || '';
    return !problem;
  };
  // the unit isn't a field of the form model: keep its change away from the rules engine
  const checkSoon = () => { check(); window.setTimeout(check, 300); };
  select.addEventListener('change', (event) => {
    event.stopPropagation();
    checkSoon();
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  input.addEventListener('change', checkSoon);
  input.addEventListener('input', () => { if (input.dataset.scoreProblem) check(); });
  addValidator(container?.closest?.('form') || container, check);
  check();
  return element;
}
