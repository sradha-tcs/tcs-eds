/* eslint-disable one-var */
/** ***********************************************************************
 * ADOBE CONFIDENTIAL
 * ___________________
 *
 * Copyright 2024 Adobe
 * All Rights Reserved.
 *
 * NOTICE: All information contained herein is, and remains
 * the property of Adobe and its suppliers, if any. The intellectual
 * and technical concepts contained herein are proprietary to Adobe
 * and its suppliers and are protected by all applicable intellectual
 * property laws, including trade secret and copyright laws.
 * Dissemination of this information or reproduction of this material
 * is strictly forbidden unless prior written permission is obtained
 * from Adobe.

 * Adobe permits you to use and modify this file solely in accordance with
 * the terms of the Adobe license agreement accompanying it.
 ************************************************************************ */
import { submitSuccess, submitFailure } from '../submit.js';
import {
  createHelpText,
  createLabel,
  updateOrCreateInvalidMsg,
  createDropdownUsingEnum,
  fetchData,
} from '../util.js';
import registerCustomFunctions, { preloadFunctionScripts } from './functionRegistration.js';
import { LOG_LEVEL } from '../constant.js';

// site change: the site does not use Adobe's File Attachment, Form Image, Radio Group, Checkbox
// Group, Rating, Modal, CAPTCHA or repeatable panels; their view updates were removed

const formSubscriptions = {};
import { formModels } from '../tcs-models.js'; // site change: shared with the site code (tcs-utils.js)

function disableElement(el, value) {
  el.toggleAttribute('disabled', value === true);
  el.toggleAttribute('aria-readonly', value === true);
}

function compare(fieldVal, htmlVal, type) {
  if (type === 'number') {
    return fieldVal === Number(htmlVal);
  }
  if (type === 'boolean') {
    return fieldVal?.toString() === htmlVal;
  }
  return fieldVal === htmlVal;
}

function handleActiveChild(id, form) {
  form.querySelectorAll('[data-active="true"]').forEach((ele) => ele.removeAttribute('data-active'));
  const field = form.querySelector(`#${id}`);
  if (field) {
    field.closest('.field-wrapper').dataset.active = true;
    field.focus();
    // prevent scroll into view when user clicks on a field.
    if (document.activeElement !== field && !field.contains(document.activeElement)) {
      field.scrollIntoView({ behavior: 'smooth' });
    }
  }
}

// site change: no repeatable panels, so no pending renditions to wait for
export async function fieldChanged(payload, form) {
  const { changes, field: fieldModel } = payload;
  const {
    id, fieldType, readOnly, type, displayValue, displayFormat, displayValueExpression,
    activeChild,
  } = fieldModel;
  const field = form.querySelector(`#${id}`);
  if (!field) return;
  const fieldWrapper = field?.closest('.field-wrapper');
  changes.forEach((change) => {
    const { propertyName, currentValue } = change;
    switch (propertyName) {
      case 'required':
        if (currentValue === true) {
          fieldWrapper.dataset.required = '';
        } else {
          fieldWrapper.removeAttribute('data-required');
        }
        break;
      case 'validationMessage':
        {
          const { validity } = payload.field;
          if (field.setCustomValidity) {
            if (currentValue && validity && validity.valid === false) {
              field.setCustomValidity(currentValue);
              updateOrCreateInvalidMsg(field, currentValue);
            } else if (!currentValue) {
              // Model says field is valid; clear DOM validation state
              field.setCustomValidity('');
              updateOrCreateInvalidMsg(field, '');
            }
          }
        }
        break;
      case 'value':
        // Handle undefined currentValue to prevent "undefined" appearing in form fields
        // eslint-disable-next-line no-case-declarations
        const valueToSet = currentValue === undefined ? '' : currentValue;

        if (['number', 'date', 'text', 'email'].includes(field.type) && (displayFormat || displayValueExpression)) {
          field.setAttribute('edit-value', valueToSet);
          field.setAttribute('display-value', displayValue);
          if (document.activeElement !== field) {
            // Native date/number inputs reject formatted text and clear themselves,
            // so only write displayValue while the input is in its text (display) mode.
            if (field.type === 'text') {
              field.value = displayValue;
            } else if (field.value !== String(valueToSet)) {
              field.value = valueToSet;
            }
          }
        } else if (fieldType === 'checkbox') {
          field.checked = compare(valueToSet, field.value, type);
        } else if (fieldType === 'plain-text') {
          field.innerHTML = valueToSet;
        } else {
          field.value = valueToSet;
        }
        break;
      case 'visible':
        fieldWrapper.dataset.visible = currentValue;
        break;
      case 'enabled':
        // If a drop-down is readOnly then it should remain disabled.
        if (fieldType === 'drop-down') {
          if (readOnly === false) {
            disableElement(field, !currentValue);
          }
        } else {
          field.toggleAttribute('disabled', currentValue === false);
        }
        break;
      case 'readOnly':
        if (fieldType === 'drop-down') {
          disableElement(field, currentValue);
        } else {
          field.toggleAttribute('disabled', currentValue === true);
        }
        break;
      case 'label':
        if (fieldWrapper) {
          let labelEl = fieldWrapper.querySelector('.field-label');
          if (labelEl) {
            labelEl.textContent = currentValue.value;
            labelEl.setAttribute('data-visible', currentValue.visible);
          } else if (fieldType === 'button') {
            field.textContent = currentValue.value;
          } else if (currentValue.value !== '') {
            labelEl = createLabel({
              id,
              label: currentValue,
            });
            fieldWrapper.prepend(labelEl);
          }
        }
        break;
      case 'description':
        if (fieldWrapper) {
          let descriptionEl = fieldWrapper.querySelector('.field-description');
          if (descriptionEl) {
            descriptionEl.innerHTML = currentValue;
          } else if (currentValue !== '') {
            descriptionEl = createHelpText({
              id,
              description: currentValue,
            });
            fieldWrapper.append(descriptionEl);
          }
        }
        break;
      case 'activeChild': handleActiveChild(activeChild, form);
        break;
      case 'valid':
        if (currentValue === true) {
          updateOrCreateInvalidMsg(field, '');
          if (field.validity?.customError) {
            field?.setCustomValidity('');
          }
        } else if (currentValue === false) {
          // Field is invalid, display the model's validation message
          const validationMessage = fieldModel.validationMessage || fieldModel.errorMessage;
          if (validationMessage) {
            field?.setCustomValidity(validationMessage);
            updateOrCreateInvalidMsg(field, validationMessage);
          }
        }
        break;
      case 'enum':
      case 'enumNames':
        if (fieldType === 'drop-down') {
          createDropdownUsingEnum(fieldModel, field);
        }
        break;
      default:
        break;
    }
  });
}

function formChanged(payload, form) {
  const { changes } = payload;
  changes.forEach((change) => {
    const { propertyName, currentValue } = change;
    switch (propertyName) {
      case 'activeChild': handleActiveChild(currentValue?.id, form);
        break;
      default:
        break;
    }
  });
}

function handleRuleEngineEvent(e, form) {
  const { type, payload } = e;
  if (type === 'fieldChanged') {
    fieldChanged(payload, form);
  } else if (type === 'change') {
    formChanged(payload, form);
  } else if (type === 'submitSuccess') {
    submitSuccess(e, form);
  } else if (type === 'submitFailure') {
    submitFailure(e, form);
  }
}

function applyRuleEngine(htmlForm, form) {
  htmlForm.addEventListener('change', (e) => {
    const field = e.target;
    const { value, checked } = field;
    const { id } = field.closest('.field-wrapper').dataset;
    if (field.type === 'checkbox') {
      form.getElement(id).value = checked ? value : field.dataset.uncheckedValue;
    } else {
      form.getElement(id).value = value;
    }
    // console.log(JSON.stringify(form.exportData(), null, 2));
  });

  htmlForm.addEventListener('focusin', (e) => {
    const field = e.target;
    let { id } = field;
    if (field?.type === 'checkbox') {
      id = field.closest('.field-wrapper').dataset.id;
    }
    form.getElement(id)?.focus();
  });

  htmlForm.addEventListener('click', (e) => {
    if (e.target.tagName === 'BUTTON') {
      const element = form.getElement(e.target.id);
      if (element) {
        element.dispatch({ type: 'click' });
      }
    }
  });
}

// Field property names in fieldChanged payload (af2-web-runtime)
const FIELD_CHANGE_PROPERTIES = new Set([
  'activeChild', 'checked', 'description', 'enabled', 'enum', 'enumNames',
  'errorMessage', 'items', 'label', 'maximum', 'minimum', 'readOnly',
  'required', 'valid', 'validationMessage', 'validity', 'value', 'visible',
]);

function applyFieldChangeToFormModel(form, payload, onlyNotifyView = false) {
  const { changes } = payload;
  const fieldId = payload.field?.id;
  if (form && fieldId) {
    const element = form.getElement(fieldId);
    if (!element) return;
    try {
      if (onlyNotifyView) {
        /* eslint-disable-next-line no-underscore-dangle */
        element._onlyViewNotify = true;
      }
      changes?.forEach((change) => {
        const { propertyName, currentValue } = change;
        if (propertyName.startsWith('properties.')) {
          element.properties[propertyName.split('properties.')[1]] = currentValue;
        } else if (FIELD_CHANGE_PROPERTIES.has(propertyName)) {
          try {
            element[propertyName] = currentValue;
          } catch (err) {
            // Fallback for read-only properties; update model via _setProperty
            /* eslint-disable-next-line no-underscore-dangle */
            if (typeof element._setProperty === 'function') {
              /* eslint-disable-next-line no-underscore-dangle */
              element._setProperty(propertyName, currentValue);
            }
          }
        }
      });
    } finally {
      if (onlyNotifyView) {
        /* eslint-disable-next-line no-underscore-dangle */
        element._onlyViewNotify = false;
      }
    }
  }
}

export async function loadRuleEngine(formDef, htmlForm, data) {
  const ruleEngine = await import('./model/afb-runtime.min.js');
  const form = ruleEngine.restoreFormInstance(formDef, data, { logLevel: LOG_LEVEL });
  window.myForm = form;
  formModels[htmlForm.dataset?.id] = form;
  const subscriptions = formSubscriptions[htmlForm.dataset?.id];
  form.subscribe((e) => {
    handleRuleEngineEvent(e, htmlForm);
    const fieldId = e.payload?.field?.id;
    if (fieldId) {
      const subs = formSubscriptions[htmlForm.dataset?.id];
      const sub = subs?.get(fieldId);
      if (sub?.listenChanges) {
        try {
          sub.callback(sub.fieldDiv, e.payload.field, 'change', e.payload);
        } catch (err) {
          console.error(`Error in subscription callback for field "${fieldId}":`, err);
        }
      }
    }
  }, 'fieldChanged');
  form.subscribe((e) => {
    handleRuleEngineEvent(e, htmlForm);
  }, 'change');
  form.subscribe((e) => {
    handleRuleEngineEvent(e, htmlForm);
  }, 'submitSuccess');
  form.subscribe((e) => {
    handleRuleEngineEvent(e, htmlForm);
  }, 'submitFailure');
  form.subscribe((e) => {
    handleRuleEngineEvent(e, htmlForm);
  }, 'submitError');
  applyRuleEngine(htmlForm, form);
  if (subscriptions) {
    subscriptions.forEach((subscription, id) => {
      const { callback, fieldDiv } = subscription;
      const model = form.getElement(id);
      callback(fieldDiv, model, 'register');
    });
  }
  form.dispatch(new CustomEvent('formViewInitialized'));
}

async function initializeRuleEngineWorker(formDef, renderHTMLForm) {
  if (typeof Worker === 'undefined') {
    // No worker: fetch prefill only when enabled (worker path does the same in RuleEngineWorker.js)
    const needsPrefill = formDef?.properties?.['fd:formDataEnabled'] === true;
    const data = needsPrefill ? await fetchData(formDef?.id, window.location.search || '') : null;
    const ruleEngine = await import('./model/afb-runtime.min.js');
    const formDefWithData = { ...formDef, ...(data != null && { data }) };
    const afbForm = ruleEngine.createFormInstance(formDefWithData, undefined, LOG_LEVEL);
    const formState = afbForm.getState(true);
    const response = await renderHTMLForm(formState, data);
    if (response?.form) {
      // Wire DOM events to the model, same as the worker path does after restoreState.
      // dataset.id must be set before loadRuleEngine keys into formModels.
      response.form.dataset.id = formDef.id;
      await loadRuleEngine(
        formState,
        response.form,
        data,
      );
    }
    return { ...response, afbForm: formModels[formDef.id] ?? afbForm };
  }
  const myWorker = new Worker(`${window.hlx.codeBasePath}/blocks/tcs-content/form/rules/RuleEngineWorker.js` /* site change: TCS group folder */, { type: 'module' });
  // Pass the current URL to the worker for log level determination
  const currentUrl = window.location.href;
  // Trigger the worker to start form initialization
  myWorker.postMessage({
    name: 'createFormInstance',
    payload: {
      ...formDef,
      search: window.location.search || '',
    },
    codeBasePath: window.hlx.codeBasePath,
    url: currentUrl, // Pass URL for log level determination
  });

  return new Promise((resolve) => {
    let form,
      data;
    myWorker.addEventListener('message', async (e) => {
      // main thread starts html rendering
      if (e.data.name === 'renderForm') {
        const response = await renderHTMLForm(e.data.payload);
        form = response.form;
        data = response.data;
        form?.classList.add('loading');
        // informing the worker that html form rendition is complete
        myWorker.postMessage({
          name: 'decorated',
        });
        resolve({ ...response, afbForm: null });
      }

      if (e.data.name === 'restoreState') {
        const { state } = e.data.payload;
        loadRuleEngine(state, form, data);
      }

      if (e.data.name === 'applyFieldChanges') {
        const { fieldChanges: changes } = e.data.payload;
        const formModel = formModels[form?.dataset?.id];
        if (Array.isArray(changes)) {
          if (form && formModel) {
            await changes.reduce(
              (promise, payload) => promise.then(async () => {
                await fieldChanged(payload, form);
                applyFieldChangeToFormModel(formModel, payload, true);
              }),
              Promise.resolve(),
            );
          }
        } else if (changes) {
          await fieldChanged(changes, form);
          if (formModel) applyFieldChangeToFormModel(formModel, changes, true);
        }
      }

      if (e.data.name === 'applyLiveFormChange') {
        const { payload } = e.data;
        const { changes } = payload;
        const formModel = formModels[form?.dataset?.id];
        if (formModel) {
          changes?.forEach((change) => {
            const { propertyName, currentValue } = change;
            if (propertyName.includes('properties.')) {
              const key = propertyName.split('properties.')[1];
              formModel.getPropertiesManager().updateSimpleProperty(key, currentValue);
            }
          });
        }
      }

      if (e.data.name === 'sync-complete') {
        form?.classList.remove('loading');
      }
    });
  });
}

export async function initAdaptiveForm(formDef, createForm) {
  preloadFunctionScripts(formDef?.properties?.customFunctionsPath, window.hlx?.codeBasePath);
  await registerCustomFunctions(formDef?.properties?.customFunctionsPath || '/blocks/tcs-content/form/functions.js' /* site change: TCS group folder */, window.hlx?.codeBasePath);
  const response = await initializeRuleEngineWorker(formDef, createForm);
  return { form: response?.form, afbForm: response?.afbForm };
}

/**
 * Registers a custom component callback for a form field.
 *
 * Always use `{ listenChanges: true }` for new components. The callback is invoked:
 * - Once with eventType='register' when the form model is ready
 * - On every fieldChanged event with eventType='change' (when listenChanges is true)
 *
 * For panel/container components that watch child items, call `subscribe()` on each
 * child's DOM wrapper element inside the parent's 'register' callback. Use the
 * `[data-id="..."]` selector to find child wrappers (not `#id` which targets inputs).
 *
 * @param {HTMLElement} fieldDiv - The field's DOM wrapper. Must have `dataset.id`
 *   matching the field model's id (set automatically by createFieldWrapper).
 * @param {string} formId - The form's identifier (`htmlForm.dataset.id`).
 * @param {Function} callback - Invoked as:
 *   - Register: `callback(fieldDiv, fieldModel, 'register')`
 *   - Change:   `callback(fieldDiv, fieldModel, 'change', payload)`
 *     where `payload.changes` is an array of `{propertyName, currentValue, prevValue}`.
 * @param {Object} [options]
 * @param {boolean} [options.listenChanges=false] - When true, forward fieldChanged
 *   events to this callback. Always set to true for new components.
 *
 * @example
 * // Recommended: register + change forwarding
 * subscribe(fieldDiv, formId, (el, model, eventType, payload) => {
 *   if (eventType === 'register') {
 *     // one-time setup
 *   } else if (eventType === 'change') {
 *     payload?.changes?.forEach((change) => {
 *       // handle property changes (value, enum, visible, etc.)
 *     });
 *   }
 * }, { listenChanges: true });
 *
 * @example
 * // Panel with child subscriptions (no model.subscribe needed):
 * subscribe(panelEl, formId, (el, model, eventType) => {
 *   if (eventType === 'register') {
 *     const checkbox = model.items?.find(i => i.fieldType === 'checkbox');
 *     if (checkbox) {
 *       const childWrapper = el.querySelector(`[data-id="${checkbox.id}"]`);
 *       subscribe(childWrapper, formId, (_el, _m, childEvt, childPayload) => {
 *         if (childEvt === 'change') { handleChildChanges(childPayload); }
 *       }, { listenChanges: true });
 *     }
 *   }
 * }, { listenChanges: true });
 */
export function subscribe(fieldDiv, formId, callback, options) {
  if (callback) {
    // Check if a subscription map already exists for this form
    let subscriptions = formSubscriptions[formId];
    if (!subscriptions) {
      subscriptions = new Map();
      formSubscriptions[formId] = subscriptions;
    }
    // In case of custom components inside repeatable panels,
    //  the subscribe callback is triggered after form is initialised
    if (formModels[formId]) {
      const form = formModels[formId];
      callback(fieldDiv, form.getElement(fieldDiv?.dataset?.id), 'register');
    }
    const listenChanges = options?.listenChanges === true;
    // Add the new subscription to the existing map
    subscriptions.set(fieldDiv?.dataset?.id, { callback, fieldDiv, listenChanges });
  }
}

// site addition: the form model of a rendered form (htmlForm.dataset.id), for the site's
// submit, Show only if and Saved Entries code (tcs-submit.js, tcs-conditions.js); undefined
// until the rules engine has restored the form in the main thread
export function getFormModel(formId) {
  return formModels[formId];
}
