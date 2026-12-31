/*
 * The Conversation Canvas search form: the question field with its rotating prompts,
 * the voice button, the submit button and the message line.
 *
 * Submitting a question:
 * 1. a question that means nothing ("a", "123") shows a hint and is not sent;
 * 2. a cancelable `conversation-canvas:search` event (detail: { query }) bubbles from the form:
 *    an integration that handles it calls preventDefault() and the field empties;
 * 3. otherwise the authored Search page opens with ?q=the question;
 * 4. otherwise the message line says search isn't available yet.
 */
import { isSafeUrl, prefersReducedMotion } from '../../../scripts/utils.js';
import { MAX_PROMPT_LENGTH, validatePrompt } from './canvas-prompt.js';
import LABELS from './canvas-labels.js';

export const SEARCH_EVENT = 'conversation-canvas:search';

const PROMPT_INTERVAL_MS = 3000;

/** Every search field on the page: they share one value (the floating bar is one of them). */
const fields = new Set();

/**
 * Copies a field's value to the other Canvas fields on the page.
 * @param {HTMLInputElement} source
 */
function shareValue(source) {
  fields.forEach((field) => {
    if (!field.isConnected && field !== source) fields.delete(field);
    else if (field !== source && field.value !== source.value) {
      field.value = source.value;
      // not bubbling: only the field's own form updates its state
      field.dispatchEvent(new Event('input'));
    }
  });
}

/**
 * Shows the prompts one after another in the empty field, once, then the first again.
 * Stops while the field is in use; skipped when the visitor prefers reduced motion.
 * @param {HTMLInputElement} input
 * @param {string[]} prompts
 */
function rotatePrompts(input, prompts) {
  if (prompts.length < 2 || prefersReducedMotion()) return;
  let index = 0;
  const timer = setInterval(() => {
    if (document.activeElement === input || input.value) return;
    index += 1;
    input.placeholder = prompts[index % prompts.length];
    // one pass (WCAG 2.2.2): back on the first prompt, the rotation ends
    if (index >= prompts.length) clearInterval(timer);
  }, PROMPT_INTERVAL_MS);
}

/**
 * Lets the visitor dictate the question (Web Speech API). Hidden where it isn't supported.
 * @param {HTMLButtonElement} button
 * @param {HTMLInputElement} input
 */
function setupVoice(button, input) {
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Recognition) {
    button.hidden = true;
    return;
  }
  let recognition = null;
  const stop = () => {
    recognition?.abort();
    recognition = null;
    button.setAttribute('aria-pressed', 'false');
  };
  button.setAttribute('aria-pressed', 'false');
  button.addEventListener('click', () => {
    if (recognition) {
      stop();
      return;
    }
    recognition = new Recognition();
    recognition.lang = document.documentElement.lang || navigator.language || 'en-US';
    recognition.interimResults = true;
    recognition.addEventListener('result', (event) => {
      const transcript = [...event.results].slice(event.resultIndex)
        .map((result) => result[0].transcript).join('').trim();
      if (!transcript) return;
      input.value = transcript;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    recognition.addEventListener('end', () => {
      stop();
      input.focus();
    });
    recognition.addEventListener('error', stop);
    try {
      recognition.start();
      button.setAttribute('aria-pressed', 'true');
    } catch {
      stop();
    }
  });
}

/**
 * Builds the search form of one Canvas.
 * @param {Object} options
 * @param {string} options.id The Canvas id (prefix of the element ids)
 * @param {string} options.placeholder Authored placeholder ('' for the default prompts)
 * @param {Element|null} options.audioIcon Authored voice icon image
 * @param {string} options.audioLabel The voice button name
 * @param {string} options.submitType primary, secondary or tertiary
 * @param {string} options.submitLabel The submit button name
 * @param {Element|null} options.submitIcon Authored submit icon image
 * @param {string} options.searchPage Href of the authored Search page ('' for none)
 * @param {string} options.iconBase URL of the icons folder
 * @returns {HTMLFormElement}
 */
export default function buildSearchForm({
  id, placeholder, audioIcon, audioLabel, submitType, submitLabel, submitIcon, searchPage,
  iconBase,
}) {
  const prompts = [placeholder || LABELS.searchLabel, ...LABELS.prompts];
  const [firstPrompt] = prompts;

  const form = document.createElement('form');
  form.className = 'conversation-canvas-search-form';
  form.setAttribute('role', 'search');

  const fieldLabel = document.createElement('label');
  fieldLabel.className = 'conversation-canvas-visually-hidden';
  fieldLabel.htmlFor = `${id}-q`;
  fieldLabel.textContent = firstPrompt;

  const input = document.createElement('input');
  Object.assign(input, {
    type: 'search',
    name: 'q',
    id: `${id}-q`,
    autocomplete: 'off',
    placeholder: firstPrompt,
    maxLength: MAX_PROMPT_LENGTH,
  });
  input.setAttribute('aria-describedby', `${id}-message`);

  const audio = document.createElement('button');
  audio.type = 'button';
  audio.className = 'conversation-canvas-audio';
  audio.setAttribute('aria-label', audioLabel);
  if (audioIcon) {
    audio.append(audioIcon);
    audio.querySelector('img')?.setAttribute('alt', '');
  } else {
    audio.style.setProperty('--conversation-canvas-icon', `url('${iconBase}/mic.svg')`);
  }

  const submit = document.createElement('button');
  submit.type = 'submit';
  submit.className = `button ${submitType} conversation-canvas-submit`;
  submit.setAttribute('aria-label', submitLabel);
  submit.title = submitLabel;
  submit.disabled = true;
  if (submitIcon) {
    submit.classList.add('conversation-canvas-submit-image');
    submit.append(submitIcon);
  } else {
    submit.style.setProperty('--conversation-canvas-icon', `url('${iconBase}/arrow-right.svg')`);
  }

  const message = document.createElement('p');
  message.className = 'conversation-canvas-message';
  message.id = `${id}-message`;
  message.setAttribute('aria-live', 'polite');

  form.append(fieldLabel, input, audio, submit, message);

  const showMessage = (text, invalid = false) => {
    message.textContent = text;
    if (invalid) input.setAttribute('aria-invalid', 'true');
    else input.removeAttribute('aria-invalid');
  };
  const updateState = () => {
    const value = input.value.trim();
    form.classList.toggle('has-value', !!value);
    submit.disabled = !value || value.length > MAX_PROMPT_LENGTH;
  };

  input.addEventListener('focus', () => { input.placeholder = LABELS.focusPrompt; });
  input.addEventListener('blur', () => { input.placeholder = firstPrompt; });
  input.addEventListener('input', (event) => {
    if (message.textContent) showMessage('');
    updateState();
    // typing and voice bubble; a value copied from another bar doesn't and isn't shared again
    if (event.bubbles) shareValue(input);
  });
  // a click on the bar's padding puts the cursor in the field
  form.addEventListener('pointerdown', (event) => {
    if (event.target !== form) return;
    event.preventDefault();
    input.focus();
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const query = input.value.trim();
    const problem = validatePrompt(query);
    if (problem === 'unclear') {
      showMessage(LABELS.promptUnclear, true);
      input.focus();
      return;
    }
    if (problem) return;
    const handled = !form.dispatchEvent(new CustomEvent(SEARCH_EVENT, {
      bubbles: true, cancelable: true, detail: { query },
    }));
    if (handled) {
      input.value = '';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      return;
    }
    if (searchPage && isSafeUrl(searchPage)) {
      const url = new URL(searchPage, window.location.href);
      url.searchParams.set('q', query);
      window.location.assign(url.href);
      return;
    }
    showMessage(LABELS.searchUnavailable);
  });

  // a bar built after another one got a value starts with that value
  const shared = [...fields].find((field) => field.isConnected && field.value);
  if (shared) input.value = shared.value;
  fields.add(input);
  updateState();
  setupVoice(audio, input);
  rotatePrompts(input, prompts);
  return form;
}
