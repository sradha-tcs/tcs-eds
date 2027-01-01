// site change: the block lives in blocks/tcs-content/form (TCS group folder)
import { loadCSS } from '../../../scripts/aem.js';
import {
  getSubmitBaseUrl, SUBMISSION_SERVICE, SUPPORTED_SUBMISSION_ACTION_TYPES,
} from './constant.js';
import componentDecorator from './mappings.js';
import { handleSubmit } from './submit.js';
import DocBasedFormToAF from './transform.js';
// site addition: the site's form behaviour (theme TCS, Submit URL, Show only if, buttons, layout)
import { alignField } from './tcs-layout.js';
import { applyConditions } from './tcs-conditions.js';
import { styleButton } from './tcs-buttons.js';
import { showSubmitOutcomes, useSubmitUrl } from './tcs-submit.js';
import { decorateTcsForm } from './tcs-theme.js';
import {
  announceNewTab, formModelOf, indexFields, loadPlaceholders,
} from './tcs-utils.js';
import {
  checkValidation,
  createButton,
  createDropdownUsingEnum,
  createFieldWrapper,
  createHelpText,
  createLabel,
  extractIdFromUrl,
  getHTMLRenderType,
  setConstraints,
  setPlaceholder,
  stripTags,
  createRadioOrCheckbox,
  createInput,
} from './util.js';

// site change: the site does not use Adobe's CAPTCHA, File Attachment, Form Image, Radio Group,
// Checkbox Group or repeatable panels (removed with their renderers)
export const DELAY_MS = 0;
let afModule;

const withFieldWrapper = (element) => (fd) => {
  const wrapper = createFieldWrapper(fd);
  wrapper.append(element(fd));
  return wrapper;
};

const createTextArea = withFieldWrapper((fd) => {
  const input = document.createElement('textarea');
  setPlaceholder(input, fd);
  return input;
});

const createSelect = withFieldWrapper((fd) => {
  const select = document.createElement('select');
  createDropdownUsingEnum(fd, select);
  return select;
});

function createHeading(fd) {
  const wrapper = createFieldWrapper(fd);
  const heading = document.createElement('h2');
  heading.textContent = fd.value || fd.label.value;
  heading.id = fd.id;
  wrapper.append(heading);

  return wrapper;
}

function createLegend(fd) {
  return createLabel(fd, 'legend');
}

function createFieldSet(fd) {
  const wrapper = createFieldWrapper(fd, 'fieldset', createLegend);
  wrapper.id = fd.id;
  wrapper.name = fd.name;
  if (fd.fieldType === 'panel') {
    wrapper.classList.add('panel-wrapper');
    setConstraints(wrapper, fd);
  }
  return wrapper;
}

function setConstraintsMessage(field, messages = {}) {
  Object.keys(messages).forEach((key) => {
    field.dataset[`${key}ErrorMessage`] = messages[key];
  });
}

function createPlainText(fd) {
  const paragraph = document.createElement('p');
  if (fd.richText) {
    paragraph.innerHTML = stripTags(fd.value);
  } else {
    paragraph.textContent = fd.value;
  }
  const wrapper = createFieldWrapper(fd);
  wrapper.id = fd.id;
  wrapper.replaceChildren(paragraph);
  return wrapper;
}

const fieldRenderers = {
  'drop-down': createSelect,
  'plain-text': createPlainText,
  checkbox: createRadioOrCheckbox,
  button: createButton,
  multiline: createTextArea,
  panel: createFieldSet,
  heading: createHeading,
};

function colSpanDecorator(field, element) {
  const colSpan = field['Column Span'] || field.properties?.colspan;
  if (colSpan && element) {
    element.classList.add(`col-${colSpan}`);
  }
}

const handleFocus = (input, field) => {
  const editValue = input.getAttribute('edit-value');
  input.type = field.type;
  input.value = editValue;
};

const handleFocusOut = (input) => {
  const displayValue = input.getAttribute('display-value');
  input.type = 'text';
  input.value = displayValue;
};

function inputDecorator(field, element) {
  const input = element?.querySelector('input,textarea,select');
  if (input) {
    input.id = field.id;
    input.name = field.name;
    if (field.tooltip) {
      input.title = stripTags(field.tooltip, '');
    }
    input.readOnly = field.readOnly;
    // site change: AEM Forms core components export the property as `autocomplete` (lower case);
    // the boilerplate read only `autoComplete`, so authored values were ignored (WCAG 1.3.5)
    input.autocomplete = field.autoComplete || field.autocomplete || 'off';
    input.disabled = field.enabled === false;
    if (field.fieldType === 'drop-down' && field.readOnly) {
      input.disabled = true;
    }
    const fieldType = getHTMLRenderType(field);
    if (['number', 'date', 'text', 'email'].includes(fieldType) && (field.displayFormat || field.displayValueExpression)) {
      field.type = fieldType;
      input.setAttribute('edit-value', field.value ?? '');
      input.setAttribute('display-value', field.displayValue ?? '');
      input.type = 'text';
      input.value = field.displayValue ?? '';
      // Handle mobile touch events to enable native date picker
      let isMobileTouch = false;
      input.addEventListener('touchstart', () => {
        isMobileTouch = true;
        input.type = field.type;
        // Set the edit value immediately to prevent empty field
        const editValue = input.getAttribute('edit-value');
        if (editValue) {
          input.value = editValue;
        }
      });

      input.addEventListener('focus', () => {
        // Only change type on desktop or if not already changed by touchstart
        if (!isMobileTouch && input.type !== field.type) {
          input.type = field.type;
        }
        handleFocus(input, field);
        // Reset mobile touch flag
        isMobileTouch = false;
      });
      input.addEventListener('blur', () => handleFocusOut(input));
    } else {
      input.value = field.value ?? '';
      if (input.type === 'checkbox') {
        input.value = field?.enum?.[0] ?? 'on';
        input.checked = field.value === input.value;
      }
    }
    if (field.required) {
      input.setAttribute('required', 'required');
    }
    if (field.description) {
      input.setAttribute('aria-describedby', `${field.id}-description`);
    }
    if (field.default !== undefined) {
      input.setAttribute('value', field.default);
    }
    setConstraintsMessage(element, field.constraintMessages);
    element.dataset.required = field.required;
  }
}

function decoratePanelContainer(panelDefinition, panelContainer) {
  if (!panelContainer) return;

  const isPanelWrapper = (container) => container.classList?.contains('panel-wrapper');

  const shouldAddLabel = (container, panel) => panel.label && !container.querySelector(`legend[for=${container.dataset.id}]`);

  if (isPanelWrapper(panelContainer)) {
    if (shouldAddLabel(panelContainer, panelDefinition)) {
      const legend = createLegend(panelDefinition);
      if (legend) {
        panelContainer.insertAdjacentElement('afterbegin', legend);
      }
    }
  }
}

function renderField(fd) {
  const fieldType = fd?.fieldType?.replace('-input', '') ?? 'text';
  const renderer = fieldRenderers[fieldType];
  let field;
  if (typeof renderer === 'function') {
    field = renderer(fd);
  } else {
    field = createFieldWrapper(fd);
    field.append(createInput(fd));
  }
  if (fd.description) {
    field.append(createHelpText(fd));
    field.dataset.description = fd.description; // In case overriden by error message
  }
  inputDecorator(fd, field);
  return field;
}

export async function generateFormRendition(panel, container, formId, getItems = (p) => p?.items) {
  const items = getItems(panel) || [];
  const promises = items.map(async (field) => {
    field.value = field.value ?? '';
    const element = renderField(field);
    if (field.appliedCssClassNames) {
      element.className += ` ${field.appliedCssClassNames}`;
    }
    colSpanDecorator(field, element);
    if (field?.fieldType === 'panel') {
      await generateFormRendition(field, element, formId, getItems);
      return element;
    }
    await componentDecorator(element, field, container, formId);
    return element;
  });

  const children = await Promise.all(promises);
  container.append(...children.filter((_) => _ != null));
  decoratePanelContainer(panel, container);
  await componentDecorator(container, panel, null, formId);
}

function enableValidation(form) {
  form.querySelectorAll('input,textarea,select').forEach((input) => {
    input.addEventListener('invalid', (event) => {
      checkValidation(event.target);
    });
  });

  form.addEventListener('change', (event) => {
    checkValidation(event.target);
  });
}

function isDocumentBasedForm(formDef) {
  return formDef?.[':type'] === 'sheet' && formDef?.data;
}

async function createFormForAuthoring(formDef) {
  const form = document.createElement('form');
  await generateFormRendition(formDef, form, formDef.id, (container) => {
    if (container[':itemsOrder'] && container[':items']) {
      return container[':itemsOrder'].map((itemKey) => container[':items'][itemKey]);
    }
    return [];
  });
  return form;
}

export async function createForm(formDef, data, source = 'aem') {
  const { action: formPath } = formDef;
  const form = document.createElement('form');
  form.dataset.action = formPath;
  form.dataset.source = source;
  form.noValidate = true;
  if (formDef.appliedCssClassNames) {
    form.className = formDef.appliedCssClassNames;
  }
  const formId = extractIdFromUrl(formPath); // formDef.id returns $form after getState()
  await generateFormRendition(formDef, form, formId);

  // Only enable DOM validation for doc-based forms; edge forms use the model.
  if (source === 'sheet') {
    enableValidation(form);
  }

  if (afModule && typeof Worker === 'undefined') {
    window.setTimeout(async () => {
      afModule.loadRuleEngine(formDef, form, data);
    }, DELAY_MS);
  }

  // site change: the form is no longer rebuilt on reset (the new form had neither the site's
  // decoration nor the rules engine, data-id or data-action); the browser clears the fields
  // and an AEM form's model is reset too, which the rules engine reflects on the fields
  form.addEventListener('reset', async () => {
    const model = await formModelOf(form);
    model?.reset?.();
  });

  form.addEventListener('submit', (e) => {
    handleSubmit(e, form);
  });

  return {
    form,
    data,
  };
}

function cleanUp(content) {
  const formDef = content.replaceAll('^(([^<>()\\\\[\\\\]\\\\\\\\.,;:\\\\s@\\"]+(\\\\.[^<>()\\\\[\\\\]\\\\\\\\.,;:\\\\s@\\"]+)*)|(\\".+\\"))@((\\\\[[0-9]{1,3}\\\\.[0-9]{1,3}\\\\.[0-9]{1,3}\\\\.[0-9]{1,3}])|(([a-zA-Z\\\\-0-9]+\\\\.)\\+[a-zA-Z]{2,}))$', '');
  return formDef?.replace(/\x83\n|\n|\s\s+/g, '');
}
/*
  Newer Clean up - Replace backslashes that are not followed by valid json escape characters
  function cleanUp(content) {
    return content.replace(/\\/g, (match, offset, string) => {
      const prevChar = string[offset - 1];
      const nextChar = string[offset + 1];
      const validEscapeChars = ['b', 'f', 'n', 'r', 't', '"', '\\'];
      if (validEscapeChars.includes(nextChar) || prevChar === '\\') {
        return match;
      }
      return '';
    });
  }
*/

function decode(rawContent) {
  const content = rawContent.trim();
  if (content.startsWith('"') && content.endsWith('"')) {
    // In the new 'jsonString' context, Server side code comes as a string with escaped characters,
    // hence the double parse
    return JSON.parse(JSON.parse(content));
  }
  return JSON.parse(cleanUp(content));
}

function extractFormDefinition(block) {
  let formDef;
  const container = block.querySelector('pre');
  const codeEl = container?.querySelector('code');
  const content = codeEl?.textContent;
  if (content) {
    formDef = decode(content);
  }
  return { container, formDef };
}

export async function fetchForm(pathname) {
  // get the main form
  let data;
  let path = pathname;
  if (path.startsWith(window.location.origin) && !path.includes('.json')) {
    if (path.endsWith('.html')) {
      path = path.substring(0, path.lastIndexOf('.html'));
    }
    path += '/jcr:content/root/section/form.html';
  }
  let resp = await fetch(path);

  if (resp?.headers?.get('Content-Type')?.includes('application/json')) {
    data = await resp.json();
  } else if (resp?.headers?.get('Content-Type')?.includes('text/html')) {
    resp = await fetch(path);
    data = await resp.text().then((html) => {
      try {
        const doc = new DOMParser().parseFromString(html, 'text/html');
        if (doc) {
          return extractFormDefinition(doc.body).formDef;
        }
        return doc;
      } catch (e) {
        // eslint-disable-next-line no-console
        console.error('Unable to fetch form definition for path', pathname, path);
        return null;
      }
    });
  }
  return data;
}

function addRequestContextToForm(formDef) {
  if (formDef && typeof formDef === 'object') {
    formDef.properties = formDef.properties || {};

    // Add URL parameters
    try {
      const urlParams = new URLSearchParams(window?.location?.search || '');
      if (!formDef.properties.queryParams) {
        formDef.properties.queryParams = {};
      }
      urlParams?.forEach((value, key) => {
        formDef.properties.queryParams[key?.toLowerCase()] = value;
      });
    } catch (e) {
      console.warn('Error reading URL parameters:', e);
    }

    // Add cookies
    try {
      const cookies = document?.cookie.split(';');
      formDef.properties.cookies = {};
      cookies?.forEach((cookie) => {
        if (cookie.trim()) {
          const [key, value] = cookie.trim().split('=');
          formDef.properties.cookies[key.trim()] = value || '';
        }
      });
    } catch (e) {
      console.warn('Error reading cookies:', e);
    }
  }
}

const THEME_NAME_PATTERN = /^[a-z0-9][a-z0-9-]*$/;
const CUSTOM_THEME = 'custom';

/**
 * Resolves the stylesheet and block class for a form's theme configuration.
 * - A named `theme` loads `blocks/tcs-content/form/themes/<name>/<name>.css` and adds `theme-<name>`.
 * - `theme` set to `custom`, or unset (legacy forms), loads the `style` path if present.
 *   With `custom`, an optional `themeName` adds `theme-<themeName>` for scoping.
 * @param {object} [properties] form definition properties
 * @returns {{ themeClass?: string, cssPath?: string }}
 */
export function resolveFormTheme(properties = {}) {
  const theme = typeof properties?.theme === 'string' ? properties.theme.trim().toLowerCase() : '';
  if (theme && theme !== CUSTOM_THEME) {
    if (!THEME_NAME_PATTERN.test(theme)) {
      console.warn(`Ignoring invalid form theme name: ${theme}`);
      return {};
    }
    return { themeClass: `theme-${theme}`, cssPath: `/blocks/tcs-content/form/themes/${theme}/${theme}.css` /* site change: TCS group folder */ };
  }
  const result = {};
  const style = properties?.style;
  if (style) {
    result.cssPath = style.startsWith('/') ? style : `/${style}`;
  }
  const themeName = typeof properties?.themeName === 'string' ? properties.themeName.trim().toLowerCase() : '';
  if (theme === CUSTOM_THEME && themeName) {
    if (THEME_NAME_PATTERN.test(themeName)) {
      result.themeClass = `theme-${themeName}`;
    } else {
      console.warn(`Ignoring invalid custom theme name: ${themeName}`);
    }
  }
  return result;
}

/**
 * Applies the form's theme class to the block and loads its theme or custom stylesheet.
 * @param {object} formDef form definition
 * @param {HTMLElement} [block] form block element
 */
export function loadFormCustomStyles(formDef, block) {
  try {
    const { themeClass, cssPath } = resolveFormTheme(formDef?.properties);
    if (block?.classList) {
      [...block.classList]
        .filter((cls) => cls.startsWith('theme-'))
        .forEach((cls) => block.classList.remove(cls));
      if (themeClass) block.classList.add(themeClass);
    }
    if (block?.dataset) {
      block.dataset.formTheme = themeClass || '';
      block.dataset.formStyle = cssPath || '';
    }
    if (cssPath) {
      const base = (window.hlx?.codeBasePath || '').replace(/\/$/, '');
      loadCSS(`${base}${cssPath}`);
    }
  } catch (error) {
    console.error('Failed to load form CSS:', error);
  }
}

function shouldRouteToSubmissionService(actionType) {
  return SUPPORTED_SUBMISSION_ACTION_TYPES.includes(actionType);
}

async function setupForm(formDef, { pathname, block, editMode = false } = {}) {
  const submitProps = formDef?.properties?.['fd:submit'];
  const actionType = submitProps?.actionName || formDef?.properties?.actionType;
  if (shouldRouteToSubmissionService(actionType)) {
    // Check if we're in an iframe and use parent window path if available
    const iframePath = window.frameElement ? window.parent.location.pathname
      : window.location.pathname;
    formDef.action = SUBMISSION_SERVICE + btoa(pathname || iframePath);
  } else {
    formDef.action = getSubmitBaseUrl() + (formDef.action || '');
  }

  let def = formDef;
  let form;
  let afbForm;

  if (isDocumentBasedForm(formDef)) {
    def = new DocBasedFormToAF().transform(formDef, { block });
    loadFormCustomStyles(def, block);
    form = (await createForm(def, null, 'sheet'))?.form;
    const docRuleEngine = await import('./rules-doc/index.js');
    docRuleEngine.default(def, form);
    form.dataset.source = 'sheet';
    form.dataset.rules = false;
  } else {
    loadFormCustomStyles(formDef, block);
    afModule = await import('./rules/index.js');
    addRequestContextToForm(formDef);
    if (afModule && afModule.initAdaptiveForm && !editMode) {
      ({ form, afbForm } = await afModule.initAdaptiveForm(formDef, createForm));
    } else {
      form = await createFormForAuthoring(formDef);
    }
    form.dataset.source = 'aem';
    form.dataset.rules = true;
    if (def.properties && def.properties['fd:path']) {
      form.dataset.formpath = def.properties['fd:path'];
    }
  }

  form.dataset.redirectUrl = def.redirectUrl || '';
  form.dataset.thankYouMsg = def.thankYouMsg || '';
  form.dataset.action = def.action || pathname?.split('.json')[0];
  form.dataset.id = def.id;
  return { form, afbForm };
}

export async function renderForm(formDef, element) {
  const { form, afbForm } = await setupForm(formDef);
  element.appendChild(form);
  return { form, afbForm };
}

/**
 * site addition: button styles and links, dropdown alignment and new-tab notes of the fields.
 * @param {HTMLFormElement} form The rendered form
 * @param {object} formDef Its definition
 */
export function decorateSiteFields(form, formDef) {
  if (!form || !formDef) return;
  const fields = indexFields(formDef);
  form.querySelectorAll('.field-wrapper[data-id]').forEach((wrapper) => {
    const fd = fields.get(wrapper.dataset.id);
    if (!fd) return;
    styleButton(wrapper, fd);
    alignField(wrapper, fd);
  });
  form.querySelectorAll('a[target="_blank"]').forEach(announceNewTab);
}

// site addition: one step of the site's decoration; a failure is reported (without field
// values) and the other steps still run
async function siteStep(name, step) {
  try {
    await step();
  } catch (e) {
    // eslint-disable-next-line no-console
    console.warn(`[form] ${name} could not be applied`);
  }
}

/**
 * site addition: the site's behaviour of a rendered form (tcs-*.js): the Submit URL first (so
 * a failure of a later step never leaves the form on the AEM submit action), then Button Link
 * and style, Dropdown alignment, links opening a new tab announced, Show only if and the TCS
 * theme. Also run by scripts/form-editor-support.js after a Universal Editor update.
 * @param {HTMLElement} block The form block
 * @param {HTMLFormElement} form The rendered form
 * @param {object} formDef Its definition
 */
export async function decorateSite(block, form, formDef) {
  if (!form || !formDef) return;
  await siteStep('Submit URL', () => useSubmitUrl(form, formDef, block));
  await siteStep('Submit outcome', () => showSubmitOutcomes(form));
  await siteStep('Field decoration', () => decorateSiteFields(form, formDef));
  await siteStep('Show only if', () => applyConditions(form, formDef));
  await siteStep('TCS theme', () => decorateTcsForm(block, formDef));
}

export default async function decorate(block) {
  // site addition: the labels and messages of the site (placeholders) are read while the form
  // definition loads, so components render with them
  const placeholders = loadPlaceholders();
  let container = block.querySelector('a[href]');
  let formDef;
  let pathname;
  if (container) {
    ({ pathname } = new URL(container.href));
    formDef = await fetchForm(container.href);
  } else {
    ({ container, formDef } = extractFormDefinition(block));
  }
  let form;
  let afbForm;
  if (formDef) {
    await placeholders; // site addition
    ({ form, afbForm } = await setupForm(formDef, {
      pathname,
      block,
      editMode: block.classList.contains('edit-mode'),
    }));
    container.replaceWith(form);
    await decorateSite(block, form, formDef); // site addition
  }
  return { form, afbForm };
}
