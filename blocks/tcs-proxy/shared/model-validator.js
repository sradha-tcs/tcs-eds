#!/usr/bin/env node
/* eslint-env node */
/* eslint-disable no-console, import/no-unresolved, import/no-extraneous-dependencies */
/* eslint-disable max-len -- build-time tool; report messages are kept on one line */
/*
 * TCS proxy components: model validation and Adobe upstream comparison (Node only).
 * Read-only: never writes models; `compare --out` writes only the report file.
 *
 *   node blocks/tcs-proxy/shared/model-validator.js validate
 *     Composes every proxy listed in upstream-manifest.json and checks the Adobe files,
 *     the TCS extensions, the registration files and the generated component-*.json files.
 *     Adobe components replaced by a standalone TCS block (replacedByBlocks) are checked too:
 *     their block file references no Adobe file and Adobe's file stays fingerprinted.
 *     Exit code 1 on any failure. Runs after `npm run build:json` (postbuild:json).
 *
 *   node blocks/tcs-proxy/shared/model-validator.js verify-baseline
 *     Confirms each Adobe model file is byte-identical to Adobe's file at the recorded
 *     baseline ref (needs network).
 *
 *   node blocks/tcs-proxy/shared/model-validator.js compare
 *       [--ref <git ref>] [--dir <folder>] [--out <report.md|report.json>]
 *     Compares a newer Adobe boilerplate (GitHub ref, default "main", or a local folder
 *     holding the models/_*.json files) with the baseline and reports added, removed and
 *     changed properties, defaults, validation rules and conflicts with the TCS extensions.
 *     Exit code 2 when there are conflicts or breaking changes to review.
 */
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import {
  basename, dirname, extname, relative, resolve,
} from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  CompositionError, FIELD_OVERRIDE_KEYS, REF_KEY, clone, composeProxy, createReader,
} from './model-composer.js';

const here = dirname(fileURLToPath(import.meta.url));
export const root = resolve(here, '../../..');
const manifestPath = resolve(here, 'upstream-manifest.json');
const rel = (abs) => relative(root, abs).split('\\').join('/');
const abs = (repoPath) => resolve(root, repoPath);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const sha256 = (text) => createHash('sha256').update(text).digest('hex');
const GENERATED = {
  models: 'component-models.json',
  definitions: 'component-definition.json',
  filters: 'component-filters.json',
};

/* ---------------------------------------------------------------- field schema */

export const SUPPORTED_COMPONENTS = new Set([
  'aem-content', 'aem-content-fragment', 'aem-experience-fragment', 'aem-tag', 'boolean',
  'checkbox-group', 'container', 'date-time', 'multiselect', 'number', 'radio-group',
  'reference', 'richtext', 'select', 'tab', 'text', 'textarea',
]);
const FIELD_KEYS = new Set([
  'component', 'name', 'label', 'description', 'valueType', 'value', 'multi', 'required',
  'readOnly', 'hidden', 'condition', 'validation', 'options', 'placeholder', 'rootPath',
  'collapsible', 'fields', 'maxSize', 'emptyOption',
]);
const VALUE_TYPES = new Set(['string', 'string[]', 'number', 'date', 'boolean']);
const OPTION_COMPONENTS = new Set(['select', 'multiselect', 'radio-group', 'checkbox-group']);
const MULTI_VALUE_COMPONENTS = new Set(['multiselect', 'checkbox-group']);
const PROXY_TOP_LEVEL_KEYS = new Set(['models', 'filters', 'definitions']);
const MODEL_KEYS = new Set(['id', 'fields']);

const flattenOptions = (options = []) => options.flatMap((option) => (
  Array.isArray(option.children) ? flattenOptions(option.children) : [option]));

function conditionVars(node, found = new Set()) {
  if (Array.isArray(node)) node.forEach((item) => conditionVars(item, found));
  else if (node && typeof node === 'object') {
    Object.entries(node).forEach(([key, value]) => {
      if (key === 'var') {
        const name = Array.isArray(value) ? value[0] : value;
        if (typeof name === 'string') found.add(name.split('.')[0]);
      } else conditionVars(value, found);
    });
  }
  return found;
}

/** Problems with one field definition, as strings. */
export function fieldProblems(field) {
  const problems = [];
  if (!field || typeof field !== 'object' || Array.isArray(field)) return ['is not an object'];
  if (REF_KEY in field) return ['contains an unresolved "..." reference'];
  ['component', 'name', 'label'].forEach((key) => {
    if (typeof field[key] !== 'string' || !field[key]) problems.push(`missing "${key}"`);
  });
  if (field.component && !SUPPORTED_COMPONENTS.has(field.component)) problems.push(`unsupported component "${field.component}"`);
  Object.keys(field).filter((key) => !FIELD_KEYS.has(key)).forEach((key) => problems.push(`unknown property "${key}"`));
  if ('valueType' in field && !VALUE_TYPES.has(field.valueType)) problems.push(`unsupported valueType "${field.valueType}"`);
  ['multi', 'required', 'readOnly', 'hidden'].forEach((key) => {
    if (key in field && typeof field[key] !== 'boolean') problems.push(`"${key}" must be true or false`);
  });
  if (field.validation !== undefined) {
    if (typeof field.validation !== 'object' || Array.isArray(field.validation)) problems.push('"validation" must be an object');
    else if (field.validation.regExp !== undefined) {
      try {
        RegExp(field.validation.regExp);
      } catch (error) {
        problems.push(`invalid validation.regExp (${error.message})`);
      }
    }
  }
  if (OPTION_COMPONENTS.has(field.component)) {
    if (!Array.isArray(field.options) || !field.options.length) problems.push(`"${field.component}" needs options`);
    else {
      const options = flattenOptions(field.options);
      options.forEach((option, index) => {
        if (typeof option.name !== 'string' || !('value' in option)) problems.push(`option ${index + 1} needs "name" and "value"`);
      });
      const values = options.map((option) => option.value);
      values.filter((value, index) => values.indexOf(value) !== index)
        .forEach((value) => problems.push(`duplicate option value ${JSON.stringify(value)}`));
      if ('value' in field) {
        const defaults = Array.isArray(field.value) ? field.value : [field.value];
        if (Array.isArray(field.value) && !MULTI_VALUE_COMPONENTS.has(field.component)) problems.push('default value must not be a list');
        defaults.filter((value) => !values.includes(value))
          .forEach((value) => problems.push(`default ${JSON.stringify(value)} is not one of the options`));
      }
    }
  } else if ('options' in field) problems.push(`"options" is not used by "${field.component}"`);
  if (field.component === 'boolean' && 'value' in field && typeof field.value !== 'boolean') problems.push('boolean default must be true or false');
  if (field.component === 'number' && 'value' in field && typeof field.value !== 'number') problems.push('number default must be a number');
  return problems;
}

/** Problems with a model (fields, duplicates, condition variables), as strings. */
function modelFieldProblems(model, isTcsField) {
  const errors = [];
  const warnings = [];
  const names = (model.fields || []).map((field) => field && field.name);
  names.filter((name, index) => name && names.indexOf(name) !== index)
    .forEach((name) => errors.push(`model "${model.id}": duplicate field name "${name}"`));
  (model.fields || []).forEach((field) => {
    const target = isTcsField(field) ? errors : warnings;
    const owner = isTcsField(field) ? 'TCS' : 'Adobe';
    fieldProblems(field).forEach((problem) => target.push(`model "${model.id}", ${owner} field "${field && field.name}": ${problem}`));
    if (field && field.condition) {
      [...conditionVars(field.condition)].filter((name) => !names.includes(name))
        .forEach((name) => target.push(`model "${model.id}", ${owner} field "${field.name}": condition uses unknown field "${name}"`));
    }
  });
  return { errors, warnings };
}

/* ---------------------------------------------------------------- reporting */

function createReport() {
  const results = [];
  return {
    results,
    check(name, ok, detail = '') {
      results.push({ name, ok: Boolean(ok), detail });
      return Boolean(ok);
    },
    warn(name, detail) {
      results.push({
        name, ok: true, warning: true, detail,
      });
    },
    get failed() { return results.filter((result) => !result.ok); },
    print() {
      results.forEach((result) => {
        let tag = 'FAIL';
        if (result.ok) tag = result.warning ? 'WARN' : 'PASS';
        console.log(`${tag} ${result.name}${result.detail ? ` - ${result.detail}` : ''}`);
      });
      const checks = results.filter((result) => !result.warning);
      console.log(`\n${checks.filter((result) => result.ok).length}/${checks.length} checks passed`
        + `${results.some((result) => result.warning) ? `, ${results.filter((result) => result.warning).length} warning(s)` : ''}`);
    },
  };
}

/* ---------------------------------------------------------------- loading */

function readJsonFile(path) {
  return JSON.parse(readFileSync(path, 'utf-8'));
}

export function loadManifest() {
  return readJsonFile(manifestPath);
}

/** Every Adobe file the manifest tracks: the proxies and the components replaced by a block. */
const trackedEntries = (manifest) => [
  ...Object.entries(manifest.components || {}),
  ...Object.entries(manifest.replacedByBlocks || {}),
];

/** Every "..." reference string in a registration file, in order. */
function registrationRefs(node, found = []) {
  if (Array.isArray(node)) node.forEach((item) => registrationRefs(item, found));
  else if (node && typeof node === 'object') {
    if (typeof node[REF_KEY] === 'string') found.push(node[REF_KEY]);
    Object.entries(node).filter(([key]) => key !== REF_KEY).forEach(([, value]) => registrationRefs(value, found));
  }
  return found;
}

function listFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = resolve(dir, name);
    return statSync(path).isDirectory() ? listFiles(path) : [path];
  });
}

const allDefinitions = (doc) => (doc.groups || []).flatMap((group) => group.components || []);
const pageOf = (definition) => definition.plugins?.xwalk?.page || {};
// shared TCS dialog fields any proxy or block file may reference
const SHARED_REFS = ['models/_additional-properties.json'];

/**
 * Composes one component's proxy and compares it with the Adobe document.
 * Shared by `validate` (local Adobe file) and `compare` (newer Adobe file).
 */
export function checkComponent(key, entry, { adobeDoc, read, report }) {
  const label = `[${key}]`;
  let composed;
  try {
    composed = composeProxy(abs(entry.proxyModel), { root, read });
  } catch (error) {
    report.check(`${label} proxy model composes`, false, error instanceof CompositionError ? error.message : String(error));
    return null;
  }
  const {
    doc, refs, origins, overrides, fieldOverrides = [],
  } = composed;
  report.check(`${label} proxy model composes`, true, `${refs.length} reference(s)`);

  const extraKeys = Object.keys(doc).filter((name) => !PROXY_TOP_LEVEL_KEYS.has(name));
  report.check(`${label} proxy file has only models/filters/definitions`, !extraKeys.length, extraKeys.join(', '));
  const unregistered = ['models', 'filters', 'definitions'].filter((name) => name in doc && !entry.registers.includes(name));
  report.check(`${label} every key in the proxy file is registered`, !unregistered.length, unregistered.length
    ? `${unregistered.join(', ')} would be ignored by the build; register it or remove it` : entry.registers.join(', '));

  const foreignRefs = refs.filter((ref) => ref.file !== entry.upstreamFile
    && !SHARED_REFS.includes(ref.file));
  report.check(`${label} references only ${entry.upstreamFile} plus approved shared properties`, !foreignRefs.length, foreignRefs.map((ref) => ref.ref).join(', '));

  const again = composeProxy(abs(entry.proxyModel), { root, read });
  report.check(`${label} composition is deterministic`, same(again.doc, doc));

  // definitions: Adobe's definition by reference, with only the id replaced by the TCS id
  if (entry.registers.includes('definitions')) {
    const adobeDefinitions = adobeDoc.definitions || [];
    const effectiveDefinitions = doc.definitions || [];
    const map = entry.definitionMap || {};
    const unmapped = adobeDefinitions.filter((definition) => !map[definition.id]).map((definition) => definition.id);
    report.check(`${label} every Adobe definition has a TCS id in the manifest`, !unmapped.length, unmapped.join(', '));
    report.check(`${label} proxy definitions are exactly [${Object.values(map).join(', ')}]`, same(effectiveDefinitions.map((definition) => definition.id).sort(), Object.values(map).sort()), `[${effectiveDefinitions.map((definition) => definition.id).join(', ')}]`);
    report.check(`${label} every proxy definition is Adobe's by reference (no copied definitions)`, overrides.length === effectiveDefinitions.length && overrides.every((override) => map[override.adobeId] === override.id), overrides.map((override) => `${override.adobeId} -> ${override.id}`).join(', '));
    adobeDefinitions.filter((definition) => map[definition.id]).forEach((definition) => {
      const id = map[definition.id];
      const effective = effectiveDefinitions.find((item) => item.id === id);
      const title = (entry.definitionTitles || {})[id] || definition.title;
      const defaults = (entry.definitionTemplateDefaults || {})[id] || {};
      const adobeTemplate = definition.plugins?.xwalk?.page?.template || {};
      const clashing = Object.keys(defaults).filter((name) => name in adobeTemplate);
      report.check(`${label} template defaults for "${id}" only add keys Adobe's template doesn't have`, !clashing.length, clashing.length ? `would change Adobe's ${clashing.join(', ')}` : JSON.stringify(defaults));
      // approved dialog: the definition may open a TCS model derived from Adobe's (definitionModels)
      const modelOverride = (entry.definitionModels || {})[id];
      if (modelOverride !== undefined) {
        const derived = (entry.derivedModels || {})[modelOverride];
        report.check(`${label} definition "${id}" opens "${modelOverride}", a TCS model derived from Adobe's "${adobeTemplate.model}"`, 'model' in adobeTemplate && derived && derived.basedOn === adobeTemplate.model && entry.modelIds.includes(modelOverride), derived ? `based on "${derived.basedOn}"` : 'not in derivedModels');
      }
      const expected = clone({ ...definition, id, title });
      if (Object.keys(defaults).length || modelOverride !== undefined) {
        expected.plugins.xwalk.page.template = {
          ...adobeTemplate, ...defaults, ...(modelOverride !== undefined ? { model: modelOverride } : {}),
        };
      }
      const approved = [Object.keys(defaults).length && 'approved template defaults', modelOverride !== undefined && 'approved model'].filter(Boolean);
      const changed = effective ? Object.keys({ ...expected, ...effective }).filter((name) => !['id', 'title'].includes(name) && !same(expected[name], effective[name])) : ['missing'];
      report.check(`${label} definition "${id}" = Adobe "${definition.id}" with only the id, title${approved.length ? ` and ${approved.join(', ')}` : ''} changed (same resource type and template)`, effective && !changed.length && same(Object.keys(effective), Object.keys(definition)), changed.length ? `differs from Adobe's in ${changed.join(', ')}` : '');
      report.check(`${label} definition "${id}" is titled "${title}" (manifest)`, effective && effective.title === title, effective ? `"${effective.title}"` : '');
    });
  } else if ((doc.definitions || []).length) {
    report.check(`${label} proxy defines no definitions`, false, 'add "definitions" to registers in the manifest');
  }

  const effectiveModels = doc.models || [];
  const adobeModels = adobeDoc.models || [];
  const effectiveIds = effectiveModels.map((model) => model.id);
  report.check(`${label} model ids match the manifest`, same([...effectiveIds].sort(), [...entry.modelIds].sort()), `effective [${effectiveIds.join(', ')}], manifest [${entry.modelIds.join(', ')}]`);
  effectiveIds.filter((id, index) => effectiveIds.indexOf(id) !== index)
    .forEach((id) => report.check(`${label} model "${id}" is defined once`, false));

  // approved display overrides of Adobe fields (adobeFieldOverrides: model id -> field name -> { values, reason })
  const approvedOverrides = entry.adobeFieldOverrides || {};
  const approvedValues = (modelId, name) => approvedOverrides[modelId]?.[name]?.values;
  const usedOverrides = fieldOverrides.map((item) => `${item.modelId}/${item.name}`);
  const approvedList = Object.entries(approvedOverrides)
    .flatMap(([modelId, fields]) => Object.keys(fields).map((name) => `${modelId}/${name}`));
  if (usedOverrides.length || approvedList.length) {
    const unapproved = fieldOverrides
      .filter((item) => !same(item.values, approvedValues(item.modelId, item.name)))
      .map((item) => `${item.modelId}/${item.name} ${JSON.stringify(item.values)}`);
    report.check(`${label} Adobe field overrides are exactly the ones approved in the manifest (adobeFieldOverrides)`, !unapproved.length && same([...usedOverrides].sort(), [...approvedList].sort()), unapproved.length ? `not approved: ${unapproved.join('; ')}` : `used [${usedOverrides.join(', ')}], approved [${approvedList.join(', ')}]`);
    const storage = Object.entries(approvedOverrides).flatMap(([modelId, fields]) => Object.entries(fields)
      .filter(([, approved]) => Object.keys(approved.values || {}).some((prop) => !FIELD_OVERRIDE_KEYS.includes(prop)) || !approved.reason)
      .map(([name]) => `${modelId}/${name}`));
    report.check(`${label} approved Adobe field overrides change only display keys (${FIELD_OVERRIDE_KEYS.join(', ')}) and give a reason`, !storage.length, storage.join(', '));
  }

  // one model built on an Adobe model: Adobe's fields (minus approved exclusions) unchanged, TCS fields after
  const checkBuiltOn = (adobeModel, effective, exclusions) => {
    const { id } = effective;
    const changedKeys = Object.keys(adobeModel).filter((name) => !['id', 'fields'].includes(name) && !same(adobeModel[name], effective[name]));
    report.check(`${label} "${id}": Adobe model properties unchanged`, !changedKeys.length, changedKeys.join(', '));
    const tcsModelKeys = Object.keys(effective).filter((name) => !(name in adobeModel) && !MODEL_KEYS.has(name));
    report.check(`${label} "${id}": no TCS model-level properties`, !tcsModelKeys.length, tcsModelKeys.join(', '));

    const fields = effective.fields || [];
    const allAdobeFields = adobeModel.fields || [];
    const unknownExclusions = Object.keys(exclusions).filter((name) => !allAdobeFields.some((field) => field.name === name));
    if (unknownExclusions.length) report.warn(`${label} "${id}": excluded field(s) no longer in Adobe's model`, unknownExclusions.join(', '));
    if (Object.keys(exclusions).length) {
      const leaked = Object.keys(exclusions).filter((name) => fields.some((field) => field.name === name));
      report.check(`${label} "${id}": approved Adobe field exclusions are not in the dialog`, !leaked.length, leaked.length ? leaked.join(', ') : `[${Object.keys(exclusions).join(', ')}]`);
    }
    const adobeFields = allAdobeFields.filter((field) => !(field.name in exclusions));
    const altered = [];
    let lastIndex = -1;
    let ordered = true;
    adobeFields.forEach((adobeField) => {
      const index = fields.findIndex((field) => field.name === adobeField.name);
      if (index < 0) {
        altered.push(`${adobeField.name} (missing)`);
        return;
      }
      // an approved override: Adobe's field with only the approved display values changed
      const approved = approvedValues(id, adobeField.name);
      if (approved) {
        const noop = Object.keys(approved).filter((prop) => same(adobeField[prop], approved[prop]));
        if (noop.length) report.warn(`${label} "${id}": approved override of "${adobeField.name}" no longer changes anything (Adobe now has the same ${noop.join(', ')}); remove it from adobeFieldOverrides`, '');
      }
      const expected = approved ? { ...adobeField, ...approved } : adobeField;
      if (!same(fields[index], expected)) {
        const props = [...new Set([...Object.keys(expected), ...Object.keys(fields[index])])]
          .filter((prop) => !same(expected[prop], fields[index][prop]));
        altered.push(`${adobeField.name} (${props.join(', ')})`);
      }
      if (index < lastIndex) ordered = false;
      lastIndex = Math.max(lastIndex, index);
    });
    report.check(`${label} "${id}": all ${adobeFields.length} Adobe "${adobeModel.id}" field(s)${Object.keys(exclusions).length ? ' not excluded' : ''} preserved unchanged (name, type, default, required, validation, options)${approvedOverrides[id] ? ', except the approved display overrides' : ''}`, !altered.length, altered.join('; '));
    report.check(`${label} "${id}": Adobe field order preserved`, ordered);
    // tabs only group the dialog and store nothing, so a TCS tab may open it (e.g. Content)
    const dataFields = fields.filter((field) => field.component !== 'tab');
    const firstTcs = dataFields.findIndex((field) => !adobeFields.some((adobeField) => adobeField.name === field.name));
    report.check(`${label} "${id}": TCS fields come after the Adobe fields (tabs aside)`, firstTcs < 0 || firstTcs >= adobeFields.length);
  };

  const derivedModels = entry.derivedModels || {};
  const adobeIds = new Set(adobeModels.map((model) => model.id));
  const strayDerived = Object.keys(derivedModels).filter((id) => adobeIds.has(id) || !entry.modelIds.includes(id));
  if (Object.keys(derivedModels).length) report.check(`${label} derived models [${Object.keys(derivedModels).join(', ')}] are TCS model ids listed in modelIds`, !strayDerived.length, strayDerived.join(', '));
  adobeModels.forEach((adobeModel) => {
    const effective = effectiveModels.find((model) => model.id === adobeModel.id);
    if (!report.check(`${label} Adobe model "${adobeModel.id}" is in the effective model`, effective)) return;
    if (Object.values(derivedModels).some((derived) => derived.basedOn === adobeModel.id)) {
      // the TCS fields live in the derived model; Adobe's model is registered exactly as Adobe ships it
      report.check(`${label} Adobe model "${adobeModel.id}" is registered exactly as Adobe ships it (TCS fields are in ${Object.keys(derivedModels).filter((id) => derivedModels[id].basedOn === adobeModel.id).join(', ')})`, same(effective, adobeModel), same(effective, adobeModel) ? '' : 'differs from Adobe');
      return;
    }
    checkBuiltOn(adobeModel, effective, {});
  });
  Object.entries(derivedModels).forEach(([id, derived]) => {
    const base = adobeModels.find((model) => model.id === derived.basedOn);
    const effective = effectiveModels.find((model) => model.id === id);
    if (!report.check(`${label} derived model "${id}" is in the effective model and its base "${derived.basedOn}" is an Adobe model`, base && effective, base ? '' : `Adobe has no model "${derived.basedOn}"`)) return;
    checkBuiltOn(base, effective, derived.adobeFieldExclusions || {});
  });

  const tcsOrigins = origins.filter((origin) => origin.origin === 'tcs');
  const tcsNames = tcsOrigins.map((origin) => origin.name);
  const adobeNames = new Set(adobeModels.flatMap((model) => (model.fields || []).map((field) => field.name)));
  const clashes = tcsNames.filter((name) => adobeNames.has(name));
  report.check(`${label} TCS fields do not reuse Adobe field names`, !clashes.length, clashes.length ? `conflict: ${clashes.join(', ')}` : '');
  report.check(`${label} TCS fields match the approved extensions in the manifest`, same([...tcsNames].sort(), [...entry.tcsExtensions].sort()), `model [${tcsNames.join(', ') || 'none'}], manifest [${entry.tcsExtensions.join(', ') || 'none'}]`);

  const isTcsField = (field) => tcsOrigins.some((origin) => origin.name === field.name);
  effectiveModels.forEach((model) => {
    const { errors, warnings } = modelFieldProblems(model, isTcsField);
    report.check(`${label} "${model.id}": field schema, defaults, options and conditions are valid`, !errors.length, errors.join('; '));
    warnings.forEach((warning) => report.warn(`${label} Adobe field schema`, warning));
  });
  return { doc, refs, origins };
}

/**
 * An Adobe OOTB component replaced by a standalone TCS block (manifest replacedByBlocks):
 * the block file references no Adobe file, defines exactly the replacement block and its own
 * models, and Adobe's file is only fingerprinted (so upgrades are still flagged).
 * Shared by `validate` (local Adobe file) and `compare` (newer Adobe file).
 */
export function checkReplaced(key, entry, { adobeDoc, read, report }) {
  const label = `[${key}]`;
  report.check(`${label} Adobe definition ids match the manifest`, same((adobeDoc.definitions || []).map((definition) => definition.id).sort(), [...entry.definitionIds].sort()));
  const adobeModelIds = (adobeDoc.models || []).map((model) => model.id);
  const unknownKept = entry.keptModels.filter((id) => !adobeModelIds.includes(id));
  report.check(`${label} kept Adobe models [${entry.keptModels.join(', ')}] are Adobe models`, !unknownKept.length, unknownKept.join(', '));
  // the Adobe file's models are registered as a whole, so keep all of them or none
  report.check(`${label} keeps all of Adobe's models or none`, !entry.keptModels.length || same([...entry.keptModels].sort(), [...adobeModelIds].sort()), `Adobe [${adobeModelIds.join(', ')}]`);
  report.check(`${label} replaced by "${entry.replacedBy}" with a reason`, Boolean(entry.reason) && Boolean(entry.replacedBy));

  let composed;
  try {
    composed = composeProxy(abs(entry.blockModel), { root, read });
  } catch (error) {
    report.check(`${label} ${entry.blockModel} composes`, false, error instanceof CompositionError ? error.message : String(error));
    return null;
  }
  const { doc, refs } = composed;
  const extraKeys = Object.keys(doc).filter((name) => !PROXY_TOP_LEVEL_KEYS.has(name));
  report.check(`${label} ${entry.blockModel} has only models/filters/definitions`, !extraKeys.length, extraKeys.join(', '));
  const foreignRefs = refs.filter((ref) => !SHARED_REFS.includes(ref.file));
  report.check(`${label} ${entry.blockModel} references no Adobe file (only the shared TCS properties)`, !foreignRefs.length, foreignRefs.map((ref) => ref.ref).join(', ') || `${refs.length} shared reference(s)`);

  const definitions = doc.definitions || [];
  const page = pageOf(definitions[0] || {});
  const modelIds = (doc.models || []).map((model) => model.id);
  report.check(`${label} ${entry.blockModel} defines exactly the "${entry.replacedBy}" definition`, same(definitions.map((definition) => definition.id), [entry.replacedBy]), `[${definitions.map((definition) => definition.id).join(', ')}]`);
  report.check(`${label} "${entry.replacedBy}" is a block with a name and its own model`, /\/block\/v\d+\/block$/.test(page.resourceType || '') && Boolean(page.template?.name) && modelIds.includes(page.template?.model), `${page.resourceType}, model ${JSON.stringify(page.template?.model)}`);
  if (page.template?.filter) {
    report.check(`${label} "${entry.replacedBy}" filter "${page.template.filter}" is in the block file`, (doc.filters || []).some((filter) => filter.id === page.template.filter));
  }
  const clashing = modelIds.filter((id) => adobeModelIds.includes(id));
  report.check(`${label} block models do not reuse Adobe model ids`, !clashing.length, clashing.join(', '));
  (doc.models || []).forEach((model) => {
    const { errors } = modelFieldProblems(model, () => true);
    report.check(`${label} "${model.id}": field schema, defaults, options and conditions are valid`, !errors.length, errors.join('; '));
  });
  return { doc };
}

/* ---------------------------------------------------------------- governance */

/**
 * Component governance: only TCS components are insertable, only where the allowlist says.
 * Works on the generated files, so it covers every block, not only the proxies.
 */
export function checkGovernance(report, {
  manifest, governance, registration, definitionsDoc, filters, models,
}) {
  const label = '[governance]';
  const groups = definitionsDoc.groups || [];
  const definitions = allDefinitions(definitionsDoc);
  const definitionIds = definitions.map((definition) => definition.id);
  const containerIds = Object.keys(governance.containers);

  // authoring groups: exactly the approved TCS groups, each fed only from its own folder
  report.check(`${label} component groups are exactly the approved TCS groups`, same(groups.map((group) => [group.id, group.title]), governance.groups.map((group) => [group.id, group.title])), groups.map((group) => group.id).join(', '));
  governance.groups.forEach((group) => {
    const registered = (registration.groups || []).find((item) => item.id === group.id);
    const refs = registered ? registrationRefs(registered.components) : [];
    const outside = refs.filter((ref) => !ref.startsWith(`../${group.folder}/`));
    report.check(`${label} group "${group.id}" registers only ${group.folder}/`, registered && !outside.length, outside.join(', ') || `${refs.length} reference(s)`);
  });
  const blockFiles = listFiles(resolve(root, 'blocks')).map(rel)
    .filter((file) => basename(file).startsWith('_') && file.endsWith('.json'))
    .filter((file) => Array.isArray(readJsonFile(abs(file)).definitions));
  const stray = blockFiles.filter((file) => !governance.groups.some((group) => file.startsWith(`${group.folder}/`)));
  report.check(`${label} every block definition file is in an approved group folder`, !stray.length, stray.length ? `${stray.join(', ')} would not be offered to authors` : `${blockFiles.length} file(s)`);

  // Adobe OOTB components: never registered, never offered; each one has its TCS proxy
  const ootbIds = Object.keys(governance.ootbReplacements);
  const exposed = ootbIds.filter((id) => definitionIds.includes(id));
  report.check(`${label} no Adobe OOTB definition is registered (${ootbIds.join(', ')})`, !exposed.length, exposed.join(', '));
  const offered = filters.flatMap((filter) => (filter.components || []).filter((id) => ootbIds.includes(id)).map((id) => `${filter.id}: ${id}`));
  report.check(`${label} no container offers an Adobe OOTB id`, !offered.length, offered.join(', '));
  Object.entries(governance.ootbReplacements).forEach(([ootb, proxy]) => {
    const group = groups.find((item) => (item.components || []).some((definition) => definition.id === proxy));
    const entry = Object.values(manifest.components).find((item) => item.definitionMap && item.definitionMap[ootb]);
    const replaced = Object.values(manifest.replacedByBlocks || {}).find((item) => item.definitionIds.includes(ootb));
    const recorded = (entry && entry.definitionMap[ootb] === proxy) || (replaced && replaced.replacedBy === proxy);
    report.check(`${label} Adobe "${ootb}" is offered only as "${proxy}" (TCS Proxy)`, group && group.id === 'tcs-proxy' && recorded && !(entry && replaced), group ? group.id : 'not registered');
  });

  // one entry per component
  const signatures = definitions.map((definition) => JSON.stringify([pageOf(definition).resourceType, pageOf(definition).template?.name || null, pageOf(definition).template?.model || null]));
  const duplicates = definitions.filter((definition, index) => signatures.indexOf(signatures[index]) !== index).map((definition) => definition.id);
  report.check(`${label} no two entries insert the same component (resource type, block name, model)`, !duplicates.length, duplicates.join(', '));
  const titles = definitions.map((definition) => (definition.title || '').toLowerCase().replace(/^(tcs|proxy)\s+/, ''));
  const sameTitles = definitions.filter((definition, index) => titles.indexOf(titles[index]) !== index).map((definition) => definition.title);
  report.check(`${label} no two entries share a title (e.g. "Button" and "Proxy Button")`, !sameTitles.length, sameTitles.join(', '));

  // allowlist: every container and exactly its approved children
  report.check(`${label} every container filter is in the allowlist`, same(filters.map((filter) => filter.id).sort(), [...containerIds].sort()), `filters [${filters.map((filter) => filter.id).join(', ')}], allowlist [${containerIds.join(', ')}]`);
  containerIds.forEach((id) => {
    const filter = filters.find((item) => item.id === id);
    const expected = governance.containers[id].components;
    report.check(`${label} "${id}" offers exactly [${expected.join(', ')}]`, filter && same([...filter.components].sort(), [...expected].sort()), filter ? `registered [${filter.components.join(', ')}]` : 'filter missing');
    const unknown = expected.filter((component) => !definitionIds.includes(component));
    report.check(`${label} "${id}": every allowed component is a registered TCS component`, !unknown.length, unknown.join(', '));
  });

  // hierarchy
  const sectionIds = definitions.filter((definition) => /\/section\/v\d+\/section$/.test(pageOf(definition).resourceType || '')).map((definition) => definition.id);
  const misplaced = filters.filter((filter) => !governance.sectionContainers.includes(filter.id) && (filter.components || []).some((id) => sectionIds.includes(id))).map((filter) => filter.id);
  report.check(`${label} sections can only be added to [${governance.sectionContainers.join(', ')}]`, !misplaced.length, misplaced.join(', '));
  governance.sectionContainers.forEach((id) => {
    const filter = filters.find((item) => item.id === id);
    const other = (filter?.components || []).filter((component) => !sectionIds.includes(component));
    report.check(`${label} "${id}" offers only sections`, filter && !other.length, other.join(', '));
  });
  const recursive = [
    ...containerIds.filter((id) => governance.containers[id].definition && filters.find((filter) => filter.id === id)?.components.includes(governance.containers[id].definition)),
    ...definitions.filter((definition) => pageOf(definition).template?.filter && filters.find((filter) => filter.id === pageOf(definition).template.filter)?.components.includes(definition.id)).map((definition) => definition.id),
  ];
  report.check(`${label} no container can be added inside itself`, !recursive.length, recursive.join(', '));
  const containerDefinitions = containerIds.map((id) => governance.containers[id].definition).filter(Boolean).filter((id) => !definitionIds.includes(id));
  report.check(`${label} every container definition in the allowlist exists`, !containerDefinitions.length, containerDefinitions.join(', '));
  governance.pageLevelModels.forEach((modelId) => {
    const asComponent = definitions.filter((definition) => definition.id === modelId || pageOf(definition).template?.model === modelId).map((definition) => definition.id);
    report.check(`${label} page-level model "${modelId}" exists and is not an insertable component`, models.some((model) => model.id === modelId) && !asComponent.length, asComponent.join(', '));
  });
}

/* ---------------------------------------------------------------- validate */

async function validate() {
  const report = createReport();
  let manifest;
  try {
    manifest = loadManifest();
    report.check('manifest is valid JSON', true, rel(manifestPath));
  } catch (error) {
    report.check('manifest is valid JSON', false, error.message);
    report.print();
    return 1;
  }
  const components = Object.entries(manifest.components || {});
  const replacements = Object.entries(manifest.replacedByBlocks || {});
  report.check('manifest records the upstream repository and ref', manifest.upstream && manifest.upstream.repository && /^[0-9a-f]{40}$/.test(manifest.upstream.ref || ''), manifest.upstream && manifest.upstream.ref);
  const both = components.map(([key]) => key).filter((key) => replacements.some(([other]) => other === key));
  report.check('no Adobe component is both a proxy and replaced by a block', !both.length, both.join(', '));

  // JSON syntax of every file the composition and registration read
  const jsonFiles = [
    ...components.flatMap(([, entry]) => [entry.upstreamFile, entry.proxyModel, entry.proxyBaseline]),
    ...replacements.flatMap(([, entry]) => [entry.upstreamFile, entry.blockModel]),
    ...Object.values(manifest.registration), ...Object.values(GENERATED), manifest.governance,
  ].filter(Boolean);
  const parsed = new Map();
  jsonFiles.forEach((file) => {
    try {
      parsed.set(file, readJsonFile(abs(file)));
    } catch (error) {
      report.check(`${file} is valid JSON`, false, error.message);
    }
  });
  report.check(`all ${jsonFiles.length} model, registration and generated files are valid JSON`, parsed.size === new Set(jsonFiles).size);
  if (parsed.size !== new Set(jsonFiles).size) {
    report.print();
    return 1;
  }

  const read = createReader();
  const effectiveByComponent = new Map();
  components.forEach(([key, entry]) => {
    const text = readFileSync(abs(entry.upstreamFile), 'utf-8');
    report.check(`[${key}] ${entry.upstreamFile} is unchanged since the baseline (sha256)`, sha256(text) === entry.sha256, sha256(text) === entry.sha256 ? '' : 'the Adobe OOTB file was edited locally, or the manifest is out of date');
    const result = checkComponent(key, entry, { adobeDoc: parsed.get(entry.upstreamFile), read, report });
    if (result) effectiveByComponent.set(key, result);

    // runtime files: only what the manifest declares (no empty or unnecessary JS/CSS)
    const proxyDir = dirname(abs(entry.proxyModel));
    const runtime = readdirSync(proxyDir).filter((name) => ['.js', '.css', '.mjs'].includes(extname(name))).sort();
    report.check(`[${key}] runtime files match the manifest`, same(runtime, [...entry.runtimeFiles].sort()), `[${runtime.join(', ') || 'none'}]`);
    if (entry.proxyBaseline) {
      const baseline = parsed.get(entry.proxyBaseline);
      report.check(`[${key}] ${entry.proxyBaseline} records the same Adobe ref`, baseline.ref === manifest.upstream.ref, baseline.ref);
    }
  });
  const effectiveByReplacement = new Map();
  replacements.forEach(([key, entry]) => {
    const text = readFileSync(abs(entry.upstreamFile), 'utf-8');
    report.check(`[${key}] ${entry.upstreamFile} is unchanged since the baseline (sha256)`, sha256(text) === entry.sha256, sha256(text) === entry.sha256 ? '' : 'the Adobe OOTB file was edited locally, or the manifest is out of date');
    const result = checkReplaced(key, entry, { adobeDoc: parsed.get(entry.upstreamFile), read, report });
    if (result) effectiveByReplacement.set(key, result);
  });

  // registration
  const registered = Object.fromEntries(Object.entries(manifest.registration)
    .map(([kind, file]) => [kind, registrationRefs(parsed.get(file))]));
  components.forEach(([key, entry]) => {
    const adobeDoc = parsed.get(entry.upstreamFile);
    const proxyRef = (kind) => `${relative(dirname(abs(manifest.registration[kind])), abs(entry.proxyModel)).split('\\').join('/')}#/${kind}`;
    const adobeRef = (kind) => `./${basename(entry.upstreamFile)}#/${kind}`;
    ['models', 'definitions', 'filters'].forEach((kind) => {
      const refs = registered[kind];
      const countProxy = refs.filter((ref) => ref === proxyRef(kind)).length;
      const countAdobe = refs.filter((ref) => ref === adobeRef(kind)).length;
      if (entry.registers.includes(kind)) {
        report.check(`[${key}] ${kind}: proxy registered once, Adobe file not registered directly`, countProxy === 1 && countAdobe === 0, `${manifest.registration[kind]}: proxy x${countProxy}, ${adobeRef(kind)} x${countAdobe}`);
      } else if (adobeDoc[kind] !== undefined) {
        report.check(`[${key}] ${kind}: Adobe ${kind} registered once`, countAdobe === 1 && countProxy === 0, `${manifest.registration[kind]}: ${adobeRef(kind)} x${countAdobe}`);
      }
    });
  });
  replacements.forEach(([key, entry]) => {
    const blockDoc = effectiveByReplacement.get(key)?.doc || {};
    const blockRef = (kind) => `${relative(dirname(abs(manifest.registration[kind])), abs(entry.blockModel)).split('\\').join('/')}#/${kind}`;
    const adobeRef = (kind) => `./${basename(entry.upstreamFile)}#/${kind}`;
    ['models', 'definitions', 'filters'].forEach((kind) => {
      const refs = registered[kind];
      const countBlock = refs.filter((ref) => ref === blockRef(kind)).length;
      const countAdobe = refs.filter((ref) => ref === adobeRef(kind)).length;
      const blockCount = blockDoc[kind] !== undefined ? 1 : 0;
      report.check(`[${key}] ${kind}: "${entry.replacedBy}" block file registered ${blockCount ? 'once' : 'nowhere'}`, countBlock === blockCount, `${manifest.registration[kind]}: ${blockRef(kind)} x${countBlock}`);
      // only Adobe's models may stay registered (as Adobe ships them, for existing content)
      const adobeCount = kind === 'models' && entry.keptModels.length ? 1 : 0;
      report.check(`[${key}] ${kind}: Adobe file ${adobeCount ? 'registered once (kept models, for existing content)' : 'not registered'}`, countAdobe === adobeCount, `${manifest.registration[kind]}: ${adobeRef(kind)} x${countAdobe}`);
    });
  });

  // proxy files must never be picked up by the blocks/**/_*.json registration patterns
  const underscored = listFiles(resolve(root, 'blocks/tcs-proxy')).map(rel).filter((file) => basename(file).startsWith('_') && file.endsWith('.json'));
  report.check('no _*.json files in blocks/tcs-proxy (the blocks/**/_*.json patterns would register them a second time)', !underscored.length, underscored.join(', '));

  // generated files are up to date with the registration files
  const previousCwd = process.cwd();
  process.chdir(root);
  try {
    const { merge } = await import('merge-json-cli');
    const results = await Promise.all(Object.keys(GENERATED).map(async (kind) => [kind, await merge(manifest.registration[kind])]));
    results.forEach(([kind, built]) => report.check(`${GENERATED[kind]} is up to date with ${manifest.registration[kind]}`, same(built, parsed.get(GENERATED[kind])), 'run npm run build:json'));
  } catch (error) {
    report.check('registration files build', false, error.message);
  } finally {
    process.chdir(previousCwd);
  }

  // generated models: unique ids, and each proxy model equals its composition
  const generatedModels = parsed.get(GENERATED.models);
  const modelIds = generatedModels.map((model) => model.id);
  const duplicateModels = modelIds.filter((id, index) => modelIds.indexOf(id) !== index);
  report.check(`${GENERATED.models}: ${modelIds.length} model ids, no duplicates`, !duplicateModels.length, duplicateModels.join(', '));
  effectiveByComponent.forEach(({ doc }, key) => {
    (doc.models || []).forEach((model) => {
      report.check(`[${key}] generated model "${model.id}" equals the composed proxy model`, same(generatedModels.find((item) => item.id === model.id), model));
    });
  });
  replacements.forEach(([key, entry]) => {
    (effectiveByReplacement.get(key)?.doc.models || []).forEach((model) => {
      report.check(`[${key}] generated model "${model.id}" equals the "${entry.replacedBy}" block model`, same(generatedModels.find((item) => item.id === model.id), model));
    });
    (parsed.get(entry.upstreamFile).models || []).filter((model) => entry.keptModels.includes(model.id)).forEach((model) => {
      report.check(`[${key}] kept Adobe model "${model.id}" is registered exactly as Adobe ships it`, same(generatedModels.find((item) => item.id === model.id), model));
    });
  });

  // generated definitions: unique ids, Adobe definitions unchanged, model references resolve
  const definitions = allDefinitions(parsed.get(GENERATED.definitions));
  const definitionIds = definitions.map((definition) => definition.id);
  const duplicateDefinitions = definitionIds.filter((id, index) => definitionIds.indexOf(id) !== index);
  report.check(`${GENERATED.definitions}: ${definitionIds.length} definitions, no duplicate authoring entries`, !duplicateDefinitions.length, duplicateDefinitions.join(', '));
  components.forEach(([key, entry]) => {
    const adobeDefinitions = parsed.get(entry.upstreamFile).definitions || [];
    report.check(`[${key}] Adobe definition ids match the manifest`, same(adobeDefinitions.map((definition) => definition.id).sort(), [...entry.definitionIds].sort()));
    adobeDefinitions.forEach((definition) => {
      if (!entry.registers.includes('definitions')) {
        report.check(`[${key}] definition "${definition.id}" is Adobe's, unchanged`, same(definitions.find((item) => item.id === definition.id), definition));
        return;
      }
      const id = (entry.definitionMap || {})[definition.id];
      const composedDefinition = (effectiveByComponent.get(key)?.doc.definitions || []).find((item) => item.id === id);
      report.check(`[${key}] Adobe definition "${definition.id}" is not registered (authors insert "${id}")`, !definitionIds.includes(definition.id));
      report.check(`[${key}] generated definition "${id}" equals the composed proxy definition`, composedDefinition && same(definitions.find((item) => item.id === id), composedDefinition));
    });
  });
  replacements.forEach(([key, entry]) => {
    entry.definitionIds.forEach((id) => report.check(`[${key}] Adobe definition "${id}" is not registered (authors insert "${entry.replacedBy}")`, !definitionIds.includes(id)));
    const blockDefinition = (effectiveByReplacement.get(key)?.doc.definitions || [])[0];
    report.check(`[${key}] generated definition "${entry.replacedBy}" equals the block file's definition`, blockDefinition && same(definitions.find((item) => item.id === entry.replacedBy), blockDefinition));
  });
  const missingModels = definitions.map((definition) => definition.plugins?.xwalk?.page?.template?.model)
    .filter((model) => model && !modelIds.includes(model));
  report.check('every definition template.model has a model', !missingModels.length, missingModels.join(', '));

  // generated filters: unique ids, every listed component has a definition
  const filters = parsed.get(GENERATED.filters);
  const filterIds = filters.map((filter) => filter.id);
  const duplicateFilters = filterIds.filter((id, index) => filterIds.indexOf(id) !== index);
  report.check(`${GENERATED.filters}: ${filterIds.length} filters, no duplicates`, !duplicateFilters.length, duplicateFilters.join(', '));
  const unknownComponents = filters.flatMap((filter) => (filter.components || [])
    .filter((component) => !definitionIds.includes(component)).map((component) => `${filter.id}: ${component}`));
  report.check('every filter component has a definition', !unknownComponents.length, unknownComponents.join(', '));

  checkGovernance(report, {
    manifest,
    governance: parsed.get(manifest.governance),
    registration: parsed.get(manifest.registration.definitions),
    definitionsDoc: parsed.get(GENERATED.definitions),
    filters,
    models: generatedModels,
  });

  report.print();
  return report.failed.length ? 1 : 0;
}

/* ---------------------------------------------------------------- network */

const rawUrl = (repository, ref, file) => `${repository.replace('https://github.com/', 'https://raw.githubusercontent.com/')}/${ref}/${file}`;
const apiUrl = (repository, path) => `${repository.replace('https://github.com/', 'https://api.github.com/repos/')}${path}`;

async function fetchText(url, { allowMissing = false } = {}) {
  const response = await fetch(url);
  if (allowMissing && response.status === 404) return null;
  if (!response.ok) throw new Error(`GET ${url} -> HTTP ${response.status}`);
  return response.text();
}

async function fetchJson(url) {
  return JSON.parse(await fetchText(url));
}

async function verifyBaseline() {
  const manifest = loadManifest();
  const { repository, ref } = manifest.upstream;
  const report = createReport();
  await Promise.all(trackedEntries(manifest).map(async ([key, entry]) => {
    const upstream = await fetchText(rawUrl(repository, ref, entry.upstreamFile));
    const local = readFileSync(abs(entry.upstreamFile), 'utf-8');
    report.check(`[${key}] ${entry.upstreamFile} is identical to Adobe @ ${ref.slice(0, 7)}`, upstream === local);
    report.check(`[${key}] manifest sha256 matches Adobe's file`, sha256(upstream) === entry.sha256);
    try {
      const [commit] = await fetchJson(apiUrl(repository, `/commits?path=${encodeURIComponent(entry.upstreamFile)}&sha=${ref}&per_page=1`));
      report.check(`[${key}] last Adobe change is ${entry.upstreamLastChangedIn.slice(0, 7)}`, commit && commit.sha === entry.upstreamLastChangedIn, commit && commit.sha);
    } catch (error) {
      report.warn(`[${key}] last Adobe change not verified`, error.message);
    }
  }));
  report.results.sort((a, b) => a.name.localeCompare(b.name));
  report.print();
  return report.failed.length ? 1 : 0;
}

/* ---------------------------------------------------------------- compare */

const byId = (items = []) => new Map(items.map((item) => [item.id, item]));
const byName = (items = []) => new Map(items.map((item) => [item.name, item]));
const COMPATIBLE_FIELD_PROPS = new Set(['label', 'description', 'placeholder']);
const BREAKING_FIELD_PROPS = new Set(['component', 'valueType', 'multi', 'name']);

function classifyFieldChange(prop, before, after) {
  if (BREAKING_FIELD_PROPS.has(prop)) return 'breaking';
  if (COMPATIBLE_FIELD_PROPS.has(prop)) return 'compatible';
  if (prop === 'options') {
    const beforeValues = flattenOptions(before).map((option) => option.value);
    const afterValues = flattenOptions(after).map((option) => option.value);
    return beforeValues.every((value) => afterValues.includes(value)) ? 'review' : 'breaking';
  }
  return 'review'; // value (default), required, validation, condition, readOnly, hidden, ...
}

/** Differences between two Adobe documents of one component. */
export function diffAdobeDocs(before, after) {
  const changes = [];
  const add = (severity, area, message) => changes.push({ severity, area, message });
  const beforeModels = byId(before.models);
  const afterModels = byId(after.models);
  afterModels.forEach((model, id) => { if (!beforeModels.has(id)) add('review', 'models', `model "${id}" added (${(model.fields || []).length} field(s))`); });
  beforeModels.forEach((model, id) => {
    const next = afterModels.get(id);
    if (!next) {
      add('breaking', 'models', `model "${id}" removed`);
      return;
    }
    Object.keys({ ...model, ...next }).filter((key) => key !== 'fields' && !same(model[key], next[key]))
      .forEach((key) => add('review', 'models', `model "${id}": property "${key}" changed`));
    const beforeFields = byName(model.fields);
    const afterFields = byName(next.fields);
    afterFields.forEach((field, name) => {
      if (!beforeFields.has(name)) {
        add(field.required ? 'review' : 'compatible', 'fields', `"${id}": field "${name}" added (${field.component}${'value' in field ? `, default ${JSON.stringify(field.value)}` : ''}${field.required ? ', required' : ''})`);
      }
    });
    beforeFields.forEach((field, name) => {
      const nextField = afterFields.get(name);
      if (!nextField) {
        add('breaking', 'fields', `"${id}": field "${name}" removed (authored values stay in the content but lose their field)`);
        return;
      }
      Object.keys({ ...field, ...nextField }).filter((prop) => !same(field[prop], nextField[prop])).forEach((prop) => {
        let label = `property "${prop}"`;
        if (prop === 'value') label = 'default value';
        if (prop === 'validation') label = 'validation rule';
        add(classifyFieldChange(prop, field[prop], nextField[prop]), 'fields', `"${id}": field "${name}" ${label} changed: ${JSON.stringify(field[prop])} -> ${JSON.stringify(nextField[prop])}`);
      });
    });
    const common = (model.fields || []).map((field) => field.name).filter((name) => afterFields.has(name));
    const nextOrder = (next.fields || []).map((field) => field.name).filter((name) => beforeFields.has(name));
    if (!same(common, nextOrder)) add('compatible', 'fields', `"${id}": field order changed: ${common.join(', ')} -> ${nextOrder.join(', ')}`);
  });

  const beforeDefinitions = byId(before.definitions);
  const afterDefinitions = byId(after.definitions);
  afterDefinitions.forEach((definition, id) => { if (!beforeDefinitions.has(id)) add('review', 'definitions', `definition "${id}" added`); });
  beforeDefinitions.forEach((definition, id) => {
    const next = afterDefinitions.get(id);
    if (!next) {
      add('breaking', 'definitions', `definition "${id}" removed`);
      return;
    }
    const page = definition.plugins?.xwalk?.page || {};
    const nextPage = next.plugins?.xwalk?.page || {};
    if (page.resourceType !== nextPage.resourceType) add('breaking', 'definitions', `definition "${id}": resourceType ${page.resourceType} -> ${nextPage.resourceType}`);
    if (!same(page.template?.model, nextPage.template?.model)) add('breaking', 'definitions', `definition "${id}": template.model ${JSON.stringify(page.template?.model)} -> ${JSON.stringify(nextPage.template?.model)}`);
    if (page.resourceType === nextPage.resourceType && same(page.template?.model, nextPage.template?.model) && !same(definition, next)) {
      add('review', 'definitions', `definition "${id}" changed (title, filter or template defaults)`);
    }
  });

  const beforeFilters = byId(before.filters);
  const afterFilters = byId(after.filters);
  afterFilters.forEach((filter, id) => { if (!beforeFilters.has(id)) add('review', 'filters', `filter "${id}" added`); });
  beforeFilters.forEach((filter, id) => {
    const next = afterFilters.get(id);
    if (!next) {
      add('breaking', 'filters', `filter "${id}" removed`);
      return;
    }
    const added = (next.components || []).filter((component) => !(filter.components || []).includes(component));
    const removed = (filter.components || []).filter((component) => !(next.components || []).includes(component));
    if (added.length) add('review', 'filters', `filter "${id}": components added: ${added.join(', ')}`);
    if (removed.length) add('review', 'filters', `filter "${id}": components removed: ${removed.join(', ')}`);
  });
  Object.keys({ ...before, ...after }).filter((key) => !['models', 'definitions', 'filters'].includes(key) && !same(before[key], after[key]))
    .forEach((key) => add('review', 'schema', `top-level key "${key}" changed`));
  return changes;
}

/** Conflicts between a newer Adobe document and the TCS extensions of one component. */
function tcsConflicts(entry, before, after, projectModelIds) {
  const conflicts = [];
  const afterNames = new Set((after.models || []).flatMap((model) => (model.fields || []).map((field) => field.name)));
  entry.tcsExtensions.filter((name) => afterNames.has(name))
    .forEach((name) => conflicts.push(`Adobe now defines a field "${name}", which is a TCS extension name`));
  const baselineIds = new Set((before.models || []).map((model) => model.id));
  const tcsOnlyIds = new Set(entry.modelIds.filter((id) => !baselineIds.has(id)));
  (after.models || []).filter((model) => !baselineIds.has(model.id)).forEach((model) => {
    if (tcsOnlyIds.has(model.id)) conflicts.push(`Adobe now ships model "${model.id}", which TCS defines itself`);
    else if (projectModelIds.has(model.id)) conflicts.push(`Adobe model id "${model.id}" is already used by another project model`);
  });
  return conflicts;
}

function parseArgs(argv) {
  const args = {};
  for (let index = 0; index < argv.length; index += 1) {
    if (argv[index].startsWith('--')) {
      args[argv[index].slice(2)] = argv[index + 1] && !argv[index + 1].startsWith('--') ? argv[index + 1] : true;
    }
  }
  return args;
}

function assertSafeOutput(out) {
  const target = resolve(process.cwd(), out);
  const repoPath = rel(target);
  const inRepo = !repoPath.startsWith('..');
  const protectedPath = inRepo && (repoPath.startsWith('models/') || repoPath.startsWith('blocks/') || repoPath.startsWith('scripts/')
    || repoPath.startsWith('styles/') || Object.values(GENERATED).includes(repoPath) || repoPath === 'package.json');
  if (protectedPath || !['.md', '.json'].includes(extname(target))) {
    throw new Error(`refusing to write the report to ${out}: use a .md or .json file outside models/, blocks/, scripts/ and styles/`);
  }
  return target;
}

async function loadCandidate(manifest, args) {
  const { repository } = manifest.upstream;
  const components = trackedEntries(manifest);
  if (args.dir) {
    const dir = resolve(process.cwd(), args.dir);
    const docs = new Map(components.map(([key, entry]) => {
      const candidates = [resolve(dir, entry.upstreamFile), resolve(dir, basename(entry.upstreamFile))];
      const file = candidates.find((path) => { try { return statSync(path).isFile(); } catch { return false; } });
      return [key, file ? readJsonFile(file) : null];
    }));
    return { label: `folder ${args.dir}`, sha: null, docs };
  }
  const ref = typeof args.ref === 'string' ? args.ref : 'main';
  let sha = null;
  try {
    sha = (await fetchJson(apiUrl(repository, `/commits/${encodeURIComponent(ref)}`))).sha;
  } catch { /* the raw files are still compared */ }
  const pinned = sha || ref;
  const docs = new Map(await Promise.all(components.map(async ([key, entry]) => {
    const text = await fetchText(rawUrl(repository, pinned, entry.upstreamFile), { allowMissing: true });
    return [key, text === null ? null : JSON.parse(text)];
  })));
  return {
    label: `${repository} @ ${ref}`, sha, docs, ref: pinned,
  };
}

/** New Adobe model files and registration changes between the baseline and a GitHub ref. */
async function upstreamInventory(manifest, candidateRef) {
  const { repository, ref: baseRef } = manifest.upstream;
  const notes = [];
  try {
    const listing = await fetchJson(apiUrl(repository, `/contents/models?ref=${encodeURIComponent(candidateRef)}`));
    const tracked = new Set(trackedEntries(manifest).map(([, entry]) => entry.upstreamFile));
    const registrationFiles = new Set(Object.values(manifest.registration));
    listing.map((item) => item.path).filter((path) => /\/_[^/]+\.json$/.test(path) && !tracked.has(path) && !registrationFiles.has(path))
      .forEach((path) => notes.push({ severity: 'review', area: 'inventory', message: `Adobe model file ${path} is not covered by a TCS proxy` }));
    await Promise.all(Object.values(manifest.registration).map(async (file) => {
      const [before, after] = await Promise.all([baseRef, candidateRef].map((ref) => fetchText(rawUrl(repository, ref, file), { allowMissing: true })));
      if (before === after) return;
      const beforeRefs = before ? registrationRefs(JSON.parse(before)) : [];
      const afterRefs = after ? registrationRefs(JSON.parse(after)) : [];
      afterRefs.filter((ref) => !beforeRefs.includes(ref)).forEach((ref) => notes.push({ severity: 'review', area: 'registration', message: `${file}: Adobe added reference ${ref}` }));
      beforeRefs.filter((ref) => !afterRefs.includes(ref)).forEach((ref) => notes.push({ severity: 'review', area: 'registration', message: `${file}: Adobe removed reference ${ref}` }));
      if (same(beforeRefs, afterRefs)) notes.push({ severity: 'review', area: 'registration', message: `${file}: Adobe changed the file (same references)` });
    }));
  } catch (error) {
    notes.push({ severity: 'review', area: 'inventory', message: `could not list Adobe models (${error.message})` });
  }
  return notes;
}

function validityLabel(validation) {
  if (!validation) return 'n/a';
  return validation.ok ? 'yes' : 'NO';
}

function renderMarkdown(result) {
  const lines = [
    '# TCS proxy components: Adobe upstream comparison', '',
    `- Baseline: ${result.baseline}`,
    `- Candidate: ${result.candidate}${result.candidateSha ? ` (${result.candidateSha})` : ''}`,
    `- Generated: ${result.generatedAt}`,
    `- Result: ${result.blocking ? `**${result.blocking} item(s) need a decision before adoption**` : 'no conflicts or breaking changes'}`, '',
    '| Component | Adobe file | Changes | Breaking | Conflicts with TCS | Effective model valid |',
    '|---|---|---|---|---|---|',
    ...result.components.map((component) => `| ${component.key} | ${component.file} | ${component.changes.length} | ${component.changes.filter((change) => change.severity === 'breaking').length} | ${component.conflicts.length} | ${validityLabel(component.validation)} |`),
    '',
  ];
  result.components.forEach((component) => {
    lines.push(`## ${component.key}`, '');
    if (!component.changes.length && !component.conflicts.length && component.validation?.ok !== false) {
      lines.push('No differences.', '');
      return;
    }
    component.changes.forEach((change) => lines.push(`- [${change.severity}] ${change.area}: ${change.message}`));
    component.conflicts.forEach((conflict) => lines.push(`- [conflict] ${conflict}`));
    (component.validation?.failures || []).forEach((failure) => lines.push(`- [invalid] ${failure}`));
    lines.push('');
  });
  if (result.inventory.length) {
    lines.push('## Boilerplate inventory', '');
    result.inventory.forEach((note) => lines.push(`- [${note.severity}] ${note.area}: ${note.message}`));
    lines.push('');
  }
  lines.push('## Next steps', '', 'Follow the upgrade procedure in blocks/tcs-proxy/shared/README.md. Nothing has been changed by this comparison.', '');
  return lines.join('\n');
}

async function compare(args) {
  const manifest = loadManifest();
  const out = args.out ? assertSafeOutput(args.out) : null;
  const candidate = await loadCandidate(manifest, args);
  const generatedModels = readJsonFile(abs(GENERATED.models));
  const result = {
    baseline: `${manifest.upstream.repository} @ ${manifest.upstream.ref}`,
    candidate: candidate.label,
    candidateSha: candidate.sha,
    generatedAt: new Date().toISOString(),
    components: [],
    inventory: candidate.ref ? await upstreamInventory(manifest, candidate.ref) : [],
  };
  trackedEntries(manifest).forEach(([key, entry]) => {
    const replaced = Boolean(entry.replacedBy);
    const localText = readFileSync(abs(entry.upstreamFile), 'utf-8');
    const before = JSON.parse(localText);
    const component = {
      key, file: entry.upstreamFile, changes: [], conflicts: [], validation: null,
    };
    if (sha256(localText) !== entry.sha256) component.conflicts.push(`${entry.upstreamFile} differs from the recorded baseline (edited locally?)`);
    const after = candidate.docs.get(key);
    if (!after) {
      component.conflicts.push(`${entry.upstreamFile} does not exist in the candidate`);
      result.components.push(component);
      return;
    }
    component.changes = diffAdobeDocs(before, after);
    // compose the proxy against the candidate, in memory
    const report = createReport();
    const read = createReader(new Map([[abs(entry.upstreamFile), after]]));
    (replaced ? checkReplaced : checkComponent)(key, entry, { adobeDoc: after, read, report });
    component.validation = { ok: !report.failed.length, failures: report.failed.map((failure) => `${failure.name}${failure.detail ? ` - ${failure.detail}` : ''}`) };
    if (replaced) {
      // a newer Adobe model can't be used for existing content if its id is taken by a project model
      const beforeIds = new Set((before.models || []).map((model) => model.id));
      (after.models || []).filter((model) => !beforeIds.has(model.id) && generatedModels.some((item) => item.id === model.id))
        .forEach((model) => component.conflicts.push(`Adobe now ships model "${model.id}", an id already used by a project model`));
    } else {
      const otherIds = new Set(generatedModels.map((model) => model.id).filter((id) => !entry.modelIds.includes(id)));
      component.conflicts.push(...tcsConflicts(entry, before, after, otherIds));
    }
    result.components.push(component);
  });
  result.blocking = result.components.reduce((count, component) => count
    + component.changes.filter((change) => change.severity === 'breaking').length
    + component.conflicts.length + (component.validation?.ok === false ? 1 : 0), 0);

  const markdown = renderMarkdown(result);
  console.log(markdown);
  if (out) {
    await writeFile(out, extname(out) === '.json' ? `${JSON.stringify(clone(result), null, 2)}\n` : markdown);
    console.log(`Report written to ${out}`);
  }
  return result.blocking ? 2 : 0;
}

/* ---------------------------------------------------------------- cli */

async function main() {
  const [command = 'validate', ...rest] = process.argv.slice(2);
  const commands = { validate, 'verify-baseline': verifyBaseline, compare: () => compare(parseArgs(rest)) };
  if (!commands[command]) {
    console.error(`Unknown command "${command}". Use: validate | verify-baseline | compare [--ref <ref>] [--dir <folder>] [--out <file>]`);
    return 1;
  }
  return commands[command]();
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  main().then((code) => { process.exitCode = code; }).catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
