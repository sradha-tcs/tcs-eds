# Knowledge-base validation report

- Validated: 2026-12-27, against `main` at `635bf3c`, on branch `feature/agent-knowledge-base`
  (uncommitted).
- Method: every scenario ran as a **dry run** in a throwaway copy of the repository outside
  the project. The project files, Universal Editor, AEM Author, Document Authoring and EDS
  preview/live were not changed. The scenario 6 browser fault was injected into the open
  page only and removed again.
- Skills used in each scenario: `tcs-eds-knowledge` (this skill: where things are and how
  they work here) and `aem-eds-coding-standards` (the rules: `CORE-*`, `UE-*` and so on).
- Validator counts are written as `model-validator` / `section-model-check` checks passed.

## Summary

| # | Scenario | Result | Knowledge-base fixes made from it |
|---|---|---|---|
| 1 | Create a TCS content block (Teaser) | PASS as documented. R-11 reproduced: making it insertable fails `check:section-model` | none (R-11 was already documented) |
| 2 | Add a block variation | PASS | none |
| 3 | Extend a proxy (Proxy Button "Size") | PASS: the manifest rule and the Adobe-file guard both behave as documented | none |
| 4 | Add a Universal Editor property | **Gaps found.** The naive approach fails lint twice | 3 corrections (below) |
| 5 | Section theme change (new Background Color) | PASS: all three edits needed, as documented | count wording |
| 6 | Responsive troubleshooting | PASS: computed layout matches the reference at 5 widths, and an injected fault was found | console one-liner added |
| 7 | Compare with an Adobe boilerplate update | PASS: real `main` has no differences; a simulated release was classified correctly | none |

## Scenario 1: create a TCS content block

**Request:** "Create a Teaser block with image, text and a call to action."

- **Located:** `references/block-development.md` (16 steps and templates), then
  `component-governance.md` and `CORE-08`, `UE-02`, `ARCH-03`.
- **Files touched (copy only):**
  - `blocks/tcs-content/teaser/_teaser.json`, `teaser.js`, `teaser.css`: the templates
    from `block-development.md`, used verbatim;
  - `scripts/scripts.js`: `BLOCK_PATHS` entry `teaser: 'tcs-content/teaser'`.
- **Results:**

| Step | Outcome |
|---|---|
| `build:json` | PASS, 203/203 and 84/84 |
| eslint (`--no-ignore`: JS, the model and the generated `component-models.json`) and stylelint | PASS, 0 problems |
| Catalog generator | Lists `teaser` in TCS Content, "not insertable", loads via `BLOCK_PATHS` |
| Without the `BLOCK_PATHS` entry | Catalog flags "**not in BLOCK_PATHS: will not load**" |
| `_teaser.json` in a flat `blocks/teaser/` | Validator FAIL "every block definition file is in an approved group folder". With the template path as-is, the merge tool crashes first: the `../../../models/` path assumes the 3-level group folder (which is the correct place) |
| Adding `teaser` to the section filter + governance | **FAIL** `check:section-model` 83/84, "Proxy filter = OOTB filter … minus the documented exclusions". This is risk R-11 |

**Compliance:** CORE-01, -02, -08 and -09 met. Universal Editor rendering NOT RUN (needs
a pushed branch, CORE-12).

**Gap (project, not the KB):** R-11. No new block can become insertable until the section
filter rule is changed with the user's agreement (CORE-10).

## Scenario 2: add a block variation

**Request:** "Add an image-left / image-right layout to the Teaser."

- **Located:** `references/block-variations.md` (the `classes` select template, CSS
  pattern, catalog check).
- **Done:** inserted the documented `classes` select; added `.teaser.image-left` CSS in a
  `min-width: 37.5rem` query.
- **Results:**
  - `build:json` PASS 203/203 and 84/84;
  - eslint and stylelint PASS;
  - the catalog shows "Available variations: `classes`: `image-left` / `image-right`" and
    keeps the shared block options separate.

**Compliance:** UE-06 (variation as class), CSS-* mobile first, rem breakpoint.

## Scenario 3: extend a proxy

**Request:** "Add a Size option (Medium/Large) to the Proxy Button."

- **Located:** `references/proxy-overlays.md` section 4.1, `CORE-01`.

| Attempt | Outcome |
|---|---|
| Field added to `proxy-button.model.json` only | FAIL 202/203: "TCS fields match the approved extensions in the manifest - model [buttonSize], manifest [none]" |
| Field + `tcsExtensions: ["buttonSize"]` in `upstream-manifest.json` | PASS 203/203 and 84/84 |
| Field added to Adobe's `models/_button.json` instead (wrong) | FAIL: "models/_button.json is unchanged since the baseline (sha256)" |

**Compliance:** CORE-01 is enforced by the build, as documented.

## Scenario 4: add a Universal Editor property

**Request:** "Add a 'Show badge' toggle and a 'Badge text' field that only appears when the
toggle is on."

| Attempt | `build:json` | `npm run lint` |
|---|---|---|
| `showBadge` (boolean) + `badgeText` (text, `condition`) | PASS | **FAIL**: `xwalk/max-cells` "found 6 for teaser"; `xwalk/no-orphan-collapsible-fields` |
| `badge_show` + `badge_label` (own group) | PASS | **FAIL**: `max-cells` "found 5" |
| `classes_badge` (boolean, a class) + `text_badge` (in the text cell, `condition`, `validation.maxLength`) | PASS | **PASS** |
| `select` with a default that is not one of its options | PASS | PASS: **not caught** |

**What was wrong or missing in the KB, now fixed:**

1. It said `classes*` fields "don't count" toward the 4-cell limit. The plugin source
   (`eslint-plugin-xwalk/lib/rules/max-cells.js`) shows that they form one group and count
   as **one** cell. Fixed in `block-variations.md`, `block-development.md` step 4,
   `troubleshooting.md` and `templates/block-development-checklist.md`.
2. The reserved suffixes (`Text`, `Title`, `Type`, `Alt`, `MimeType`) and the orphan rule
   were not documented. Added to `universal-editor.md` section 3 and `troubleshooting.md`.
3. It implied that select defaults are always validated. Only the proxy models are checked.
   Corrected in `universal-editor.md` section 3.

**Remaining:**
- The Teaser template is at the 4-cell limit (image, text, link, block options). Any new
  content field must join an existing group or the block needs a different structure.
- How `text_badge` renders inside the text cell on EDS is NOT VERIFIED (needs Author and a
  pushed branch).

## Scenario 5: section theme change

**Request:** "Add a 'Light blue' background colour to Proxy Section."

- **Located:** `references/section-development.md` section 5.

| Edits made | `check:section-model` |
|---|---|
| `section-config.js` `BACKGROUND_COLORS` only | FAIL 83/85: options don't match; no `.bg-light-blue` CSS |
| + model option in `backgroundColorLight` | FAIL 84/85: no CSS |
| + `.bg-light-blue` rule in `proxy-section.css` | PASS 85/85 |

The KB's 3-step procedure is exactly what the validator needs. The check count changed
(84 → 85), so the hard-coded "84 checks" in `section-development.md` was reworded.

## Scenario 6: responsive troubleshooting

**Request:** "The page scrolls sideways on mobile / check the layout at each breakpoint."

- **Located:** `references/troubleshooting.md` "Layout and styling";
  `references/css-design-system.md`.
- **Measured in the preview** (home page, 3 sections), layout `main > .section > div`:

| Width | Horizontal overflow | Gutter | Content width | Menu button |
|---|---|---|---|---|
| 320 | no | 16px | 320 | shown |
| 600 | no | 24px | 600 | shown |
| 900 | no | 24px | 900 | hidden (header breakpoint 56.25rem) |
| 1200 | no | 80px | 1200 | hidden |
| 1600 | no | 80px | 1440 (max 90rem), centred | hidden |

- All values match the KB (16/24/80px, `37.5rem`/`75rem`, header `56.25rem`, 1440px).
- **Injected fault** (browser only): `p { width: 400px }` at 320px. The confirm step found
  overflow (scroll width 416) and named the `p` element. It was removed afterwards; no
  overflow remained.
- **KB fix:** the "Confirm" column now holds the console one-liner used here.

## Scenario 7: compare with an Adobe boilerplate update

- **Located:** `references/proxy-overlays.md` section 5 (`npm run compare:proxy-models`).
- `compare:proxy-models --ref main` against Adobe's real `main`: **no differences** from
  baseline `941e2bc` (run during discovery).
- **Simulated release** (copies of the 6 Adobe models in a temp folder, compared with
  `--dir`; exit 2):
  - button: field added → `[compatible]`; default changed → `[review]`;
  - section: `id` added → `[conflict]`, because `id` is a TCS extension name (Anchor
    Name); the proxy is flagged `[invalid]` until resolved.
- This matches the KB's classification table and its "conflict means rename or adopt"
  guidance.

## Knowledge-base self-check

Final runs on 2026-12-27, after all fixes above:

| Check | Result |
|---|---|
| `node .claude/skills/tcs-eds-knowledge/scripts/check-knowledge.mjs` (catalog current; cited paths, npm scripts and rule ids exist; links resolve) | PASS 98/98 |
| `generate-catalog.mjs --check` | PASS, 9 components |
| `npx eslint --no-ignore --ext .mjs,.json` on the KB `scripts/` (dot folders are skipped by `npm run lint`) | PASS, 0 problems |
| `npm run lint` (project) | PASS |
| `npm run build:json` (project) | PASS 203/203 and 84/84 |
| Project files changed outside `.claude/skills/tcs-eds-knowledge/` | none (`git status`) |

## Outstanding gaps and dependencies

| # | Item | Status | Owner / dependency |
|---|---|---|---|
| G-01 | R-11: new blocks can't be made insertable without failing `check:section-model` | Open, reproduced (scenario 1) | Agree a validator change with the user (CORE-10) |
| G-02 | Layout gutters are 16/24/80px (Figma), not the brief's 24/32/48 | Documented gap | Design decision |
| G-03 | No automated tests (no `test/`, no runner); validation is lint + validators + manual | Open | Test-strategy decision |
| G-04 | No content blocks, block variations, video or gallery pattern exist yet | Documented as absent, not invented | Future work |
| G-05 | Universal Editor dialog/rendering checks for scenarios 1–5 | NOT RUN (branch not pushed, CORE-12) | Push with approval, open UE with `?ref=` |
| G-06 | Select defaults in block models are not validated | Open (scenario 4) | Optional validator improvement |
| G-07 | Placeholder tokens (secondary/accent colours, shadows, motion) marked `[placeholder]` | Documented | Design system |
| G-08 | Two section models (`section` on all 13 Author sections; `proxy-section` for new ones) | Documented | User decision pending (earlier request on hold) |
| G-09 | Whether the new skill is offered automatically in new sessions | NOT VERIFIED until committed | Check after merge |
| G-10 | Inter font not self-hosted (R-04); heading anchor offset (R-13) | Documented risks | Separate changes |
