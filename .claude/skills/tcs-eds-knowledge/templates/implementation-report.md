# Implementation report

**Request:** <one sentence>
**Classification:** static / dynamic public / dynamic private (`static-dynamic-decision.md`)   **Repositories:** `tcs-eds` / `tcs-edge-function`
**Type:** new block / existing block / variation / proxy extension / section / authoring / CSS / integration / troubleshooting
**Branch:** `feature/<topic>` (not pushed / pushed on request)  **Base:** `main` at `<sha>`

## Summary
<what changed and why, 3-6 lines; the reuse decision (why not a variation / default content)>

## Modified files
| Repository | File | Change | Outside `blocks/`? (integration, documented where) |
|---|---|---|---|
| | | | |

## Loading and performance
Phase: eager / lazy / delayed. LCP/CLS/INP impact: <reasoned statement or measurement>.

## Validation (TEST-09)
| Check | Command / method | Result | Evidence |
|---|---|---|---|
| Lint | `npm run lint` | PASS / FAIL / NOT RUN | exit code |
| Models | `npm run build:json` | | proxy x/x, section y/y |
| Knowledge base | `node .claude/skills/tcs-eds-knowledge/scripts/check-knowledge.mjs` | | |
| Unit tests | `node --test …` | N/A (no framework) | |
| Preview functional | browser | | pages, widths |
| Accessibility (manual / automated) | keyboard, zoom, Lighthouse | | |
| Performance | Lighthouse / PSI | | |
| Universal Editor | `?ref=<branch>` | NOT RUN (branch not pushed) | |

## Risks and dependencies
- <existing content impact, open risks touched (R-xx), other teams>

## Pending approvals
- [ ] Commit  - [ ] Push  - [ ] Pull request  - [ ] Merge  - [ ] Content change / migration  - [ ] Backend change
