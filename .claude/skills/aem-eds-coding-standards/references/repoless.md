# Repoless architecture standards

Docs: [Repoless](https://www.aem.live/docs/repoless),
[Anatomy of a project, configuration](https://www.aem.live/developer/anatomy-of-a-project),
[AEM authoring: code reuse across sites](https://www.aem.live/docs/aem-authoring).

## What repoless means (Adobe)

"AEM supports running multiple sites from the same codebase without having to take
care of code replication… all but your first site don't need a GitHub repository of
their own." There **is** a Git repository: the canonical one. Concepts:

| Concept | Meaning |
|---|---|
| Organization | Same name as the GitHub org; holds sites, profiles, users. |
| Canonical site | The first site connected to the repo via AEM Code Sync. Keeps code synchronised for every site using the codebase. |
| Site | Content source + codebase + configuration. Which content source and codebase it uses are configuration settings. |
| Profile | Shared configuration (headers, indexes, metadata). One profile per site; "the site configuration wins". |
| Configuration Service | Replaces file-based config (`fstab.yaml`, `helix-query.yaml`, `helix-sitemap.yaml`, `tools/sidekick/config.json`, `.helix/*`, robots.txt) with API-managed config. |

"When updates are pushed to the GitHub repository, they apply to all sites that use
this codebase."

## This project's integration model (see project baseline)

| Item | Status |
|---|---|
| Code repo | GitHub.com `sradha-tcs/tcs-eds` (confirmed) |
| Code Sync | AEM Code Sync on GitHub.com (preview/live hosts exist; confirmed working by served code) |
| Site(s) | `tcs-eds` confirmed. **Other sites on this codebase: unknown** (org site list returned 403). |
| Content source | AEM author `markup` source, from the site configuration (confirmed) |
| File-based config still in repo | `fstab.yaml`, `helix-query.yaml`, `helix-sitemap.yaml`, `tools/sidekick/config.json` |

## REPO-01 Every shared change is a multi-site change (MUST)
- **Rule:** Until the site list is confirmed, assume other sites may use this code.
  Changes to `scripts/`, `styles/`, shared blocks, `head.html` and models affect all
  of them at merge.
- **Do:** In the PR, list the sites checked. Test on each known site's branch URL
  `https://<branch>--<site>--sradha-tcs.aem.page/` (repoless sites share the code
  branch).
- **Avoid:** Site-specific `if (location.hostname === …)` branches in shared code.

## REPO-02 Site differences belong in configuration or content (MUST)
- **Rule:** Per-site differences (brand tokens, nav/footer paths, placeholders,
  metadata, headers) come from content (page metadata, fragments, placeholders) or the
  site configuration, not from code forks.
- **Do:** Theme via a page metadata `theme` (applied by `decorateTemplateAndTheme`) and
  token overrides scoped to that class; nav/footer via `nav`/`footer` metadata (already
  supported by header/footer).
- **Avoid:** Copying a block to make a site-specific variant (use options, ARCH-07).

## REPO-03 Configuration is authoritative in the Configuration Service (MUST)
- **Rule:** The content source, indexes, sitemap, headers, CDN, access and sidekick
  settings are read from the site configuration. Repo files like `fstab.yaml` may be
  ignored in repoless setups. Read the site config
  (`admin.hlx.page/sidekick/{org}/{site}/main/config.json`, or
  `api.aem.live/{org}/sites/{site}/config.json`) before diagnosing content-source issues.
- **Rule:** Agents never change site configuration, profiles, or the content source
  (`PUT /config/...`) without explicit authorisation in the current request (CORE-12).
- **Rule:** Don't edit `fstab.yaml` to change the content source; it has no effect
  after setup.

## REPO-04 Shared block library (SHOULD)
- **Rule:** Blocks are written to be reusable across sites: no hard-coded copy, URLs,
  or brand assets in code; strings from content or placeholders; styling from tokens.

## REPO-05 Code sync and environments (MUST)
- **Rule:** Code reaches sites only through the canonical GitHub repo: feature branch
  → PR → review → merge to `main` (production for **all** sites). Never push to `main`
  directly.
- **Rule:** If the project moves to enterprise Git hosting (GitHub Enterprise,
  GitLab, Bitbucket, Azure), re-verify how code sync works (Adobe documents BYOG and an
  IP allow-list for GitHub Enterprise) and update this file. Do not assume GitHub.com
  Code Sync.

## REPO-06 Multi-site regression testing (MUST for shared code)
- **Rule:** For each known site: render a representative page per affected block on the
  branch URL; run lint and validators once; run PSI on the most important page per
  site; check header/footer (they come from per-site fragments).
- **Report:** a table of site × check × result; unknown sites listed as **NOT RUN —
  site list not available**.
