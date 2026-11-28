# Design of the client

The skill `evon:ui-ux` reads this file before it builds or reviews a screen (constitution, "Development Workflow"; `docs/process/working-with-specs.md`, section 3). It records how the client looks and which screens were built with which decisions. It decides layout, style and the look of each state; what a screen contains (fields, labels, messages, who sees which control) comes from `spec.md`, `plan.md` and `contracts/api.md` of the feature. Where this file and the code disagree, the code wins and this file is corrected.

The exam screens of feature 007 have their own prototype and notes on the branch `docs/bp4-exam-prototype` (`frontend/DESIGN.md`, `docs/design/prototype/`); the look below is the same.

## Product

- LMS of Group 9: learning materials and online assessments of one university (BP1 to BP7).
- Users: students, lecturers, Admin.
- Platform: laptop with Chrome, Edge or Firefox (NFR8); a 375 px window must not break.

## Look (as built in Sprint 1, followed by every new screen)

- Shell (`app/AppLayout.tsx`): maroon sidebar with the building drawing at its foot, header with the breadcrumb, "View as" and the user; dotted canvas `#F8F7F5`; font Inter.
- Accent: maroon `#79152E` (`--maroon` in `src/index.css`), dark `#621024`, soft `#FAEDEF` with border `#F4D9DF`. The accent and the font are changed in `src/index.css` and `tailwind.config.js` only.
- Page head: a pink card (`bg-[#FAEDEF] border-[#F4D9DF] rounded-2xl p-6`) with a maroon eyebrow or breadcrumb, the title (`text-2xl sm:text-3xl font-extrabold`), one line of description, and the actions on the right: one primary (maroon, `rounded-xl`, icon and label), others outlined in maroon.
- Lists: a white card (`rounded-2xl border-[#EBE8E3]`) holding a table: 11 px upper-case grey column heads, rows in `text-xs`, row actions on the right, the empty state as one muted line inside the card, a footer "Showing n of total …". The table scrolls inside the card, never the page. When the API has more rows than one page (100), the footer reads "Showing 101–150 of 150 …" and gets "Previous" and "Next" (the pager of the UI prototype; `features/assessments/ListPager.tsx`). A new search, filter or page keeps the rows on screen until the answer arrives; search is not debounced, as in Sprint 1.
- Filters above the list: search field with an icon, `select` with a "▾", check box in a white pill, counter on the right.
- Dialogs: `shared/ui/Dialog` (maroon title bar), `FormField`, `ErrorBanner`, `DialogActions` (Cancel, then the primary action on the right). A refusal of the API (409) is shown inside the dialog or form that caused it; the dialog stays open.
- Field messages: 11 px `#BA5974` under the field, red border through `aria-invalid`; checked when the user saves, not while typing.
- Status badges: the `.badge-*` classes of `src/index.css`, with a dot.
- Form controls are native (`select`, radio, check box with `accent-color` maroon). The client has no component library (no shadcn/ui, no Radix).
- No dark mode.

## Feature 005 Question bank (plan D7), built on 28 Nov 2026

Built directly from plan D7 without a wireframe round ("dựng luôn", instruction of the Tech Lead for this sprint); the screen-design task T070 stays with the UI/UX designer, who may revise these choices. All screens use the look above.

| Screen | Route | Decisions |
|---|---|---|
| Question banks (Admin) | `/admin/question-banks` | As the Courses page: head card with "New bank"; course filter; table Name (with the description under it), Course, Created, row action "Access". |
| New bank (dialog) | – | Course (only courses that are not archived), name, description. |
| Access (dialog) | – | One dialog for the Admin and for a lecturer with manage. "Grant access" on top, framed: search field and lecturer select side by side, the three permissions as choice cards (label and one explaining line each), "Grant access" button. Below: "Current" and "Past" as two-line rows (name and permission badge; staff code and e-mail; granted by and time; revoked by and time). "Revoke" turns the dialog into a confirmation in place ("X will lose access to this bank at once."), so no dialog opens over a dialog. |
| Question banks (lecturer) | `/question-banks` | Head card with one line on the three permissions; table Bank, Course, My permission, "Open"; empty state "You have no question bank yet. Ask an administrator for access." |
| Questions of a bank | `/question-banks/:bankId` | Head card with the bank, its course and "Your permission" badge; "Access" (manage) and "New question" (author, manage). Filters: search, type, "Available for assessments". Table: topic with two lines of the prompt, type, "Version n" with its state badge, number of versions, "Open". |
| Question editor | `/question-banks/:bankId/questions/new`, `/questions/:questionId/edit` | One white card, at most 768 px wide: topic and type side by side (new question) or as fixed text with the note that the type never changes (new version); prompt; answer key; feedback; Cancel and Save. The head card says which version the save creates. A concurrent save (409) shows its message, the line "Reload shows the newest version and replaces the changes you made here." and "Reload". The form appears only once the permission on the bank is known. |
| Answer key fields | – | Option rows: "Correct" (radio for single choice, check box for multiple answers) on the left, the text, a remove button; "Add option" (disabled at 10, or 5 for multiple answers). True/false: two choice chips. Fill in the blank: answer rows, "Add answer", then "Match case" and "Ignore extra spaces". |
| Question | `/questions/:questionId` | Head card with the topic (or "Question"), type and number of versions, "Edit (saves a new version)". One card per version, newest first: "Version n" and state badge, "Approve" on the right; "Written by" and "Approved by" lines, the author hint in amber under them; the prompt; options in order, each correct one green with "Correct"; the note of multiple answers; accepted answers as chips with the two rules; feedback. |

Badges of this feature: permission = white pill with a maroon label (readable on the pink head card and in tables); version state = `.badge-draft` (Draft), `.badge-active` (Approved), `.badge-closed` (Retired).

## Known gaps of the whole client (fix in one place, not per screen)

- The sidebar is a fixed 230 px column, so at 375 px every page has a 145 px content column and scrolls sideways. The screens of feature 005 were checked at 1280 px and with a 375 px content column (a 605 px window).
- Contrast below 4.5:1 in the shared palette (probe of 28 Nov 2026): grey-400 column heads and "Showing …" footers (2.5:1), `.badge-active` (3.1:1), `.badge-draft` (4.2:1), the sidebar section labels (3.7:1).
- The global `input[type="search"]` padding of `src/index.css` beats `pl-9`, so the search icon covers the placeholder on Courses and My classes; feature 005 uses `!pl-9`.
