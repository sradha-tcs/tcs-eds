# Agent coding workflow (mandatory)

Applies to every request that creates, updates, deletes, refactors or reviews code,
whether done by an AI agent or a developer. Skipping a step must be stated in the
report with the reason.

## STEP 1: READ
- Read `SKILL.md` and `project-baseline.md`.
- Read every reference that matches the change (index in `SKILL.md` section 4).
- Read the README of any folder you touch (`blocks/tcs-proxy/**/README.md`).

## STEP 2: INSPECT
- Open the files you will change and their callers and importers
  (`grep -rn "<function|class|block-name>" blocks scripts styles models`).
- For a block: its JS, CSS, `_<name>.json`, its `BLOCK_PATHS` entry, filters that list
  it, and a page that uses it (the `.plain.html` from the preview).
- Check `git status`, the current branch and open branches that touch the same files
  (`project-baseline.md` section 4).
- Confirm facts; do not assume boilerplate behaviour.

## STEP 3: ANALYZE
Write down, briefly:
- **Architecture:** global or block? new block or option? (ARCH-05, ARCH-06, ARCH-07)
- **Performance:** the six questions (`performance.md`).
- **Accessibility:** which WCAG 2.2 criteria apply (`accessibility.md` A11Y-01).
- **Authoring:** model impact; backward compatibility with existing content (UE-08).
- **Repoless:** which sites are affected (REPO-01).
- **Security:** any untrusted data, injection, third party, consent (SEC-*).
- **Risks:** related open risks in `project-baseline.md` (do not fix unless asked).

## STEP 4: PLAN
- The smallest change that meets the request. List files to change.
- No unrelated refactors, formatting or renames (REV-02).
- If the request conflicts with this Skill, say so and propose the compliant option
  before implementing. If a decision is the user's, ask.

## STEP 5: IMPLEMENT
- Work on a feature branch, never `main` (CORE-12).
- Follow the standards. Keep comments that explain why.
- For model changes, edit sources and run `npm run build:json`.

## STEP 6: VALIDATE
Run what applies (`testing.md`):
- `npm run lint` (always)
- `npm run build:json` (models)
- unit tests (new pure logic)
- preview functional + responsive checks
- accessibility automated + manual
- performance (PERF-12)
- Universal Editor (UE-09)
- multi-site (REPO-06)

Anything that could not run is **NOT RUN** with the reason. Never write PASS for a
check you did not run.

## STEP 7: REVIEW
- Review your own diff with `code-review.md`. Fix findings or report them.
- Confirm `git diff --stat` contains only intended files.

## STEP 8: REPORT
Use this template:

```markdown
## Summary
What changed and why (2-4 sentences).

## Files
| File | Change |
|---|---|

## Decisions
- Loading phase: eager | lazy | delayed — LCP: … CLS: … INP: … render-blocking: …
- Architecture: … (rule IDs)
- Authoring / backward compatibility: …
- Sites affected: …

## Validation
| Check | Method | Result | Evidence |
|---|---|---|---|
(see testing.md TEST-09)

## Accessibility
Criteria checked, how, result. Manual checks still required.

## Not done / follow-ups
Open risks touched but not fixed, NOT RUN checks and how to run them.
```

## Request-type specifics

| Request | Must also |
|---|---|
| Create block | Model spec in the report; `BLOCK_PATHS` entry if grouped; section filter and governance entries, appended in the same order (UE-03); test page path. |
| Modify CSS | Widths 320–1440 checked; tokens only; no specificity escalation. If the request names a device range ("tablet"), confirm which: Figma tablet is 600–1199px, but the header switches layout at 900px. |
| Accessibility fix | Name the SC; before/after behaviour; manual verification steps. |
| Performance optimisation | Baseline and after numbers (PERF-12). |
| Delete | Evidence of non-use; effect on existing content; filter vs code removal (UE-08). |
| Review only | No code changes; findings with rule IDs, severity and file:line. |

## Safety rules (always)
- Do not modify `scripts/aem.js` or Adobe `models/_*.json` (CORE-01).
- Commit only on a feature branch. Do not push, open or merge PRs, run EDS
  preview/publish, or change site configuration, DA or AEM Author content unless the
  user asks explicitly in the current message (CORE-12). The local preview is always
  allowed.
- Before deleting files, name each file and the reason. Proceed when the request asked
  for the deletion; otherwise ask first.
- Do not invent repository facts, measurements or test results (CORE-11).
