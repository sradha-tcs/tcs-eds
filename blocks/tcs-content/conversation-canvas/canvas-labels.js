/*
 * Every text the Conversation Canvas shows that authors don't write, in one place.
 * English only for now: the project has no placeholders sheet yet. When it gets one,
 * look the keys up there and keep these as the fallbacks (see README, "Texts").
 */
const LABELS = Object.freeze({
  menu: 'Menu',
  siteNavigation: 'Site',
  home: 'Home',
  back: 'Back to {label}',
  showSubmenu: 'Show {label} pages',
  noPagesFound: 'No pages found',
  searchLabel: 'Ask us a question',
  focusPrompt: 'Type your question...',
  prompts: [
    'Ask us about transformational AI',
    'Ask us about our services',
    'Ask for a session with our experts',
    'Ask us how we can help your business',
  ],
  searchByVoice: 'Search by voice',
  submit: 'Submit',
  promptUnclear: 'Please ask a question in a few words, e.g. "How can AI help my business?"',
  searchUnavailable: 'Search isn\'t available yet.',
  suggestions: 'Suggestions',
  itemHint: 'Not shown yet: add a link to this button.',
});

/**
 * A label with its {placeholders} filled in.
 * @param {string} key A key of LABELS
 * @param {Object} [values] e.g. { label: 'Services' }
 * @returns {string}
 */
export function label(key, values = {}) {
  return String(LABELS[key] ?? key).replace(/\{(\w+)\}/g, (match, name) => values[name] ?? match);
}

export default LABELS;
