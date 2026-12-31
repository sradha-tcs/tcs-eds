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
// site change: the forms block lives in blocks/tcs-content/form (TCS group folder)
import decorate, {
  generateFormRendition, fetchForm, loadFormCustomStyles, resolveFormTheme,
  decorateSiteFields, // site addition
} from '../blocks/tcs-content/form/form.js';
// site addition: the TCS header, labels in fields, counters and Show only if after updates
import { decorateTcsForm } from '../blocks/tcs-content/form/tcs-theme.js';
import { applyConditions } from '../blocks/tcs-content/form/tcs-conditions.js';
import { loadCSS } from './aem.js';
import { handleAccordionNavigation } from '../blocks/tcs-content/form/components/accordion/accordion.js';
import { createButton as createRepeatButton } from '../blocks/tcs-content/form/components/repeat/repeat.js';

window.currentMode = 'preview';
let activeWizardStep;
let activeAccordionPanel;
const OOTBViewTypeComponentsWithoutModel = ['wizard', 'toggleable-link', 'modal'];

// site addition: the accordion and modal models are form-accordion and form-modal here, so their
// ids don't collide with the site's own accordion and modal blocks
const SITE_MODEL_IDS = { accordion: 'form-accordion', modal: 'form-modal' };

// site addition: text components with their own dialog (annotated as a component, not as a
// rich text Text): the model and the label in the content tree
const SITE_TEXT_COMPONENTS = {
  'contact-card': (fd) => ({
    model: 'contact-card',
    label: `Contact Card: ${fd.properties?.contactName || fd.contactName || fd.label?.value || fd.name}`,
  }),
};

// site addition: the definition each form block was rendered from (healing, rendering again)
const formDefs = new WeakMap();

export function getItems(container) {
  if (container[':itemsOrder'] && container[':items']) {
    return container[':itemsOrder'].map((itemKey) => container[':items'][itemKey]);
  }
  return [];
}

export function getFieldById(panel, id, formFieldMap) {
  let field;

  if (panel.id === id) {
    field = panel;
  } else if (formFieldMap[id]) {
    field = formFieldMap[id];
  } else {
    const items = getItems(panel);
    items.forEach((item) => {
      formFieldMap[item.id] = item;
      if (item.id === id) {
        field = item;
      } else if (item.fieldType === 'panel') {
        field = getFieldById(item, id, formFieldMap);
      }
    });
  }
  return field;
}

export function handleWizardNavigation(wizardEl, navigateTo) {
  const existingSelectedEl = wizardEl.querySelector('.current-wizard-step');
  existingSelectedEl.classList.remove('current-wizard-step');
  navigateTo.classList.add('current-wizard-step');
  activeWizardStep = navigateTo.dataset.id;
  const navigateToMenuItem = wizardEl.querySelector(`li[data-index="${navigateTo.dataset.index}"]`);
  const currentMenuItem = wizardEl.querySelector('.wizard-menu-active-item');
  currentMenuItem.classList.remove('wizard-menu-active-item');
  navigateToMenuItem.classList.add('wizard-menu-active-item');
}

function handleAccordionNavigationInEditor(accordionEl, navigateTo) {
  handleAccordionNavigation(accordionEl, navigateTo, true);
  activeAccordionPanel = navigateTo.dataset.id;
}

function annotateFormFragment(fragmentFieldWrapper, fragmentDefinition) {
  if (!fragmentFieldWrapper || !fragmentDefinition || !fragmentDefinition.properties) {
    console.warn('Invalid arguments passed to annotateFormFragment');
    return;
  }
  if (!fragmentDefinition.properties['fd:path']) {
    console.warn('Missing fd:path in fragmentDefinition properties');
    return;
  }
  fragmentFieldWrapper.classList.add('fragment-wrapper', 'edit-mode');
  fragmentFieldWrapper.setAttribute('data-aue-type', 'component');
  fragmentFieldWrapper.setAttribute('data-aue-resource', `urn:aemconnection:${fragmentDefinition.properties['fd:path']}`);
  fragmentFieldWrapper.setAttribute('data-aue-model', 'form-fragment');
  fragmentFieldWrapper.setAttribute('data-aue-label', fragmentDefinition.label?.value || fragmentDefinition.name);
}

function getPropertyModel(fd) {
  let model; // site change: mapped through SITE_MODEL_IDS
  if (!fd[':type'] || fd[':type'].startsWith('core/fd/components') || OOTBViewTypeComponentsWithoutModel.includes(fd[':type'])) {
    model = fd.fieldType === 'image' || fd.fieldType === 'button' ? `form-${fd.fieldType}` : fd.fieldType;
  } else {
    model = fd[':type'];
  }
  return SITE_MODEL_IDS[model] || model;
}

function annotateContainer(fieldWrapper, fd) {
  fieldWrapper.setAttribute('data-aue-resource', `urn:aemconnection:${fd.properties['fd:path']}`);
  fieldWrapper.setAttribute('data-aue-model', getPropertyModel(fd));
  fieldWrapper.setAttribute('data-aue-label', fd.label?.value || fd.name);
  fieldWrapper.setAttribute('data-aue-type', 'container');
  fieldWrapper.setAttribute('data-aue-behavior', 'component');
  fieldWrapper.setAttribute('data-aue-filter', 'form');
}

function annotateRepeatablePanel(fieldWrapper) {
  const hasAddButton = fieldWrapper.querySelector('.repeat-actions .item-add');
  const hasRemoveButton = fieldWrapper.querySelector('.item-remove');

  if (!hasAddButton) {
    let repeatActions = fieldWrapper.querySelector('.repeat-actions');
    if (!repeatActions) {
      repeatActions = document.createElement('div');
      repeatActions.className = 'repeat-actions';
      const legend = fieldWrapper.querySelector('legend');
      if (legend) {
        legend.insertAdjacentElement('afterend', repeatActions);
      } else {
        fieldWrapper.insertAdjacentElement('afterbegin', repeatActions);
      }
    }
    const addButton = createRepeatButton('Add', 'add');
    repeatActions.appendChild(addButton);
  }

  if (!hasRemoveButton) {
    const removeButton = createRepeatButton('Delete', 'remove');
    fieldWrapper.appendChild(removeButton);
  }
}

export function getContainerChildNodes(container, fd) {
  if (fd[':type'] === 'modal') {
    return container.querySelector('.modal-content')?.childNodes;
  }
  return container.childNodes;
}

function annotateItems(items, formDefinition, formFieldMap) {
  try {
    for (let i = items.length - 1; i >= 0; i -= 1) {
      const fieldWrapper = items[i];
      if (fieldWrapper.classList?.contains('field-wrapper')) {
        const { id } = fieldWrapper.dataset;
        const fd = getFieldById(formDefinition, id, formFieldMap);
        if (fd && fd.properties) {
          const siteText = SITE_TEXT_COMPONENTS[fd[':type']]?.(fd); // site addition
          if (siteText) {
            fieldWrapper.setAttribute('data-aue-type', 'component');
            fieldWrapper.setAttribute('data-aue-resource', `urn:aemconnection:${fd.properties['fd:path']}`);
            fieldWrapper.setAttribute('data-aue-model', siteText.model);
            fieldWrapper.setAttribute('data-aue-label', siteText.label);
            fieldWrapper.removeAttribute('data-aue-prop');
          } else if (fd.fieldType === 'plain-text') {
            fieldWrapper.setAttribute('data-aue-type', 'richtext');
            fieldWrapper.setAttribute('data-aue-behavior', 'component');
            fieldWrapper.setAttribute('data-aue-resource', `urn:aemconnection:${fd.properties['fd:path']}`);
            fieldWrapper.setAttribute('data-aue-model', getPropertyModel(fd));
            fieldWrapper.setAttribute('data-aue-label', 'Text');
            fieldWrapper.setAttribute('data-aue-prop', 'value');
          } else if (fd.fieldType === 'panel') {
            if (fd.properties['fd:fragment']) {
              annotateFormFragment(fieldWrapper, fd);
            } else {
              annotateContainer(fieldWrapper, fd);
              if (fd.repeatable === true) {
                annotateRepeatablePanel(fieldWrapper);
              }
              annotateItems(getContainerChildNodes(fieldWrapper, fd), formDefinition, formFieldMap);
              // retain wizard step selection
              if (activeWizardStep === fieldWrapper.dataset.id) {
                handleWizardNavigation(fieldWrapper.parentElement, fieldWrapper);
              }
              /* Check if this panel is in an accordion
                and should be expanded in authoring after a change */
              if (activeAccordionPanel === fieldWrapper.dataset.id && fieldWrapper.parentElement.classList.contains('accordion')) {
                handleAccordionNavigationInEditor(fieldWrapper.parentElement, fieldWrapper);
              }
            }
          } else {
            fieldWrapper.setAttribute('data-aue-type', 'component');
            fieldWrapper.setAttribute('data-aue-resource', `urn:aemconnection:${fd.properties['fd:path']}`);
            fieldWrapper.setAttribute('data-aue-model', getPropertyModel(fd));
            fieldWrapper.setAttribute('data-aue-label', fd.label?.value || fd.name);
          }
        } else {
          console.warn(`field ${id} not found in form definition`);
        }
      }
    }
  } catch (error) {
    console.error('Error while annotating form elements', error);
    window.alert('Error while annotating form elements');
  }
}

export function annotateFormForEditing(formEl, formDefinition) {
  if (document.documentElement.classList.contains('adobe-ue-edit')) {
    const block = formEl.closest('.block[data-aue-resource]');
    if (block) {
      block.setAttribute('data-aue-filter', 'form');
    }
    formEl.classList.add('edit-mode');
  }
  const formFieldMap = {};
  annotateItems(formEl.childNodes, formDefinition, formFieldMap);
}

function handleNavigation(container, resource, navigationHandler) {
  const el = container.querySelector(`[data-aue-resource='${resource}']`);
  if (!el) return;
  if (el.parentElement === container) {
    navigationHandler(container, el);
  } else {
    const directChild = Array.from(container.children)
      .find((child) => child.contains(el) || child === el);
    if (directChild) {
      navigationHandler(container, directChild);
    }
  }
}

/**
 * Event listener for aue:ui-select, selection of a component
 */
export function handleEditorSelect(event) {
  const { target, detail } = event;
  const { selected, resource } = detail;

  // Handle fragment expansion when selected
  if (target.classList.contains('fragment-wrapper') && target.classList.contains('edit-mode')) {
    target.classList.toggle('fragment-expanded', selected);
  }

  if (selected && target.closest('.wizard') && !target.classList.contains('wizard')) {
    handleNavigation(target.closest('.wizard'), resource, handleWizardNavigation);
  }
  if (selected && target.closest('.accordion')) {
    handleNavigation(target.closest('.accordion'), resource, handleAccordionNavigationInEditor);
  }
}

// site addition: renders a form block off the page (a copy of the block) and swaps the result in
// at once, so the content tree never sees a form without its fields
async function renderOffPage(block, formDef, editMode) {
  const offBlock = block.cloneNode(true);
  const holder = offBlock.querySelector('form')?.parentElement
    || offBlock.querySelector('pre')?.parentElement;
  if (!holder) return null;
  const pre = document.createElement('pre');
  const code = document.createElement('code');
  code.textContent = JSON.stringify(formDef);
  pre.appendChild(code);
  holder.replaceChildren(pre);
  await decorate(offBlock);
  const formEl = offBlock.querySelector('form');
  if (!formEl) return null;
  // eslint-disable-next-line no-use-before-define
  if (editMode) annotateFormForEditing(formEl, formDef);
  [...offBlock.attributes].forEach(({ name, value }) => block.setAttribute(name, value));
  block.replaceChildren(...offBlock.childNodes);
  formDefs.set(block, formDef);
  return { formEl, formDef };
}

async function fetchFormDef(form) {
  try {
    const formDefResp = await fetch(`${form.dataset.formpath}.model.json`);
    return await formDefResp.json();
  } catch (error) {
    // eslint-disable-next-line no-console
    console.warn('Failed to fetch form model json:', error);
    try {
      return await fetchForm(document.location.pathname);
    } catch (fallbackError) {
      // eslint-disable-next-line no-console
      console.error('Failed to fetch fallback form definition:', fallbackError);
      return null;
    }
  }
}

export async function renderFormBlock(form, editMode) {
  const block = form.closest('.block[data-aue-resource]');
  if (!block) return null; // site change: the form was removed meanwhile (section rendered again)
  if ((editMode && !block.classList.contains('edit-mode')) || !editMode) {
    block.classList.toggle('edit-mode', editMode);
    const formDef = await fetchFormDef(form);
    if (!formDef) {
      return null;
    }
    // site change: rendered off the page and swapped in (renderOffPage)
    return renderOffPage(block, formDef, editMode);
  }
  return null;
}

// site addition: a failed update renders the whole form again from its model
async function renderAgain(block) {
  const form = block?.querySelector('form');
  if (!form) return false;
  const formDef = (form.dataset.formpath && await fetchFormDef(form)) || formDefs.get(block);
  if (!formDef) return false;
  const editMode = window.currentMode !== 'preview';
  block.classList.toggle('edit-mode', editMode);
  return !!(await renderOffPage(block, formDef, editMode));
}

// site addition: fields that lost their annotations (e.g. after a move) are annotated again once
// the changes settle
let healTimer;
function healForms() {
  window.clearTimeout(healTimer);
  healTimer = window.setTimeout(() => {
    if (window.currentMode === 'preview') return;
    document.querySelectorAll('.block[data-aue-model="form"][data-aue-resource]').forEach((block) => {
      const formEl = block.querySelector('form');
      const formDef = formDefs.get(block);
      if (!formEl || !formDef) return;
      if (formEl.querySelector('.field-wrapper[data-id]:not([data-aue-resource])')) {
        annotateFormForEditing(formEl, formDef);
      }
    });
  }, 400);
}

async function annotateFormsForEditing(forms) {
  if (typeof window.currentMode !== 'undefined' && window.currentMode === 'preview') return;
  forms.forEach(async (form) => {
    const { formEl, formDef } = (await renderFormBlock(form, true)) || {};
    if (formEl && formDef) {
      annotateFormForEditing(formEl, formDef);
    }
  });
}

// site addition: annotates the forms of a section or main that was rendered again
export function instrumentFormsIn(root) {
  const forms = root?.querySelectorAll?.('form') || [];
  if (forms.length) annotateFormsForEditing(forms);
}

async function instrumentForms(mutationsList) {
  const formsEl = [];
  mutationsList.forEach((mutation) => {
    // Check if the mutation type is 'childList' and if nodes are added
    if (mutation.type === 'childList' && mutation.addedNodes.length) {
      mutation.addedNodes.forEach((node) => {
        // Check if the added node is a form element
        if (node.nodeName.toLowerCase() === 'form') {
          formsEl.push(node);
        }
      });
    }
  });
  annotateFormsForEditing(formsEl);
}

function cleanUp(content) {
  const formDef = content.replaceAll('^(([^<>()\\\\[\\\\]\\\\\\\\.,;:\\\\s@\\"]+(\\\\.[^<>()\\\\[\\\\]\\\\\\\\.,;:\\\\s@\\"]+)*)|(\\".+\\"))@((\\\\[[0-9]{1,3}\\\\.[0-9]{1,3}\\\\.[0-9]{1,3}\\\\.[0-9]{1,3}])|(([a-zA-Z\\\\-0-9]+\\\\.)\\+[a-zA-Z]{2,}))$', '');
  return formDef?.replace(/\x83\n|\n|\s\s+/g, '');
}

function decode(rawContent) {
  const content = rawContent.trim();
  if (content.startsWith('"') && content.endsWith('"')) {
    // In the new 'jsonString' context, Server side code comes as a string with escaped characters,
    // hence the double parse
    return JSON.parse(JSON.parse(content));
  }
  return JSON.parse(cleanUp(content));
}

export async function applyChanges(event) {
  // redecorate default content and blocks on patches (in the properties rail)
  const { detail } = event;

  const resource = detail?.request?.target?.resource // update, patch components
    || detail?.request?.target?.container?.resource // update, patch, add to sections
    || detail?.request?.to?.container?.resource; // move in sections
  if (!resource) return false;
  const updates = detail?.response?.updates;
  if (!updates.length) return false;
  const { content } = updates[0];
  if (!content) return false;

  const parsedUpdate = new DOMParser().parseFromString(content, 'text/html');
  let element = document.querySelector(`[data-aue-resource="${resource}"]`);

  if (element) {
    const block = element.parentElement?.closest('.block[data-aue-resource]') || element?.closest('.block[data-aue-resource]');
    if (block) {
      const blockResource = block.getAttribute('data-aue-resource');
      const newBlock = parsedUpdate.querySelector(`[data-aue-resource="${blockResource}"]`);
      if (block.dataset.aueModel === 'form') {
        const newContainer = newBlock.querySelector('pre');
        const codeEl = newContainer?.querySelector('code');
        const jsonContent = codeEl?.textContent;
        if (jsonContent) {
          const formDef = decode(jsonContent);
          const { themeClass = '', cssPath = '' } = resolveFormTheme(formDef?.properties);
          if ((block.dataset.formStyle ?? '') !== cssPath
            || (block.dataset.formTheme ?? '') !== themeClass) {
            loadFormCustomStyles(formDef, block);
          }
          if (element.classList.contains('panel-wrapper')) {
            element = element.parentNode;
          }
          const parent = element.closest('.panel-wrapper') || element.closest('form') || element.querySelector('form');
          const parentDef = getFieldById(formDef, parent?.dataset.id, {});
          // site change: a parent that isn't found renders the whole form again (renderAgain)
          if (!parent || !parentDef) return renderAgain(block);
          if (parent.hasAttribute('data-component-status')) {
            parent.removeAttribute('data-component-status');
          }
          // site change: rendered and annotated off the page, then swapped in at once
          const offParent = parent.cloneNode(false);
          try {
            await generateFormRendition(parentDef, offParent, formDef?.id, getItems);
            annotateItems(getContainerChildNodes(offParent, parentDef), formDef, {});
          } catch (error) {
            // eslint-disable-next-line no-console
            console.warn('Form update failed, rendering the form again:', error);
            return renderAgain(block);
          }
          parent.replaceChildren(...offParent.childNodes);
          // site addition: the TCS decoration of the new fields and the form
          formDefs.set(block, formDef);
          const formEl = block.querySelector('form');
          decorateSiteFields(formEl, formDef);
          applyConditions(formEl, formDef);
          await decorateTcsForm(block, formDef);
          healForms();
          return true;
        }
        return false;
      }
    }
  }
  return true;
}

export function attachEventListners(main) {
  [
    'aue:content-patch',
    'aue:content-update',
    'aue:content-add',
    'aue:content-move',
    'aue:content-remove',
  ].forEach((eventType) => main?.addEventListener(eventType, async (event) => {
    event.stopPropagation();
    const applied = await applyChanges(event);
    if (!applied) window.location.reload();
  }));

  main?.addEventListener('aue:ui-select', handleEditorSelect);

  document.body.addEventListener('aue:ui-preview', () => {
    window.currentMode = 'preview';
    const forms = document.querySelectorAll('form');
    forms.forEach(async (form) => {
      await renderFormBlock(form, false);
    });
  });

  const ueEditModeHandler = () => {
    window.currentMode = 'edit';
    const forms = document.querySelectorAll('form');
    annotateFormsForEditing(forms);
  };

  if (document.documentElement.classList.contains('adobe-ue-edit')) {
    ueEditModeHandler();
  }
  document.body.addEventListener('aue:ui-edit', ueEditModeHandler);
}

const observer = new MutationObserver(instrumentForms);
observer.observe(document, { childList: true, subtree: true, attributeFilter: ['form'] });
loadCSS(`${window.hlx.codeBasePath}/scripts/form-editor-support.css`);
