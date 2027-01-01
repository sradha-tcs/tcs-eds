/*
 * The rotating prompts of the Conversation Canvas search bars.
 *
 * Every 3 seconds the hint in each empty search field slides up and out, and the next prompt
 * slides up in from below. All the search bars on the page share one clock, so they always
 * show the same prompt (the floating bar and the Canvas it lands on never disagree).
 *
 * The moving hint is a copy of the field's placeholder, drawn over the field and hidden from
 * screen readers (aria-hidden). The field keeps a real placeholder and label (the first
 * prompt), so it is named the same way all the time.
 *
 * WCAG 2.2.2 (Pause, Stop, Hide): the rotation pauses while the pointer is on a search bar,
 * and while the visitor uses one (clicks or tabs into it). It starts again once they leave it.
 * With reduced motion it doesn't run at all: the first prompt stays.
 */

/** How long each prompt is shown. */
const PROMPT_MS = 3000;

/** How long a prompt takes to slide out, and the next one to slide in. */
const SLIDE_OUT_MS = 200;
const SLIDE_IN_MS = 350;

/** The easing of the slide: quick start, gentle stop. */
const EASING = 'cubic-bezier(0.22, 1, 0.36, 1)';

/** Every search bar with prompts: { text: the moving hint, prompts: its texts }. */
const rotations = [];
let turn = 0; // how many times the prompts have moved on
let timer = null;
let pointerOnBar = false; // the pointer is on a search bar
let focusInBar = false; // the visitor is using a search bar (focus is in it)

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

/**
 * Slides the hint of one search bar to its next prompt: the old one goes up and fades out,
 * then the new one comes up from below.
 * @param {{ text: HTMLElement, prompts: string[] }} rotation
 */
async function slideToNext({ text, prompts }) {
  const next = prompts[turn % prompts.length];
  if (text.textContent === next) return;
  await text.animate(
    [{ transform: 'none', opacity: 1 }, { transform: 'translateY(-100%)', opacity: 0 }],
    { duration: SLIDE_OUT_MS, easing: 'ease-in' },
  ).finished;
  text.textContent = next;
  text.animate(
    [{ transform: 'translateY(100%)', opacity: 0 }, { transform: 'none', opacity: 1 }],
    { duration: SLIDE_IN_MS, easing: EASING },
  );
}

/** Moves every search bar on to its next prompt, unless the rotation is paused. */
function moveOn() {
  if (pointerOnBar || focusInBar || document.hidden || reducedMotion.matches) return;
  turn += 1;
  rotations.forEach(slideToNext);
}

/** Starts the shared clock, once for all search bars. */
function startClock() {
  if (timer) return;
  timer = setInterval(moveOn, PROMPT_MS);
}

/**
 * Restarts the shared clock, so the next prompt comes a full 3 seconds after the visitor
 * leaves a search bar (not at once).
 */
function restartClock() {
  if (!timer) return;
  clearInterval(timer);
  timer = null;
  startClock();
}

/**
 * Adds the sliding prompts to a search field.
 * @param {HTMLElement} field The box around the input (position: relative in the CSS)
 * @param {HTMLInputElement} input The question field
 * @param {string[]} prompts At least one prompt; the first is also the field's placeholder
 */
export default function addPrompts(field, input, prompts) {
  // the visible hint: a clip (the slide happens inside it) holding the moving text
  const clip = document.createElement('span');
  clip.className = 'conversation-canvas-prompts';
  clip.setAttribute('aria-hidden', 'true');
  const text = document.createElement('span');
  text.className = 'conversation-canvas-prompt';
  text.textContent = prompts[turn % prompts.length]; // the prompt the other bars show now
  clip.append(text);
  field.append(clip);
  const [firstPrompt] = prompts;
  input.placeholder = firstPrompt; // the browser's own hint, drawn see-through (CSS)

  // the bar: the form around the field (the field, voice and submit buttons)
  const bar = field.closest('form') || field;
  bar.addEventListener('focusin', () => { focusInBar = true; });
  bar.addEventListener('focusout', (event) => {
    // the focus moves on inside the same bar (e.g. from the field to the mic): keep the pause
    if (bar.contains(event.relatedTarget)) return;
    focusInBar = false;
    restartClock();
  });
  bar.addEventListener('pointerenter', () => { pointerOnBar = true; });
  bar.addEventListener('pointerleave', () => { pointerOnBar = false; });

  if (prompts.length < 2) return;
  rotations.push({ text, prompts });
  startClock();
}
