#!/usr/bin/env node
/* eslint-env node */
/* eslint-disable no-console, import/no-unresolved */
/*
 * TCS proxy section: model validation and Adobe upstream comparison.
 * Read-only: never writes models; `compare --out` writes only the report file.
 *
 *   node blocks/tcs-proxy/proxy-section/tools/section-model-check.mjs validate
 *     Checks the OOTB model, the TCS extension, section-config.js, proxy CSS and
 *     the generated component-*.json files. Exit code 1 on any failure.
 *     Runs automatically after `npm run build:json` (postbuild:json).
 *
 *   node .../section-model-check.mjs verify-baseline
 *     Confirms models/_section.json and scripts/aem.js are byte-identical to
 *     Adobe's files at the recorded baseline ref (needs network).
 *
 *   node .../section-model-check.mjs compare [--ref <git ref>] [--file <path>] [--out <report.md>]
 *     Compares a newer Adobe section model (GitHub ref, default "main", or a
 *     local file) and Adobe's section runtime with the recorded baseline, and
 *     reports additions, removals, changes and conflicts with the TCS extension.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const proxyDir = resolve(here, '..');
const root = resolve(proxyDir, '../../..');
const paths = {
  ootb: resolve(root, 'models/_section.json'),
  proxyModel: resolve(proxyDir, 'proxy-section.model.json'),
  proxyCss: resolve(proxyDir, 'proxy-section.css'),
  config: resolve(proxyDir, 'section-config.js'),
  baseline: resolve(proxyDir, 'upstream-baseline.json'),
  registryModels: resolve(root, 'models/_component-models.json'),
  registryFilters: resolve(root, 'models/_component-filters.json'),
  registryDefinitions: resolve(root, 'models/_component-definition.json'),
  models: resolve(root, 'component-models.json'),
  filters: resolve(root, 'component-filters.json'),
  definitions: resolve(root, 'component-definition.json'),
  governance: resolve(proxyDir, '../shared/component-governance.json'),
  manifest: resolve(proxyDir, '../shared/upstream-manifest.json'),
  aem: resolve(root, 'scripts/aem.js'),
};
const PROXY_DEFINITION_ID = 'proxy-section';
const PROXY_MODEL_ID = 'proxy-section';
const OOTB_MODEL_REF = '../../../models/_section.json#/models/section';
const OOTB_FIELDS_REF = `${OOTB_MODEL_REF}/fields`;
const isRef = (f) => f && typeof f['...'] === 'string' && Object.keys(f).length === 1;
const SUPPORTED_COMPONENTS = new Set([
  'aem-content', 'aem-content-fragment', 'aem-experience-fragment', 'aem-tag', 'boolean',
  'checkbox-group', 'container', 'date-time', 'multiselect', 'number', 'radio-group',
  'reference', 'richtext', 'select', 'tab', 'text', 'textarea',
]);

const readJson = async (path) => JSON.parse(await readFile(path, 'utf-8'));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const rawUrl = (repo, ref, file) => `${repo.replace('https://github.com/', 'https://raw.githubusercontent.com/')}/${ref}/${file}`;

async function fetchText(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`GET ${url} -> HTTP ${response.status}`);
  return response.text();
}

const sectionModel = (doc) => doc.models?.find((m) => m.id === 'section');
const proxySectionModel = (doc) => doc.models?.find((m) => m.id === PROXY_MODEL_ID);
const sectionFilter = (doc) => doc.filters?.find((f) => f.id === 'section');
const conditionVars = (node, out = []) => {
  if (Array.isArray(node)) node.forEach((n) => conditionVars(n, out));
  else if (node && typeof node === 'object') {
    Object.entries(node).forEach(([k, v]) => (k === 'var' ? out.push(String(v).split('|')[0]) : conditionVars(v, out)));
  }
  return out;
};

/* ---------------------------------------------------------------- validate */
async function validate() {
  const results = [];
  const check = (ok, message, detail = '') => results.push({ ok: !!ok, message, detail });

  const [
    ootb, proxy, baseline, models, filters, definitions, governance, manifest,
  ] = await Promise.all(
    [
      paths.ootb, paths.proxyModel, paths.baseline, paths.models,
      paths.filters, paths.definitions, paths.governance, paths.manifest,
    ].map(readJson),
  );
  const [registryModels, registryFilters, registryDefinitions, css] = await Promise.all(
    [paths.registryModels, paths.registryFilters, paths.registryDefinitions, paths.proxyCss].map((p) => readFile(p, 'utf-8')),
  );
  const config = await import(pathToFileURL(paths.config).href);

  // 1. OOTB model and composition
  const ootbModel = sectionModel(ootb);
  const proxyModel = proxySectionModel(proxy);
  const sectionEntry = manifest.components.section;
  check(ootbModel, 'OOTB models/_section.json defines model "section"');
  check(
    same((proxy.models || []).map((m) => (isRef(m) ? m['...'] : m.id)), [OOTB_MODEL_REF, PROXY_MODEL_ID]),
    `Proxy file registers the OOTB "section" model by reference (unchanged, for sections that use it) and its own "${PROXY_MODEL_ID}" model`,
    JSON.stringify((proxy.models || []).map((m) => (isRef(m) ? m['...'] : m.id))),
  );
  check(proxyModel, `Proxy model "${PROXY_MODEL_ID}" exists (the Proxy Section dialog)`);
  if (!ootbModel || !proxyModel) return results;
  // OOTB fields by reference: the whole list, or one by one in OOTB order when some are
  // excluded (derivedModels in shared/upstream-manifest.json)
  const exclusions = sectionEntry.derivedModels?.[PROXY_MODEL_ID]?.adobeFieldExclusions || {};
  const keptOotbFields = ootbModel.fields.filter((f) => !(f.name in exclusions));
  const firstTcs = proxyModel.fields.findIndex((f) => !isRef(f));
  const refFields = proxyModel.fields.slice(0, firstTcs < 0 ? undefined : firstTcs);
  const tcsFields = firstTcs < 0 ? [] : proxyModel.fields.slice(firstTcs);
  const expectedRefs = Object.keys(exclusions).length
    ? keptOotbFields.map((f) => `${OOTB_FIELDS_REF}/${f.name}`)
    : [OOTB_FIELDS_REF];
  check(
    same(refFields.map((f) => f['...']), expectedRefs),
    'Proxy model starts with the OOTB fields by reference, in OOTB order, minus approved exclusions',
    `expected [${expectedRefs.join(', ')}], excluded [${Object.keys(exclusions).join(', ')}]`,
  );
  check(!tcsFields.some((f) => '...' in f), 'TCS fields are defined explicitly (no other references)');

  // 2. names: duplicates and conflicts
  const ootbNames = ootbModel.fields.map((f) => f.name);
  const tcsNames = tcsFields.map((f) => f.name);
  const dupes = tcsNames.filter((n, i) => tcsNames.indexOf(n) !== i);
  check(!dupes.length, 'No duplicate TCS field names', dupes.join(', '));
  const conflicts = tcsNames.filter((n) => ootbNames.includes(n));
  check(!conflicts.length, 'No TCS field overrides an OOTB field name', conflicts.join(', '));

  // 3. field schema
  const allNames = [...ootbNames, ...tcsNames];
  tcsFields.forEach((f) => {
    const label = `TCS field "${f.name}"`;
    check(SUPPORTED_COMPONENTS.has(f.component), `${label}: supported component type`, f.component);
    check(/^[a-zA-Z][a-zA-Z0-9-]*$/.test(f.name || ''), `${label}: valid field name`);
    if (f.component === 'select') {
      const values = (f.options || []).map((o) => o.value);
      check(values.length && new Set(values).size === values.length, `${label}: options present and unique`);
      check(f.value === undefined || values.includes(f.value), `${label}: default "${f.value}" is one of its options`);
    }
    if (f.component === 'boolean') check(typeof f.value === 'boolean', `${label}: boolean default`);
    const vars = conditionVars(f.condition);
    check(vars.every((v) => allNames.includes(v)), `${label}: condition only uses existing fields`, vars.join(', '));
  });

  // 4. model <-> section-config.js
  const field = (name) => tcsFields.find((f) => f.name === name) || {};
  const optionValues = (name) => (field(name).options || []).map((o) => o.value);
  check(same(optionValues('sectionWidth'), config.SECTION_WIDTHS), 'Width Type options match section-config.js');
  check(field('sectionWidth').value === config.SECTION_DEFAULTS.sectionWidth, 'Width Type default matches');
  check(same(optionValues('textWidth'), config.TEXT_WIDTHS), 'Text width options match section-config.js');
  check(field('textWidth').value === config.SECTION_DEFAULTS.textWidth, 'Text width default matches');
  const textWidthClasses = config.TEXT_WIDTHS
    .filter((value) => value !== config.SECTION_DEFAULTS.textWidth);
  textWidthClasses.forEach((value) => {
    check(new RegExp(`\\.${value}\\b`).test(css), `proxy-section.css styles .${value}`);
  });
  check(same(optionValues('styleMode'), Object.keys(config.STYLE_MODES)), 'Style Mode options match');
  check(field('styleMode').value === config.SECTION_DEFAULTS.styleMode, 'Style Mode default matches');
  Object.entries(config.BACKGROUND_COLORS).forEach(([mode, palette]) => {
    const f = field(palette.field);
    check(same(optionValues(palette.field), Object.keys(palette.options)), `Background Color (${mode}) options match`);
    check(f.value === palette.default, `Background Color (${mode}) default matches`);
    check((f.options || []).every((o) => palette.options[o.value]?.label === o.name), `Background Color (${mode}) labels match`);
    check(same(conditionVars(f.condition), ['styleMode']), `Background Color (${mode}) is shown by Style Mode`);
    Object.keys(palette.options).forEach((value) => {
      check(new RegExp(`\\.bg-${value}\\b`).test(css), `proxy-section.css styles .bg-${value}`);
    });
  });
  check(same(optionValues('backgroundPosition'), Object.keys(config.BACKGROUND_POSITIONS)), 'Image Focal Point options match');
  check(field('roundedEdge').value === config.SECTION_DEFAULTS.roundedEdge, 'Rounded Edge default matches');
  check(field('backgroundOverlay').value === config.SECTION_DEFAULTS.backgroundOverlay, 'Image Overlay default matches');
  check(field('id').validation?.regExp === config.ANCHOR_PATTERN, 'Anchor name validation matches section-config.js');

  // 5. registration
  check(
    registryModels.includes('proxy-section.model.json#/models') && !registryModels.includes('_section.json#/models'),
    'models/_component-models.json registers the proxy model instead of the OOTB model',
  );
  check(
    registryFilters.includes('proxy-section.model.json#/filters') && !registryFilters.includes('_section.json#/filters'),
    'models/_component-filters.json registers the proxy filter',
  );
  check(
    registryDefinitions.includes('proxy-section.model.json#/definitions')
      && !registryDefinitions.includes('_section.json#/definitions'),
    'models/_component-definition.json registers the proxy section definition instead of the OOTB one',
  );

  // 6. generated files are up to date
  const generatedOotb = models.filter((m) => m.id === 'section');
  check(
    generatedOotb.length === 1 && same(generatedOotb[0], ootbModel),
    'component-models.json has the OOTB "section" model exactly as Adobe ships it (no TCS fields)',
    `${generatedOotb.length} found`,
  );
  const generated = models.filter((m) => m.id === PROXY_MODEL_ID);
  check(generated.length === 1, `component-models.json has exactly one "${PROXY_MODEL_ID}" model`, `${generated.length} found`);
  if (generated.length === 1) {
    const g = generated[0].fields;
    check(
      same(g.slice(0, keptOotbFields.length), keptOotbFields),
      'Generated model keeps every OOTB field that is not excluded, unchanged and in order',
    );
    check(
      !g.some((f) => f.name in exclusions),
      'Generated model has none of the excluded OOTB fields',
      Object.keys(exclusions).join(', '),
    );
    check(same(g.slice(keptOotbFields.length), tcsFields), 'Generated model has every TCS field (run `npm run build:json` if this fails)');
  }
  const generatedFilter = filters.filter((f) => f.id === 'section');
  check(generatedFilter.length === 1 && same(generatedFilter[0], sectionFilter(proxy)), 'component-filters.json has the proxy section filter');
  const definitionIds = definitions.groups.flatMap((g) => g.components.map((c) => c.id));
  check(
    definitionIds.filter((id) => id === PROXY_DEFINITION_ID).length === 1 && !definitionIds.includes('section'),
    `component-definition.json has exactly one "${PROXY_DEFINITION_ID}" definition and no OOTB "section" definition`,
  );
  const generatedDefinition = definitions.groups.flatMap((g) => g.components)
    .find((c) => c.id === PROXY_DEFINITION_ID);
  const proxyTitle = proxy.definitions?.[0]?.title;
  const ootbDefinition = ootb.definitions.find((d) => d.id === 'section');
  const templateDefaults = sectionEntry.definitionTemplateDefaults?.[PROXY_DEFINITION_ID] || {};
  const templateModel = sectionEntry.definitionModels?.[PROXY_DEFINITION_ID];
  check(templateModel === PROXY_MODEL_ID, `The manifest approves "${PROXY_MODEL_ID}" as the Proxy Section model (definitionModels)`, String(templateModel));
  const expectedDefinition = JSON.parse(JSON.stringify({
    ...ootbDefinition, id: PROXY_DEFINITION_ID, title: proxyTitle,
  }));
  const ootbTemplate = ootbDefinition.plugins.xwalk.page.template;
  expectedDefinition.plugins.xwalk.page.template = {
    ...ootbTemplate, ...templateDefaults, model: PROXY_MODEL_ID,
  };
  check(
    same(generatedDefinition, expectedDefinition),
    `Section definition is the OOTB definition with id "${PROXY_DEFINITION_ID}", title "${proxyTitle}", `
      + `model "${PROXY_MODEL_ID}" and template defaults ${JSON.stringify(templateDefaults)} (same resource type)`,
  );

  // 7. filter = OOTB filter, OOTB ids replaced by their TCS proxies, minus documented exclusions
  const ootbComponents = sectionFilter(ootb)?.components || [];
  const proxyComponents = sectionFilter(proxy)?.components || [];
  const excluded = Object.keys(baseline.filterExclusions || {});
  const replacements = governance.ootbReplacements || {};
  const expected = ootbComponents.filter((c) => !excluded.includes(c))
    .map((c) => replacements[c] || c);
  check(
    same(proxyComponents.slice(0, expected.length), expected),
    'Proxy filter = OOTB filter with TCS proxy ids (component-governance.json), '
      + 'minus the documented exclusions (upstream-baseline.json)',
    `expected [${expected}], found [${proxyComponents.slice(0, expected.length)}]`,
  );

  // 7b. after the OOTB part: exactly the TCS content/container/structure components that
  // component-governance.json allows in sections, in its order. Never an Adobe
  // OOTB id, a TCS proxy or a section (those have their own rules above).
  const governed = governance.containers?.section?.components || [];
  const additions = governed.filter((c) => !expected.includes(c));
  const found = proxyComponents.slice(expected.length);
  check(
    same(found, additions),
    'Proxy filter adds exactly the TCS components component-governance.json allows in sections, after the OOTB part',
    `allowed [${additions}], found [${found}]`,
  );
  const ootbIds = Object.keys(replacements);
  const proxyIds = Object.values(replacements);
  const groupOf = (id) => definitions.groups.find((g) => g.components.some((c) => c.id === id))?.id;
  const misplaced = found.filter((c) => ootbIds.includes(c) || proxyIds.includes(c)
    || !['tcs-containers', 'tcs-content', 'tcs-structure'].includes(groupOf(c)));
  check(
    !misplaced.length,
    'Added section components are TCS Containers, TCS Content or TCS Structure components (no Adobe OOTB id, proxy or section)',
    misplaced.join(', '),
  );
  const missing = proxyComponents.filter((c) => !definitionIds.includes(c));
  check(!missing.length, 'Every component in the section filter has a definition', missing.join(', '));

  return results;
}

/* ----------------------------------------------------------------- compare */
function diffFields(baseFields, newFields, tcsNames) {
  const lines = [];
  const conflicts = [];
  const baseByName = Object.fromEntries(baseFields.map((f) => [f.name, f]));
  const newByName = Object.fromEntries(newFields.map((f) => [f.name, f]));
  newFields.forEach((f) => {
    if (!baseByName[f.name]) {
      lines.push(`- ADDED field \`${f.name}\` (${f.component}, label "${f.label}")`);
      if (tcsNames.includes(f.name)) conflicts.push(`Upstream added \`${f.name}\`, which is also a TCS field: rename or retire the TCS field before adopting.`);
    }
  });
  baseFields.forEach((f) => {
    if (!newByName[f.name]) {
      lines.push(`- REMOVED field \`${f.name}\``);
      conflicts.push(`Upstream removed \`${f.name}\`: existing content may still store it; decide whether TCS keeps it.`);
    }
  });
  newFields.filter((f) => baseByName[f.name]).forEach((f) => {
    const base = baseByName[f.name];
    [...new Set([...Object.keys(base), ...Object.keys(f)])].forEach((key) => {
      if (!same(base[key], f[key])) {
        lines.push(`- CHANGED \`${f.name}.${key}\`: ${JSON.stringify(base[key])} -> ${JSON.stringify(f[key])}`);
        if (key === 'value') conflicts.push(`Default of \`${f.name}\` changed: check existing content and TCS CSS/JS that rely on it.`);
        if (key === 'options') conflicts.push(`Options of \`${f.name}\` changed: check classes styled by global.css / proxy-section.css.`);
      }
    });
  });
  const baseOrder = baseFields.map((f) => f.name).filter((n) => newByName[n]);
  const newOrder = newFields.map((f) => f.name).filter((n) => baseByName[n]);
  if (!same(baseOrder, newOrder)) lines.push(`- ORDER changed: [${baseOrder}] -> [${newOrder}]`);
  return { lines, conflicts };
}

const extractFunction = (source, name) => {
  const start = source.indexOf(`function ${name}(`);
  if (start < 0) return null;
  const end = source.indexOf('\n}\n', start);
  return source.slice(start, end + 2);
};

async function compare(args) {
  const baseline = await readJson(paths.baseline);
  const ref = args.ref || 'main';
  const newerText = args.file
    ? await readFile(resolve(args.file), 'utf-8')
    : await fetchText(rawUrl(baseline.repository, ref, baseline.sectionModelFile));
  const newer = JSON.parse(newerText);
  const base = await readJson(paths.ootb);
  const proxy = await readJson(paths.proxyModel);
  const tcsNames = proxySectionModel(proxy).fields.filter((f) => !isRef(f)).map((f) => f.name);

  const report = ['# Adobe section model comparison', '',
    `- Baseline: ${baseline.repository} @ ${baseline.ref} (local copy: ${baseline.sectionModelFile})`,
    `- Compared with: ${args.file ? `file ${args.file}` : `${baseline.repository} @ ${ref}`}`, ''];
  const conflicts = [];

  const baseFields = sectionModel(base)?.fields || [];
  const fieldDiff = diffFields(baseFields, sectionModel(newer)?.fields || [], tcsNames);
  conflicts.push(...fieldDiff.conflicts);
  report.push('## Model fields', '', ...(fieldDiff.lines.length ? fieldDiff.lines : ['- No changes']), '');

  const baseDef = base.definitions?.find((d) => d.id === 'section');
  const newDef = newer.definitions?.find((d) => d.id === 'section');
  report.push('## Definition', '', same(baseDef, newDef) ? '- No changes' : `- CHANGED:\n\n\`\`\`json\n${JSON.stringify(newDef, null, 2)}\n\`\`\``, '');
  if (!same(baseDef, newDef)) conflicts.push('Section definition changed: check the model id and resource type still match existing content.');

  const baseFilter = sectionFilter(base)?.components || [];
  const newFilter = sectionFilter(newer)?.components || [];
  const added = newFilter.filter((c) => !baseFilter.includes(c));
  const removed = baseFilter.filter((c) => !newFilter.includes(c));
  report.push('## Filter', '', ...(added.length || removed.length
    ? [...added.map((c) => `- ADDED component \`${c}\``), ...removed.map((c) => `- REMOVED component \`${c}\``)]
    : ['- No changes']), '');
  if (added.length) conflicts.push(`New section filter components [${added}]: add them to the proxy filter or to filterExclusions.`);

  const unknownKeys = (doc) => Object.keys(doc).filter((k) => !['definitions', 'models', 'filters'].includes(k));
  if (unknownKeys(newer).length) {
    report.push('## Schema', '', `- New top-level keys: ${unknownKeys(newer).join(', ')}`, '');
    conflicts.push('The upstream file has new top-level keys: check the registration files.');
  }

  if (!args.file) {
    const [localAem, newAem] = await Promise.all([readFile(paths.aem, 'utf-8'), fetchText(rawUrl(baseline.repository, ref, 'scripts/aem.js'))]);
    report.push('## Runtime (scripts/aem.js)', '');
    ['decorateSections', 'readBlockConfig', 'toClassName', 'toCamelCase'].forEach((fn) => {
      const changed = extractFunction(localAem, fn) !== extractFunction(newAem, fn);
      report.push(`- \`${fn}()\`: ${changed ? 'CHANGED' : 'unchanged'}`);
      if (changed) conflicts.push(`\`${fn}()\` changed upstream: re-test the proxy (it reads the data attributes that function produces).`);
    });
    report.push(`- whole file: ${localAem === newAem ? 'identical' : 'differs'}`, '');
  }

  report.push('## Conflicts and decisions needed', '', ...(conflicts.length ? conflicts.map((c) => `- ${c}`) : ['- None: compatible with the TCS extension']), '');
  const text = report.join('\n');
  if (args.out) await writeFile(resolve(args.out), text);
  console.log(text);
  return conflicts.length;
}

/* --------------------------------------------------------- verify-baseline */
async function verifyBaseline() {
  const baseline = await readJson(paths.baseline);
  const pairs = [[paths.ootb, baseline.sectionModelFile], [paths.aem, 'scripts/aem.js']];
  let failures = 0;
  await Promise.all(pairs.map(async ([local, file]) => {
    const [mine, theirs] = await Promise.all([readFile(local, 'utf-8'), fetchText(rawUrl(baseline.repository, baseline.ref, file))]);
    const ok = mine === theirs;
    if (!ok) failures += 1;
    console.log(`${ok ? 'PASS' : 'FAIL'} ${file} ${ok ? 'is identical to' : 'differs from'} Adobe @ ${baseline.ref.slice(0, 7)}`);
  }));
  return failures;
}

/* -------------------------------------------------------------------- main */
const [command = 'validate', ...rest] = process.argv.slice(2);
const args = {};
for (let i = 0; i < rest.length; i += 2) args[rest[i].replace(/^--/, '')] = rest[i + 1];

try {
  if (command === 'validate') {
    const results = await validate();
    results.forEach((r) => console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.message}${!r.ok && r.detail ? ` (${r.detail})` : ''}`));
    const failed = results.filter((r) => !r.ok).length;
    console.log(`\n${results.length - failed}/${results.length} checks passed`);
    process.exitCode = failed ? 1 : 0;
  } else if (command === 'compare') {
    const conflicts = await compare(args);
    process.exitCode = conflicts ? 2 : 0;
  } else if (command === 'verify-baseline') {
    process.exitCode = (await verifyBaseline()) ? 1 : 0;
  } else {
    console.error(`Unknown command "${command}". Use validate, verify-baseline or compare.`);
    process.exitCode = 64;
  }
} catch (error) {
  console.error(`section-model-check failed: ${error.message}`);
  process.exitCode = 1;
}
