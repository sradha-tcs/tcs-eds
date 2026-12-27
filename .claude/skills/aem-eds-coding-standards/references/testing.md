# Testing, lint and validation standards

Reuse the project's tools. Do not add tooling without a reason in the PR
(ARCH-13). Never relax rules to make code pass (CORE-10). Never report a check as
passed unless it ran in this task (CORE-11).

Docs: [Good practices, linting](https://www.aem.live/docs/dev-collab-and-good-practices),
[Keeping it 100](https://www.aem.live/developer/keeping-it-100).

## Available commands (verified in `package.json`)

| Command | What it checks | Run when |
|---|---|---|
| `npm run lint` | ESLint (JS, JSON, xwalk model rules) + Stylelint (CSS) | Every change |
| `npm run lint:fix` | Auto-fixes lint issues | Before committing; review the diff |
| `npm run build:json` | Rebuilds `component-*.json`; `postbuild:json` runs both validators | Any model, definition, filter or registration change |
| `npm run check:proxy-models` | Proxy architecture validation (Adobe files unchanged, composition, compatibility, registration) | Model changes; included in build:json |
| `npm run check:section-model` | Section proxy validation | Section model changes; included in build:json |
| `npm run verify:proxy-baseline` | Adobe files equal upstream at the recorded ref (network) | Adobe upgrades |
| `npm run compare:proxy-models -- --ref <ref> --out <file>` | Read-only upstream comparison | Adobe upgrades |
| `npm run compare:section-model` | Section upstream comparison | Adobe upgrades |

CI (`.github/workflows/main.yaml`) runs `npm ci` and `npm run lint` on every push.

## TEST-01 Lint (MUST)
- **Rule:** `npm run lint` exits 0 before reporting completion. Record the exit code.
- **Rule:** `eslint-disable` and `stylelint-disable` comments only for a single line
  (`-next-line`), with the rule name and a reason (as in `scripts.js` for
  `no-console`, `no-await-in-loop`).
- **Avoid:** Disabling rules for a file, editing `.eslintrc.js`/`.stylelintrc.json`
  to silence errors, adding paths to `.eslintignore`.

## TEST-02 JSON and model validation (MUST for model changes)
- **Rule:** `npm run build:json` must end with every validator check passed. Report
  the actual check counts (on 2026-12-27: "203/203" and "84/84"; counts grow as
  validators gain rules).
- **Rule:** Generated files must be committed and up to date (the proxy validator checks
  this).

## TEST-03 Functional verification on the preview (MUST for code changes)
- **Rule:** Start the local server with `npx -y @adobe/aem-cli up --no-open` (or `aem up`;
  in AEM Coder the preview is already running) and check a page that uses the changed
  code:
  - block has `data-block-status="loaded"`; no console errors
    (`browser_console_messages` or DevTools);
  - DOM structure and classes as expected (`browser_snapshot`/`browser_evaluate`);
  - widths 320/375, 600, 900, 1200, 1440;
  - optional fields empty, long text, many items, one item.
- **Rule:** If no page uses the block, create test content in `drafts/` (served with
  `--html-folder drafts`) and say so. `drafts/` must not be committed unless agreed.

## TEST-04 Regression (MUST for shared code)
- **Rule:** When changing `scripts.js`, `styles/*`, header, footer, fragment or a proxy,
  check: a page with each existing block, header (desktop + mobile menu, Esc), footer,
  a fragment, sections on both models (new `proxy-section` sections, including
  Background Color None, and older `section` sections with Highlight) and block
  options (anchor, hide, animation, spacing).
- **Rule:** Multi-site: `repoless.md` REPO-06.

## TEST-05 Unit tests (MUST for new non-trivial pure logic; SHOULD otherwise)
- **Status:** Used since the migration round: `test/blocks/tcs-content/separator/separator-config.test.mjs`
  and `test/blocks/tcs-containers/embed/embed-url.test.mjs`, run with `node --test test/`
  (no npm script, no dependency). The repo ESLint config ignores `test/`; lint test files
  by path with `npx eslint --no-ignore <file>`.
- **Standard:** Use Node's built-in test runner (`node:test` + `node:assert`), which
  adds no dependency. Tests live in `test/` (already excluded from the site by
  `.hlxignore` `test/*`), mirroring the source path, and use the `.test.mjs`
  extension (the root `package.json` has no `"type": "module"`; `.mjs` is
  unambiguous ESM and is already linted by `--ext .mjs`):
  `test/blocks/tcs-proxy/proxy-section/section-config.test.mjs`.
- **Rule:** Test pure functions (parsers, config resolution, class mapping). Keep DOM
  wiring thin (JS-13). For DOM-dependent logic, test on the preview (TEST-03) instead
  of adding jsdom, unless the team agrees to add it.
- **Rule:** The first PR that adds tests adds
  `"test": "node --test \"test/**/*.test.mjs\""` to `package.json` and a `npm test`
  step to CI. Until then, report unit tests as **NOT APPLICABLE (no framework)** or
  run the new test file directly with `node --test <file>`.
- **Verified:** the example below ran with `node --test` (Node 26, 1 test, 1 pass) on
  2026-12-27, including the glob form above.
- **Example:**
  ```js
  import { test } from 'node:test';
  import assert from 'node:assert/strict';
  import { toAnchorId } from '../../../../blocks/tcs-proxy/proxy-section/section-config.js';

  test('toAnchorId normalises names', () => {
    assert.equal(toAnchorId('Our Services'), 'our-services');
  });
  ```
  (Check the function's actual behaviour before writing assertions.)

## TEST-06 Accessibility testing (MUST for UI changes)
- See `accessibility.md` A11Y-05: automated scan + manual keyboard, zoom, contrast,
  reduced motion, screen reader. Never claim conformance from automated results.

## TEST-07 Performance testing (MUST per `performance.md` PERF-12)
- Lighthouse in DevTools (local or branch preview) and PSI on the branch URL, mobile
  and desktop; record numbers with URL, tool and date.

## TEST-08 Universal Editor testing (MUST for model or block DOM changes)
- See `universal-editor.md` UE-09 step 4.

## TEST-09 Reporting results (MUST)
Use this table in every report:

| Check | Command / method | Result | Evidence |
|---|---|---|---|
| Lint | `npm run lint` | PASS / FAIL / NOT RUN | exit code, error count |
| Models | `npm run build:json` | PASS / FAIL / NOT RUN / N/A | check counts |
| Unit tests | `node --test …` | … | tests run / passed |
| Preview functional | browser checks | … | pages, widths |
| Accessibility (automated) | Lighthouse / axe | … | score, violations |
| Accessibility (manual) | keyboard, zoom, SR | … | steps |
| Performance | Lighthouse / PSI | … | LCP, CLS, TBT, score |
| Universal Editor | UE with `?ref=` | … | what was edited |
| Multi-site | branch URLs per site | … | sites |

`NOT RUN` always has a reason. `N/A` always says why it does not apply.
