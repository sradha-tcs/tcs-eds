# tcs-eds-knowledge

The agent knowledge base for the TCS.com Reimagination EDS frontend
(`sradha-tcs/tcs-eds`). It is for developers, technical leads and AI coding agents.

It sits next to the coding-standards Skill:

| Skill | Answers |
|---|---|
| `.claude/skills/aem-eds-coding-standards/` | *What is allowed?* Rules with ids (`CORE-01`, `UE-03`, …), the workflow and the report format |
| `.claude/skills/tcs-eds-knowledge/` (this) | *What exists and how do I do it here?* Verified architecture, the component catalog, procedures, checklists, onboarding, troubleshooting |

`AGENTS.md` (loaded through `CLAUDE.md`) makes the coding standards mandatory. This Skill
is discovered from `.claude/skills/` by its `SKILL.md` frontmatter. Agents load `SKILL.md`
and then only the references a task needs (progressive loading).

## Layout

```
SKILL.md                     entry point: workflow, routing table, key facts (concise)
references/                  detailed knowledge, one topic per file
  architecture.md            system, rendering lifecycle, authoring pipeline, responsibilities
  repository-structure.md    tree, scripts, dependencies, deployment conventions
  component-governance.md    groups, allowlist, what the validator enforces
  component-catalog.md       GENERATED: every component, 20 facts each
  block-development.md       16-step new-block procedure, templates, R-11
  block-variations.md        the variation mechanism and procedure
  proxy-overlays.md          proxy composition, Adobe models, manifest, upgrades
  universal-editor.md        author → content → decoration mapping, fields, filters
  section-development.md     Proxy Section features, layout values, two models
  css-design-system.md       layers, tokens, breakpoints, media rules
  dynamic-integrations.md    verified dynamic behaviour (fragments only) and future pattern
  testing-standards.md       commands, preview checks, regression matrix
  troubleshooting.md         symptom → cause → fix
  developer-onboarding.md    reading paths, setup, six exercises
  knowledge-maintenance.md   when and how to update this Skill
templates/                   checklists and the implementation report
scripts/
  generate-catalog.mjs       builds references/component-catalog.md (--check, --stdout)
  catalog-notes.json         hand-verified catalog facts (purpose, limitations, …)
  check-knowledge.mjs        self-check: catalog current, paths, npm scripts, rule ids, links
agents/ui_metadata.yaml      display metadata for agent UIs (informational)
CHANGELOG.md                 change history with verified revisions
VALIDATION-REPORT.md         scenario validation results, gaps and dependencies
```

## Commands

```sh
node .claude/skills/tcs-eds-knowledge/scripts/generate-catalog.mjs          # regenerate the catalog
node .claude/skills/tcs-eds-knowledge/scripts/generate-catalog.mjs --check  # is it current?
node .claude/skills/tcs-eds-knowledge/scripts/check-knowledge.mjs           # full self-check
```

Both scripts are read-only on the project. `generate-catalog.mjs` writes only
`references/component-catalog.md`. Neither is served by EDS (`.hlxignore` excludes dot
folders and `*.md`), and neither runs in CI.

## Principles

- **Facts come from the repository.** Unknowns are marked **NOT VERIFIED**, and every
  reference states the revision it was verified against.
- **Rules live in the coding standards.** This Skill cites them and doesn't repeat them.
- **Keep it current in the same PR as the code** (`references/knowledge-maintenance.md`).
