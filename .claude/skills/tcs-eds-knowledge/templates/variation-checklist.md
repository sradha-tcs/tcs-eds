# Variation checklist

Block: `<name>`  Variation: `<value>`  Branch: `feature/<topic>`

- [ ] Block exists (catalog / `grep -rln`). If not: stop and ask; never invent it.
- [ ] Existing `classes` field and values read; JS branches on classes found.
- [ ] Not a different content model (otherwise it is a new block, `ARCH-07`).
- [ ] Option appended to the existing `classes` / `classes_<group>` field (no renamed or reordered existing values); default stays `""` or the current default (`UE-08`).
- [ ] Class name is kebab-case, specific, not a shared option class (`anchor-*`, `hide-block`, `animate-*`, `padding-*`, `margin-*`).
- [ ] CSS in the block file, scoped `.<name>.<value>`, role tokens only, works in `.theme-light` and `.theme-dark`.
- [ ] JS only if behaviour differs; same `decorate`, idempotent.
- [ ] Existing variations unchanged (diff shows no edits to their selectors).
- [ ] `npm run build:json` and `npm run lint` pass.
- [ ] Preview: each variation × 5 widths × 2 Style Modes × Fixed/Full Width; default (no class) unchanged.
- [ ] Universal Editor: switching the option re-renders without reload (or NOT RUN + reason).
- [ ] Catalog regenerated; report written; no commit/push/PR without approval.
