# Knowledge maintenance

This knowledge base stays correct only if it changes in the same PR as the code it
describes.

## 1. When an update is needed

| Code change | Update |
|---|---|
| Block created, modified or removed | Run `scripts/generate-catalog.mjs`. Add or edit the `scripts/catalog-notes.json` entry (purpose, accessibility, limitations, related). Update `block-development.md` if a new convention appeared. |
| Variation added | Catalog (regenerate); `block-variations.md` if this is the first real variation (replace the "no block has a variation yet" note with it as the example) |
| Authoring model, definition or filter | Catalog; `universal-editor.md` or `component-governance.md` if the mechanism changed |
| Proxy updated, or manifest keys changed | `proxy-overlays.md` (sections 2-3); catalog |
| Proxy Section feature or value | `section-development.md`; catalog notes for `proxy-section` |
| Global CSS tokens, breakpoints, layers | `css-design-system.md` |
| Reusable utility in `scripts/scripts.js` | `architecture.md` section 2; `block-development.md` section 3 |
| Any JavaScript function added, removed, renamed or re-signed (`tcs-eds`) | Run `scripts/generate-function-catalog.mjs`; add or edit the `scripts/function-notes.json` entry (stage, side effects, owner, accessibility, performance, limitations). The script fails while a note names a function that no longer exists. |
| Decorator added or the loading order changed | `decorators.md` section 1 (diagram, answers table) and the matching section (2 page, 3 section, 4 block); `architecture.md` section 2 summary |
| Shared utility added, moved or a duplicate removed | `utilities.md` sections 2, 4 and 5 |
| Function added or changed in `tcs-edge-function` | `utilities.md` section 6 (hand-written: the function catalog covers `tcs-eds` only) |
| Governance (groups, containers, allowlist) | `component-governance.md`, `SKILL.md` section 3 |
| Adobe boilerplate upgrade | `proxy-overlays.md` section 2 (baseline ref, models table); the "Verified against" line in every reference you re-checked |
| Risk fixed (R-xx) | Remove it from `troubleshooting.md` and the catalog notes; the coding-standards `project-baseline.md` owns the risk table |
| New integration or API source | `dynamic-edge-functions.md` sections 1 and 8; the integration contract in `html-stitching.md` section 3; catalog notes (`edgeFunctions`, `classification`) |
| Edge Function added or changed (`tcs-edge-function`) | `dynamic-edge-functions.md` sections 1 and 3 (repository layout, verified revision); `testing.md` section 6 if the test approach changed |
| HTML composition changed (insertion points, cache policy, routing) | `html-stitching.md`; `examples/edge-composition-prototype.md` replaced by a pointer to the real code once it exists |
| Delivery or indexing change (production domain, CDN, robots, sitemap, canonical, `helix-query.yaml`) | `ai-crawlability.md` (requirements table and gaps); `static-eds-native-html.md` section 2 |
| Component filters | `component-governance.md`; catalog |
| Accessibility pattern or gap fixed | `accessibility.md` sections 1–2 |

## 2. Procedure

1. Edit only the affected reference sections. Don't rewrite unrelated documentation, and
   don't overwrite an architectural decision without approval.
2. Regenerate the catalogs: `node .claude/skills/tcs-eds-knowledge/scripts/generate-catalog.mjs`
   and `node .claude/skills/tcs-eds-knowledge/scripts/generate-function-catalog.mjs`.
3. Run `node .claude/skills/tcs-eds-knowledge/scripts/check-knowledge.mjs` (with
   `TCS_EDGE_FUNCTION_DIR=<clone of tcs-edge-function>` to check its paths too). It fails if:
   - either catalog is stale;
   - a referenced repository path or `npm run` script doesn't exist;
   - a link inside the Skill is broken;
   - a `tcs-edge-function/<path>` doesn't exist in the clone.
4. Add a `CHANGELOG.md` entry: the date, the change, and the revision it was verified
   against.
5. Update the "Verified ... at `<sha>`" line of each reference you re-checked. Leave the
   others as they are; they tell readers how old the knowledge is.

## 3. Ownership and conflicts

- When this Skill and `aem-eds-coding-standards` disagree on a rule, the coding standards
  win. Fix this Skill. **Exception:** an architecture decision the user approved and that
  is recorded in `repository-boundaries.md` (AD-01) governs its scope. Raise the
  alignment of the coding standards as a separate change.
- Never overwrite a recorded architecture decision without explicit approval. Add a new
  decision (AD-02, …) that supersedes it instead.
- When either Skill disagrees with the code, the code is the fact. Fix the Skill, or
  report the code as a defect if it breaks a rule.
- Hand-written facts belong in `catalog-notes.json` and `function-notes.json`, never in the
  generated `component-catalog.md` or `function-catalog.md`.
