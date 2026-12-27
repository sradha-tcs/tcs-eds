---
name: aem-eds-coding-standards
description: Mandatory TCS coding standards for this AEM Edge Delivery Services (XWalk / Universal Editor, repoless) project. Load BEFORE creating, updating, deleting, refactoring or reviewing any block, script, style, head.html, 404.html, Universal Editor model/definition/filter, or build/lint configuration. Covers EDS architecture, Eager-Lazy-Delayed performance, vanilla JS, mobile-first CSS with TCS design tokens, semantic HTML, WCAG 2.2 AA, Universal Editor authoring compatibility, the TCS proxy model architecture, repoless multi-site impact, security, testing and the required agent workflow and report format.
---

# AEM EDS Coding Standards (TCS)

This Skill is the **mandatory development reference** for all AI-assisted and manual
code work in this repository. It is repository-specific: it describes how *this*
project is built (verified against GitHub `origin/main`, commit `aa80f3d`) and the
official Adobe and W3C guidance it follows.

Rules are written as **MUST** (blocking in review), **SHOULD** (deviation needs a
reason in the PR) and **MAY** (optional). Each rule has an ID (for example `JS-04`)
so reviews and reports can cite it.

## 1. When to use

Load this Skill for every request that creates, updates, deletes or reviews:

- blocks (`blocks/**`), including header, footer, fragment and the TCS proxies
- `scripts/scripts.js`, `scripts/delayed.js`, `scripts/editor-support*.js`
- `styles/**`, `fonts/**`, `icons/**`
- `head.html`, `404.html`
- Universal Editor files: `models/**`, `blocks/**/_*.json`, `blocks/tcs-proxy/**/*.model.json`,
  `component-*.json`, `xwalk.json`
- tooling: `package.json`, lint configs, `.husky/**`, `.github/**`, `.hlxignore`

It does not apply to authored content edits (`content/**`) or to migration tooling,
which have their own workflows.

## 2. Mandatory workflow (summary)

Follow `references/agent-workflow.md` in full. In short:

1. **READ** this file and every reference that applies (table in section 4).
2. **INSPECT** the files you will touch and their callers. Do not assume boilerplate
   behaviour: this project has forked loaders, grouped block folders and proxy models.
3. **ANALYZE** the impact: loading phase, LCP/CLS/INP, accessibility, Universal Editor
   and existing content, all sites that share this code (repoless).
4. **PLAN** the smallest safe change. No unrelated edits.
5. **IMPLEMENT** following the standards.
6. **VALIDATE**: run the checks in `references/testing.md`. Anything not run is
   reported as **NOT RUN** with the reason.
7. **REVIEW** the diff against `references/code-review.md`.
8. **REPORT** using the template in `references/agent-workflow.md`.

## 3. Non-negotiable rules

| ID | Rule |
|---|---|
| CORE-01 | Never edit `scripts/aem.js` or Adobe's `models/_*.json` files (button, image, page, section, text, title). They are byte-checked by `npm run check:proxy-models`. Extend them through `scripts/scripts.js` and `blocks/tcs-proxy/`. |
| CORE-02 | Keep the project build-less and framework-free: vanilla ES modules, plain CSS, no bundler, no transpiler, no CSS preprocessor, no runtime npm dependencies. |
| CORE-03 | Canonical content is server-rendered semantic HTML. Blocks *decorate* it; they do not replace it with client-rendered markup or fetch it from APIs. |
| CORE-04 | Nothing goes into `head.html` except what is there today. No martech, no third-party scripts, no inline scripts or styles, no preload/preconnect. |
| CORE-05 | Every change states its loading phase (eager, lazy, delayed) and its LCP/CLS/INP impact. |
| CORE-06 | Every interactive change is checked against WCAG 2.2 AA, keyboard included. Automated tools are never proof of conformance. |
| CORE-07 | Existing authored content must keep rendering. Field names, model ids, block names and option classes are a contract. See `references/universal-editor.md`. |
| CORE-08 | Blocks live in a TCS group folder (`blocks/tcs-{content,containers,structure,proxy}/<name>/`; the model validator enforces it) and MUST be registered in `BLOCK_PATHS` in `scripts/scripts.js`, or they will not load. Authors can insert only what `blocks/tcs-proxy/shared/component-governance.json` allows. |
| CORE-09 | Block CSS uses the semantic tokens from `styles/global.css`, rem units and mobile-first `min-width` media queries. No hard-coded colours, fonts or spacing. |
| CORE-10 | `npm run lint` and, for model changes, `npm run build:json` (which runs both model validators) must pass. Never relax lint rules or validators to make a change pass. Extending a validator to support a new, documented mechanism is allowed only as its own reviewed change, agreed with the user. |
| CORE-11 | Never claim a check passed unless it ran in this task. Never invent measurements. |
| CORE-12 | Commit on a feature branch, never on `main`. Pushing a branch, opening or merging a PR, EDS preview or publish (admin API), and any change to site configuration, DA or AEM Author content happen **only when the user asks in the current message**. Without a push, checks that need the branch URL (PSI, Universal Editor `?ref=`, PR test URL) are reported **NOT RUN (branch not pushed)**; local-preview checks still apply. |
| CORE-13 | No credentials, tokens or secrets in code, commits or client-side files. |
| CORE-14 | Existing code that predates this Skill (notably header and footer CSS/JS) is grandfathered: apply the standards to the lines you add or change, and do not rewrite surrounding code to comply unless the request asks for it (REV-02). Report notable violations you saw as follow-ups. |

## 4. Reference index

| Read when the change touches… | Reference |
|---|---|
| Anything (always) | [references/project-baseline.md](references/project-baseline.md): what this repo actually is, confirmed facts and open risks |
| Block structure, scripts.js, global vs block code, new blocks | [references/architecture.md](references/architecture.md) |
| Any JavaScript | [references/javascript-standards.md](references/javascript-standards.md) |
| Any CSS, fonts, tokens, icons | [references/css-standards.md](references/css-standards.md) |
| Markup produced by JS, head.html, 404.html | [references/html-standards.md](references/html-standards.md) |
| Loading, images, fonts, third parties, anything above the fold | [references/performance.md](references/performance.md) |
| Any UI or interactive behaviour | [references/accessibility.md](references/accessibility.md) |
| Models, definitions, filters, block options, editor support | [references/universal-editor.md](references/universal-editor.md) |
| Shared code, config, multi-site | [references/repoless.md](references/repoless.md) |
| Validation, lint, tests | [references/testing.md](references/testing.md) |
| DOM injection, fetch, consent, dependencies | [references/security.md](references/security.md) |
| The step-by-step process and report format | [references/agent-workflow.md](references/agent-workflow.md) |
| Reviewing a diff or PR | [references/code-review.md](references/code-review.md) |
| Sign-off before reporting completion | [references/checklists.md](references/checklists.md) |

## 5. Request types

| Request | Extra steps beyond the workflow |
|---|---|
| **Create** a block | Content model first (`universal-editor.md` UE-02), then JS/CSS in `blocks/tcs-content/<name>/` (ARCH-03). Register in `BLOCK_PATHS`. Making it insertable: append its id to the section filter and to `component-governance.json`, in the same order (UE-03; `check:section-model` 7b checks it, R-11 resolved). Provide a test page path. |
| **Update** a block, style or script | Find every page and block that uses it (grep class names and imports). Preserve the content contract. |
| **Update** an authoring model | Additive changes only unless a migration is agreed. Run `npm run build:json`. Check Universal Editor. |
| **Delete** code or a block | Prove it is unused (code search, filters, `BLOCK_PATHS`, authored content where accessible). Keep any file the runtime requests even if empty (`styles/fonts.css`, `styles/lazy-styles.css`, every block's `.css`/`.js`): `loadCSS` rejects on 404. Name the files and the reason before deleting. Removing a block from a filter does not remove existing instances: say so. |
| **Bug fix** | Reproduce first, fix the cause, add a regression check: an automated test for pure logic, otherwise documented manual steps in the report. |
| **Refactor** | No behaviour change. Same rendered DOM and classes unless the change is agreed. |
| **Performance** | Measure before and after (`performance.md` PERF-12). |
| **Accessibility** | Name the WCAG success criterion fixed and verify it manually. |

## 6. Using this Skill in future prompts

The project instructions in `AGENTS.md` already require this Skill. To make the intent
explicit in a prompt, start with, for example:

- "Following the aem-eds-coding-standards Skill, create a Teaser block with image, title, text and CTA."
- "Using the coding standards Skill, fix the mobile menu focus order in the header."
- "Review the changes on this branch against the aem-eds-coding-standards Skill."

Ask for the final report format in `references/agent-workflow.md` if a lighter answer is
returned.

## 7. Maintaining this Skill

- Update it in the same PR that changes a convention it documents (for example a new
  block group, a new token layer, a new validator).
- Keep `references/project-baseline.md` current: move items from *open risks* to
  *resolved* when they are fixed.
- Re-check the Adobe links once per quarter; Adobe guidance changes (for example the
  delayed-phase timer). Record the review date at the top of `project-baseline.md`.
