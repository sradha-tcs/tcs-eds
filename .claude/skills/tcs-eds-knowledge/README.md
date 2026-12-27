# tcs-eds-knowledge

The agent knowledge base for TCS.com Reimagination. It covers the static EDS frontend
(`sradha-tcs/tcs-eds`, where it lives) and the dynamic AEM Edge Functions repository
(`sradha-tcs/tcs-edge-function`). It is for developers, technical leads, architects and
AI coding agents.

It lives in `tcs-eds` only. `tcs-edge-function` has no copy and no pointer file yet;
adding one would be a separate, approved change.

It sits next to the coding-standards Skill:

| Skill | Answers |
|---|---|
| `.claude/skills/aem-eds-coding-standards/` | *What is allowed?* Rules with ids (`CORE-01`, `UE-03`, …), the workflow and the report format |
| `.claude/skills/tcs-eds-knowledge/` (this) | *What exists and how do I do it here?* Verified architecture, repository boundaries, the component and function catalogs, decorator and utility development, procedures, Edge Function and composition guidance, crawlability, accessibility, checklists, onboarding, troubleshooting |

`AGENTS.md` (loaded through `CLAUDE.md`) makes the coding standards mandatory. This Skill
is discovered from `.claude/skills/` by its `SKILL.md` frontmatter. Agents load `SKILL.md`
and then only the references a task needs (progressive loading).

## Layout

```
SKILL.md                     entry point: 12-step workflow, routing table, key facts (concise)
references/                  detailed knowledge, one topic per file
  architecture.md            system, delivery flow (today and target), rendering lifecycle
  repository-boundaries.md   two repositories, decision AD-01, static/dynamic decision engine
  repository-structure.md    tree, scripts, dependencies, deployment conventions
  component-governance.md    groups, allowlist, what the validator enforces
  component-catalog.md       GENERATED: every component, 28 facts each
  function-catalog.md        GENERATED: every tcs-eds function (109 runtime, 64 build-time), 20 facts each
  decorators.md              decoration lifecycle (traced), page/section/block decorator skills, idempotency
  utilities.md               reuse-first utility standard, inventory by category, duplication, Edge Function utilities
  block-development.md       20-step new-block procedure, templates, insertable in sections
  block-variations.md        the variation mechanism and procedure
  proxy-overlays.md          proxy composition, Adobe models, manifest, upgrades
  universal-editor.md        author → content → decoration mapping, fields, filters
  section-development.md     Proxy Section features, layout values, two models
  css-design-system.md       layers, tokens, breakpoints, media rules
  static-eds-native-html.md  what the server delivers, what needs JavaScript, static rules
  dynamic-edge-functions.md  Edge Functions: state, platform limits, repo layout, standards, private content
  html-stitching.md          server-side composition mechanism, integration contract, caching
  ai-crawlability.md         15 requirements vs today, validation procedure, gaps G-11..G-17
  accessibility.md           WCAG 2.2 AA: what exists, gaps, frontend and edge checklists, tests
  testing.md                 commands, preview, edge and crawler checks, regression matrix
  troubleshooting.md         symptom → cause → fix (incl. composition and crawling)
  developer-onboarding.md    reading paths, topics, setup for both repos, ten exercises
  knowledge-maintenance.md   when and how to update this Skill
  examples/
    edge-composition-prototype.md   the locally validated composition code (documentation only)
templates/
  static-dynamic-decision.md, new-block-checklist.md, variation-checklist.md,
  proxy-checklist.md, decorator-checklist.md, utility-checklist.md,
  edge-function-checklist.md, crawlability-checklist.md, code-review-checklist.md,
  implementation-report.md
scripts/
  generate-catalog.mjs       builds references/component-catalog.md (--check, --stdout)
  catalog-notes.json         hand-verified catalog facts (purpose, classification, crawlability, …)
  generate-function-catalog.mjs  builds references/function-catalog.md (--check, --stdout)
  function-notes.json        hand-verified function facts (stage, side effects, owner, …)
  check-knowledge.mjs        self-check: both catalogs, paths (both repos, file:line), npm scripts, rule ids, links
agents/ui_metadata.yaml      display metadata for agent UIs (informational)
CHANGELOG.md                 change history with verified revisions
VALIDATION-REPORT.md         scenario validation results, gaps and dependencies
```

## Commands

```sh
node .claude/skills/tcs-eds-knowledge/scripts/generate-catalog.mjs          # regenerate the catalog
node .claude/skills/tcs-eds-knowledge/scripts/generate-catalog.mjs --check  # is it current?
node .claude/skills/tcs-eds-knowledge/scripts/generate-function-catalog.mjs # regenerate the function catalog
node .claude/skills/tcs-eds-knowledge/scripts/check-knowledge.mjs           # full self-check
TCS_EDGE_FUNCTION_DIR=../tcs-edge-function \
  node .claude/skills/tcs-eds-knowledge/scripts/check-knowledge.mjs         # also check tcs-edge-function paths
```

The scripts are read-only on the project. `generate-catalog.mjs` writes only
`references/component-catalog.md`; `generate-function-catalog.mjs` writes only
`references/function-catalog.md`. Neither is served by EDS (`.hlxignore` excludes dot
folders and `*.md`), and neither runs in CI.

## Principles

- **Facts come from the repository.** Unknowns are marked **NOT VERIFIED**, and every
  reference states the revision it was verified against.
- **Rules live in the coding standards.** This Skill cites them and doesn't repeat them.
- **Keep it current in the same PR as the code** (`references/knowledge-maintenance.md`).
