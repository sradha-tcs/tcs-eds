#!/usr/bin/env node
/* eslint-env node */
/* eslint-disable no-console */
/*
 * Lint score for the Build workflow (CI only; dot folders are not served by EDS).
 *
 *   node .github/scripts/lint-score.mjs
 *
 * Runs the project's own lint commands (`lint:js` and `lint:css` in package.json) with a
 * JSON report, then prints:
 *   - a table in the step log,
 *   - a GitHub annotation (shown on the workflow run page),
 *   - a table in the job summary ($GITHUB_STEP_SUMMARY), when run in GitHub Actions.
 *
 * Score = files without errors or warnings / files linted x 100.
 * Exit code 0 always: the "Run npm run lint" step decides pass or fail.
 */
import { spawnSync } from 'node:child_process';
import {
  appendFileSync, mkdtempSync, readFileSync, rmSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const dir = mkdtempSync(join(tmpdir(), 'lint-score-'));
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';

/** Runs one package.json lint script with a JSON report file and returns the parsed report. */
function runReport(script, extraArgs, file) {
  spawnSync(npm, ['run', '--silent', script, '--', ...extraArgs], { stdio: 'ignore' });
  try {
    return JSON.parse(readFileSync(file, 'utf-8'));
  } catch (error) {
    return { failed: `${script} produced no report (${error.message})` };
  }
}

function summarize(tool, files, errorsOf, warningsOf) {
  const errors = files.reduce((sum, file) => sum + errorsOf(file), 0);
  const warnings = files.reduce((sum, file) => sum + warningsOf(file), 0);
  const clean = files.filter((file) => !errorsOf(file) && !warningsOf(file)).length;
  return {
    tool, files: files.length, clean, errors, warnings,
  };
}

const results = [];

const eslintFile = join(dir, 'eslint.json');
const eslint = runReport('lint:js', ['--format', 'json', '--output-file', eslintFile], eslintFile);
if (Array.isArray(eslint)) {
  results.push(summarize('ESLint (JS, JSON)', eslint, (f) => f.errorCount + (f.fatalErrorCount || 0), (f) => f.warningCount));
} else results.push({ tool: 'ESLint (JS, JSON)', failed: eslint.failed });

const stylelintFile = join(dir, 'stylelint.json');
const stylelint = runReport('lint:css', ['--formatter', 'json', '--output-file', stylelintFile], stylelintFile);
if (Array.isArray(stylelint)) {
  const bySeverity = (f, severity) => (f.warnings || [])
    .filter((w) => w.severity === severity).length;
  const count = (severity) => (f) => bySeverity(f, severity)
    + (severity === 'error' ? (f.parseErrors || []).length + (f.invalidOptionWarnings || []).length : 0);
  results.push(summarize('Stylelint (CSS)', stylelint, count('error'), count('warning')));
} else results.push({ tool: 'Stylelint (CSS)', failed: stylelint.failed });

rmSync(dir, { recursive: true, force: true });

const ok = results.filter((r) => !r.failed);
const total = ok.reduce((t, r) => ({
  files: t.files + r.files,
  clean: t.clean + r.clean,
  errors: t.errors + r.errors,
  warnings: t.warnings + r.warnings,
}), {
  files: 0, clean: 0, errors: 0, warnings: 0,
});
const score = (r) => (r.files ? Math.floor((r.clean / r.files) * 1000) / 10 : 100);
const failedTools = results.filter((r) => r.failed);
const headline = failedTools.length
  ? `Lint score unavailable: ${failedTools.map((r) => r.failed).join('; ')}`
  : `Lint score ${score(total)}/100: ${total.clean} of ${total.files} files clean, ${total.errors} error(s), ${total.warnings} warning(s)`;

// step log
const rows = [
  ...results.map((r) => (r.failed
    ? [r.tool, '-', '-', '-', '-', 'n/a']
    : [r.tool, r.files, r.clean, r.errors, r.warnings, `${score(r)}/100`])),
  ...(failedTools.length ? [] : [['Total', total.files, total.clean, total.errors, total.warnings, `${score(total)}/100`]]),
];
const header = ['Linter', 'Files', 'Clean', 'Errors', 'Warnings', 'Score'];
const widths = header.map((h, i) => Math.max(
  h.length,
  ...rows.map((row) => String(row[i]).length),
));
const line = (cells) => cells.map((c, i) => String(c).padEnd(widths[i])).join('  ');
console.log(line(header));
console.log(widths.map((w) => '-'.repeat(w)).join('  '));
rows.forEach((row) => console.log(line(row)));
console.log(`\n${headline}`);

if (process.env.GITHUB_ACTIONS) {
  // annotation on the workflow run page: notice when clean, warning otherwise
  let level = 'notice';
  if (failedTools.length || total.errors || total.warnings) level = 'warning';
  console.log(`::${level} title=Lint score::${headline}`);
  if (process.env.GITHUB_STEP_SUMMARY) {
    const md = [
      '## Lint score', '',
      `**${failedTools.length ? 'n/a' : `${score(total)}/100`}**: files without errors or warnings / files linted`, '',
      `| ${header.join(' | ')} |`,
      `|${header.map(() => '---').join('|')}|`,
      ...rows.map((row) => `| ${row.join(' | ')} |`),
      '',
    ].join('\n');
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, md);
  }
}
