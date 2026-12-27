# Testing standards (repository-specific)

- **Rules:** coding standards `references/testing.md` (`TEST-01` to `TEST-09`, including
  the report table) and `CORE-11` (never claim a check that didn't run).
- **Verified:** 2026-12-27 at `635bf3c`.

## 1. Automated checks available

| Check | Command | Expected today | Notes |
|---|---|---|---|
| Lint | `npm run lint` | exit 0 | ESLint (`.json,.js,.mjs`, including `plugin:xwalk`) + Stylelint. Dot folders (`.claude`, `.github`) are not linted: lint scripts there with `npx eslint --no-ignore <file>`. |
| Lint score | `node .github/scripts/lint-score.mjs` | `Lint score 100/100` | also runs in CI as "Show lint score" |
| Models + governance | `npm run build:json` | proxy/governance validator and section validator both "N/N checks passed" (counts grow; report the actual numbers) | regenerates `component-*.json`; commit them |
| Upstream | `npm run verify:proxy-baseline`, `npm run compare:proxy-models -- --ref main`, `npm run compare:section-model` | identical; "no conflicts or breaking changes" | network |
| Knowledge base | `node .claude/skills/tcs-eds-knowledge/scripts/check-knowledge.mjs` | all PASS | catalog current, referenced paths and npm scripts exist |
| Unit tests | none | **NOT APPLICABLE (no framework)** | if adding pure logic, use `node --test` per `TEST-05` (for example `toAnchorId`, `resolveSectionConfig` in `section-config.js`) |
| CI | GitHub Actions "Build" on push | npm ci, lint, lint score | validators are not in CI |

## 2. Preview checks (local server)

- Start it with `npx -y @adobe/aem-cli up --no-open` (in AEM Coder it is already running).
- Pages that exercise the current code:

| Page | Covers |
|---|---|
| `/` (home) | sections on Adobe's `section` model with TCS values (light-panel), a `highlight` section, an inserted Proxy Section (dark), buttons, titles, text |
| `/references/header-references/nav` | nav fragment content (header source) |
| `/references/footer-references/footer` | footer fragment content |

- **No pages yet for:** a block with options, Full Width, a background image, an anchor,
  or Light Mode None. Use temporary test content in `drafts/` (`--html-folder drafts`; not
  committed unless agreed) or DOM fixtures in the browser. Never edit production content
  in AEM to test.
- Check, with text-based inspection first (DOM snapshot, computed styles; screenshots
  only when pixels matter):
  1. `data-block-status="loaded"` and `data-section-status="loaded"`, and no console
     errors.
  2. The expected classes on `main > .section` and on the blocks.
  3. Computed `background-color`, `max-width` and `padding-inline` at 320, 600, 900, 1200
     and 1440 px.
  4. Header: desktop and mobile menu, Escape and focus. Footer renders.
  5. `prefers-reduced-motion` and 200 % zoom for UI changes.

## 3. Regression matrix by change area

| You changed | Re-check |
|---|---|
| `scripts/scripts.js` | every block loads; buttons (primary, secondary, accent); block options (anchor scroll, hide, animation, spacing); fragments; header/footer; Universal Editor live update |
| `scripts/editor-support*.js` | Universal Editor: edit text inline, change a block field, change a section property, add/move/remove a component, without a full reload |
| `styles/global.css` / `default.css` | headings, text, links, buttons in both themes; sections Fixed/Full; `.highlight`; header/footer |
| `styles/block-options.css` / `_additional-properties.json` | each option on the fragment block |
| Proxy Section | both section models; each feature in section-development.md section 2; fragment in a dark section inherits |
| A proxy model | that proxy's regression row in `blocks/tcs-proxy/shared/README.md` |
| Registration / governance | the add menu: Main offers only Proxy Section; Section offers Proxy Text/Title/Image/Button and Fragment; no Adobe ids; page not insertable |
| Header / footer / fragment | nav and footer render on several pages; a missing fragment (expect R-01) |

## 4. Universal Editor checks

These need the branch pushed (user approval) and author access:
`https://author-p220207-e2271469.adobeaemcloud.com/content/tcs-eds/index.html?ref=<branch>`
opened in Universal Editor. Otherwise report **NOT RUN (branch not pushed / no author
access)**.

## 5. Reporting

Use the `TEST-09` table (also in `templates/implementation-report.md`). Record:
- the exact commands and their exit codes;
- the check counts;
- the pages and widths checked;
- **NOT RUN** with a reason, and **N/A** with why.
