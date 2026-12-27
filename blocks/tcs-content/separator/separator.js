import { readBlockConfig } from '../../../scripts/aem.js';
import { isEditor } from '../../../scripts/scripts.js';
import {
  classesOf, decorationsOf, hasRule, normalizeConfig, validateConfig,
} from './separator-config.js';

/*
 * Separator: one native <hr> (semantic: a thematic break, optionally named;
 * decorative: hidden from assistive technology), with the variant, theme,
 * line, width, alignment, decorations, spacing and per-breakpoint settings as
 * block classes (separator-config.js). CSS does all of the layout and
 * responsive behaviour, so the script only reads the settings once. Optional:
 * decorations, an animation on view, and an editor note when the separator is
 * hidden everywhere or invisible.
 *
 * Content contract: a key-value block (one row per property: name | value).
 * Runs once per element (data-separator-ready guard).
 */

/**
 * The authored properties (aem.js readBlockConfig), keyed by the lower-case name
 * without separators ("lineThickness" or "Line thickness" → "linethickness"), as
 * trimmed text: the keys separator-config.js expects.
 * @param {Element} block
 * @returns {Object<string, string>}
 */
export function readSeparatorConfig(block) {
  return Object.fromEntries(Object.entries(readBlockConfig(block)).map(([name, value]) => [
    name.replace(/-/g, ''),
    (Array.isArray(value) ? value.join(' ') : String(value)).trim(),
  ]));
}

/** one <hr>: the authored one when there is one, else a new one, without other attributes */
function ruleOf(block) {
  const hr = block.querySelector('hr') || document.createElement('hr');
  [...hr.attributes].forEach((attribute) => hr.removeAttribute(attribute.name));
  hr.className = 'separator-rule';
  return hr;
}

/** start / center / end shapes, visual only */
function renderDecorations(line, config) {
  decorationsOf(config).forEach(([position, shape]) => {
    const span = document.createElement('span');
    span.className = `separator-decoration separator-decoration-${position} separator-decoration-${shape}`;
    span.setAttribute('aria-hidden', 'true');
    line.append(span);
  });
}

/** draws or fades the line in once when it scrolls into view (never hides it otherwise) */
function initializeAnimation(block, config) {
  if (config.animation === 'none' || isEditor()) return;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if ((reduced && config.motionFallback === 'static') || !('IntersectionObserver' in window)) return;
  block.classList.add('separator-animate-ready');
  if (reduced) block.classList.add('reduced-motion');
  const observer = new IntersectionObserver((entries) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    block.classList.add('is-visible');
    observer.disconnect();
  }, { threshold: 0.1 });
  observer.observe(block);
}

/**
 * loads and decorates the block
 * @param {Element} block The block element
 */
export default function decorate(block) {
  if (block.dataset.separatorReady) return;
  block.dataset.separatorReady = 'true';

  const config = normalizeConfig(readSeparatorConfig(block));
  const warnings = validateConfig(config);
  // the Component ID, unless another element already has it; else the Anchor ID (if any)
  if (config.componentId) {
    if (!document.getElementById(config.componentId)) {
      block.id = config.componentId;
    } else {
      // eslint-disable-next-line no-console
      console.warn(`Separator: Component ID "${config.componentId}" is used more than once on this page.`);
    }
  }
  block.classList.add(...classesOf(config));

  const parts = [];
  if (hasRule(config)) {
    const line = document.createElement('div');
    line.className = 'separator-line';
    const rule = ruleOf(block);
    line.append(rule);
    renderDecorations(line, config);
    if (config.mode === 'semantic') {
      if (config.accessibleLabel) rule.setAttribute('aria-label', config.accessibleLabel);
    } else {
      line.setAttribute('aria-hidden', 'true');
    }
    parts.push(line);
  }

  // hidden everywhere or invisible: a note to find and fix it in the editor
  if (warnings.length && isEditor()) {
    const messages = {
      'hidden-everywhere': 'Separator hidden on all devices',
      'invisible-semantic': 'Semantic separator without a line: screen readers announce a break nobody sees',
    };
    const note = document.createElement('p');
    note.className = 'separator-editor-note';
    note.textContent = warnings.map((code) => messages[code]).join('. ');
    parts.push(note);
  }

  block.replaceChildren(...parts);
  initializeAnimation(block, config);
}
