# Static / dynamic decision (complete before any code)

Request: <one sentence>   Decided by: <agent / developer>   Date: <yyyy-mm-dd>

Background: `references/repository-boundaries.md` (decision AD-01).

## 1. Questions

| # | Question | Answer |
|---|---|---|
| 1 | Can an author write and maintain this content in Universal Editor (page, fragment, spreadsheet)? | yes / no |
| 2 | Does the data come from a system other than AEM? Name the system and owner | |
| 3 | Must the content be readable by search and AI crawlers **on this page**? | yes / no |
| 4 | Does it depend on who the visitor is, or need sign-in? | yes / no |
| 5 | Does the API need a credential, or is it non-public? | yes / no |
| 6 | Is there an existing block, variation or utility that covers it? (`references/component-catalog.md`) | |

## 2. Classification

- [ ] **1. Static:** Q1 = yes. All code in `tcs-eds`; `references/static-eds-native-html.md`; checklist `new-block-checklist.md`.
- [ ] **2. Dynamic public:** Q2 = yes, Q4 = no.
  - Q3 = yes → server-side composition (`references/html-stitching.md`); presentation in `tcs-eds`, data and HTML in `tcs-edge-function`; checklists `edge-function-checklist.md` and `crawlability-checklist.md`.
  - Q3 = no → an Edge Function route (JSON or HTML) called after the visible content; reason recorded below.
- [ ] **3. Dynamic private:** Q4 = yes. Edge Function route with authentication; `private, no-store`; `noindex`; never composed into public pages (`references/dynamic-edge-functions.md` section 6).

## 3. Routing

| Part | Repository | Path |
|---|---|---|
| Presentation (block, model, CSS) | `tcs-eds` | `blocks/tcs-content/<name>/` |
| Data, secrets, HTML generation, composition | `tcs-edge-function` | `src/<feature>.js`, `config/cdn.yaml`, `config/edgeFunctions.yaml` |

## 4. Record

Classification: <1 / 2 / 3>. Reason: <…>. Prerequisites still open (`dynamic-edge-functions.md` section 8): <…>.
