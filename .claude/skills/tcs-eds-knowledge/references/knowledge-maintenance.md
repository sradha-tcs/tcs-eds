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
| Governance (groups, containers, allowlist) | `component-governance.md`, `SKILL.md` section 3 |
| Adobe boilerplate upgrade | `proxy-overlays.md` section 2 (baseline ref, models table); the "Verified against" line in every reference you re-checked |
| Risk fixed (R-xx) | Remove it from `troubleshooting.md` and the catalog notes; the coding-standards `project-baseline.md` owns the risk table |
| New integration | `dynamic-integrations.md` section 1 |

## 2. Procedure

1. Edit only the affected reference sections. Don't rewrite unrelated documentation, and
   don't overwrite an architectural decision without approval.
2. Regenerate the catalog: `node .claude/skills/tcs-eds-knowledge/scripts/generate-catalog.mjs`.
3. Run `node .claude/skills/tcs-eds-knowledge/scripts/check-knowledge.mjs`. It fails if:
   - the catalog is stale;
   - a referenced repository path or `npm run` script doesn't exist;
   - a link inside the Skill is broken.
4. Add a `CHANGELOG.md` entry: the date, the change, and the revision it was verified
   against.
5. Update the "Verified ... at `<sha>`" line of each reference you re-checked. Leave the
   others as they are; they tell readers how old the knowledge is.

## 3. Ownership and conflicts

- When this Skill and `aem-eds-coding-standards` disagree on a rule, the coding standards
  win. Fix this Skill.
- When either Skill disagrees with the code, the code is the fact. Fix the Skill, or
  report the code as a defect if it breaks a rule.
- Hand-written facts belong in `catalog-notes.json`, never in the generated
  `component-catalog.md`.
