# Component governance (verified)

Source of truth: `blocks/tcs-proxy/shared/component-governance.json`, enforced on every
`npm run build:json` by `checkGovernance()` in `blocks/tcs-proxy/shared/model-validator.js`.
Rules: coding standards `CORE-08`, `UE-03`, `UE-05`. Verified 2026-12-27 at `635bf3c`;
sections 1 and 2 re-checked 2026-12-31 on branch `feature/carousel` (from `develop` `6fee746`).

## 1. The four groups

| Group (add menu title) | Folder | Today | Registered in `models/_component-definition.json` by |
|---|---|---|---|
| TCS Proxy | `blocks/tcs-proxy` | proxy-text, proxy-title, proxy-image, proxy-button, proxy-section (+ proxy-page, page model, not insertable) | one explicit reference per proxy `*.model.json#/definitions` |
| TCS Containers | `blocks/tcs-containers` | fragment, columns-container and gen-carousel (section types), column-break, embed | glob `../blocks/tcs-containers/**/_*.json#/definitions` |
| TCS Content | `blocks/tcs-content` | modal, separator, carousel (+ its item carousel-slide) | glob `../blocks/tcs-content/**/_*.json#/definitions` |
| TCS Structure | `blocks/tcs-structure` | header, footer (site header/footer loaded by `loadHeader`/`loadFooter`; also insertable in sections) | glob `../blocks/tcs-structure/**/_*.json#/definitions` |

The folder name decides the add-menu group only through those registration globs. Loading
is decided separately by `BLOCK_PATHS`. Insertion is decided by the filters plus the
allowlist. A block in the right folder that is missing from any of these three is
invisible, unloaded or not insertable.

## 2. Where authors can insert what

| Container | Allowed (filter = allowlist) | Defined in |
|---|---|---|
| `main` (page root, `data-aue-filter="main"`) | `proxy-section`, `columns-container`, `gen-carousel` | `models/_component-filters.json` |
| `section` (every section, `data-aue-filter="section"`) | `proxy-text`, `proxy-image`, `proxy-button`, `proxy-title`, `fragment`, `embed`, `modal`, `separator`, `header`, `footer`, `carousel` | `filters` in `blocks/tcs-proxy/proxy-section/proxy-section.model.json` |
| `columns-container` | `column-break`, `proxy-text`, `proxy-title`, `proxy-image`, `proxy-button`, `fragment`, `embed`, `modal`, `separator`, `header`, `footer` | `filters` in `blocks/tcs-containers/columns-container/_columns-container.json` |
| `gen-carousel` (each component is one slide) | `proxy-text`, `proxy-title`, `proxy-image`, `proxy-button`, `fragment`, `embed`, `modal`, `separator`, `header`, `footer` | `filters` in `blocks/tcs-containers/gen-carousel/_gen-carousel.json` |
| `carousel` | `carousel-slide` | `filters` in `blocks/tcs-content/carousel/_carousel.json` |

`sectionContainers: ["main"]` means sections can be added only to `main`.
`pageLevelModels: ["page-metadata"]` means the page model is never an insertable component.

## 3. What the validator enforces (rules 1-10 of the governance brief)

| Rule | Check in `checkGovernance()` (and `checkComponent()`) |
|---|---|
| Adobe OOTB unchanged | sha256 of every Adobe `models/_*.json` equals the manifest; proxies compose by reference |
| Only TCS components insertable | `ootbReplacements` ids (`text`, `title`, `image`, `button`, `section`) are never registered and never in a filter; each is offered only as its `proxy-*` in TCS Proxy |
| Nothing outside the four groups | groups equal the governance file; each group registers only its folder; every `_*.json` with definitions under `blocks/` sits in a group folder |
| Parent-child restrictions | every filter is in `containers`, with exactly the listed components; sections only in `sectionContainers`; `main` offers only sections; no container inside itself |
| No duplicates | no two definitions insert the same (resource type, block name, model); no two titles differ only by a "TCS"/"Proxy" prefix |
| Page is not a block | `page-metadata` exists and no definition uses it |
| No unsupported inheritance | only `"..."` references (merge-json-cli), approved overrides (`id`, `title`, `plugins`), manifest-approved deviations |
| Existing content compatible | model ids `button`, `image`, `title`, `page-metadata`, `section` are kept; the filter id stays `section` |

## 4. Changing governance

Any of these changes needs explicit user approval and must update this file and the
catalog:
- a new group;
- a new container;
- a new component allowed in `main` or `section`;
- removing a component from a filter.

| Change | Files |
|---|---|
| Allow an existing block in `section` | `filters` in `proxy-section.model.json` **and** `containers.section.components` in `component-governance.json`. Append it after the existing ids, in the same order in both (`check:section-model` 7b, `block-development.md` section 4). |
| New container block (has its own children) | its `_<name>.json` `filters` entry + `containers.<filter-id>` in `component-governance.json` (with `definition`) |
| Remove a component from a filter | both files. Existing instances keep rendering and still need the code (`UE-08`). |

Removing a component from a filter only stops new insertions. Existing authored instances
remain.
