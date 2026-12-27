#!/usr/bin/env node
/* eslint-env node */
/* eslint-disable no-console */
/*
 * TCS EDS component catalog generator (read-only on the project; writes one file).
 *
 *   node .claude/skills/tcs-eds-knowledge/scripts/generate-catalog.mjs [--check | --stdout]
 *     (no option)  write the catalog
 *     --check      exit 1 if the catalog is out of date
 *     --stdout     print it instead of writing
 *
 * Facts come from the repository: the generated component-*.json files, the governance
 * allowlist, the proxy upstream manifest, BLOCK_PATHS in scripts/scripts.js and the block
 * folders (JS imports, CSS tokens, media queries). Facts that can't be derived (purpose,
 * limitations, accessibility notes) come from catalog-notes.json; missing ones print as
 * NOT VERIFIED. The only file written is references/component-catalog.md in this skill.
 */
import { execFileSync } from 'node:child_process';
import {
  existsSync, readFileSync, readdirSync, statSync, writeFileSync,
} from 'node:fs';
import {
  dirname, join, relative, resolve,
} from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const skillDir = resolve(here, '..');
const root = resolve(skillDir, '../../..');
const out = join(skillDir, 'references/component-catalog.md');
const NV = 'NOT VERIFIED';

const read = (path) => readFileSync(join(root, path), 'utf-8');
const json = (path) => JSON.parse(read(path));
const rel = (abs) => relative(root, abs).split('\\').join('/');
const code = (value) => `\`${value}\``;
const list = (items, empty = 'none') => (items.length ? items.join(', ') : empty);

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

/** Last commit that touched a path; marks uncommitted changes. */
function revision(path) {
  try {
    const sha = execFileSync('git', ['log', '-1', '--format=%h %cs', '--', path], { cwd: root, encoding: 'utf-8' }).trim();
    const dirty = execFileSync('git', ['status', '--porcelain', '--', path], { cwd: root, encoding: 'utf-8' }).trim();
    if (!sha) return 'not committed';
    return dirty ? `${sha} (+ uncommitted changes)` : sha;
  } catch {
    return NV;
  }
}

/* ------------------------------------------------------------------ inputs */
const definitionsDoc = json('component-definition.json');
const models = json('component-models.json');
const filters = json('component-filters.json');
const governance = json('blocks/tcs-proxy/shared/component-governance.json');
const manifest = json('blocks/tcs-proxy/shared/upstream-manifest.json');
const notes = JSON.parse(readFileSync(join(here, 'catalog-notes.json'), 'utf-8')).components;
const scriptsJs = read('scripts/scripts.js');
const tokensIn = (path) => new Set([...read(path).matchAll(/(--[a-z0-9-]+)\s*:/g)].map((match) => match[1]));
const globalTokens = tokensIn('styles/global.css');
const legacyTokens = tokensIn('styles/styles.css');
const sharedOptionFields = new Set(json('models/_additional-properties.json').fields.map((field) => field.name));

const blockPaths = Object.fromEntries([...(scriptsJs.match(/const BLOCK_PATHS = \{([\s\S]*?)\};/)?.[1] || '')
  .matchAll(/['"]?([a-z0-9-]+)['"]?\s*:\s*'([^']+)'/g)].map((match) => [match[1], match[2]]));

const groupOf = new Map();
definitionsDoc.groups.forEach((group) => group.components
  .forEach((definition) => groupOf.set(definition.id, { group, definition })));

// block folders: every folder under a TCS group folder that holds a .js, .css or .json file
const blockFiles = walk(join(root, 'blocks')).map(rel);
const folders = [...new Set(blockFiles.filter((file) => /\.(js|css|json)$/.test(file)).map((file) => dirname(file)))]
  .filter((dir) => dir.split('/').length === 3 && !dir.endsWith('/shared'));

/* ------------------------------------------------------------------ components */
const proxyEntryByFolder = new Map(Object.entries(manifest.components)
  .map(([key, entry]) => [dirname(entry.proxyModel), { key, entry }]));

function definitionFileOf(folder) {
  return blockFiles.find((file) => dirname(file) === folder && /\/_[^/]+\.json$/.test(file))
    || blockFiles.find((file) => dirname(file) === folder && file.endsWith('.model.json'));
}

const components = folders.map((folder) => {
  const name = folder.split('/').pop();
  const groupFolder = folder.split('/').slice(0, 2).join('/');
  const groupConfig = governance.groups.find((group) => group.folder === groupFolder);
  const proxy = proxyEntryByFolder.get(folder);
  let definitionId = groupOf.has(name) ? name : null;
  if (proxy) {
    definitionId = proxy.entry.definitionMap ? Object.values(proxy.entry.definitionMap)[0] : null;
  }
  const registered = definitionId ? groupOf.get(definitionId) : null;
  const template = registered?.definition.plugins?.xwalk?.page?.template || {};
  let modelId = template.model || null;
  if (!modelId && proxy) [modelId] = proxy.entry.modelIds;
  return {
    name,
    folder,
    groupConfig,
    proxy,
    definitionId,
    registered,
    template,
    modelId,
    definitionFile: definitionFileOf(folder),
    files: blockFiles.filter((file) => dirname(file) === folder || file.startsWith(`${folder}/`)),
  };
});

const filterById = new Map(filters.map((filter) => [filter.id, filter]));
const parentsOf = (id) => filters.filter((filter) => filter.components.includes(id))
  .map((filter) => filter.id);
function childrenOf(component) {
  const container = Object.entries(governance.containers)
    .find(([, config]) => config.definition === component.definitionId);
  const filterId = component.template.filter || (container && container[0]);
  if (!filterId || !filterById.has(filterId)) return null;
  return { filterId, components: filterById.get(filterId).components };
}

function describeField(field) {
  const parts = [code(field.name), field.component];
  if (field.label) parts.push(`"${field.label}"`);
  if (field.options) parts.push(`options ${field.options.map((option) => code(option.value === '' ? '(empty)' : option.value)).join(' / ')}`);
  if ('value' in field) parts.push(`default ${code(JSON.stringify(field.value))}`);
  if (field.required) parts.push('required');
  if (field.condition) parts.push('conditional');
  if (field.validation?.regExp) parts.push('validated');
  return parts.join(', ');
}

function variationsOf(fields) {
  return fields.filter((field) => !sharedOptionFields.has(field.name))
    .filter((field) => field.name === 'classes' || field.name?.startsWith('classes_'))
    .map((field) => {
      const values = (field.options || []).map((option) => option.value).filter(Boolean);
      return `${code(field.name)}: ${values.length ? values.map(code).join(' / ') : `${field.component} (value becomes a class)`}`;
    });
}

const IMPORT = /import\s*(?:\{([^}]+)\}|([A-Za-z_$][\w$]*))\s*from\s*['"]([^'"]+)['"]/g;
const importNames = (match) => (match[1]
  ? match[1].split(',').map((name) => name.trim().split(/\s+as\s+/)[0]).filter(Boolean)
  : [`${match[2]} (default)`]);

function jsInfo(component) {
  const file = component.files.find((path) => path === `${component.folder}/${component.name}.js`)
    || component.files.find((path) => path.endsWith('.js') && !path.includes('/tools/') && !path.endsWith('-config.js'));
  if (!file) {
    return {
      file: null, imports: [], aria: [], fetches: [],
    };
  }
  const source = read(file);
  const imports = [...source.matchAll(/import\s+(?:[^'"]+?\s+from\s+)?['"]([^'"]+)['"]/g)]
    .map((match) => rel(resolve(root, dirname(file), match[1])));
  const importedNames = [...source.matchAll(IMPORT)].flatMap((match) => {
    const from = rel(resolve(root, dirname(file), match[3]));
    return importNames(match).map((name) => `${name} (${from})`);
  });
  const aria = [...new Set([...source.matchAll(/\b(aria-[a-z]+|role)\b/g)].map((match) => match[1]))];
  const fetches = [...new Set([...source.matchAll(/\bfetch\(([^)]*)\)/g)].map((match) => match[1].trim()))];
  return {
    file, imports, importedNames, aria, fetches,
  };
}

// runtime JavaScript that may import from a component (for "shared function usage")
const runtimeJs = [
  ...['scripts/scripts.js', 'scripts/editor-support.js'].filter((file) => existsSync(join(root, file))),
  ...blockFiles.filter((file) => file.endsWith('.js') && !/\/(tools|shared)\//.test(file)),
];
function sharedUsage(component) {
  const own = component.files.filter((file) => file.endsWith('.js') && !file.includes('/tools/'));
  const others = runtimeJs.filter((file) => !own.includes(file));
  const uses = others.flatMap((file) => [...read(file).matchAll(IMPORT)]
    .filter((match) => own.includes(rel(resolve(root, dirname(file), match[3]))))
    .flatMap((match) => importNames(match).map((name) => `${code(name)} by ${code(file)}`)));
  return [...new Set(uses)];
}

function cssInfo(component) {
  const file = component.files.find((path) => path === `${component.folder}/${component.name}.css`)
    || component.files.find((path) => path.endsWith('.css'));
  if (!file) {
    return {
      file: null, tokens: [], local: [], media: [],
    };
  }
  const source = read(file).replace(/\/\*[\s\S]*?\*\//g, '');
  const used = [...new Set([...source.matchAll(/var\((--[a-z0-9-]+)/g)].map((match) => match[1]))];
  const media = [...new Set([...source.matchAll(/@media\s*([^{]+)\{/g)].map((match) => match[1].trim()))];
  return {
    file,
    empty: !source.trim(),
    tokens: used.filter((token) => globalTokens.has(token)),
    legacy: used.filter((token) => legacyTokens.has(token) && !globalTokens.has(token)),
    local: used.filter((token) => !globalTokens.has(token) && !legacyTokens.has(token)),
    media,
  };
}

/* ------------------------------------------------------------------ render */
const lines = [
  '# TCS EDS component catalog',
  '',
  '<!-- GENERATED by scripts/generate-catalog.mjs from the repository and scripts/catalog-notes.json. Do not edit by hand: run the script. -->',
  '',
  'Every component folder under `blocks/tcs-*/`, with facts read from the generated',
  '`component-*.json`, `blocks/tcs-proxy/shared/component-governance.json`,',
  '`blocks/tcs-proxy/shared/upstream-manifest.json`, `BLOCK_PATHS` in `scripts/scripts.js`',
  'and the block files. Purpose, static/dynamic classification, crawlability, Edge Function',
  'dependencies, accessibility notes, limitations, lifecycle stage and decorator dependencies',
  'come from `scripts/catalog-notes.json` (hand-verified). Utility dependencies (row 27) and',
  'shared function usage (row 28) are read from the imports. Functions: `function-catalog.md`.',
  'Anything that could not be verified says',
  `**${NV}**.`,
  '',
  '`sradha-tcs/tcs-edge-function` has no TCS components yet (unmodified Adobe boilerplate;',
  'see `dynamic-edge-functions.md`).',
  '',
  `Adobe baseline: ${code(manifest.upstream.repository)} at ${code(manifest.upstream.ref)} (${manifest.upstream.refDate.slice(0, 10)}).`,
  '',
  '## Summary',
  '',
  '| Component | Group | Insertable in | Model | Loaded by | Last changed |',
  '|---|---|---|---|---|---|',
];

components.forEach((component) => {
  const parents = component.definitionId ? parentsOf(component.definitionId) : [];
  let loadedBy = 'n/a (default content)';
  if (component.proxy?.key === 'section') loadedBy = 'decorateProxySections()';
  else if (component.proxy?.key === 'page') loadedBy = 'n/a (page model)';
  else if (!component.proxy) {
    loadedBy = blockPaths[component.name] ? `loadBlock() via BLOCK_PATHS ${code(blockPaths[component.name])}` : '**not in BLOCK_PATHS: will not load**';
  }
  lines.push(`| [${component.name}](#${component.name}) | ${component.groupConfig?.title || NV} | ${list(parents.map(code), 'not insertable')} | ${component.modelId ? code(component.modelId) : 'none'} | ${loadedBy} | ${revision(component.folder)} |`);
});
const empty = governance.groups
  .filter((group) => !components.some((component) => component.groupConfig?.id === group.id));
if (empty.length) lines.push('', `Groups with no components yet: ${empty.map((group) => `${group.title} (${code(group.folder)})`).join(', ')}.`);

components.forEach((component) => {
  const note = notes[component.definitionId] || notes[component.name] || {};
  const model = models.find((item) => item.id === component.modelId);
  const allFields = (model?.fields || []).filter((field) => field.component !== 'tab');
  const fields = allFields.filter((field) => !sharedOptionFields.has(field.name));
  const sharedOptions = allFields.length - fields.length;
  const tabs = (model?.fields || []).filter((field) => field.component === 'tab').map((field) => field.label);
  const children = component.definitionId ? childrenOf(component) : null;
  const js = jsInfo(component);
  const css = cssInfo(component);
  const parents = component.definitionId ? parentsOf(component.definitionId) : [];
  const upstream = component.proxy
    ? `${code(component.proxy.entry.upstreamFile)} (last changed upstream in ${code(component.proxy.entry.upstreamLastChangedIn.slice(0, 7))}); TCS extensions: ${list(component.proxy.entry.tcsExtensions.map(code))}`
    : list(js.imports.filter((path) => path === 'scripts/aem.js').map(code), 'none');
  const variations = variationsOf(model?.fields || []);
  let properties = component.modelId ? NV : 'none (no dialog model)';
  if (model) {
    const tabText = tabs.length ? ` (tabs: ${tabs.join(', ')})` : '';
    const shared = sharedOptions ? `; plus the ${sharedOptions} shared block options of the Additional properties tab (${code('models/_additional-properties.json')})` : '';
    properties = `model ${code(model.id)}${tabText}: ${fields.map(describeField).join('; ') || 'none'}${shared}`;
  }
  let responsive = css.file ? 'no media queries (fluid)' : 'global rules in styles/global.css';
  if (css.media.length) responsive = `media queries: ${css.media.map(code).join(', ')}`;
  const defaults = fields.filter((field) => 'value' in field).map((field) => `${code(field.name)} = ${code(JSON.stringify(field.value))}`);

  lines.push(
    '',
    `## ${component.name}`,
    '',
    '| # | Item | Value |',
    '|---|---|---|',
    `| 1 | Component name | ${component.registered ? `${component.registered.definition.title} (${code(component.definitionId)})` : code(component.name)} |`,
    `| 2 | Component group | ${component.groupConfig ? `${component.groupConfig.title} (${code(component.groupConfig.id)})` : NV} |`,
    '| 3 | Repository | `sradha-tcs/tcs-eds` |',
    `| 4 | Folder path | ${code(`${component.folder}/`)}${component.definitionFile ? `; model file ${code(component.definitionFile)}` : ''} |`,
    `| 5 | Static or dynamic | ${note.classification || NV} |`,
    `| 6 | Business purpose | ${note.purpose || NV} |`,
    `| 7 | Authoring properties | ${properties} |`,
    `| 8 | Default values | ${list(defaults)}${component.template.name && component.proxy ? `; template default Section Name ${code(component.template.name)}` : ''} |`,
    `| 9 | Variations | ${variations.length ? variations.join('; ') : 'none (no `classes` field)'}${sharedOptions ? '; shared block options (anchor, hide, animation, padding, margin) are not variations' : ''} |`,
    `| 10 | Allowed parents | ${component.definitionId ? list(parents.map(code), 'none (not insertable)') : 'none (not insertable)'} |`,
    `| 11 | Allowed children | ${children ? `filter ${code(children.filterId)}: ${list(children.components.map(code))}` : 'none'} |`,
    `| 12 | JavaScript dependencies | ${js.file ? `${code(js.file)} imports ${list(js.imports.map(code))}` : 'none (no runtime JS)'} |`,
    `| 13 | CSS dependencies | ${css.file ? `${code(css.file)}${css.empty ? ' (empty file, kept because loadBlock requests it)' : ''}` : 'none (styled by styles/global.css)'}; global tokens: ${css.file ? list(css.tokens.map(code)) : 'n/a'}${css.legacy?.length ? `; legacy aliases (styles/styles.css): ${css.legacy.map(code).join(', ')}` : ''}${css.local?.length ? `; block-local custom properties: ${css.local.map(code).join(', ')}` : ''} |`,
    `| 14 | Edge Function dependencies | ${note.edgeFunctions || NV} |`,
    `| 15 | API dependencies | ${js.fetches.length ? `same-site only: ${js.fetches.map((call) => (call.includes('`') ? `\`\` fetch(${call}) \`\`` : code(`fetch(${call})`))).join(', ')}` : 'none'} |`,
    `| 16 | Responsive behaviour | ${responsive} |`,
    `| 17 | Accessibility requirements | ${note.accessibility || NV}${js.aria.length ? ` (JS sets: ${js.aria.map(code).join(', ')})` : ''} |`,
    `| 18 | Crawlability | ${note.crawlability || NV} |`,
    '| 19 | Existing tests | none: no unit-test framework in the repo; model checks via `npm run build:json` cover models and registration |',
    `| 20 | Known limitations | ${note.limitations || NV} |`,
    `| 21 | Example usage | ${note.example || NV} |`,
    `| 22 | Last verified revision | ${revision(component.folder)} |`,
    `| 23 | Related components | ${note.related ? list(note.related.map(code)) : NV} |`,
    `| 24 | Upstream Adobe dependencies | ${upstream} |`,
    `| 25 | Lifecycle stage | ${note.lifecycle || NV} |`,
    `| 26 | Decorator dependencies | ${note.decorators || NV} |`,
    `| 27 | Utility dependencies | ${js.file ? list(js.importedNames.map(code), 'none') : 'none (no runtime JS)'} |`,
    `| 28 | Shared function usage | ${list(sharedUsage(component), 'none: nothing imports from this component')} |`,
  );
});
lines.push('');
const text = lines.join('\n');

if (process.argv.includes('--stdout')) {
  console.log(text);
} else if (process.argv.includes('--check')) {
  const current = existsSync(out) ? readFileSync(out, 'utf-8') : '';
  if (current === text) {
    console.log(`PASS ${rel(out)} is up to date (${components.length} components)`);
  } else {
    console.log(`FAIL ${rel(out)} is out of date: run node ${rel(fileURLToPath(import.meta.url))}`);
    process.exitCode = 1;
  }
} else {
  writeFileSync(out, text);
  console.log(`Wrote ${rel(out)} (${components.length} components)`);
}
