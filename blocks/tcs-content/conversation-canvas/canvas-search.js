/*
 * The search bar of a Conversation Canvas: a search form with a text field, an optional
 * voice button and a submit button.
 *
 * On submit the question goes, in this order, to:
 *   1. an integration listening for the `conversation-canvas:search` event (it calls
 *      event.preventDefault() to take over, e.g. an AI answers panel);
 *   2. the authored Search page, opened with `?q=<question>` (a normal form submit, so it
 *      also works before this script has run its listeners);
 *   3. nobody: the visitor is told that search isn't available yet.
 */
import { LABELS } from './canvas-config.js';
import addPrompts from './canvas-prompts.js';

/**
 * A decorative icon drawn with CSS (see .conversation-canvas-icon in the block CSS), so it
 * takes the colour of its button in every theme.
 * @param {string} name An icon file name in /icons, e.g. "mic"
 * @returns {HTMLSpanElement}
 */
export function createIcon(name) {
  const icon = document.createElement('span');
  icon.className = `conversation-canvas-icon icon-${name}`;
  icon.setAttribute('aria-hidden', 'true');
  return icon;
}

/**
 * The authored icon of a button (alt="" because the button has its own name), or the
 * built-in icon.
 * @param {HTMLImageElement|null} image An authored image, if any
 * @param {string} fallback The built-in icon name
 * @returns {Element}
 */
function buttonIcon(image, fallback) {
  if (!image) return createIcon(fallback);
  image.alt = '';
  image.className = 'conversation-canvas-icon-image';
  return image;
}

/*
 * The focus ring round the search bar is for keyboard users (WCAG 2.4.7 Focus Visible).
 * A text field counts as :focus-visible even when it is clicked, so the browser can't tell
 * a click from a Tab for us: the page remembers how the visitor last moved the focus.
 */
let focusByPointer = false;
let watchingFocus = false;

/** Starts remembering (once, for all search bars) if a click, a tap or Tab moved the focus. */
function watchHowFocusMoves() {
  if (watchingFocus) return;
  watchingFocus = true;
  document.addEventListener('pointerdown', () => { focusByPointer = true; }, { capture: true, passive: true });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Tab') focusByPointer = false;
  }, { capture: true, passive: true });
}

/**
 * Lets the visitor say the question. Only offered by browsers with speech recognition;
 * elsewhere the voice button is left out.
 * @param {HTMLButtonElement} button The voice button
 * @param {HTMLInputElement} input The question field
 * @param {(message: string) => void} announce Shows and reads out a message
 * @returns {boolean} False when the browser can't recognise speech
 */
function setUpVoice(button, input, announce) {
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Recognition) return false;

  let recognition = null;
  const stop = () => {
    button.setAttribute('aria-pressed', 'false');
    recognition = null;
  };

  button.addEventListener('click', () => {
    // a second press stops listening
    if (recognition) {
      recognition.stop();
      return;
    }
    recognition = new Recognition();
    recognition.lang = document.documentElement.lang || 'en';
    recognition.interimResults = false;
    recognition.addEventListener('result', (event) => {
      input.value = event.results[0][0].transcript;
      // tells the other search bars (canvas-controller.js), as typing would
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.focus();
    });
    recognition.addEventListener('error', () => announce(LABELS.voiceFailed));
    recognition.addEventListener('end', stop);
    button.setAttribute('aria-pressed', 'true');
    announce(LABELS.voiceListening);
    recognition.start();
  });
  return true;
}

/**
 * Builds the search form.
 * @param {Object} options
 * @param {string} options.id A unique id for the field
 * @param {string[]} options.prompts The hints for the empty field, the first one also names
 *   it (see promptList in canvas-config.js)
 * @param {string} [options.searchPage] Link to the Search page ('' when not set)
 * @param {string} [options.buttonStyle] primary, secondary or tertiary
 * @param {string} [options.buttonTooltip] "Search bar button icon type hover text"
 * @param {HTMLImageElement|null} [options.buttonImage] "Search bar button icon"
 * @param {HTMLImageElement|null} [options.voiceImage] "Search bar audio icon"
 * @param {string} [options.voiceLabel] "Search bar audio icon alt text"
 * @returns {HTMLFormElement}
 */
export default function buildSearchForm({
  id, prompts, searchPage, buttonStyle = 'primary', buttonTooltip,
  buttonImage = null, voiceImage = null, voiceLabel,
}) {
  const hint = prompts[0];

  const form = document.createElement('form');
  form.className = 'conversation-canvas-search';
  form.setAttribute('role', 'search');
  form.method = 'get';
  if (searchPage) form.action = searchPage;

  // the first prompt names the field for screen readers; sighted visitors see it slide by
  const label = document.createElement('label');
  label.className = 'visually-hidden';
  label.htmlFor = id;
  label.textContent = hint;

  const input = document.createElement('input');
  input.className = 'conversation-canvas-input';
  input.id = id;
  input.type = 'search';
  input.name = 'q';
  input.autocomplete = 'off';
  input.enterKeyHint = 'search';

  const status = document.createElement('p');
  status.className = 'conversation-canvas-status';
  status.setAttribute('role', 'status');
  const announce = (message) => { status.textContent = message; };
  input.addEventListener('input', () => announce(''));

  const controls = document.createElement('div');
  controls.className = 'conversation-canvas-controls';

  const voice = document.createElement('button');
  voice.type = 'button';
  voice.className = 'conversation-canvas-voice';
  voice.setAttribute('aria-label', voiceLabel || LABELS.voiceButton);
  voice.setAttribute('aria-pressed', 'false');
  voice.append(buttonIcon(voiceImage, 'mic'));
  if (setUpVoice(voice, input, announce)) controls.append(voice);

  const submit = document.createElement('button');
  submit.type = 'submit';
  submit.className = `conversation-canvas-submit ${buttonStyle}`;
  submit.setAttribute('aria-label', buttonTooltip || LABELS.searchButton);
  submit.title = buttonTooltip || LABELS.searchButton;
  submit.append(buttonIcon(buttonImage, 'arrow-right'));
  controls.append(submit);

  form.addEventListener('submit', (event) => {
    const question = input.value.trim();
    if (!question) {
      event.preventDefault();
      announce(LABELS.emptyQuestion);
      input.focus();
      return;
    }
    const searchEvent = new CustomEvent('conversation-canvas:search', {
      bubbles: true, cancelable: true, detail: { question },
    });
    const handled = !form.dispatchEvent(searchEvent);
    if (handled || !searchPage) {
      event.preventDefault();
      if (!handled) announce(LABELS.searchUnavailable);
    }
  });

  // the box around the input holds the sliding prompts (canvas-prompts.js)
  const field = document.createElement('div');
  field.className = 'conversation-canvas-field';
  field.append(input);

  // Figma "Input area CTA": the field, then the buttons, in one row
  const area = document.createElement('div');
  area.className = 'conversation-canvas-input-area';
  area.append(field, controls);

  // no focus ring when the visitor clicked or tapped into the bar (the caret shows where
  // they are); a bar the focus moves on to (canvas-controller.js) follows the same rule
  watchHowFocusMoves();
  form.addEventListener('focusin', () => {
    form.classList.toggle('conversation-canvas-pointer-focus', focusByPointer);
  });

  form.append(label, area, status);
  addPrompts(field, input, prompts);
  return form;
}
