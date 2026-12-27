#!/usr/bin/env node
/* eslint-env node */
/* eslint-disable no-console */
/*
 * Knowledge base self-check (read-only).
 *
 *   node .claude/skills/tcs-eds-knowledge/scripts/check-knowledge.mjs
 *
 * Fails (exit 1) when the knowledge base no longer matches the repository:
 *   1. references/component-catalog.md or references/function-catalog.md is out of date
 *      (generate-catalog.mjs --check, generate-function-catalog.mjs --check)
 *   2. a repository path written in backticks doesn't exist
 *      (placeholders such as <name>, globs and documented future paths are skipped)
 *   3. an `npm run <script>` mentioned doesn't exist in package.json
 *   4. a cited rule id (CORE-01, UE-03, ...) isn't defined in the
 *      aem-eds-coding-standards Skill
 *   5. a Markdown link to a local file is broken
 *   6. a `tcs-edge-function/<path>` doesn't exist in the clone named by
 *      TCS_EDGE_FUNCTION_DIR (skipped, with a note, when the variable isn't set)
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import {
  dirname, join, relative, resolve,
} from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const skillDir = resolve(here, '..');
const root = resolve(skillDir, '../../..');
const standardsDir = resolve(skillDir, '../aem-eds-coding-standards');
const rel = (path) => relative(root, path).split('\\').join('/');

// paths the knowledge base names on purpose although they don't exist (yet)
const EXPECTED_MISSING = [
  /^blocks\/tcs-content(\/|$)/, // created with the first content block
  /teaser/, // the hypothetical example block
  /^drafts\/?/, /^tests?\/?/, /^paths\.json$/, // documented as not present
  /^\/references\//, // AEM page paths, not files
  /^scripts\/dom-helpers\.js$/, // proposed shared module (utilities.md section 4), not agreed
  /^blocks\/tcs-containers\/fragment\/fragment-path\.js$/, // validation copy only (R3-5)
];
const PATH_START = /^(\.github|\.husky|\.claude|\.migration|blocks|models|scripts|styles|fonts|icons|tools|well-known|references|templates|agents|\.\.)\//;
const ROOT_FILES = /^(\.eslintrc\.js|\.eslintignore|\.stylelintrc\.json|\.hlxignore|\.editorconfig|\.renovaterc\.json|AGENTS\.md|CLAUDE\.md|head\.html|404\.html|fstab\.yaml|xwalk\.json|helix-query\.yaml|helix-sitemap\.yaml|package\.json|component-(models|definition|filters)\.json|SKILL\.md|README\.md|CHANGELOG\.md|VALIDATION-REPORT\.md)$/;
const RULE_ID = /\b(CORE|ARCH|UE|TEST|JS|CSS|HTML|A11Y|PERF|REPO|SEC|REV)-\d{2}\b/g;

const results = [];
const check = (ok, name, detail = '') => results.push({ ok: Boolean(ok), name, detail });

function markdownFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return markdownFiles(path);
    return entry.name.endsWith('.md') ? [path] : [];
  });
}

const standardsText = markdownFiles(standardsDir).map((file) => readFileSync(file, 'utf-8')).join('\n');
const definedRules = new Set([...standardsText.matchAll(/(?:^|\|\s*|##\s+)((?:CORE|ARCH|UE|TEST|JS|CSS|HTML|A11Y|PERF|REPO|SEC|REV)-\d{2})\b/gm)]
  .map((match) => match[1]));
check(definedRules.size > 50, `aem-eds-coding-standards defines ${definedRules.size} rule ids`);
const npmScripts = new Set(Object.keys(JSON.parse(readFileSync(join(root, 'package.json'), 'utf-8')).scripts));

// 1. catalog
const catalog = spawnSync('node', [join(here, 'generate-catalog.mjs'), '--check'], { encoding: 'utf-8' });
check(catalog.status === 0, 'component catalog is up to date', catalog.stdout.trim());
const functionCatalog = spawnSync('node', [join(here, 'generate-function-catalog.mjs'), '--check'], { encoding: 'utf-8' });
check(functionCatalog.status === 0, 'function catalog is up to date', functionCatalog.stdout.trim());

/** Resolves a path mentioned in a file of this Skill. */
function pathExists(mention, file) {
  const clean = mention.replace(/[#?].*$/, '').replace(/[),.:;]+$/, '');
  // `file:line` (function-catalog.md): the file must exist and have that many lines
  const [, path, line] = clean.match(/^(.*?)(?::(\d+))?$/);
  const candidates = [
    resolve(root, path),
    resolve(dirname(file), path),
    resolve(skillDir, path),
    resolve(standardsDir, path),
  ];
  return candidates.some((candidate) => existsSync(candidate)
    && (!line || readFileSync(candidate, 'utf-8').split('\n').length >= Number(line)));
}

// a local clone of sradha-tcs/tcs-edge-function, optional
const edgeEnv = process.env.TCS_EDGE_FUNCTION_DIR;
const edgeDir = edgeEnv ? resolve(edgeEnv) : null;
let edgeUnchecked = 0;

markdownFiles(skillDir).forEach((file) => {
  const name = rel(file);
  const text = readFileSync(file, 'utf-8');
  const spans = [...text.matchAll(/`([^`\n]+)`/g)].map((match) => match[1].trim());

  // 2. repository paths
  const paths = spans.filter((span) => !/\s/.test(span) && !/[<>{}*…]/.test(span) && !span.includes('://'))
    .filter((span) => PATH_START.test(span) || ROOT_FILES.test(span))
    .filter((span) => !EXPECTED_MISSING.some((pattern) => pattern.test(span)));
  const missingPaths = [...new Set(paths.filter((span) => !pathExists(span, file)))];
  check(!missingPaths.length, `${name}: ${paths.length} path reference(s) exist`, missingPaths.join(', '));

  // 6. paths in the tcs-edge-function repository (written `tcs-edge-function/<path>`)
  const edgePaths = [...new Set(spans.filter((span) => /^tcs-edge-function\/[\w./-]+$/.test(span)))];
  if (edgePaths.length && edgeDir) {
    const missingEdge = edgePaths.filter((span) => !existsSync(resolve(edgeDir, span.slice('tcs-edge-function/'.length))));
    check(!missingEdge.length, `${name}: ${edgePaths.length} tcs-edge-function path(s) exist`, missingEdge.join(', '));
  } else {
    edgeUnchecked += edgePaths.length;
  }

  // 3. npm scripts
  const scripts = [...text.matchAll(/npm run (?:-s )?([a-z][\w:-]*)/g)].map((match) => match[1]);
  const unknownScripts = [...new Set(scripts.filter((script) => !npmScripts.has(script)))];
  check(!unknownScripts.length, `${name}: ${scripts.length} npm script reference(s) exist`, unknownScripts.join(', '));

  // 4. rule ids
  const rules = [...new Set([...text.matchAll(RULE_ID)].map((match) => match[0]))];
  const unknownRules = rules.filter((rule) => !definedRules.has(rule));
  check(!unknownRules.length, `${name}: ${rules.length} cited rule id(s) defined in aem-eds-coding-standards`, unknownRules.join(', '));

  // 5. markdown links
  const links = [...text.matchAll(/\]\(([^)\s]+)\)/g)].map((match) => match[1])
    .filter((link) => !/^(https?:|mailto:|#)/.test(link));
  const broken = links.filter((link) => !existsSync(resolve(dirname(file), link.replace(/#.*$/, ''))));
  check(!broken.length, `${name}: ${links.length} local link(s) resolve`, broken.join(', '));
});

if (edgeUnchecked) {
  console.log(`NOTE ${edgeUnchecked} tcs-edge-function path(s) not checked: set TCS_EDGE_FUNCTION_DIR to a local clone`);
}
results.forEach((result) => console.log(`${result.ok ? 'PASS' : 'FAIL'} ${result.name}${!result.ok && result.detail ? ` - ${result.detail}` : ''}`));
const failed = results.filter((result) => !result.ok).length;
console.log(`\n${results.length - failed}/${results.length} checks passed`);
process.exitCode = failed ? 1 : 0;
