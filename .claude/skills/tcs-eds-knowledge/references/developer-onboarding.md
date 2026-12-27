# Developer onboarding

For new and senior frontend developers, technical leads, solution architects and AI
coding agents. Every name, path and command below exists in the repository (checked by
`scripts/check-knowledge.mjs`). Verified 2026-12-27 at `635bf3c`.

## 1. Reading path by role

| Role | Read first | Then |
|---|---|---|
| New frontend developer | `architecture.md`, `repository-structure.md`, `css-design-system.md` | `block-development.md`, the exercises |
| Senior frontend developer | `architecture.md`, `proxy-overlays.md`, `universal-editor.md` | the coding-standards Skill `references/code-review.md` |
| Technical lead | `component-governance.md`, `testing-standards.md`, `knowledge-maintenance.md` | the open risks (coding standards `project-baseline.md`) |
| Solution architect | `architecture.md` sections 1, 5, 6; `dynamic-integrations.md`; `proxy-overlays.md` section 6 | `VALIDATION-REPORT.md` gaps |
| AI coding agent | `SKILL.md` (this Skill), then the coding-standards `SKILL.md` | only the references the task needs |

## 2. Essentials in ten points

1. **Platform.** EDS with AEM Universal Editor (XWalk). Content lives in AEM
   (`/content/tcs-eds`); code lives here; AEM Code Sync deploys the code.
2. **Rendering.** AEM renders semantic HTML. `scripts/scripts.js` decorates it in three
   phases: eager, lazy, delayed.
3. **No build step.** Vanilla ES modules and plain CSS, with no runtime dependencies. The
   only build is `npm run build:json` for the authoring JSON.
4. **Grouped blocks.** Blocks live in `blocks/tcs-{proxy,containers,content,structure}/`.
   They load through `BLOCK_PATHS`.
5. **Adobe files are untouched.** `scripts/aem.js` and Adobe's `models/_*.json` are never
   edited; TCS changes go through the proxies (`blocks/tcs-proxy/`).
6. **Allowlisted insertion.** Authors insert only the components in
   `component-governance.json`: `main` gets `proxy-section`; `section` gets `proxy-text`,
   `proxy-title`, `proxy-image`, `proxy-button` and `fragment`.
7. **Sections.** Sections carry the layout and theme: Content Width, Style Mode,
   Background Color, Rounded Edge, Background Image, Anchor Name.
8. **Tokens.** Styles use the tokens in `styles/global.css` (from Figma). Block CSS is
   unlayered and always wins over global.
9. **Checks.** Run `npm run lint` and `npm run build:json` before you report work done.
10. **Approval.** Nothing is committed, pushed, merged, previewed or published without
    explicit approval.

## 3. Setup

1. Clone `sradha-tcs/tcs-eds`, then run `npm ci` (this also installs the husky
   pre-commit hook).
2. Start the preview with `npx -y @adobe/aem-cli up --no-open --forward-browser-logs`. It
   serves `http://localhost:3000` with content from the EDS preview.
3. Run `npm run lint` and `npm run build:json`. Both must pass on a clean `main`.
4. Create a branch: `git checkout -b feature/<topic>`.

## 4. Exercises

Use a branch. Don't commit exercise work unless it's agreed, and never change production
content.

### Exercise 1: Inspect an existing block (Fragment)

1. Read `blocks/tcs-containers/fragment/_fragment.json`. Note:
   - the definition (resource type, `template.name`, `template.model`);
   - the model: a Content tab, `reference`, and the Additional properties reference.
2. Read `fragment.js`: `loadFragment()` fetches `<path>.plain.html`, then runs
   `decorateMain` and `loadSections`.
3. Find `fragment` in `BLOCK_PATHS` (`scripts/scripts.js`) and in the `section` filter
   (`component-filters.json`).
4. Look the block up in `component-catalog.md`.

**Done when** you can explain why the block would not load without its `BLOCK_PATHS` entry.

### Exercise 2: Add a safe variation (dry run)

There's no content block with variations yet, so practise on the shared options.
1. In a scratch copy of the page DOM (in the browser), add `padding-top-800` to a block
   element.
2. See which `styles/block-options.css` rule applies.
3. Then read `block-variations.md` and write (don't commit) a `classes` field with one
   option for a hypothetical block.

**Done when** you can name the four places a variation touches: model, block CSS,
optional JS, and validation.

### Exercise 3: Create a sample content block (on a branch, not merged)

1. Follow `block-development.md` with the Teaser template: create
   `blocks/tcs-content/teaser/` (`_teaser.json`, `teaser.js`, `teaser.css`) and add the
   `BLOCK_PATHS` entry.
2. Run `npm run build:json`: Teaser now appears in the TCS Content group of
   `component-definition.json`.
3. Optionally add it to the section filter and governance. Observe the R-11 failure in
   `check:section-model`, then revert that step.
4. Preview it with test HTML in `drafts/`.

**Done when** the block decorates on the preview and the build passes without the filter
change.

### Exercise 4: Inspect a proxy component (Proxy Button)

1. Read `blocks/tcs-proxy/proxy-button/proxy-button.model.json`: definition by reference
   with `id`/`title` overrides; model fields by reference.
2. Find the `button` entry in `blocks/tcs-proxy/shared/upstream-manifest.json`.
3. Run `npm run check:proxy-models`, then `npm run compare:proxy-models -- --ref main`.

**Done when** you can explain what fails if `models/_button.json` is edited (sha256 check)
and how a TCS field would be added (`proxy-overlays.md` 4.1).

### Exercise 5: Validate Universal Editor authoring

1. Read `universal-editor.md` section 1.
2. With author access, open `/content/tcs-eds/index.html` in Universal Editor, select a
   section, and compare its dialog with `component-models.json` (`section` or
   `proxy-section`, according to the section's model).
3. Change nothing.

Without access, do the same with the author's JSON rendering (read-only), or mark it
**NOT RUN**.

**Done when** you can tell from a section's `model` value which dialog opens.

### Exercise 6: Responsive and accessibility checks

1. On the home page preview, check at 320, 600, 900, 1200 and 1440 px:
   - the section `max-width`;
   - `padding-inline` (16/24/80px);
   - the header switching at 900px.
2. Keyboard through the header (Tab, Enter, Escape).
3. Turn on reduced motion and check that nothing animates.
4. Run Lighthouse accessibility, and record that automated results don't prove
   conformance (`CORE-06`).

**Done when** you have written results in the `TEST-09` table format.

## 5. Code review and approval

- Review with `templates/code-review-checklist.md` and the coding standards
  `references/code-review.md`.
- PRs go to `main` with `URL for testing:` and the branch preview URL.
- Merges, previews, publishes and content changes happen only when explicitly requested.
