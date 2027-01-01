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
except `nav` and `footer` (header and footer already load their fragment from them) and
`darkmode` (below).

| Group | Fields (label: name) |
|---|---|
| SEO | Tags: `tags` (aem-tag, multi), Canonical URL: `canonical-url` |
| Teaser | Teaser Title: `teaser-title`, Teaser Description: `teaser-desc`, Teaser Image: `teaser-image` |
| Social sharing | Share Image: `image` (reference), Share Image Alt Text: `image-alt` |
| Classification | Page Type: `page-type`, Content Type: `content-type` |
| Robots | Robots: `robots` (multiselect: noindex, nofollow, nosnippet, noimageindex, max-image-preview:large/standard/none; default max-image-preview:large) |
| Site structure | Navigation Path: `nav`, Footer Path: `footer`, 404 Path: `error-page` |
| Visibility | Hide in Nav: `hide-in-nav`, Hide Header: `hide-header`, Hide Footer: `hide-footer`, Hide Canvas: `hide-canvas` |
| Colour scheme | Dark Mode: `darkmode` (boolean, off by default) |
| Integrations | AEP DC SDK Script: `aep-dc-script` |
| Authoring | Author ID: `author-list` (multi), Publish Date: `publish-date` (date), Audio File Path: `audio-file-path`, Reading Time: `reading-time` |
| Locale | Region: `region`, Country: `country`, Language: `language` (one placeholder option each until the approved lists exist) |
| Listings | Card Priority: `card-priority`, Featured: `featured`, Feature Type: `feature-type` (default none), Featured Image: `featured-image`, Featured Priority: `featured-priority`. The last three are shown only when Featured is on (condition `featured === true`); a value saved before Featured was turned off stays stored and still renders as metadata |

**Dark Mode** (`darkmode`) sets the colour scheme the page starts in. `scripts/color-scheme.js`
reads it with `getMetadata('darkmode')` in `loadEager()`, before the page appears, and sets
`data-color-scheme="dark"` on `<html>` when it is on: the whole page, including sections
and blocks authored as Light, takes the Dark colour roles of `styles/global.css`, and
native browser UI follows (`color-scheme`). Off (the default, also for every existing
page) keeps the page Light. Visitors can switch it for that page view with the Dark mode
switch in the site header (not stored). The name is one lowercase word, so the JCR
property, the meta name and the `getMetadata()` key are identical.

Site settings (Navigation Path, Footer Path, 404 Path, AEP DC SDK Script, Region, Country,
Language) are shown only when Page Type is Home (condition `page-type === "home"`). Edge
Delivery doesn't copy page properties from the home page to other pages: a page without its
own `nav` / `footer` uses the defaults in `header.js` / `footer.js`
(`/references/header-references/nav`, `/references/footer-references/footer`). Values saved on a page
before its Page Type changed stay stored and still render.

Standard tags (Edge Delivery, `adobe/helix-html-pipeline` `extract-metadata.js`, read
2026-12-31): only some metadata names become standard tags in the delivered HTML.
- `robots` is written as `<meta name="robots">`; the selected values are joined with `, `.
- `image` / `image-alt` become `og:image`, `og:image:secure_url`, `og:image:alt` and
  `twitter:image` (absolute, optimised). Empty: the page's first image, else
  `/default-meta-image.png`.
- `og:title`, `og:description`, `twitter:*` follow the page Title and Description. They
  could be set separately only by metadata named exactly `og:title`, `twitter:card`, …,
  which AEM page properties can't be (the `og:` / `twitter:` prefixes aren't registered
  JCR namespaces), so the OG and Twitter override fields were removed (2026-12-31). A
  production Edge Function could add them later.
- `tags` becomes `article:tag`; the custom names above (`page-type`, `nav`, …) stay
  `<meta name="…">`.
- Social sites don't run JavaScript: never set these tags from `scripts.js`.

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
