# TCS proxy: Page

Proxy for Adobe's Page model (`models/_page.json`). This is a **page-level model**
(`page-metadata`) shown in Universal Editor when the page itself is selected
(`<body data-aue-model="page-metadata">`). It is not a component and not a block: it has
no definition, no filter, no decoration and no block lifecycle.

## Files

| File | Purpose |
|---|---|
| `proxy-page.model.json` | Effective `page-metadata` model: Adobe's fields by reference. Approved TCS fields go after the reference. |

## Preserved Adobe behaviour

| Field | Type | Stored as | Rendered as |
|---|---|---|---|
| Title | `text` (string) | `jcr:title` | page title; AEM's own Page Title (`pageTitle`), when set, takes precedence for `<title>` / `og:title` |
| Description | `text` (string) | `jcr:description` | `description` / `og:description` meta (Edge Delivery falls back to the first paragraph when empty) |
| Keywords | `text` (string, multi) | `keywords` | `keywords` meta (only when set) |

Publishing and metadata output stay with AEM and Edge Delivery. Other AEM page
properties (template, Edge Delivery metadata sheets, page-level integrations) are not
affected.

## TCS extensions

| Field | Label | Type | Default | Stored as | Rendered as |
|---|---|---|---|---|---|
| `darkmode` | Dark Mode | `boolean` | off (`false`) | `darkmode` | `darkmode` meta. `scripts/color-scheme.js` reads it with `getMetadata('darkmode')` in `loadEager()`, before the page appears, and sets `data-color-scheme="dark"` on `<html>` when it is on. |

**Dark Mode** shows the whole page in the Dark colour roles of `styles/global.css`,
including sections and blocks authored as Light. Off (the default, also for every
existing page) keeps the page Light. The name is one lowercase word on purpose: the JCR
property, the meta name and the `getMetadata()` key are then identical, with no case
or hyphen conversion in between. Native browser UI (scrollbars, form controls) follows
through `color-scheme` in `styles/global.css`. The property sets the scheme the page
starts in; visitors can switch it for that page view with the Dark mode switch in the
site header (not stored).

New page metadata needs approval and must not duplicate existing metadata
(for example `jcr:title`, `jcr:description`, or what the metadata spreadsheet already
provides). Add fields after the reference and list them in the manifest. Read them at
runtime with `getMetadata()` from `scripts/aem.js`. Don't add a page decoration step.

## Adobe baseline

- Repository: https://github.com/adobe-rnd/aem-boilerplate-xwalk
- Baseline ref: `941e2bcbf088bb3c282453eb352ef95ec47d39df` (main, 2026-12-15), recorded in `../shared/upstream-manifest.json`
- The local Adobe file is byte-identical to Adobe's (sha256 in the manifest, checked on every build).

## Registration

`models/_component-models.json` references `../blocks/tcs-proxy/proxy-page/proxy-page.model.json#/models`
in place of Adobe's file (same position, so the generated file order is unchanged).

Page has no definition, so it is never in an add menu. The validator fails if any
definition uses `page-metadata` (`pageLevelModels` in `../shared/component-governance.json`). The model id
stays `page-metadata`, so authored content keeps its model.

## Validation

`npm run build:json` (or `npm run check:proxy-models`) composes this proxy and checks it
against Adobe's file. See `../shared/README.md` for the full list of checks, the upgrade
procedure and how to add an approved TCS extension.
