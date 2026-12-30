# TCS proxy: Page

Proxy for Adobe's Page model (`models/_page.json`). This is a **page-level model**
(`page-metadata`) shown in Universal Editor when the page itself is selected
(`<body data-aue-model="page-metadata">`). It is not a component and not a block: it has
no definition, no filter, no decoration and no block lifecycle.

## Files

| File | Purpose |
|---|---|
| `proxy-page.model.json` | Effective `page-metadata` model: Adobe's three fields by reference, one by one (Description with the approved multi-line override), then the approved TCS fields. |

## Preserved Adobe behaviour

| Field | Type | Stored as | Rendered as |
|---|---|---|---|
| Title | `text` (string) | `jcr:title` | page title; AEM's own Page Title (`pageTitle`), when set, takes precedence for `<title>` / `og:title` |
| Description | `textarea` (string; Adobe: `text`, approved display override) | `jcr:description` | `description` / `og:description` meta (Edge Delivery falls back to the first paragraph when empty) |
| Keywords | `text` (string, multi) | `keywords` | `keywords` meta (only when set) |

Publishing and metadata output stay with AEM and Edge Delivery. Other AEM page
properties (template, Edge Delivery metadata sheets, page-level integrations) are not
affected.

## TCS extensions

Added 2026-12-30 (requested field list, names in tcs-corp style: lower case with hyphens,
so names never end in Adobe's reserved `Title` / `Type` suffixes). Each is stored on the
page and written as page metadata, `<meta name="<field name>">`; read it at runtime with
`getMetadata('<field name>')` from `scripts/aem.js`. Nothing in the code reads them yet,
except `nav` and `footer` (header and footer already load their fragment from them).

Universal Editor shows the page properties in eight tabs (tab fields: `general-tab`, …,
`configurations-tab`; layout only, they store nothing):

| Tab | Fields (label: name) |
|---|---|
| General | Adobe's Title, Description (multi-line), Keywords; Tags: `tags` (aem-tag, multi), Canonical URL: `canonical-url` |
| Teaser | Teaser Title: `teaser-title`, Teaser Description: `teaser-desc`, Teaser Image: `teaser-image` |
| Open Graph | OG Title: `og-title`, OG Description: `og-desc`, OG Image: `og-image` |
| Twitter | Twitter Card: `twitter-card` (default Summary Large Image), Twitter Title: `twitter-title`, Twitter Description: `twitter-desc`, Twitter Image: `twitter-image` |
| Categories | Page Type: `page-type`, Content Type: `content-type` |
| Robots | Robots Directive: `robots-directive` (default index, follow), Max Image Preview: `max-image-preview` (default large), No Snippet: `no-snippet`, No Image Index: `no-image-index` |
| References | Navigation Path: `nav`, Footer Path: `footer`, 404 Path: `error-page`; Hide in Nav: `hide-in-nav`, Hide Header: `hide-header`, Hide Footer: `hide-footer`, Hide Canvas: `hide-canvas` |
| Configurations | Author ID: `author-list` (multi), Publish Date: `publish-date` (date), Audio File Path: `audio-file-path`, Reading Time: `reading-time`, Region: `region`, Country: `country`, Language: `language` (one placeholder option each until the approved lists exist), Card Priority: `card-priority`, Featured: `featured`, Feature Type: `feature-type` (default none), Featured Image: `featured-image`, Featured Priority: `featured-priority`, AEP DC SDK Script: `aep-dc-script` |

Rules for these fields:
- Field names are stored on every page: never rename them, add new ones instead (`UE-08`).
- `aep-dc-script` is stored text only. Never write it into the page as a script
  (`CORE-04`, `SEC-*`): martech loads from `delayed.js`, after consent.
- Region, Country and Language need their approved option lists before go-live.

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
