# Repository structure (verified)

Repository `sradha-tcs/tcs-eds`, default branch `main`. Feature branches are named
`feature/<topic>`; this convention is used by every merged PR so far. Verified 2026-12-27 at `635bf3c` from
`git ls-files` (the `content/` and `migration-work/` folders in the AEM Coder workspace are
excluded through `.git/info/exclude` and are not part of the repository).

## 1. Tree

```
.github/workflows/main.yaml        CI "Build": npm ci, npm run lint, "Show lint score" (on every push)
.github/workflows/cleanup-on-create.yaml   boilerplate one-time cleanup (skipped on normal pushes)
.github/scripts/lint-score.mjs     lint score for CI (step log, annotation, job summary)
.github/pull_request_template.md   boilerplate PR template ("Test URLs")
.husky/pre-commit(.mjs)            rebuilds component-*.json when a staged file matches _*.json
.migration/project.json            AEM Coder project settings (site, content host)
.eslintrc.js .eslintignore         ESLint 8 airbnb-base + json + xwalk; max-cells 4, section 12
.stylelintrc.json                  stylelint-config-standard
.hlxignore                         not served: dot files, *.md, package*.json, test/*, _*, proxy tools
.editorconfig                      2-space JS/JSON, 4-space CSS (existing CSS uses 2 spaces; follow the file)
.renovaterc.json                   dependency bot; devDependencies automerge, ESLint pinned to 8
AGENTS.md CLAUDE.md                agent instructions (require the coding-standards Skill)
head.html 404.html                 global <head> (CSP, viewport, aem.js, scripts.js, styles.css); 404 page
fstab.yaml                         legacy mount point (NOT the content source; see architecture.md)
xwalk.json                         Universal Editor options (multi-field enabled)
helix-query.yaml helix-sitemap.yaml   query index and sitemap definitions
component-definition.json component-models.json component-filters.json   GENERATED (npm run build:json)
models/                            Adobe models (_button _image _page _section _text _title: NEVER EDIT),
                                   TCS _additional-properties.json, registration _component-*.json
scripts/aem.js                     Adobe library (NEVER EDIT)
scripts/scripts.js                 page decoration, BLOCK_PATHS, forked loaders, block options, decorateButtons
scripts/editor-support.js editor-support-rte.js   Universal Editor live updates (editor only)
scripts/delayed.js                 delayed phase (empty)
scripts/dompurify.min.js           vendored DOMPurify, used only by editor-support.js
styles/styles.css                  entry: layers, imports, EDS loading rules, legacy aliases
styles/default.css global.css      reset (layer default); TCS design system (layer global)
styles/block-options.css           Additional-properties classes on every block
styles/fonts.css lazy-styles.css   fonts (Roboto @font-face, unused: risk R-04); post-LCP CSS (empty)
fonts/                             roboto-*.woff2
icons/search.svg                   :search: icon
blocks/tcs-proxy/                  proxies of Adobe default content, section and page (see proxy-overlays.md)
  proxy-{button,image,text,title,page}/   README.md + proxy-*.model.json
  proxy-section/                   model, runtime (proxy-section.js/.css, section-config.js), tools/, baseline
  shared/                          model-composer.js, model-validator.js, upstream-manifest.json,
                                   component-governance.json, README.md (build-time only, not served)
blocks/tcs-containers/fragment/    Fragment block + loadFragment()
blocks/tcs-structure/header|footer/   header and footer blocks (not insertable)
blocks/tcs-content/                (does not exist yet: created with the first content block)
tools/sidekick/config.json         AEM Sidekick config (boilerplate name: risk R-09)
well-known/adobe/                  Cloud Manager challenge file
.claude/skills/                    agent Skills: aem-eds-coding-standards (rules), tcs-eds-knowledge (this)
```

Not present: `test/`, `tests/`, `drafts/`, `blocks/tcs-content/`.

Added on 2026-12-27 (commits `a1516c3`, `b1e9c29`, not by this Skill): `paths.json` (AEM
path mappings, for example `/content/tcs-eds/us/en/:/en/`, for the language sites and the
masters) and an `origin` in `helix-sitemap.yaml`
(`https://main--tcs-eds--sradha-tcs.aem.live`). What they change in delivery wasn't
verified (`ai-crawlability.md`, G-15).

## 2. Package scripts (`package.json`)

| Script | Runs | When |
|---|---|---|
| `npm run lint` | `lint:js` (ESLint `.json,.js,.mjs`) then `lint:css` (Stylelint `blocks/**/*.css`, `styles/*.css`) | every change |
| `npm run lint:fix` | both with `--fix` | before committing |
| `npm run build:json` | merge-json-cli for models, definitions, filters, then `postbuild:json` | any model/definition/filter/registration change |
| `npm run check:proxy-models` | `model-validator.js validate` | included in build:json |
| `npm run check:section-model` | `section-model-check.mjs validate` | included in build:json |
| `npm run verify:proxy-baseline` | Adobe files byte-equal to upstream at the recorded ref (network) | Adobe upgrade |
| `npm run compare:proxy-models` | read-only diff against a newer Adobe ref (`--ref`, `--dir`, `--out`) | Adobe upgrade |
| `npm run compare:section-model` | section-specific upstream diff | Adobe upgrade |
| `npm run prepare` | `husky` (installs the hook on `npm ci`/`npm install`) | automatic |

There is no `test` script and no unit-test framework (risk R-10).

## 3. Dependencies

Runtime: none (build-less, `CORE-02`). Vendored: `scripts/dompurify.min.js` (editor only).
Dev only: ESLint 8.57.1 + airbnb-base 15 + `eslint-plugin-import`, `eslint-plugin-json`,
`eslint-plugin-xwalk` (GitHub), Babel ESLint parser, Stylelint 17.12 +
`stylelint-config-standard` 40, `merge-json-cli` 1.0.4, `npm-run-all` 4.1.5, `husky` 9.1.1.

## 4. Deployment conventions

- Code reaches EDS through AEM Code Sync on push. Branch preview:
  `https://<branch>--tcs-eds--sradha-tcs.aem.page/` (with `/` in branch names replaced by
  `-`). `main` is `main--tcs-eds--sradha-tcs.aem.page` / `.aem.live`.
- Universal Editor on a branch: open the author page with `?ref=<branch>` (`UE-09`).
- Pull requests must contain `URL for testing:` and the branch preview URL, or the
  `aem-psi-check` check rejects them (seen on PR #4).
- CI (`Build`) must pass: lint plus the lint score step. Validators run locally through
  `npm run build:json` (they are not in CI).
- Content (AEM author) is published by authors. Code changes never preview or publish
  content (`UE-11`, `CORE-12`).
