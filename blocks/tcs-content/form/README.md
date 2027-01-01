# Form (AEM Forms)

Forms built with **AEM Forms for Edge Delivery Services** in Universal Editor. An **Adaptive Form**
holds the AEM Forms field components the site uses (text, multiline text, email, telephone,
number, date, dropdown, checkbox, text, buttons) with rules and validation, in the site's
form design (theme **TCS**, the default). Site additions add a title, description and Back
button, a Submit URL, Show only if conditions, a Date type on Date Input (general, start or
end date), and three site components: Score, Saved Entries and Contact Card.

| Attribute | Value |
| --------- | ----- |
| Technical name | `form` (model `form`, definition "Adaptive Form", resource type `fd/franklin/components/form/v1/form`) |
| Display name | Adaptive Form |
| Block type | AEM Forms container. The form definition (fields, rules, properties) is JSON in the block (`<pre><code>`) or behind a link, rendered by `form.js`. Not a block table |
| Group | TCS Content (`blocks/tcs-content/form`), loaded through `BLOCK_PATHS` (`form: 'tcs-content/form'`) |
| Status | Branch `feature/forms`; decision AD-02 **Proposed** (`.claude/skills/tcs-eds-knowledge/references/repository-boundaries.md`) |
| Parent / children | Parents: Section, Columns Container (filters `section`, `columns-container`). Children: the 14 components of filter `form` (11 AEM Forms field components and the 3 site components) |
| Source | Vendored from `adobe-rnd/aem-boilerplate-forms` commit `172a99f`, with the site changes listed under For Developers |
| Owner / version / date | Not recorded / Not recorded / 31 December 2026 |

## Overview

- **Business purpose:** contact, enquiry, request-for-services and application forms authored in
  Universal Editor with AEM Forms' components, rules and validation, with no developer work per form.
- **User experience:** the fields in authored order with captions, required markers and errors
  under each field. Send turns blue once every required field is filled in. A message replaces
  the form after a successful send, or the browser goes to the Redirect URL.
- **Data source:** authored content only (the form definition from AEM) and the locale's
  placeholders sheet for UI text.
- **When to use:** every form that collects input.
- **When not to use:** content without input (cards, teasers), or search.

## Visual Reference

Design: Figma TCS Design System V2, Form (node `9068-14622`):
<https://www.figma.com/design/SEMTwPjjpp6tDJihN9Majl/TCS-Design-System-V2?node-id=9068-14622>.

No screenshots of the Universal Editor dialogs exist yet. They must be captured on the AEM
author, which this work didn't touch.

## For Content Authors

1. **Add the form.** In Universal Editor select a Section (or a Columns Container) and choose
   Add › **Adaptive Form**.
2. **Set its properties:**
   - **Form Title / Heading** and **Form Description**: shown centred above the fields.
   - **Back button**: **Enabled** (the default) shows the blue Back pill; **Disabled** hides it.
   - **Back: page without history**: shown while the Back button is enabled.
   - **Submit URL**: where the data is sent. Ask the development team.
   - **Theme**: TCS by default.
3. **Add the fields** with Add inside the form, in the order visitors fill them in. Set each
   field's **Name** (the data key, e.g. `firstName`, the same in every language), its **Title**
   (the caption), **Required** and its validation.
4. **Preview, then test:** an empty submit shows the errors; a complete form is sent, the
   fields are cleared and the thank-you message appears under the Submit button. This is the
   same with the AEM submit action: AEM's own thank-you page (`…guideThankYouPage.html`) isn't
   opened. A Redirect URL to another page still opens that page.

### Common field settings

| Setting | Property | What it does | Use on this site |
| ------- | -------- | ------------ | ---------------- |
| Name | `name` | The key of the value in the sent `data` | Required: camelCase, unique in the form, the same in every language |
| Bind reference | `dataRef` | Nests the value in the data and reads prefill data | Leave empty: forms send a flat `data` object |
| Mark as Unbound Form Element | `unboundFormElement` | The field works, but its value isn't sent | Helper fields only (e.g. Confirm email) |
| Show Component | `visible` | Off: hidden and not validated | Fields a rule shows later |
| Enable Component | `enabled` | Off: greyed out, can't be changed | Values to show but not edit |
| Show only if dropdown value equals | `dependsOn` | Site addition: the field shows only for a dropdown value. While hidden it isn't required, checked or sent | Conditional fields (Other → Please specify) |
| Help text (Help Content tab) | `description` | Text under the field, read with it (`aria-describedby`). An error replaces it while the field is invalid | Formats, examples, limits |
| Short description (Help Content tab) | `tooltip` | The browser's hover tooltip only | Leave empty |

**Form Specific Custom Functions Path** names a JavaScript file in the site's code whose
exported functions the form's rules can call, e.g. `/blocks/tcs-content/form/functions-<name>.js`.
That file replaces the shared `blocks/tcs-content/form/functions.js` for the form, so re-export
the shared functions if you still need them (`export * from './functions.js';`).

## Authorable Fields

### Adaptive Form (`form`)

| Field label | Property | Type | Default | Allowed values | Author guidance |
| ----------- | -------- | ---- | ------- | -------------- | --------------- |
| Form Title / Heading | `formHeading` | text | — | — | Shown above the form (TCS theme); also sent as `formTitle` |
| Form Description | `formDescription` | text | — | — | One or two sentences under the title |
| Back button | `backButtonOption` | select | `enabled` | Enabled (`enabled`), Disabled (`disabled`) | Back goes to the previous page |
| Back: page without history | `backUrl` | text | — | a page path or URL | Used when there is no previous page. Empty: the site's home page. Shown unless the Back button is Disabled |
| Submit URL | `submitUrl` | text | — | an https URL or a site path | POST of JSON `{ formTitle, data }`. Empty: the form's AEM submit action. Anything else is ignored |
| Form Specific Custom Functions Path | `customFunctionsPath` | text | — | — | See above |
| Theme | `theme` | select | `tcs` | TCS (`tcs`), Default (`""`), Dark (`dark`), Custom path… (`custom`) | TCS is the site design |
| Form Specific styles path | `style` | text | — | — | Shown for Custom path |
| Theme name | `themeName` | text | — | lowercase letters, digits, hyphens | Adds `theme-<name>`; shown for Custom path |

Site additions to the field components:

| Component | Field | Property | Values |
| --------- | ----- | -------- | ------ |
| Every field and Text | Show only if dropdown value equals | `dependsOn` | an option's text or value |
| Text Input, Email, Telephone | Autocomplete | `autocomplete` | None (default), Full name, First name, Last name, Email, Phone, Organization, Job title, Street address, City, Postal code, Country, Date of birth |
| Button (Form Button) | Link | `buttonLink` | a page or URL |
| Button | Open in a new tab | `buttonNewTab` | on / off |
| Button | Button style | `buttonStyle` | Default, Primary, Secondary, Tertiary, Outline |
| Dropdown | Alignment | `dropdownAlignment` | Left (default), Center, Right |
| Date Input | Date type | `dateType` | General date (default), Start date, End date |

**Date type** (Date Input, Basic tab):

| Date type | The visitor can choose | Message otherwise |
| --------- | ---------------------- | ----------------- |
| General date | Any date: past, today or future (date of birth, completion date) | None (only the Validation tab's min / max dates) |
| Start date | Today or later | `dateNotPast`: "Choose today or a later date." |
| End date | A date after the nearest Start date above it in the same panel; with no Start date above, today or later | `dateAfterStart`: "Choose a date after {start}." |

The calendar starts on the first allowed day. A changed Start date checks its End dates
again. Fields authored with the former Date Range (Start / End) component keep their start or
end rule.

Titles: Adobe's Button and Text are titled **Form Button** and **Form Text**, so they don't
share a title with the site's own components.

Not offered (removed from the block on 1 January 2027, not needed on the site): Checkbox Group,
File Attachment, Form Fragment, Form Image, Panel, Radio Group, CAPTCHA, Accordion, Modal,
Password, Rating, Terms and Conditions, Wizard and Range. Their models, decorators, styles and
runtime code are gone. A form authored with one of them before shows that field as a plain
input or not at all; rebuild it with the components above. Panel is not offered on its own,
but the block still renders panels, because Saved Entries is one.

## Variations

### Theme TCS (default)

`themes/tcs/tcs.css` (`.form.theme-tcs`) with `tcs-theme.js`. Values from the Figma Form frame:

| Part | Desktop (1200px and up) | Tablet (600–1199px) / mobile (below 600px) |
| ---- | ----------------------- | ------------------------------------------ |
| Block | White with the blue and yellow glows (blurred) at the bottom; flush under the header; a form at the end of the page reaches the bottom of the window | Same |
| Back | 50px pill, brand blue, 80px from the left, 37px from the top | 40px / 20px from the left |
| Title | 846px wide, centred, 40 / 56px, upper case; 193px from the top | 32 / 45px, 190px from the top / 28 / 39px, 162px from the top |
| Description | 18 / 25px | 16 / 22px / 14 / 20px |
| Field | 88px high: the label inside the field (14 / 22px), the control 34px down, the 1px `#626262` line, a 12px row for help, error or counter; half width 413px, full width 846px; rows 12px apart, columns 20px | Rows 24px apart; one column below 600px |
| Dropdown | The label as the first option, a chevron; the open list as Figma Select Region (customizable select, Chrome / Edge 135+; other browsers keep their own list) | Same |
| Text area | One line, the counter (`0/150`) under the line | Same |
| Consent / privacy text | 13px box; text at most 738px | Same |
| Buttons | 50px pills with an arrow; Primary, Secondary, Tertiary, Outline; Disabled at 48% | Same |
| Send | Grey until every required field is filled in, then brand blue | Same |

### Site components (group Custom Form Components)

| Component | Based on | Properties | Behaviour |
| --------- | -------- | ---------- | --------- |
| **Score** (`score`) | Number Input | Units (`scoreUnits`, default `CGPA, Percentage`) | Number and unit side by side. CGPA 0–10, Percentage 0–100 (`fieldCgpa` / `fieldPercentage`). The unit is sent as `{Name}Unit` |
| **Saved Entries** (`saved-entries`) | Panel | Save button label (`saveLabel`), Minimum entries (`minEntries`, default 1) | Save Details checks the panel's fields, saves them as a card (with a delete button) and empties them. Entries are sent as a list under the panel's Name. Fewer than the minimum blocks the send (`repeaterMinimum`) |
| **Contact Card** (`contact-card`) | Text | Show when dropdown value equals (`showWhen`), Contact name, Emails, Phones (comma separated), Card alignment (`cardAlignment`: Left, the default, or Right), Column Span | Shown while a dropdown has the value. The name in brand blue, then every email and phone on its own line as a `mailto:` / `tel:` link, on the form's background (no fill). From 600px, Left starts the card on its own row at the left edge; Right moves it to the right edge (beside the dropdown that shows it when both fit), its lines still left aligned under the name. In Universal Editor it shows as "Contact Card: {Contact name}" with its own dialog |

Code: `components/<name>/<name>.js|css|_<name>.json`, registered in `mappings.js`
(`customComponents`) and the `form` filter (`_form.json`).

### Show only if dropdown value equals

The field shows only while a dropdown of the form has that value: the option's
text or value, case-insensitive. While hidden, the field isn't required, checked or sent: the
runtime's `visible` is false, its controls are disabled, and `tcs-submit.js` leaves its data
out. Conditions chain: a hidden dropdown's value doesn't count.

From 600px, a shown field placed right after its dropdown shares the dropdown's row. The
dropdown narrows to the columns the field leaves, unless the field is full width. Below 600px
they stack. In Universal Editor every field stays visible.

### Default, Dark and Custom path

The forms boilerplate's own looks (`form.css`, `themes/dark/dark.css`) or an authored
stylesheet. Not the site design.

## Complete Authoring Example

"Request for services" (draft `drafts/form-aem-request.html`, made-up data):

| Field | Component | Name | Settings |
| ----- | --------- | ---- | -------- |
| First name / Last name | Text Input ×2, Column Span 6 | `firstName`, `lastName` | Required |
| Email / Organization | Email Input, Text Input, Column Span 6 | `email`, `organization` | Required |
| Region / Industry | Dropdown, Column Span 6 | `region`, `industry` | Required, options |
| Other industries | Text Input, Column Span 6 | `otherIndustries` | Show only if `Others` |
| How can we help you? | Text Area | `message` | Required, maximum 1500 characters |
| Consent | Check Box | `consent` | Required |
| Privacy notice | Form Text | — | Link to the privacy notice |
| Send | Submit Button | — | — |

Form properties: Form Title / Heading, Submit URL, Theme TCS. The other drafts are
`drafts/form-aem-partnerships.html` (Sector Other → "Please specify your sector") and
`drafts/form-aem-internship.html` (a general, a start and an end date, Score, Saved Entries with a minimum,
Contact Cards by region, Back button).

## Content and Asset Guidelines

- Field Names: letters and digits, camelCase, unique in the form and the same in every
  language (the receiver reads them).
- Every field has a visible Title; mark required fields with Required (the asterisk is added).
- Set **Autocomplete** on every field that asks for the visitor's own details (name, email,
  phone, organization, address). Browsers can then fill it in, and assistive technology can
  identify it (WCAG 1.3.5). Leave it at None for anything else, e.g. a colleague's email.
- Consent and privacy texts are approved for each language.

## Accessibility

- Every field has its label. An invalid field is marked `aria-invalid="true"`, and its error
  is linked to it first (`aria-describedby`), so a screen reader reads "First name, invalid,
  Please fill in this field." when it gets focus. On submit, the first invalid field gets the
  focus. Help text and the counter stay linked.
- Fields that ask for the visitor's details get an `autocomplete` token from the field's
  Autocomplete setting (WCAG 1.3.5).
- Saved Entries fields needed to save an entry are announced as required (`aria-required`).
  They aren't required to send the form.
- The calendar button and dialog are named after their field ("Choose a date, Available
  from").
- The outcome message appears under the Submit button and gets the focus (so screen readers
  read it): role `status` on success, `alert` on failure.
- Focus on a field: no box around it (Figma draws a field as its label and line). The line
  turns brand blue and 2px (red on an invalid field); in Windows high contrast an outline is
  drawn (2.4.7). An invalid field has no outline box either: its state is the red line and
  the error text under it (the global 2px outline of `styles/accessibility.css` is turned
  off inside the TCS form; 1.4.1 is met by the text).
- The calendar is a dialog: arrows, Page Up / Page Down (month), Shift + Page Up / Page Down
  (year, for dates of birth), Home / End, Escape (focus returns to
  its button). Unavailable days are announced.
- Links that open a new tab are announced. Saved Entries announce saves and deletions.
- Colours: the field line and chevron `#626262` (about 5.9:1 on white); the error text
  `#a32121` (7.5:1). Focus rings on every control. No transitions with reduced motion.
- axe-core 4.14.1 (WCAG 2.2 AA and best practice), 31 December 2026, local preview: the three
  drafts at 375 and 1440px, before and after a failed submit, with the calendar open, and on
  the thank-you message. Result: 0 violations. axe doesn't catch an error that is visible but
  not linked to its field; the manual review below found that.
- Manual review, 1 January 2027, local preview:
  - Names, roles and required states from the accessibility tree.
  - Contrast of every text style: smallest text 6.1:1; errors 7.5:1; grey Send 5.3:1.
  - Reflow at 320px; text spacing (1.4.12); high-contrast mode.
  - Keyboard: dropdowns, calendar, Save Details, delete, Back.
  - Status messages; target sizes (calendar buttons 24×24).
  - Found and fixed: errors not linked to their fields and no `aria-invalid` (Adobe's code);
    authored autocomplete ignored, with no setting to author it; Saved Entries fields not
    announced as required; both calendar buttons named "Choose a date".
- Not checked:
  - A real screen reader (NVDA, JAWS, VoiceOver).
  - Focus hidden under a sticky header (2.4.11): the drafts' header isn't sticky.
- A full WCAG review of every AEM Forms component: Not recorded.

## Data Layer and Analytics

A form sent to its Submit URL fires a bubbling `form:result` event:
`detail` is `{ ok: true }` or `{ ok: false, reason }` (e.g. `http-500`, `network`). The site has
no data layer, so nothing records the event yet (the user's choice, "Event only"). Field values
never reach the event, a data layer or the console.

## Personalization

None; the authored form renders.

## Responsive Behavior

Mobile first, with `37.5rem` (600px) and `75rem` (1200px) range queries:

- Below 600px: one column, rows 24px apart.
- From 600px: the 12-column grid with each field's Column Span.
- From 1200px: rows 12px apart; the content is 846px wide, centred.

Checked in the local preview at 375, 599, 600, 768, 1199, 1200 and 1440px: no horizontal
scrolling at any width.

## For Developers

- **Vendored code:** `blocks/tcs-content/form` (form.js, components, models, rules, runtime)
  and `scripts/form-editor-support.js` / `.css` come from `adobe-rnd/aem-boilerplate-forms`
  `172a99f`, trimmed to the components the site uses (see "Removed components" below). When
  updating from the boilerplate, keep the removals and the marked site edits. Lint (`.eslintignore`,
  `.stylelintignore`) and the function catalog leave them out. Every local edit is marked
  `// site change:` or `// site addition:`:
  - Paths: `blocks/form` → `blocks/tcs-content/form` (form.js, mappings.js, rules,
    scripts/form-editor-support.js).
  - `mappings.js`: `customComponents` is the three site components; every Date Input loads
    the site decorator `components/date-input` (Date type); no OOTB decorators.
  - `models/form-components/_date-input.json`: the Date type select (`dateType`).
  - Removed components: the decorators `components/{accordion,file,modal,password,rating,
    range,repeat,tnc,toggleable-link,wizard}`, `integrations/recaptcha.js`, the models
    `_checkbox-group`, `_file-input`, `_fragment`, `_image`, `_panel`, `_radio-group`,
    `_recaptcha`, and their code in `form.js` (radio / checkbox group, image, CAPTCHA,
    file and repeatable panel rendering), `rules/index.js` (their view updates, the CAPTCHA
    token on submit, repeatable `items`), `rules/functions.js` (`fetchCaptchaToken`),
    `util.js`, `submit.js`, `transform.js` (their sheet types), `constant.js` (file
    messages), `form.css`, `themes/dark/dark.css` and the editor support (wizard /
    accordion navigation, fragment and repeat annotations, their styles).
  - `form.js`: the placeholders read while the form definition loads; `decorateSite` /
    `decorateSiteFields` after rendering and after editor updates (the Submit URL first, then
    button styles and links, dropdown alignment, new-tab notes, conditions, the TCS header;
    each step guarded, a failure logged as `[form] …` without field values).
  - `rules/index.js`: `getFormModel(formId)`.
  - `util.js`: `linkMessage`. `updateOrCreateInvalidMsg` links the error to the field
    (first in `aria-describedby`) and sets or clears `aria-invalid`; a fieldset (Saved
    Entries) on every input.
  - `form.js` `createInput`: reads `autocomplete` (what the AEM Forms core components export)
    as well as `autoComplete`.
  - Models: `dependsOn` in the Basic fields and Text; the Button and Dropdown fields;
    Autocomplete (`models/form-common/_autocomplete-fields.json`) in Text Input, Email and
    Telephone; the titles Form Button and Form Text.
- **Site files (linted, unit tested):**
  - `_form.json`: the form model and filter.
  - `tcs-utils.js`: placeholders with English fallbacks, `localeRootOf`, `isSafeUrl`,
    `toPublishedPath`, field index, live region, the site checks of fields (`addValidator`,
    kept on the field wrapper; `runValidators`), `formModelOf` (null for sheet forms) and
    `safeFragment` (the thank-you message).
  - `tcs-submit.js`: Submit URL: validation, `{ formTitle, data }` POST, `form:result`.
  - `tcs-conditions.js`: Show only if.
  - `tcs-buttons.js`, `tcs-layout.js`: Button Link / style; Dropdown Alignment.
  - `tcs-theme.js`, `tcs-calendar.js`: the header, labels in fields, counters, Send state; the
    calendar.
  - `tcs-dates.js`, `tcs-score.js`, `tcs-entries.js`: the component rules.
  - `themes/tcs/tcs.css`, `components/{date-input,score,saved-entries,contact-card}/`,
    `icons/trash.svg`.
- **Universal Editor (`scripts/form-editor-support.js`, site changes):**
  - `SITE_TEXT_COMPONENTS` (the Contact Card dialog).
  - Off-page rendering: an updated form or panel is rendered and annotated off the page,
    then swapped in at once (`renderOffPage`, `applyChanges`), so the content tree never sees
    a form without its fields.
  - `renderAgain`: a failed update renders the form again from its model.
  - `healForms`: once changes settle, fields that lost their annotations are annotated again.
  - The TCS decoration runs after every update.
  - `scripts/editor-support.js` leaves updates of a form (`data-aue-model="form"`) to it,
    loads it (`attachEventListners(main)`), and after a section or main renders again calls
    `instrumentFormsIn`.
- **Registration:** `models/_component-definition.json` (TCS Content glob one level deep,
  group Custom Form Components), `_component-models.json` / `_component-filters.json` globs
  `../blocks/*/*/_*.json`, `form` in the `section` and `columns-container` filters,
  `component-governance.json` (group, container `form`). `model-validator.js` compares
  `fd:viewType` in its duplicate check.
- **Lint config:** the cell limits of the 14 forms components in `.eslintrc.js`;
  `xwalk/no-orphan-collapsible-fields` is off. Adobe's forms models need `hideTitle` and
  similar names, and the rule has no per-model option.
- **AEM author:** needs the AEM Forms add-on (`fd/franklin/components/form/v1/form`,
  `core/fd/components/form/*`). Not checked on the author in this work.

```text
blocks/tcs-content/form/
├── README.md, _form.json
├── form.js, form.css, mappings.js, submit.js, transform.js, util.js, constant.js, functions.js  (vendored)
├── components/  (site: date-input, score, saved-entries, contact-card)
├── models/, rules/, rules-doc/  (vendored)
├── themes/  (vendored + tcs/)
└── tcs-buttons.js, tcs-calendar.js, tcs-conditions.js, tcs-dates.js, tcs-entries.js,
    tcs-layout.js, tcs-score.js, tcs-submit.js, tcs-theme.js, tcs-utils.js  (site)
```

Unit tests: `test/blocks/tcs-content/form/*.test.mjs` (the repository's test layout, not the
prompt's `test/form`). Run them with `node --test test/`.

## Extending the Block

- New field components: the boilerplate's scaffolder in its own repository
  (`npm run create:custom-component`), copied to `components/`, then registered in
  `mappings.js`, `_form.json`, `models/_component-definition.json` and
  `component-governance.json`.
- Custom rule functions: `functions.js`, or a form's Custom Functions Path.

## For Site Administrators

- The AEM Forms add-on must stay enabled on the author.
- Placeholders: the site additions read `/<locale>/placeholders.json` (columns Key and Text)
  and fall back to English. Keys: `back`, `charactersLeft`, `chooseDate`, `clearDate`,
  `contactDetails`, `dateAfterStart`, `dateNotPast`, `dateUnavailable`, `deleteEntry`,
  `entryDeleted`, `entrySaved`, `fieldCgpa`, `fieldPercentage`, `formUnit`, `nextMonth`,
  `opensInNewTab`, `previousMonth`, `repeaterMinimum`, `saveDetails`, `savedEntries`,
  `startDate`, `submitError`, `today`, `yes`. The forms runtime's own messages (required
  field, invalid value) stay English.

## For Architects

Decision AD-02 (Proposed) in `.claude/skills/tcs-eds-knowledge/references/repository-boundaries.md`:

- AEM Forms is the form solution.
- The vendored runtime is an exception to "no new runtime dependencies": it loads only on
  pages with a form, and the rules engine runs in a worker.
- Submissions go from the browser to the authored Submit URL. There are no secrets and no AEM
  host in code.

## For QA and Support Teams

| ID | Scenario | Steps | Expected | Result (local preview, 31 Dec 2026) |
| -- | -------- | ----- | -------- | ----------------------------------- |
| FORM-QA-01 | Required fields | Submit an empty form | Errors under the required fields, the first one focused, nothing sent | Pass (request: 8 errors, focus on First name, 0 POSTs) |
| FORM-QA-02 | Submit URL | Fill in, submit | One POST of `{ formTitle, data }`, the thank-you message focused, `form:result { ok: true }` | Pass |
| FORM-QA-03 | Failure | Endpoint answers 500 | The error message, values kept, `form:result { ok: false, reason: 'http-500' }` | Pass |
| FORM-QA-04 | TCS theme | 375 / 768 / 1440px (and 599, 600, 1199, 1200) | Underlined 88px fields, rows 24 / 24 / 12px, pills, 846px content | Pass; compared by eye with the Figma frame |
| FORM-QA-05 | Universal Editor | Add, edit, move fields | Fields stay annotated in the content tree with their models | Simulated only (edit, update, failed update, preview; after the removal: annotations checked, 1 Jan 2027); NOT RUN on the AEM author |
| FORM-QA-06 | Show only if | Choose / unchoose the value | The field shows / hides; hidden values not sent | Pass |
| FORM-QA-07 | Date Input (Date type), Score | General date 1999, past start, end on the start day, CGPA 11; typed by keyboard | General date accepted; the messages; the calendar limits | Pass (1 Jan 2027) |
| FORM-QA-08 | Saved Entries minimum | Submit with no entry, then save one | "Save at least 1 entries." and nothing sent; then the entry sent as a list | Pass |

## Troubleshooting

| Symptom | Cause | Check | Fix |
| ------- | ----- | ----- | --- |
| Adaptive Form missing in Add | The AEM Forms add-on is off, or the container's filter lacks `form` | The author's components; `component-filters.json` | Enable the add-on; `npm run build:json` |
| Nothing sent on submit | No Submit URL (and no AEM submit action), or a Submit URL that isn't https or a site path | The form's properties | Set a valid Submit URL |
| The default look instead of the TCS design | Theme other than TCS | The form's Theme | Set Theme TCS |
| A 404 for `placeholders.json` in the console | The locale has no placeholders sheet | The network panel | Harmless: the English fallbacks apply. Add the sheet to translate |
| Fields missing below Adaptive Form in the content tree | An update lost the annotations | The browser console | `healForms` repairs them once changes settle; refresh the editor if it persists |

## Performance Considerations

The forms code loads only on pages with a form, with the section that holds it. The rules
engine runs in a worker. After the component removal the request draft loads 36 forms files,
537 KB uncompressed including the rules engine runtime (before: 38 files, 581 KB).

Lighthouse 13.9.1 on the three drafts in the local preview (1 January 2027), mobile and
desktop: Performance 100, Accessibility 100, Best Practices 96, SEO 100 (mobile LCP 1.2 s,
TBT 0–70 ms, CLS 0). Best Practices loses 4 for the `placeholders.json` 404 (no placeholders
sheet yet). SEO was measured without `is-crawlable`: the preview's robots.txt blocks all
crawlers; the live site's robots.txt decides. PageSpeed Insights on a published page: Not
recorded.

AI crawlability: the fields are rendered in the browser from the form JSON, so crawlers that
don't run JavaScript see only the page's default content and metadata. Give every form page a
title and description (page metadata) and an introduction as default content above the form.

## Security and Privacy

- The Submit URL must be a site path or an https endpoint; anything else is ignored.
- Link fields accept https, http, mailto, tel and site paths only (`isSafeUrl`). URLs with
  control characters or backslashes are refused, and site paths must stay on the site.
- Authored and placeholder text is inserted as text (`textContent`), never as HTML. The
  thank-you message keeps simple text tags only (`safeFragment`): no attributes except a safe
  link's `href`; scripts, styles, images and embeds removed.
- An ignored Submit URL is reported in the console as `[form] Submit URL ignored`, without its
  value.
- The data goes from the visitor's browser to the Submit URL.
- No field values in events, the console or a data layer.
- No secrets, AEM hosts or environment ids in code.

## Known Limitations

- Saved Entries are sent only with a Submit URL. The AEM submit action sends the panel's
  fields. Their cards show the values as typed (a dropdown shows its option's label).
- The forms runtime's messages are English.
- Universal Editor support is checked only by simulation in the local preview.
- Autocomplete: the core components save and export `autocomplete` for Text Input (checked in
  `adobe/aem-core-forms-components`). For Email and Telephone it's NOT VERIFIED on the author;
  check the published form JSON once a form is authored.

## Related Documentation

- Design: [Figma TCS Design System V2, Form (9068-14622)](https://www.figma.com/design/SEMTwPjjpp6tDJihN9Majl/TCS-Design-System-V2?node-id=9068-14622).
- [AEM Forms for Edge Delivery Services in Universal Editor](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/edge-delivery/wysiwyg-authoring/authoring)
  and `adobe-rnd/aem-boilerplate-forms`.
- Knowledge base: `.claude/skills/tcs-eds-knowledge/references/component-catalog.md` (form),
  `component-governance.md`, `universal-editor.md`.

## Change History

| Version | Change | Source | Date |
| ------- | ------ | ------ | ---- |
| Branch `feature/forms` | 40px between the Contact Cards and the first button after them (e.g. Back to website), at every width; fix: Send's Figma spacing above it (51px mobile, 58px tablet, 40px desktop) now applies (the grid's field reset overrode it, leaving 24px / 12px); internship draft: a Back to website button after the cards | User request ("the gap between the two fields should be 40px") | 1 January 2027 |
| Branch `feature/forms` | Fix: in Universal Editor's preview the form didn't send to its Submit URL (it fell back to the AEM submit action) and Save Details stayed disabled, because the editor check read the page's `adobe-ue-edit` class, which can still be there when the form is rendered for preview. `inEditor` now follows the editor's mode, and the Submit URL checks it on each click | User report ("submit button is not working ... not sending the data") | 1 January 2027 |
| Branch `feature/forms` | The TCS form band and its glows span the page width (also in a Fixed Width section); the thank-you message shown under the Submit button instead of AEM's thank-you page (AEM submit action, rule handler and Submit URL), the form cleared; errors under the Submit button too; dropdown list hover grey (was light blue); no box around a focused or invalid field (the line turns blue and 2px on focus); Reset no longer rebuilds the form (the rebuilt form lost the site decoration and the rules engine): the form model is reset instead, Saved Entries and counters cleared | User request (images: gradient, thank-you page, dropdown hover, field boxes) | 1 January 2027 |
| Branch `feature/forms` | Review fixes. Security: `isSafeUrl` refuses control characters and backslashes (`/\t/host` left the site); calendar, Back and counter text set as text; thank-you message sanitised (`safeFragment`). Robustness: the Submit URL set up first and every site step guarded; placeholders read before the fields render; Saved Entries keeps its list and Save button after an editor update inside it; the editor's body listeners added once; site checks kept per field (fields in panels now checked on submit; none left over after editor updates); no model polling for sheet forms; the form's own title no longer counts as the page's h1 after a re-render. Cleanup: shared `formModelOf` and `localeRootOf`, `spanOf` removed, `unitKey` used by Saved Entries, JSDoc; tests for the new cases | User request ("go through the adaptive forms ... accessibility, lighthouse score, utils, decorator") | 1 January 2027 |
| Branch `feature/forms` | Contact Card alignment Right: the card moves to the right edge with its lines left aligned under the name (was right aligned text) | User request (the card's right alignment, image 2) | 1 January 2027 |
| Branch `feature/forms` | Contact Card: every email and phone on its own line; the name in brand blue (the theme's Text styles no longer override it); no grey fill; new Card alignment (Left, Right) | User request ("update the contact card") | 1 January 2027 |
| Branch `feature/forms` | Date Input and Date Range (Start / End) merged: Date Input has a Date type (General date, Start date, End date); the Date Range component removed from the Add menu (its fields keep working); a start or end date typed by keyboard no longer cleared while the year is typed; calendar Shift + Page Up / Page Down by year | User request ("merge those two fields into single") | 1 January 2027 |
| Branch `feature/forms` | 14 components removed from the block (Checkbox Group, File Attachment, Form Fragment, Form Image, Panel, Radio Group, CAPTCHA, Accordion, Modal, Password, Rating, Terms and Conditions, Wizard, Range) with their models, decorators, styles, runtime code and editor support; filter `form` now 15 components; draft meta descriptions; Lighthouse recorded | User request ("remove some fields or child blocks completely") | 1 January 2027 |
| Branch `feature/forms` | Accessibility review fixes: errors linked to their fields with `aria-invalid` (`util.js`); the Autocomplete setting on Text Input, Email and Telephone, read as `autocomplete` (`form.js`); Saved Entries fields announced as required; calendar buttons named after their field; autocomplete in the partnerships and internship drafts | User request ("check the accessibility of the forms") | 1 January 2027 |
| Branch `feature/forms` | AEM Forms block added under `blocks/tcs-content/form` from `adobe-rnd/aem-boilerplate-forms` `172a99f`, with the TCS theme (Figma 9068-14622), the form properties (title, description, Back button, Submit URL), Show only if, Button Link / style, Dropdown Alignment, the site components Date Range, Score, Saved Entries and Contact Card, and Universal Editor support; offered in Sections and Columns Containers. Decision AD-02 (Proposed) | User request (prompt "build the Adaptive Forms block from scratch") | 31 December 2026 |
