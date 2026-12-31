#!/usr/bin/env node
/* eslint-env node */
/* eslint-disable no-console */
/*
 * TCS EDS decorator and utility catalog generator (read-only on the project; writes one file).
 *
 *   node .claude/skills/tcs-eds-knowledge/scripts/generate-function-catalog.mjs [--check|--stdout]
 *     (no option)  write references/function-catalog.md
 *     --check      exit 1 if the catalog is out of date
 *     --stdout     print it instead of writing
 *
 * Facts read from the code: every top-level function (and exported class) of the runtime
 * and build-time JavaScript of sradha-tcs/tcs-eds, its line, whether it is exported, async,
 * its parameters, JSDoc, the functions it calls, who imports or calls it, and the last
 * commit of its file. Facts that can't be derived (lifecycle stage, side effects,
 * ownership, accessibility, performance, limitations) come from function-notes.json;
 * missing ones print as NOT VERIFIED. tcs-edge-function is documented by hand in
 * references/utilities.md (its code is the unmodified Adobe boilerplate).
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
const out = join(skillDir, 'references/function-catalog.md');
const NV = 'NOT VERIFIED';
const notesDoc = JSON.parse(readFileSync(join(here, 'function-notes.json'), 'utf-8'));

const read = (path) => readFileSync(join(root, path), 'utf-8');
const rel = (abs) => relative(root, abs).split('\\').join('/');
const code = (value) => (String(value).includes('`') ? `\`\` ${value} \`\`` : `\`${value}\``);
const list = (items, empty = 'none') => (items.length ? items.join(', ') : empty);
const cell = (value) => String(value).replace(/\|/g, '\\|').replace(/\n/g, ' ');

function walk(dir) {
  if (!existsSync(dir)) return [];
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

/* ------------------------------------------------------------------ files */
const isBuildTime = (file) => /\/tools\/|\/shared\/|^\.github\/|^\.husky\//.test(file);
/*
 * Vendored AEM Forms code (adobe-rnd/aem-boilerplate-forms, see blocks/tcs-content/form/README.md):
 * updated from the boilerplate, not catalogued, the same files as .eslintignore. The site files
 * of the form block (tcs-*.js and the four site components) are catalogued.
 */
const SITE_FORM_FILE = /^blocks\/tcs-content\/form\/(tcs-[^/]+\.js|components\/(date-range|score|saved-entries|contact-card)\/[^/]+\.js)$/;
const isVendored = (file) => file.startsWith('blocks/tcs-content/form/') && !SITE_FORM_FILE.test(file);
const runtimeFiles = [
  'scripts/aem.js', 'scripts/scripts.js', 'scripts/delayed.js',
  'scripts/editor-support.js', 'scripts/editor-support-rte.js',
  ...walk(join(root, 'blocks')).map(rel)
    .filter((file) => file.endsWith('.js') && !isBuildTime(file) && !isVendored(file)).sort(),
].filter((file) => existsSync(join(root, file)));
const buildFiles = [
  ...walk(join(root, 'blocks')).map(rel).filter((file) => /\.(m?js)$/.test(file) && isBuildTime(file)).sort(),
  ...walk(join(root, '.github/scripts')).map(rel).sort(),
  ...walk(join(root, '.husky')).map(rel).filter((file) => file.endsWith('.mjs')).sort(),
];
const allFiles = [...runtimeFiles, ...buildFiles];

/* ------------------------------------------------------------------ parsing */
/** Text from an opening bracket to its matching close (strings are not special-cased). */
function balanced(text, start) {
  const open = text[start];
  const close = { '(': ')', '{': '}' }[open];
  let depth = 0;
  for (let i = start; i < text.length; i += 1) {
    if (text[i] === open) depth += 1;
    else if (text[i] === close) {
      depth -= 1;
      if (depth === 0) return text.slice(start + 1, i);
    }
  }
  return text.slice(start + 1);
}

function splitParams(params) {
  const parts = [];
  let depth = 0;
  let current = '';
  [...params].forEach((char) => {
    if ('([{'.includes(char)) depth += 1;
    if (')]}'.includes(char)) depth -= 1;
    if (char === ',' && depth === 0) {
      parts.push(current);
      current = '';
    } else current += char;
  });
  parts.push(current);
  return parts.map((part) => part.replace(/\s+/g, ' ').trim()).filter(Boolean);
}

function jsdocBefore(text, index) {
  const before = text.slice(0, index).replace(/(\s*\/\/[^\n]*)+\s*$/, '').trimEnd();
  if (!before.endsWith('*/')) return null;
  const start = before.lastIndexOf('/*');
  if (before[start + 2] !== '*') return null; // only /** JSDoc */ blocks, not /* banners */
  const body = before.slice(start + 3, -2);
  const docLines = body.split('\n').map((line) => line.replace(/^\s*\*\s?/, '').trim());
  const firstTag = docLines.findIndex((line) => line.startsWith('@'));
  // The description ends at the first tag: lines after @example etc. belong to that tag.
  const description = (firstTag === -1 ? docLines : docLines.slice(0, firstTag))
    .filter(Boolean).join(' ').trim();
  const params = docLines.filter((line) => line.startsWith('@param'))
    .map((line) => line.replace(/^@param\s+/, ''));
  const returns = docLines.find((line) => /^@returns?\b/.test(line))?.replace(/^@returns?\s*/, '') || null;
  return { description, params, returns };
}

const DECLARATION = /^(export\s+)?(?:(default)\s+)?(async\s+)?function\s*\*?\s*([A-Za-z_$][\w$]*)?\s*\(|^(export\s+)?const\s+([A-Za-z_$][\w$]*)\s*=\s*(async\s+)?(?:\(|([A-Za-z_$][\w$]*)\s*=>)|^(export\s+)?class\s+([A-Za-z_$][\w$]*)/gm;

/** Blanks comments and string contents (same length), so calls are found in code only. */
function codeOnly(text) {
  const blank = (match) => match.replace(/[^\n]/g, ' ');
  return text
    .replace(/\/\*[\s\S]*?\*\//g, blank)
    .replace(/(^|[^:\\])\/\/[^\n]*/g, (match, lead) => lead + blank(match.slice(lead.length)))
    .replace(/'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"/g, (match) => `${match[0]}${blank(match.slice(1, -1))}${match[0]}`);
}

function parseFile(file) {
  const text = read(file);
  const clean = codeOnly(text);
  const exportList = new Set([...text.matchAll(/^export\s*\{([^}]+)\}/gm)]
    .flatMap((match) => match[1].split(',').map((name) => name.trim().split(/\s+as\s+/)[0]).filter(Boolean)));
  const found = [];
  [...text.matchAll(DECLARATION)].forEach((match) => {
    const { index } = match;
    const line = text.slice(0, index).split('\n').length;
    let name;
    let exported;
    let isAsync;
    let params = [];
    let kind = 'function';
    if (match[10]) {
      [name, kind] = [match[10], 'class'];
      exported = Boolean(match[9]);
    } else if (match[6]) {
      [, , , , , , name] = match;
      exported = Boolean(match[5]);
      isAsync = Boolean(match[7]);
      const rest = text.slice(index + match[0].length - 1);
      if (match[8]) params = [match[8]];
      else if (rest.startsWith('(')) params = splitParams(balanced(rest, 0));
      // only arrow functions: `const x = (…) =>`
      const afterParams = match[8] ? '=>' : rest.slice(balanced(rest, 0).length + 2).trimStart();
      if (!afterParams.startsWith('=>')) return;
    } else {
      const isDefault = Boolean(match[2]);
      name = match[4] || 'default';
      if (isDefault) name = match[4] ? `${match[4]} (default export)` : 'default export';
      exported = Boolean(match[1]);
      isAsync = Boolean(match[3]);
      const open = index + match[0].length - 1;
      params = splitParams(balanced(text, open));
    }
    const plain = name.replace(/ \(default export\)$/, '');
    found.push({
      file,
      name,
      plain,
      line,
      index,
      kind,
      params,
      exported: exported || exportList.has(plain),
      async: Boolean(isAsync),
      doc: jsdocBefore(text, index),
    });
  });
  // bodies: the declaration up to its closing brace (or, for an arrow expression body,
  // up to the next line that starts in column 0), so module-level code isn't attributed
  found.forEach((fn, i) => {
    const limit = found[i + 1] ? found[i + 1].index : text.length;
    const open = clean.indexOf('(', fn.index);
    const afterParams = open !== -1 && open < limit && fn.kind !== 'class'
      ? open + balanced(clean, open).length + 2 : fn.index;
    const brace = clean.indexOf('{', afterParams);
    const arrow = clean.slice(afterParams, afterParams + 8).includes('=>') ? clean.indexOf('=>', afterParams) : -1;
    const expressionBody = arrow !== -1 && arrow < limit && !/^\s*\{/.test(clean.slice(arrow + 2));
    let end = limit;
    if (expressionBody) {
      const next = clean.slice(arrow).search(/\n(?=\S)/);
      end = next === -1 ? limit : Math.min(limit, arrow + next);
    } else if (brace !== -1 && brace < limit) {
      end = Math.min(limit, brace + balanced(clean, brace).length + 2);
    }
    fn.body = clean.slice(fn.index, end);
  });
  const imports = [...text.matchAll(/import\s*\{([^}]+)\}\s*from\s*['"]([^'"]+)['"]|import\s+([A-Za-z_$][\w$]*)\s+from\s*['"]([^'"]+)['"]/g)]
    .flatMap((match) => {
      const from = match[2] || match[4];
      if (!from.startsWith('.')) return [];
      const target = rel(resolve(root, dirname(file), from));
      if (match[3]) return [{ local: match[3], imported: 'default', target }];
      return match[1].split(',').map((part) => part.trim()).filter(Boolean).map((part) => {
        const [imported, local = imported] = part.split(/\s+as\s+/);
        return { local, imported, target };
      });
    });
  const blankKeepLines = (match) => match.replace(/[^\n]/g, ' ');
  const callable = clean.replace(/^import[\s\S]*?from\s*['"][^'"]*['"];?/gm, blankKeepLines)
    .replace(/^export\s*\{[^}]*\}/gm, blankKeepLines);
  let moduleCode = clean.replace(/^import[\s\S]*?from\s*['"][^'"]*['"];?/gm, '')
    .replace(/^export\s*\{[^}]*\}/gm, '');
  found.forEach((fn) => { moduleCode = moduleCode.replace(fn.body, ''); });
  const dynamicImports = [...text.matchAll(/import\(\s*[`'"]([^`'"]+)[`'"]\s*\)/g)].map((match) => match[1]);
  return {
    file, text, clean, callable, moduleCode, functions: found, imports, dynamicImports,
  };
}

const blockPaths = Object.fromEntries([...(read('scripts/scripts.js').match(/const BLOCK_PATHS = \{([\s\S]*?)\};/)?.[1] || '')
  .matchAll(/['"]?([a-z0-9-]+)['"]?\s*:\s*'([^']+)'/g)].map((match) => [match[1], match[2]]));
const parsed = allFiles.map(parseFile);
const byFile = new Map(parsed.map((p) => [p.file, p]));
const allFunctions = parsed.flatMap((p) => p.functions);
const keyOf = (fn) => `${fn.file}#${fn.plain}`;

/** A call or a callback reference: `name(` or `name` before `)` / `,` (e.g. forEach(name)). */
// not preceded by an identifier character or a member-access dot (a spread `...` is fine)
const mentions = (body, name) => new RegExp(`(?<![\\w$])(?<!(?:^|[^.])\\.)${name.replace(/\$/g, '\\$')}(?=\\s*[(),])`);
function callees(fn) {
  const source = byFile.get(fn.file);
  const bodyWithoutName = fn.body.slice(fn.body.indexOf(fn.plain) + fn.plain.length);
  const local = source.functions.filter((other) => other !== fn && other.name === other.plain)
    .filter((other) => mentions(bodyWithoutName, other.plain).test(bodyWithoutName))
    .map((other) => other.plain);
  const imported = source.imports
    .filter((imp) => mentions(bodyWithoutName, imp.local).test(bodyWithoutName))
    .map((imp) => `${imp.imported === 'default' ? `${imp.local} (default)` : imp.imported} (${imp.target})`);
  return { local, imported };
}
function consumers(fn) {
  const source = byFile.get(fn.file);
  const internal = source.functions
    .filter((other) => other !== fn && callees(other).local.includes(fn.plain))
    .map((other) => other.plain);
  // used by module-level code (outside every declaration), e.g. `loadPage();`
  const moduleLevel = mentions('', fn.plain).test(source.moduleCode) ? ['module top level'] : [];
  const isDefault = fn.name.includes('default');
  const external = parsed.filter((p) => p.file !== fn.file).flatMap((p) => p.imports
    .filter((imp) => imp.target === fn.file
      && (imp.imported === fn.plain || (imp.imported === 'default' && isDefault)))
    .map(() => code(p.file)));
  const blockMain = Object.values(blockPaths).some((path) => fn.file === `blocks/${path}/${path.split('/').pop()}.js`);
  const loader = isDefault && blockMain ? ['`scripts/scripts.js` `loadBlock` (dynamic import)'] : [];
  return [...new Set([...internal, ...moduleLevel, ...external, ...loader])];
}

/* ------------------------------------------------------------------ notes */
const fileNote = (file) => notesDoc.files[file] || {};
function noteOf(fn) {
  return { ...(fileNote(fn.file).defaults || {}), ...(notesDoc.functions[keyOf(fn)] || {}) };
}
const unknownNotes = Object.keys(notesDoc.functions)
  .filter((key) => !allFunctions.some((fn) => keyOf(fn) === key));

/* ------------------------------------------------------------------ render */
const lines = [
  '# TCS EDS decorator and utility catalog',
  '',
  '<!-- GENERATED by scripts/generate-function-catalog.mjs from the repository and scripts/function-notes.json. Do not edit by hand: run the script. -->',
  '',
  'Every top-level function of the JavaScript in `sradha-tcs/tcs-eds`. Facts read from the',
  'code: line, export, async, parameters, JSDoc, calls and callers, last commit. Lifecycle',
  'stage, side effects, ownership, accessibility, performance and limitations come from',
  '`scripts/function-notes.json` (hand-verified). Anything that could not be verified says',
  `**${NV}**. How to use this inventory: \`decorators.md\` and \`utilities.md\`.`,
  '',
  '`sradha-tcs/tcs-edge-function` functions are listed by hand in `utilities.md` section 6',
  '(unmodified Adobe boilerplate). Inner helpers declared inside another function are not',
  'listed separately; their parent\'s entry names them where it matters.',
  '',
  '## Summary',
  '',
  '| Function | File | Exported | Async | Stage | Owner |',
  '|---|---|---|---|---|---|',
];
const anchor = (fn) => `${fn.file}-${fn.plain}`.toLowerCase().replace(/[^a-z0-9]+/g, '-');
runtimeFiles.forEach((file) => byFile.get(file).functions.forEach((fn) => {
  const note = noteOf(fn);
  lines.push(`| [${fn.plain}](#${anchor(fn)}) | ${code(`${file}:${fn.line}`)} | ${fn.exported ? 'yes' : 'no'} | ${fn.async ? 'yes' : 'no'} | ${cell(note.stage || NV)} | ${cell(note.owner || NV)} |`);
}));
const emptyRuntime = runtimeFiles.filter((file) => !byFile.get(file).functions.length);
if (emptyRuntime.length) lines.push('', `Runtime files with no functions: ${emptyRuntime.map(code).join(', ')}.`);

/** The first call of a function in the repository, as `file:line` and the code line. */
function firstCall(fn) {
  const call = mentions('', fn.plain);
  const files = [fn.file, ...allFiles.filter((file) => file !== fn.file)];
  let found = null;
  files.some((file) => {
    const source = byFile.get(file);
    const local = file === fn.file
      || source.imports.some((imp) => imp.target === fn.file && imp.imported === fn.plain);
    if (!local) return false;
    const cleanLines = source.callable.split('\n');
    const index = cleanLines.findIndex((line, i) => call.test(line)
      && !(file === fn.file && i + 1 === fn.line)
      && !/^\s*(export\s+)?(async\s+)?function\b|^\s*import\b|^\s*export\s*\{/.test(line));
    if (index === -1) return false;
    found = `${code(`${file}:${index + 1}`)}: ${code(source.text.split('\n')[index].trim())}`;
    return true;
  });
  return found || NV;
}

function detail(fn) {
  const note = noteOf(fn);
  const { local, imported } = callees(fn);
  const doc = fn.doc || {};
  const params = fn.params.length
    ? fn.params.map((param) => {
      const name = param.replace(/^\.\.\./, '').split(/[=\s]/)[0];
      const documented = (doc.params || []).find((entry) => entry.replace(/^\{[^}]*\}\s*/, '').replace(/^\[/, '').startsWith(name));
      return documented ? `${code(param)}: ${documented}` : code(param);
    }).join('; ')
    : 'none';
  let returns = note.returns || doc.returns || null;
  const returnsValue = /\breturn\s+[^;\s]/.test(fn.body.replace(/=>\s*\{[\s\S]*$/, ''));
  if (!returns && !returnsValue && !/=>\s*[^{\s]/.test(fn.body.split('\n')[0])) returns = fn.async ? 'Promise (no value)' : 'nothing';
  if (!returns) returns = fn.async ? 'Promise (no documented value)' : NV;
  if (fn.kind === 'class') returns = 'class (use with `new`)';
  const errorHints = [];
  if (/\btry\s*\{/.test(fn.body)) errorHints.push('has try/catch');
  if (/console\.(warn|error)/.test(fn.body)) errorHints.push('logs with console.warn/error');
  if (/\?\./.test(fn.body)) errorHints.push('optional chaining');
  if (/throw\s/.test(fn.body)) errorHints.push('throws');
  const errors = note.errors || (errorHints.length ? `${errorHints.join(', ')} (derived from the code)` : 'no explicit handling (derived from the code)');
  const consumerList = consumers(fn);
  return [
    '',
    `### ${fn.plain} (${fn.file.split('/').pop()}) <a id="${anchor(fn)}"></a>`,
    '',
    '| # | Item | Value |',
    '|---|---|---|',
    `| 1 | Function name | ${code(fn.name)}${fn.kind === 'class' ? ' (class)' : ''}${fn.async ? ', async' : ''}${fn.exported ? ', exported' : ', module-private'} |`,
    `| 2 | Source file | ${code(`${fn.file}:${fn.line}`)} |`,
    '| 3 | Repository | `sradha-tcs/tcs-eds` |',
    `| 4 | Purpose | ${cell(note.purpose || doc.description || NV)} |`,
    `| 5 | Ownership | ${cell(note.owner || NV)} |`,
    `| 6 | Lifecycle stage | ${cell(note.stage || NV)} |`,
    `| 7 | Input parameters | ${cell(params)} |`,
    `| 8 | Return value | ${cell(returns)} |`,
    `| 9 | Side effects | ${cell(note.sideEffects || NV)} |`,
    `| 10 | Dependencies | ${cell(list([...local.map((name) => code(name)), ...imported.map((name) => code(name))]))} |`,
    `| 11 | Consumers | ${cell(list(consumerList, note.consumers || 'none found in the repository'))} |`,
    `| 12 | Related blocks | ${cell(note.blocks || 'none')} |`,
    `| 13 | Related variations | ${cell(note.variations || 'none')} |`,
    `| 14 | Error handling | ${cell(errors)} |`,
    `| 15 | Accessibility | ${cell(note.accessibility || NV)} |`,
    `| 16 | Performance | ${cell(note.performance || NV)} |`,
    `| 17 | Existing tests | ${cell(note.tests || 'none (no unit-test framework, `TEST-05`)')} |`,
    `| 18 | Usage example | ${note.exampleText || (note.example ? code(note.example) : firstCall(fn))} |`,
    `| 19 | Known limitations | ${cell(note.limitations || 'none known')} |`,
    `| 20 | Last verified revision | ${revision(fn.file)} |`,
  ];
}

lines.push('', '## Runtime (served to the browser)');
runtimeFiles.forEach((file) => {
  const source = byFile.get(file);
  const fnote = fileNote(file);
  lines.push('', `## ${code(file)}`, '', `${fnote.summary || NV} Last commit: ${revision(file)}.`);
  if (!source.functions.length) lines.push('', 'No functions.');
  source.functions.forEach((fn) => {
    lines.push(...detail(fn));
  });
});

lines.push(
  '',
  '## Build-time (Node only, not served)',
  '',
  'These run in `npm run build:json`, CI or Git hooks, never in the browser (`.hlxignore`',
  'excludes `blocks/tcs-proxy/shared/*` and `blocks/tcs-proxy/proxy-section/tools/*`).',
  '',
  '| Function | File | Exported | Purpose | Consumers |',
  '|---|---|---|---|---|',
);
buildFiles.forEach((file) => byFile.get(file).functions.forEach((fn) => {
  const note = noteOf(fn);
  const purpose = note.purpose || fn.doc?.description || NV;
  lines.push(`| ${code(fn.plain)}${fn.kind === 'class' ? ' (class)' : ''} | ${code(`${file}:${fn.line}`)} | ${fn.exported ? 'yes' : 'no'} | ${cell(purpose.length > 160 ? `${purpose.slice(0, 157)}…` : purpose)} | ${cell(list(consumers(fn), 'none found'))} |`);
}));
lines.push('');
const text = lines.join('\n').replace(/\n{3,}/g, '\n\n');

if (unknownNotes.length) {
  console.log(`FAIL function-notes.json names functions that no longer exist: ${unknownNotes.join(', ')}`);
  process.exitCode = 1;
}
const count = `${allFunctions.filter((fn) => runtimeFiles.includes(fn.file)).length} runtime, ${allFunctions.filter((fn) => buildFiles.includes(fn.file)).length} build-time functions`;
if (process.argv.includes('--stdout')) {
  console.log(text);
} else if (process.argv.includes('--check')) {
  const current = existsSync(out) ? readFileSync(out, 'utf-8') : '';
  if (current === text && !unknownNotes.length) {
    console.log(`PASS ${rel(out)} is up to date (${count})`);
  } else {
    if (current !== text) console.log(`FAIL ${rel(out)} is out of date: run node ${rel(fileURLToPath(import.meta.url))}`);
    process.exitCode = 1;
  }
} else {
  writeFileSync(out, text);
  console.log(`Wrote ${rel(out)} (${count})`);
}
