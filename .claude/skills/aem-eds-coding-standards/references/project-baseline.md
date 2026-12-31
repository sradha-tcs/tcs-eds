# Project baseline: what this repository actually is

Last verified: 2026-12-27, against GitHub `origin/main` at `aa80f3d` (a workspace's
local `main` may be older; check `git log -1 origin/main`). Adobe documentation
reviewed: 2026-12-27.

Read this before any change. It records **confirmed** facts (read from the code or
the live configuration), **unverified assumptions**, and **open risks** found during
the review. Update it when any of these change.

## 1. Confirmed facts

### Platform and content source

| Item | Value | How verified |
|---|---|---|
| Starter | `adobe-rnd/aem-boilerplate-xwalk` (Universal Editor / XWalk) | `AGENTS.md`, `models/`, `scripts/editor-support*.js` |
| Code repository | GitHub.com `sradha-tcs/tcs-eds`, default branch `main` | `git remote` |
| Site | org `sradha-tcs`, site `tcs-eds` | `.migration/project.json`, sidekick config |
| Content source | AEM as a Cloud Service author, `markup` type: `https://author-p220207-e2271469.adobeaemcloud.com/bin/franklin.delivery/sradha-tcs/tcs-eds/main` | `GET admin.hlx.page/sidekick/sradha-tcs/tcs-eds/main/config.json` (`contentSourceType: markup`) |
| AEM site path | `/content/tcs-eds`, assets `/content/dam/tcs-eds` | `.migration/project.json` |
| Preview / live | `main--tcs-eds--sradha-tcs.aem.page` / `.aem.live` | sidekick config |
| Multi-field | enabled (`xwalk.json` `public.xwalk.multi-field.enabled: true`) | `xwalk.json` |
| Nav / footer pages | `/references/header-references/nav`, `/references/footer-references/footer` (overridable with `nav` / `footer` page metadata) | `header.js`, `footer.js` |

`fstab.yaml` exists and names the same author URL. Edge Delivery reads the
**site configuration** (Configuration Service), not `fstab.yaml`, as the content
source. Never diagnose or change the content source through `fstab.yaml`.

### Code layout (differs from the boilerplate)

| Area | This project | Boilerplate |
|---|---|---|
| Block folders | Grouped, and enforced by the validator for every block with a definition: `blocks/tcs-structure/{header,footer}`, `blocks/tcs-containers/fragment`, `blocks/tcs-content/` (content blocks; folder not created yet), `blocks/tcs-proxy/*` | Flat `blocks/{name}/` |
| Block loading | `scripts/scripts.js` has its own `loadBlock`, `loadSection`, `loadSections`, `loadHeader`, `loadFooter`, using the `BLOCK_PATHS` map | `aem.js` versions |
| Add-component menu | Four groups only: TCS Proxy (Proxy Text, Title, Image, Button, Section), TCS Containers (Fragment), TCS Content (empty), TCS Structure (not insertable). Adobe ids `text`, `title`, `image`, `button`, `section` are not registered. Allowlist: `blocks/tcs-proxy/shared/component-governance.json` | Default Content, Sections, Blocks |
| Content blocks | None yet. hero, cards and columns were removed. `main` offers `proxy-section`; `section` offers `proxy-text`, `proxy-image`, `proxy-button`, `proxy-title`, `fragment` | hero, cards, columns |
| Buttons | `decorateButtons()` in `scripts.js` wraps in `p.button-wrapper`, adds `button primary\|secondary\|accent` (bold, italic, bold+italic) | `p.button-container` |
| Section | `decorateSections()` (Adobe), then `decorateProxySections()` from `blocks/tcs-proxy/proxy-section/proxy-section.js` | Adobe only |
| Section models (two, by design) | New sections are created by the Proxy Section definition with model **`proxy-section`** (its own dialog: Section Name defaulting to "Proxy Section", no Style field, plus the TCS fields) and filter id `section`. Sections created before this keep model **`section`** (Adobe's dialog: Section Name, Style/Highlight); their saved TCS values still render. Both must keep working. | One `section` model |
| Section background | Background Color (Light Mode) options: `none` (transparent, `.bg-none`), `light-panel` (default), `light-canvas`. Dark Mode has no `none`; a saved `none` there falls back to dark blue with a console warning. | none |
| Block options | "Additional properties" tab (`models/_additional-properties.json`): anchor ID, hide block, animation, padding. Styled in `styles/block-options.css`, behaviour in `scripts.js` (`decorateBlockAnchor`, `setupBlockAnimation`, `scrollToBlockAnchor`) | none |
| Default content models | Proxied: `blocks/tcs-proxy/proxy-{button,image,page,text,title,section}/*.model.json` compose Adobe's `models/_*.json` by reference and register the `proxy-*` definitions (same resource types; same model ids except the section's derived `proxy-section` model, so existing content keeps working). Approved deviations from Adobe are recorded in `blocks/tcs-proxy/shared/upstream-manifest.json`: `tcsExtensions`, `derivedModels` (+ `adobeFieldExclusions`), `adobeFieldOverrides` (display keys only), `definitionModels`, `definitionTemplateDefaults` | Adobe models directly |

### Styles

- `styles/styles.css` is the entry point. It declares `@layer default, global;` and
  `@import`s `default.css` (reset, layer `default`), `global.css` (TCS design system,
  layer `global`), `block-options.css` and `proxy-section.css` (unlayered).
- Block CSS is unlayered, so it always overrides `default` and `global`.
- Design tokens come from Figma "TCS Design System V2" and are marked `[figma]`,
  `[derived]` or `[placeholder]` in `global.css`.
- Units are rem. Design breakpoints: `37.5rem` (600px, tablet) and `75rem`
  (1200px, desktop). The header uses `56.25rem` (900px) for its desktop layout.
- Legacy boilerplate variable names (`--text-color`, `--link-color`, …) are aliased in
  `styles.css` for header and footer. New code uses the semantic tokens.
- `prefers-reduced-motion` collapses motion tokens; block animations are skipped.

### Tooling

| Tool | Command | Notes |
|---|---|---|
| ESLint 8, airbnb-base, `plugin:json`, `plugin:xwalk` | `npm run lint:js` | `xwalk/max-cells`: 4 per block, 12 for `section` and `proxy-section` |
| Stylelint 17, `stylelint-config-standard` | `npm run lint:css` | `blocks/**/*.css`, `styles/*.css` |
| Model build | `npm run build:json` | `merge-json-cli`, then `postbuild:json` runs both validators |
| Proxy and governance validator | `npm run check:proxy-models` | 203 checks passed on 2026-12-27 |
| Section validator | `npm run check:section-model` | 84 checks passed on 2026-12-27 |
| Upstream compare | `npm run verify:proxy-baseline`, `compare:proxy-models`, `compare:section-model` | need network |
| Pre-commit | `.husky/pre-commit.mjs` | rebuilds the component JSON when a staged file matches `_*.json` |
| CI | `.github/workflows/main.yaml` | `npm ci` + `npm run lint` on every push (Node 24) |
| Unit tests | **none** | no framework, no `test` script |
| Performance / accessibility automation | **none in repo** | PSI is run manually or by the AEM PR bot if enabled |

Baseline on 2026-12-27 (`aa80f3d` plus this Skill): `npm run lint` passed (exit 0),
proxy/governance validator 203/203, section validator 84/84. Check counts grow as
validators gain rules; report the actual numbers, not these.

### Critical path (uncompressed bytes on `main`)

| Resource | Bytes |
|---|---|
| `styles/styles.css` + `@import`ed `default.css`, `global.css`, `block-options.css`, `proxy-section.css` | ≈ 51,300 |
| `scripts/aem.js` + `scripts/scripts.js` + `proxy-section.js` + `section-config.js` | ≈ 47,400 |

These are raw sizes, not transfer sizes. Measure compressed transfer in the browser
before drawing conclusions (Adobe budget: under 100 KB before LCP).

## 2. Unverified (do not rely on these without checking)

| Item | Status |
|---|---|
| Other sites sharing this code (repoless) | Unknown. Listing org sites returned 403 for the agent. Treat every shared change as potentially multi-site until confirmed. |
| Path mapping (`paths.json`) | No `paths.json` in the repo. Mapping may be in the site configuration. Not verified. |
| AEM PR performance bot | Not verified whether PSI checks run on PRs (private repos do not get them by default). |
| Branch protection on `main` | Not verified. |
| Consent management platform | None found in code. `delayed.js` is empty. |
| Project-skill discovery in AEM Coder | The Skill is in `.claude/skills/`; `AGENTS.md` (loaded via `CLAUDE.md`) references it. Automatic discovery as a selectable skill is not verified. |

## 3. Open risks found in review

| ID | Risk | Where | Standard |
|---|---|---|---|
| R-01 | **Resolved (branch `feature/structure-blocks-in-sections`): both render nothing.** Was: header and footer throw if the nav or footer fragment returns 404 (`fragment` is `null`). The whole header/footer is then missing. | `blocks/tcs-structure/header/header.js` (`while (fragment.firstElementChild)`), `footer.js` | JS-07 |
| R-02 | **Resolved (branch `feature/structure-blocks-in-sections`).** Was: header throws if the nav page has no first section (`navBrand` is `null`). | `header.js` (`navBrand.querySelector`) | JS-07 |
| R-03 | `styles.css` `@import`s four files. Imports are discovered only after `styles.css` downloads, creating a render-blocking request chain before first paint. | `styles/styles.css` | PERF-03 |
| R-04 | The design system uses Inter (`--font-family-primary: inter, inter-fallback, …`) but `fonts.css` only declares Roboto, which no CSS references any more. Inter is not self-hosted, so visitors without a local Inter see the Arial-based fallback. (Browsers skip unused `@font-face` files, so the Roboto woff2 files are not downloaded; only the `fonts.css` request is wasted.) | `styles/fonts.css`, `fonts/` | PERF-06, CSS-10 |
| R-05 | `loadBlock`/`loadSection`/`loadSections` are copies of `aem.js` logic. `aem.js` upgrades must be merged into them by hand. | `scripts/scripts.js` | ARCH-04 |
| R-06 | Page language is hard-coded (`document.documentElement.lang = 'en'`). | `scripts/scripts.js` `loadEager` | HTML-01 |
| R-07 | The pre-commit hook only rebuilds when a staged file matches `_*.json`. Changes to `blocks/tcs-proxy/**/*.model.json` do not trigger it. | `.husky/pre-commit.mjs` | UE-09 |
| R-08 | `404.html` uses `p.button-container`; global styles target `p.button-wrapper`. | `404.html` | HTML-06 |
| R-09 | Starter identity left in `package.json` (name, repo URL), `tools/sidekick/config.json` (`project: "AEM XWalk Boilerplate"`), README, CI step name ("Node.js 20" running 24). | various | — |
| R-10 | No unit tests, no automated accessibility or performance checks. | — | TEST-05 |
| R-12 | Mobile menu button: `aria-expanded` is set on `<nav>`, not on the hamburger `<button>`; the button is 1.375rem (22px) high, under the 24px minimum target (WCAG 2.5.8). | `header.js` `toggleMenu`, `header.css` `.nav-hamburger` | A11Y-03, CSS-08 |
| R-13 | Focus/anchor offset: headings use `scroll-margin-top: var(--space-1000)` (2.5rem), less than the 4rem fixed mobile header, and the root has no `scroll-padding-top`, so focused or targeted content can sit under the header (WCAG 2.4.11). `--sticky-header-offset` already exists for this. | `styles/global.css` (headings, `:root:has(body > header .nav-wrapper)`) | A11Y-01 |
| R-14 | Header and footer CSS predate the Skill: element-scoped selectors (`header nav …`), selectors up to ~6 compounds, legacy aliases, raw rem gaps. Grandfathered (CORE-14). | `blocks/tcs-structure/*/*.css` | CSS-01, CSS-02, CSS-07 |
| R-11 | **Resolved (migration round, branch `feature/migrate-tcs-corp-blocks`).** Was: the README procedure for making a block insertable in `section` failed `check:section-model`, which required the section filter to equal Adobe's filter. Fixed by the agreed extension of check 7 (CORE-10): check 7 now requires the filter to start with the OOTB-derived list, check 7b requires the ids after it to equal the governance `containers.section.components` not in that list, in order, each a `tcs-containers`/`tcs-content` component. First used by `embed`, `modal`, `separator`. | `blocks/tcs-proxy/proxy-section/tools/section-model-check.mjs` (checks 7, 7b) | UE-03 |

Fix these only when a request covers them. Do not bundle risk fixes into unrelated
changes (CORE-14, review rule REV-02).

## 4. Recent changes and in-flight work

- Merged 2026-12-27: PR #6 "Offer only TCS components in Universal Editor" (component
  governance, `proxy-*` definitions, four TCS add-menu groups) and PR #7 "Show Proxy
  titles for TCS proxy components in the add menu". Reflected in this Skill.
- Merged 2026-12-27: PR #8 "Name new sections Proxy Section in the content tree"
  (approved template default `name`) and PR #9 "Give Proxy Section its own dialog: no
  Style, Background Color None" (derived `proxy-section` model, `bg-none`,
  `max-cells` allowance). Reflected in this Skill.
- In review (branch `feature/migrate-tcs-corp-blocks`, not merged): migration of Columns
  Container, Column Break, Embed, Modal and Separator from `sradha-tcs/tcs-corp`; resolves
  R-11; adds the first unit tests (`test/`, `node --test`) and a `columns-container`
  `xwalk/max-cells` limit (17) in `.eslintrc.js`.
- Before changing models, registration or governance files, check open branches and PRs
  that touch `blocks/tcs-proxy/**` or `models/**` (`git ls-remote --heads origin`,
  `gh pr list`) and coordinate.
