/* eslint-env node */
/* eslint-disable max-len -- build-time tool; error messages are kept on one line */
/*
 * TCS proxy components: deterministic model composition (Node only, never loaded by the site).
 *
 * A proxy model file (blocks/tcs-proxy/proxy-<name>/proxy-<name>.model.json) holds the
 * Adobe OOTB part as references and the TCS part as literal JSON:
 *
 *   { "models": [ { "id": "button", "fields": [
 *       { "...": "../../../models/_button.json#/models/button/fields" },  <- Adobe fields
 *       { "component": "select", "name": "tcsExample", ... }               <- TCS field
 *   ] } ] }
 *
 * The build (`npm run build:json`, merge-json-cli) resolves these references when it writes
 * component-models.json. This module resolves them the same way, in memory, so the
 * validator can (a) prove the generated file equals the intended composition and
 * (b) compose the proxies against a newer Adobe model before it is adopted.
 *
 * Only the reference form merge-json-cli resolves without side effects is accepted:
 * an object whose only key is "..." placed inside an array. merge-json-cli does not resolve
 * references nested next to a "..." key and lets sibling keys silently replace the
 * referenced values, so mixed objects are rejected instead of composed.
 *
 * One explicit exception: a top-level `definitions` item may be a reference plus an `id`
 * string (and optionally a `title` string), which gives Adobe's component definition a TCS
 * id and menu title and keeps everything else (resource type, template) by reference.
 * It may also carry a `plugins` object, which replaces Adobe's as a whole (merge-json-cli
 * merges one level only); the validator then requires it to equal Adobe's plus only the
 * template defaults approved in the manifest (`definitionTemplateDefaults`):
 *
 *   { "definitions": [ { "...": "../../../models/_button.json#/definitions/button",
 *       "id": "proxy-button", "title": "Proxy Button" } ] }
 *
 * The override is returned in `overrides`, so the validator can check it.
 *
 * A second explicit exception: an item of a model's `fields` array may be a reference to
 * one Adobe field plus display keys (FIELD_OVERRIDE_KEYS), which keeps the field by
 * reference and changes only how Universal Editor shows it. The keys that decide how the
 * value is stored (`name`, `valueType`, `multi`) can't be overridden. merge-json-cli puts
 * the sibling keys in place of Adobe's, as for definitions. The validator accepts only the
 * overrides approved in the manifest (`adobeFieldOverrides`):
 *
 *   { "...": "../../../models/_page.json#/models/page-metadata/fields/jcr:description",
 *     "component": "textarea" }
 *
 * These are returned in `fieldOverrides` ({ ref, from, modelId, name, values }).
 */
import { readFileSync } from 'node:fs';
import {
  dirname, isAbsolute, relative, resolve,
} from 'node:path';

export const REF_KEY = '...';
/** Keys a proxy definition may set next to a reference to Adobe's definition. */
export const DEFINITION_OVERRIDES = ['id', 'title', 'plugins'];

/** Display keys a proxy model may change on a referenced Adobe field (never how it is stored). */
export const FIELD_OVERRIDE_KEYS = ['component', 'label', 'description', 'placeholder'];

export class CompositionError extends Error {
  constructor(message, file) {
    super(file ? `${file}: ${message}` : message);
    this.name = 'CompositionError';
  }
}

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const isPureRef = (value) => isObject(value) && Object.keys(value).length === 1 && REF_KEY in value;
const hasGlob = (path) => /[*?[\]{}!]/.test(path);

export const clone = (value) => JSON.parse(JSON.stringify(value));

/** Splits "file#/pointer" (pointer defaults to the whole document). */
export function parseRef(ref) {
  if (typeof ref !== 'string' || !ref) throw new CompositionError(`invalid reference ${JSON.stringify(ref)}`);
  const [file, pointer = '/'] = ref.split('#');
  return { file, pointer: pointer || '/' };
}

/**
 * Resolves a JSON pointer with merge-json-cli semantics: an array segment matches the item
 * whose `id` or `name` equals the segment (numeric indexes are not supported).
 */
export function findByPointer(doc, pointer, label = pointer) {
  const parts = pointer.split('/').slice(1).filter((part) => part !== '');
  return parts.reduce((node, key) => {
    let next;
    if (Array.isArray(node)) next = node.find((item) => item && (item.id === key || item.name === key));
    else if (isObject(node)) next = node[key];
    if (next === undefined || next === null) throw new CompositionError(`reference '${label}' not found`);
    return next;
  }, doc);
}

/**
 * Creates a JSON reader. `overrides` maps absolute file paths to parsed documents, which
 * lets callers compose against a newer Adobe model without touching the working tree.
 */
export function createReader(overrides = new Map()) {
  const cache = new Map();
  return (absPath) => {
    if (overrides.has(absPath)) return clone(overrides.get(absPath));
    if (!cache.has(absPath)) {
      let text;
      try {
        text = readFileSync(absPath, 'utf-8');
      } catch (error) {
        throw new CompositionError(`cannot read ${absPath} (${error.code || error.message})`);
      }
      try {
        cache.set(absPath, JSON.parse(text));
      } catch (error) {
        throw new CompositionError(`invalid JSON in ${absPath}: ${error.message}`);
      }
    }
    return clone(cache.get(absPath));
  };
}

/**
 * Composes one proxy model file.
 * @param {string} proxyFile absolute path of the proxy model file
 * @param {object} options
 * @param {string} options.root repository root (references may not leave it)
 * @param {Function} [options.read] reader from createReader()
 * @returns {{ doc: object, refs: object[], origins: object[] }}
 *   doc: the composed document (same top-level keys as the proxy file)
 *   refs: every reference used ({ ref, file (repo-relative), pointer, from })
 *   origins: one entry per composed model field
 *     ({ key, modelId, name, origin: 'adobe' | 'shared' | 'tcs', file })
 *   overrides: one entry per definition override ({ ref, from, adobeId, id, keys })
 *   fieldOverrides: one entry per Adobe field override ({ ref, from, modelId, name, values })
 */
export function composeProxy(proxyFile, { root, read = createReader() }) {
  const refs = [];
  const origins = [];
  const overrides = [];
  const fieldOverrides = [];
  const rel = (abs) => relative(root, abs).split('\\').join('/');

  function resolveRef(ref, fromFile) {
    const { file, pointer } = parseRef(ref);
    if (!file) throw new CompositionError(`local reference '${ref}' is not supported in proxy models`, rel(fromFile));
    if (hasGlob(file)) throw new CompositionError(`pattern reference '${ref}' is not allowed, reference one Adobe file`, rel(fromFile));
    if (isAbsolute(file)) throw new CompositionError(`absolute reference '${ref}' is not allowed`, rel(fromFile));
    const target = resolve(dirname(fromFile), file);
    if (rel(target).startsWith('..')) throw new CompositionError(`reference '${ref}' leaves the repository`, rel(fromFile));
    refs.push({
      ref, file: rel(target), pointer, from: rel(fromFile),
    });
    // eslint-disable-next-line no-use-before-define
    return { value: walk(findByPointer(read(target), pointer, ref), target), file: rel(target) };
  }

  // Same result as merge-json-cli's mergeObject(): the referenced keys take the position of
  // "...", and a sibling key replaces the referenced key of the same name in place.
  function mergeIdOverride(item, file) {
    const keys = Object.keys(item);
    const extra = keys.filter((key) => key !== REF_KEY);
    const allowed = extra.every((key) => DEFINITION_OVERRIDES.includes(key)
      && (key === 'plugins' ? isObject(item[key]) : typeof item[key] === 'string' && item[key]));
    if (!extra.includes('id') || !allowed) {
      throw new CompositionError(`a definition reference may only add "id" (required) and "title" strings and a "plugins" object next to "..." (found: ${extra.join(', ')})`, rel(file));
    }
    const { value } = resolveRef(item[REF_KEY], file);
    if (!isObject(value)) throw new CompositionError(`'${item[REF_KEY]}' must reference one definition object`, rel(file));
    const position = keys.indexOf(REF_KEY);
    const entries = [
      ...keys.slice(0, position).map((key) => [key, item[key]]),
      ...Object.entries(value),
      ...keys.slice(position + 1).map((key) => [key, item[key]]),
    ];
    overrides.push({
      ref: item[REF_KEY], from: rel(file), adobeId: value.id, id: item.id, keys: extra,
    });
    return Object.fromEntries(entries);
  }

  // A reference to one Adobe field plus display keys (FIELD_OVERRIDE_KEYS), merged like
  // merge-json-cli does: Adobe's keys in Adobe's order, the sibling values in place.
  function mergeFieldOverride(item, file) {
    const keys = Object.keys(item);
    const extra = keys.filter((key) => key !== REF_KEY);
    const invalid = extra.filter((key) => !FIELD_OVERRIDE_KEYS.includes(key) || typeof item[key] !== 'string' || !item[key]);
    if (invalid.length) {
      throw new CompositionError(`a field reference may only change ${FIELD_OVERRIDE_KEYS.join(', ')} (non-empty strings) next to "..."; how the value is stored can't change (found: ${invalid.join(', ')})`, rel(file));
    }
    const { value } = resolveRef(item[REF_KEY], file);
    if (!isObject(value) || typeof value.name !== 'string') throw new CompositionError(`'${item[REF_KEY]}' must reference one field object`, rel(file));
    const position = keys.indexOf(REF_KEY);
    const entries = [
      ...keys.slice(0, position).map((key) => [key, item[key]]),
      ...Object.entries(value),
      ...keys.slice(position + 1).map((key) => [key, item[key]]),
    ];
    return Object.fromEntries(entries);
  }

  function walk(node, file, allowIdOverride = false, allowFieldOverride = false) {
    if (Array.isArray(node)) {
      return node.flatMap((item) => {
        if (isPureRef(item)) {
          const { value } = resolveRef(item[REF_KEY], file);
          return Array.isArray(value) ? value : [value];
        }
        if (allowIdOverride && isObject(item) && REF_KEY in item) return [mergeIdOverride(item, file)];
        if (allowFieldOverride && isObject(item) && REF_KEY in item) return [mergeFieldOverride(item, file)];
        return [walk(item, file)];
      });
    }
    if (isObject(node)) {
      if (REF_KEY in node) {
        throw new CompositionError(
          'a "..." reference must be the only key of an array item (merge-json-cli would let the other keys silently override the referenced values)',
          rel(file),
        );
      }
      return Object.fromEntries(Object.entries(node).map(([key, value]) => [key, walk(value, file, false, key === 'fields')]));
    }
    return node;
  }

  // Records where every model field comes from, before the references are flattened.
  function trace(models, file, key) {
    if (!Array.isArray(models)) return;
    models.forEach((model) => {
      if (isPureRef(model)) {
        const { value, file: source } = resolveRef(model[REF_KEY], file);
        (Array.isArray(value) ? value : [value]).forEach((resolved) => {
          (resolved.fields || []).forEach((field) => origins.push({
            key, modelId: resolved.id, name: field.name, origin: 'adobe', file: source,
          }));
        });
        return;
      }
      if (!isObject(model) || !Array.isArray(model.fields)) return;
      model.fields.forEach((field) => {
        if (isPureRef(field)) {
          const { value, file: source } = resolveRef(field[REF_KEY], file);
          const origin = source.endsWith('/models/_additional-properties.json')
            || source === 'models/_additional-properties.json' ? 'shared' : 'adobe';
          (Array.isArray(value) ? value : [value]).forEach((resolved) => origins.push({
            key, modelId: model.id, name: resolved.name, origin, file: source,
          }));
        } else if (isObject(field) && REF_KEY in field) {
          // an Adobe field with display overrides: still Adobe's field (checked in mergeFieldOverride)
          const { value, file: source } = resolveRef(field[REF_KEY], file);
          const values = Object.fromEntries(Object.entries(field).filter(([name]) => name !== REF_KEY));
          origins.push({
            key, modelId: model.id, name: value?.name, origin: 'adobe', file: source,
          });
          fieldOverrides.push({
            ref: field[REF_KEY], from: rel(file), modelId: model.id, name: value?.name, values,
          });
        } else {
          origins.push({
            key, modelId: model.id, name: field.name, origin: 'tcs', file: rel(file),
          });
        }
      });
    });
  }

  const source = read(proxyFile);
  if (!isObject(source)) throw new CompositionError('a proxy model file must contain a JSON object', rel(proxyFile));
  trace(source.models, proxyFile, 'models');
  refs.length = 0; // trace() and walk() resolve the same references; keep one list
  if (REF_KEY in source) throw new CompositionError('a proxy model file cannot be a reference', rel(proxyFile));
  const doc = Object.fromEntries(Object.entries(source)
    .map(([key, value]) => [key, walk(value, proxyFile, key === 'definitions')]));
  return {
    doc, refs, origins, overrides, fieldOverrides,
  };
}
