# Thiết kế giao diện

Skill `evon:ui-ux` đọc file này ở gốc repository (`./DESIGN.md`) trước khi dựng. Sửa tay được; file trái với code thì code thắng.

## Sản phẩm
- Sản phẩm: LMS của Group 9, học liệu và bài kiểm tra online của một trường đại học (BP1–BP7)
- Người dùng: sinh viên, giảng viên, Admin; màn thi chỉ cho sinh viên
- Việc chính của màn thi: xem luật rồi bắt đầu hoặc làm tiếp; trả lời trong giờ, luôn biết còn bao lâu và đã lưu chưa; nộp và nhận xác nhận
- Nền tảng: laptop, Chrome, Edge, Firefox (NFR8); 375px không được vỡ
- Điểm khác biệt: "Saved" chỉ hiện khi server xác nhận, đồng hồ theo giờ server, mất mạng không mất bài

## Giao diện & Bảng màu thống nhất
Một giá trị duy nhất cho mỗi vai màu, giữ nguyên nền tảng Sprint 1 (`frontend/src/index.css`, `frontend/src/app/AppLayout.tsx`) và chuẩn hoá nhóm badge đạt tương phản WCAG AA (>= 4.5:1):

- **Font:** `Inter`, không có nền tối, mọi nhãn >= 12px
- **Nền chấm bi:** `#F8F7F5`, chấm `#dfdbd7` (`1.25px`), lưới `18px × 18px` (`--canvas-bg`, `.bg-canvas-dots` trong `frontend/src/index.css`)
- **Màu chính & sidebar (giữ nguyên Sprint 1):**
  - Primary / Sidebar: `#79152E` (`--maroon`)
  - Primary hover: `#621024` (`--maroon-dark`)
  - Sidebar active: `#912240` (`--maroon-active`)
  - Primary soft: `#FAEDEF` (`--maroon-soft`), softest `#FDF6F7`, border `#F4D9DF` (`--maroon-border`)
- **Chữ & viền (giữ nguyên Sprint 1):**
  - Chữ chính: `#1F2937` (`--ink`), chữ phụ `#4B5563`, chữ mờ `#6B7280` (`--muted`)
  - Viền card: `#EBE8E3` (`--card-border`), viền điều khiển/ô nhập `#D4CFCB`
  - Focus ring: `#79152E` (`2px solid`, `outline-offset: 2px`, tương phản > 8:1 trên nền trắng)
- **Badge & trạng thái (Task 2.9 cập nhật các token này vào `frontend/src/index.css`):**
  - Active / Open / Saved: chữ `#1F6B3B` trên nền `#E3F3E8` (thay `#009D57` cũ chưa đủ 4.5:1)
  - Warning / Closing soon / Not answered / Not saved: chữ `#8A4B0B` trên nền `#FCEBD3` (nền nhẹ `#FFF8EA`, viền `#D9A441`)
  - Upcoming / Info: chữ `#1F4B7A` trên nền `#E3ECF7`
  - Closed: chữ `#4B5563` trên nền `#F1F3F6` (thay `#6B7280` cũ)
  - Error / Cancelled: chữ `#BE123C` trên nền `#FFE4E8`

## Nguyên tố dùng chung (D1)
- **Nút:** `min-h-11` (44px, nút chính trên header/modal 48px), bo `10px`; primary nền `#79152E` chữ trắng (một nút chính mỗi khu); outline nền trắng chữ `#79152E` viền `#D4A4B1` (hoặc `#79152E` cho nút phụ trong hộp thoại); mọi điều khiển bấm được đạt tối thiểu 44px chiều cao (kể cả `Clear selection`)
- **Ô nhập:** cao `48px` (`h-12`), bo `12px`, viền `1.5px` `#D4CFCB`, focus viền `#79152E`
- **Card:** bo `16px`, viền `1px` `#EBE8E3` (`1.5px` `#E7C27A` cho câu chưa trả lời / chưa lưu), `p-5 sm:px-7 sm:py-6`, không bóng
- **Hộp thoại:** `max-w-[540px]` (hộp luật) / `max-w-[520px]` (hộp nộp bài), bo `20px`, `max-height: calc(100dvh - 32px)`, thân cuộn độc lập, chân nút cố định ở đáy; nút huỷ dùng outline `#79152E` bên trái nhận tiêu điểm đầu tiên; có focus trap, trả tiêu điểm khi đóng, Esc và bấm nền mờ đều đóng (trừ lúc đang `Submitting…`)
- **Rỗng:** một dòng chữ mờ trong card trắng bo `16px`, không nút
- **Lựa chọn đáp án:** card chọn `min-h-14`, bo `12px`, dùng native radio/checkbox với `accent-color: #79152E`; trạng thái đang chọn viền `#79152E`, nền `#FDF6F7`, vòng `#F4D9DF`; câu chọn một đáp án và đúng/sai có nút `Clear selection` (FR-017)

## Màn đã dựng
- Danh sách bài kiểm tra `/my-assessments`: phương án B, nhóm In Progress, Open Now (sắp xếp theo giờ đóng gần nhất), Upcoming, Closed — tái sử dụng `AppLayout.tsx` (prototype, task 2.4)
- Làm bài `/attempts/:attemptId`: phương án A, một trang, bảng số câu dính bên phải (kèm `Go to first unanswered`), không sidebar, hiển thị điểm từng câu (`maxMark`) và tổng điểm (prototype, task 2.4)
- Đã nộp (cùng route, lượt đã kết thúc): phương án A, biên nhận giữa màn, nút `Back to assessments` (prototype, task 2.4)
- Bản mẫu và kịch bản thử: `docs/design/prototype/`

## Luồng
Làm bài: Danh sách → Start → Hộp luật → Start attempt → Làm bài → Submit → Hộp nộp bài (có tối đa 10 chip `Jump to unanswered` + `and N more`) → Submit attempt → Đã nộp. 3 màn, 2 hộp thoại, 0 ô nhập trước khi thi.
Bảng 14 dòng (nút nào dẫn tới đâu, nhánh Lỗi, Quay lại, Lần sau): `docs/design/prototype/README.md`, mục "Sơ đồ luồng màn".

## Sprint 1 conventions that the screens of 005 to 008 follow

- Shell (`app/AppLayout.tsx`): maroon sidebar with the building drawing at its foot, header with the breadcrumb, "View as" and the user; dotted canvas `#F8F7F5`; font Inter.
- Page head: a pink card (`bg-[#FAEDEF] border-[#F4D9DF] rounded-2xl p-6`) with a maroon eyebrow or breadcrumb, the title (`text-2xl sm:text-3xl font-extrabold`), one line of description, and the actions on the right: one primary (maroon, `rounded-xl`, icon and label), others outlined in maroon.
- Lists: a white card (`rounded-2xl border-[#EBE8E3]`) holding a table: 11 px upper-case grey column heads, rows in `text-xs`, row actions on the right, the empty state as one muted line inside the card, a footer "Showing n of total …". The table scrolls inside the card, never the page. When the API has more rows than one page (100), the footer reads "Showing 101–150 of 150 …" and gets "Previous" and "Next" (the pager of the UI prototype; `features/assessments/ListPager.tsx`). A new search, filter or page keeps the rows on screen until the answer arrives; search is not debounced, as in Sprint 1.
- Filters above the list: search field with an icon, `select` with a "▾", check box in a white pill, counter on the right.
- Dialogs: `shared/ui/Dialog` (maroon title bar), `FormField`, `ErrorBanner`, `DialogActions` (Cancel, then the primary action on the right). A refusal of the API (409) is shown inside the dialog or form that caused it; the dialog stays open.
- Field messages: 11 px `#BA5974` under the field, red border through `aria-invalid`; checked when the user saves, not while typing.
- Status badges: the `.badge-*` classes of `src/index.css`, with a dot.
- Form controls are native (`select`, radio, check box with `accent-color` maroon). The client has no component library (no shadcn/ui, no Radix).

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

## Feature 006 Assessment setup (plan D10), built on 27 and 28 Nov 2026

Built from plan D10 without a wireframe round, like feature 005; the screen-design task T073 stays with the UI/UX designer, who may revise these choices. Same look as above; checked at 1280 px and in a 605 px window (375 px content column) with `npm run dev:mock`, which answers the endpoints of this feature from `shared/api/mock-assessments.ts`.

| Screen | Route | Decisions |
|---|---|---|
| Assessments (class tab) | `/classes/:classId/assessments` | Third tab after Roster and Materials, for the responsible and the supporting lecturer only. One muted line (drafts are for the lecturers; students see an assessment once it is published) and "New assessment" (primary, hidden in a closed class). Table: Assessment, Kind, Purpose, State, Opens, Closes (date with the time under it, so the eight columns fit at 1280 px), Questions, Total marks, "Open". |
| New assessment (dialog) | – | 640 px dialog with the settings form; "Create draft" opens the new draft in the editor. |
| Settings form | – | Title; Kind as two choice cards (Practice, Assessed, one explaining line each); Purpose and Duration side by side; Opens and Closes (`datetime-local`, "Your time zone"); Attempts and Score rule, the dependent one fixed and disabled (Assessed: 1 attempt; Practice: Highest); Instructions; "Save settings". Messages under the fields when saving. |
| Assessment editor | `/assessments/:assessmentId/edit` | Head card: breadcrumb "My classes / <class> · Assessments", title, state badge, "kind · purpose · n questions, m marks", the actions on the right. Outside the draft state an amber note with a lock under the head says why nothing changes (published by whom and when; waiting for the lead lecturer; approved by whom; cancelled). From 1024 px two columns: Questions and Settings on the left, a 300 px column with "Before publishing" (draft and approved), "Exam window" and "Approval history" (midterm and final only). Below 1024 px the column goes under the main cards. |
| Questions (in the editor) | – | Numbered list in the lecturer's order: topic, two lines of the prompt, "type · Version n"; in a draft a marks field (saved on Enter or leaving the field) and the icon buttons Move up, Move down, Remove; otherwise "n marks". In a narrow column the marks and the buttons go under the question. Footer: the totals "n questions, m marks" and the line on the shuffled order for students. Empty: "No question yet. Add approved questions from your question banks." in a draft, "This assessment has no question." otherwise. |
| Actions of the editor | – | Primary: "Submit for approval" on a draft exam, else "Publish". "Publish" stays visible but disabled, with the reason in its title, until "Before publishing" is complete. Outlined: "Withdraw from approval", "Return to draft", and "Publish" beside "Submit for approval". "Cancel assessment" is a white button with the Error colour. Publish, withdraw and cancel ask first; cancel needs a reason and says what happens to attempts. |
| Before publishing | – | The five lines of `publishReadiness` with "Done" (`#1F6B3B`, check) or "Missing" (`#BE123C`, cross), and "Only the responsible lecturer publishes. The server checks the list again." |
| Add questions (dialog) | – | 760 px. Bank select (my banks of the class's course) and search side by side; rows with topic, prompt, type and version, a marks field and "Add"; a question already in the assessment shows "Added". A success line "Added: …" stays at the top. |
| Exam approvals | `/exam-approvals` | Sidebar entry for every lecturer (the API answers an empty list to one who leads no subject group). Head card with the eyebrow "Assessment preparation"; filter select Waiting for approval, Approved, Rejected, All. Table: Exam (purpose under it), Class, Course, Submitted by, Submitted at, State, "Open". |
| Exam review | `/exam-approvals/:assessmentId` | Breadcrumb "Exam approvals"; head with state, purpose, totals, class and course. Left: settings read-only, "Questions and answer keys" (one block per question: marks, type and version, prompt, the answer key as on the question page of 005, feedback). Right: "Your decision" (reason field, "Reject" outlined, "Approve" primary) only while the exam waits, then "Exam window" and "Approval history". A withdrawn exam shows the amber note "The lecturer withdrew this exam from approval." and no decision card. |
| Exam windows (Admin) | `/admin/exam-windows` | Head card with the eyebrow "Administration · Assessment preparation"; class select. Table: Exam, Purpose, State, Opens, Closes, Window ("Not recorded" in amber), Recorded by; row action "Record window" (primary) or "Change window" (outlined). No question text anywhere. |
| Record window (dialog) | – | The exam's times and the rule on top, Start and End, "Save window"; a refusal (window around the times, published exam) stays inside the dialog; a saved window shows a green line above the page. |

Navigation: the sidebar of the Lecturer view has My classes, Question banks, Exam approvals; the Admin block has Question banks and Exam windows. Header breadcrumbs: "My classes / Class / Assessments" (class tab and editor), "Home / Exam approvals" (list and review), "Administration / Exam windows".

PR #31 correction (30 Nov 2026): Publish and Submit for approval stay disabled while question changes are unsaved, saving, or refreshing their confirmed totals. A failed mark save keeps its field error and blocks both actions until saved successfully or reverted to the confirmed value. The actions show "Question changes are not saved yet." while blocked.

Empty states (one muted line in the card): "This class has no assessment yet."; "No exam is waiting for your approval." (or "No request matches the filter."); "Choose a class to see its midterm and final exams."; "This class has no midterm or final exam."; "Not submitted for approval yet." (history); "Not recorded yet. An administrator records it before the exam can be published." (window); in the picker "You have no question bank of this course. Ask an administrator for access.", "This bank has no approved question yet.", "No approved question matches the search."

Errors: a 403 on the editor or the review page shows the Sprint 1 page "Not allowed" (`app/NotAllowedPage.tsx`), never the content. A list that cannot load shows `ErrorBanner` above the card and no table. A refusal (409, or 400 of a field) is shown where the action started: in the confirmation or dialog that sent it (publish, withdraw, cancel, picker, record window), in the settings form, in the decision card, under a marks field, under the question list (order and removal; a refused reorder also reloads the questions), or under the head actions (submit, return to draft).

Badges of this feature: assessment state = `.badge-draft` (Draft), `.badge-suspended` (Pending approval), Info token `#1F4B7A` on `#E3ECF7` (Approved), `.badge-active` (Published), Error token `#BE123C` on `#FFE4E8` (Cancelled); approval request = `.badge-suspended` (Pending), `.badge-closed` (Withdrawn), `.badge-active` (Approved), Error token (Rejected).

## Known gaps of the whole client (fix in one place, not per screen)

- The sidebar is a fixed 230 px column, so at 375 px every page has a 145 px content column and scrolls sideways. The screens of feature 005 were checked at 1280 px and with a 375 px content column (a 605 px window).
- Contrast below 4.5:1 still open in Sprint 1 and 2 screens (probe of 28 Nov 2026): grey-400 table column heads and "Showing …" footers (2.5:1; e.g. `RosterPage.tsx`, `features/assessments/ListPager.tsx`), the sidebar section labels (3.7:1), and the `#009D57` on `#DBF5E7` green notices (e.g. `AssessmentEditorPage.tsx`). Note: `.badge-*` variables in `frontend/src/index.css` were updated in Task 2.9 and now pass AA (5.2:1 to 6.8:1). All new Sprint 3 screens (009–012) use `#4B5563` (`text-gray-600`, 7.6:1 on white) for table heads and footers and `#1F6B3B` on `#E3F3E8` for success notices; Sprint 3 pagers must **not** reuse `features/assessments/ListPager.tsx`'s `text-gray-400` colour (write a local pager with `#4B5563` text per G30).
- The buttons of the lecturer and Admin screens (Sprint 1, 005, 006) are 32 to 36 px high, and the icon buttons of rows 32 px, below the 44 px that "Nguyên tố dùng chung" sets for every control; that size was decided for the exam screens of task 2.4.
- The global `input[type="search"]` padding of `src/index.css` beats `pl-9`, so the search icon covers the placeholder on Courses and My classes; feature 005 uses `!pl-9`.

---

## Sprint 3 UI Design (Task 3.4 — Features 009 to 012), designed on 8 Dec 2026

Interactive clickable prototype and screenshots for all four Sprint 3 features live in `docs/design/prototype/sprint3-prototype.html`, `docs/design/prototype/README-sprint3.md`, and `docs/design/prototype/screenshots-sprint3/`. All Sprint 3 screens reuse `AppLayout.tsx`, the Sprint 1 pink head card + white card layout, `shared/ui/Dialog`, `FormField`, `ErrorBanner`, `DialogActions` ("Cancel" left, primary action right), native controls (`accent-color: #79152E`), and the WCAG AA badge tokens (`>= 4.5:1`, `#4B5563` for table heads and footers). Sprint 3 screen design reflects all decisions of 5 Dec 2026 (G4, G11, G14, G15, G18, G25, G26, G30).

### Feature 009 Result publishing and export (plan D9, T065)

Five screens and two confirmation dialogs:

| Screen / Dialog | Route | Decisions & required states |
|---|---|---|
| Results (class tab) | `/classes/:classId/results` | Visible to `responsible` and `supporting` lecturers. Class-level `"Export to Excel"` link (`<a href="/api/classes/:classId/results/export">`, downloads `results-<class code>-<YYYYMMDD>.xlsx`) shown for the **responsible lecturer only** (no per-assessment export button). Table per assessment: title, kind, closes, submitted attempts, published and unpublished results, figures (students with score, average, highest, lowest "of max"), **release state** (`Not released`, `Responses released`, `Answers released`, `Responses and answers released`), `"Open"`. Empty state: `"No assessment with attempts yet."` (plan review of 9 Dec 2026) |
| Assessment results (`ClassResultsPage`) | `/classes/:classId/results/:assessmentId` | Header with figures (Counted students, Average, Highest, Lowest). Actions for the responsible lecturer (hidden in a closed class via `classDetail.readOnly`): `"Publish results"`, `"Release responses"`, `"Release answers"` (once released, each turns into a non-clickable released timestamp). In a closed class (G11) the page shows the badge `Closed` and the class notice `"This class is closed. It is read-only."`; the three 009 actions are hidden, while 010's `"Regrade a question"`, `"Exceptions"` and `"Cancel attempt"` stay (they do not use `readOnly`). After publishing with 0 unpublished results: `"There was nothing new to publish."` above the table. For a **cancelled assessment** (`status === 'cancelled'`, G4): the three 009 actions and 010's `"Regrade a question"`, `"Exceptions"`, `"Cancel attempt"` are **not shown**, and the notice `"This assessment was cancelled. Nothing more of it is published."` stands above the table while figures and attempts stay readable. Table of attempts: student code, name, attempt number, state label, marks `"7 / 10"` or `"Not graded"` or `"Cancelled"`, `"Counts"` mark, `"Replaced"` mark, `"Published"` with date or `"Not published"` (plus `"published: version n"` when the current version is newer), `"Open"` (and `"Cancel attempt"` from 010). |
| `PublishResultsDialog` & `ReleaseDialog` | – | Two dialogs (`shared/ui/Dialog`, `"Cancel"` left of primary action): `PublishResultsDialog` reads `"Students will see the marks of N results. This cannot be undone."`; `ReleaseDialog` uses the sentences of T048: for responses `"Students will see the questions and their own answers in their published results. This cannot be undone."`, for answers `"Students will see the correct answers, the marks per question and the explanations. This cannot be undone."` plus, for an `assessed` assessment, `"No new attempt can be started afterwards."`. |
| Attempt result (`AttemptResultPage`, lecturer) | `/classes/:classId/attempts/:attemptId/result` | Student, attempt, versions table (`Version n`, basis, reason, published date), and `ResultItemList` in lecturer mode (answer, key, mark, feedback for all 4 types including `multiple_choice` checkboxes). For `attemptStatus === 'cancelled'`, notice `"This attempt was cancelled. Its result does not count."` stands above the versions table. |
| My results (`MyResultsPage`, student) | `/my-results` | Student sidebar entry under `"Assessments"`; `handleRoleChange` leaves `/my-results` when switching away from Student. Table: `Class`, `Assessment`, `Attempt`, `Marks` (`"7 / 10"` or `"Cancelled"`), `"Counts"` mark, `Published on`, `"Open"`. Empty state: `"No published results yet."` |
| My result (`MyResultPage`, student) | `/my-results/:attemptId` | Total and maximum; `"Corrected"` notice with published history when `corrected`; and `ResultItemList` in student mode strictly following plan D6: (1) **Marks only**: numbered questions with their maximum only (`Question n · max m` — **no prompt, no response, no awarded mark per question**), with notices `"Your responses have not been released."` and `"The correct answers have not been released."`; (2) **Responses released**: prompt, options, and student's responses (**still no awarded mark, no right/wrong colour, no key**), with notice `"The correct answers have not been released."`; (3) **Answers released**: adds `awardedMark`, correct key, and explanation/feedback. For a **cancelled attempt** (D6 & D11): shows `"Cancelled"` (`totalMarks: null`), `"This attempt was cancelled."` (plan review of 9 Dec 2026), empty history (`history: []`), and no items (`items: []`). Hosts Feature 010's `"Review"` panel below. |

### Feature 010 Review requests, regrading and exceptions (plan D9, T066)

| Screen / Dialog | Route | Decisions & required states |
|---|---|---|
| Panel "Review" (`ReviewPanel` on `MyResultPage`) | `/my-results/:attemptId` | Five explicit states: (1) **Period open**: `"You can request a review until <date>."`, `"Request a review"` button shown, existing requests listed; (2) **Period ended**: `"The review period has ended."`, no request button; (3) **Attempt cancelled**: unavailable notice, no request button; (4) **Assessment cancelled** (G4): `"This assessment was cancelled. A review cannot be requested."`, no request button, existing requests still listed; (5) **Decided request**: shows `Accepted` (`.badge-active`) or `Rejected` (`.badge-withdrawn`), decision note, and times — `"Request a review"` **stays visible** while the review period is open and neither the attempt nor the assessment is cancelled. |
| `RequestReviewDialog` | – | Target select (`"The whole result"` or numbered questions `Question n` without per-question marks), Reason textarea (required, counter to `2,000`), `"Cancel"` left of `"Send request"`. 409 messages shown inside dialog. |
| Review requests (`ReviewRequestsTab`) | `/classes/:classId/review-requests` | Class tab visible to `responsible` and `supporting` lecturers. Filter by state (`Open` by default, `Accepted`, `Rejected`, `All`). Table: student, assessment, target, reason, requested at, state, `"Open attempt"` (links to `AttemptResultPage`), and `"Decide"` (responsible lecturer only). |
| `DecideReviewDialog` | – | Shows **each question** of the attempt with student answer, key, current mark, and a mark field prefilled with the current mark (data from `GET /api/attempts/:attemptId/result`), `"Accept"` / `"Reject"` choice, and required decision note. The mark fields (up to two decimals) are always shown. `"Accept"` is disabled until at least one mark differs. Out-of-range values show `"The mark must be between 0 and <maximum>."` under the field and keep `"Save decision"` disabled. Sends `baseVersionNo` and shows 409 `result_changed` inside dialog. |
| Regrade a question (`RegradePage`) | `/classes/:classId/results/:assessmentId/regrade` | Linked from `ClassResultsPage` as `"Regrade a question"` (responsible lecturer only; hidden for a cancelled assessment per G4, stays visible in a closed class per G11). Lists assessment questions with version in use; selecting one shows version in use beside candidate approved versions and their keys; required reason; **confirmation dialog** with exact text `"Every graded attempt gets a new result version. Published results change at once and the students concerned are notified."` (every graded attempt gets a new version even if its total does not change, and already-published results update immediately); outcome banner and recorded decisions table below. |
| Exceptions (`ExceptionsPage`) | `/classes/:classId/assessments/:assessmentId/exceptions` | Linked from `ClassResultsPage` as `"Exceptions"` for the responsible **and** the supporting lecturer (both may read the list, 010 D2; hidden for a cancelled assessment per G4, stays visible in a closed class per G11). Table: type, student, effect, reason, by, at; `"Record exception"` button (responsible lecturer only; the supporting lecturer only reads the list). |
| `RecordExceptionDialog` | – | Active class offers all three types: `Time extension` (student code, extra minutes 1–600), `Extra attempt` (student code, score rule `Highest` / `Latest`, optional from/until window, optional `"Replaces attempt"` select of the student's submitted attempts), `Cancellation` (chosen attempt + confirmation sentence `"The attempt still counts as used. A retake needs an extra attempt."`). Closed class offers **only `"Cancellation"`** (G11). Required reason; `"Cancel"` left of `"Record exception"`. |
| Student "Assessments" make-up row | `/my-assessments` | Row whose `makeupUntil` is set displays `"Make-up attempt until <date>"` and offers `"Start"` inside Open now. |

### Feature 011 Announcements, notifications and progress (plan D9, T066)

Five UI surfaces (header symbol + four pages/tabs) and one dialog:

| Screen / Component | Route / Location | Decisions & required states |
|---|---|---|
| Notification bell (`NotificationBell`) | Header right controls in `AppLayout.tsx`, before `"View as"` | Bell icon link to `/notifications`. No badge shown when unread count is `0` or response has no number; shows exact count for `1`–`99`; shows `"99+"` above `99`. Polls every 60 s (`refetchIntervalInBackground: false`, `refetchOnWindowFocus: true`). |
| Notifications (`NotificationsPage`) | `/notifications` | Sidebar entry `"Notifications"` in **both** Workspace and Administration blocks. Breadcrumb: `Home / Notifications` (Workspace) or `Administration / Notifications` (Admin). `"Unread only"` switch; rows ordered newest first showing sentence (`describe()`), class code, and `formatDateTime(createdAt)`; unread rows bold with maroon dot and `"Mark as read"` button; clicking a row marks read and navigates to `to` when non-null (e.g. `material_update` → `/classes/<classId>/materials`, assessment events & reminders → `/my-assessments`); local pager (`Previous` / `Next`, `#4B5563` footer text); empty state `"No notifications."`. |
| Announcements (`AnnouncementsTab`) + `PostAnnouncementDialog` | `/classes/:classId/announcements` | Class tab visible when `classDetail.myRole !== null`. Breadcrumb: `My classes / <code> / Announcements`. `"Post announcement"` shown for `responsible` and `supporting` lecturers only, hidden for students and hidden when `classDetail.readOnly` (closed class). Announcements list preserves line breaks (`whitespace-pre-wrap`), shows author and `formatDateTime(publishedAt)`, with pager. Empty state: `"No announcements yet."`. Dialog built with `Dialog`, `FormField`, `ErrorBanner`, `DialogActions`: title counter (`/ 200`), multi-line body counter (`/ 5,000`), `"Cancel"` left of `"Post"`, `"Post"` disabled while trimmed title or body is empty; 409 `class_closed` (`"The class is closed. It is read-only."`) or 400 shown inside dialog preserving typed text. |
| My progress (`MyProgressPage`) | `/my-progress` | Student-only sidebar entry under `"Assessments"` (`<RequireRole role="STUDENT">`); `handleRoleChange` leaves `/my-progress` when switching away from Student. Breadcrumb: `Home / My progress`. One white card per active enrolled class showing `"x of y submitted"`. Rows show title, five state labels chosen strictly from server `state` and `open` (never browser clock, G14): `Submitted` (`.badge-active`), `In progress` (`.badge-suspended`), `Missing` (`.badge-withdrawn`), `Open` (`upcoming && open`, `.badge-active`), `Upcoming` (`upcoming && !open`, Info `#1F4B7A` on `#E3ECF7`); `formatDateTime` opens/closes; published score `"7 / 10"` shown only when `publishedScore !== null`. Empty state: `"You are not enrolled in a class."`. |
| Participation (`ParticipationTab`) | `/classes/:classId/participation` | Class tab visible for `responsible` and `supporting` lecturers only. Breadcrumb: `My classes / <code> / Participation`. Table: Assessment, Closes, Submitted, In progress, Not submitted with `"of N students"`, and `"Not submitted"` action button (no marks shown). Selecting `"Not submitted"` opens a paginated list panel below the table showing student code, full name, and `"In progress"` (`.badge-suspended`) or `"Not started"` (`.badge-closed`). Empty states: `"No published assessment yet."` and `"Everyone has submitted."`. |

### Feature 012 Audit log and backup (plan D7, T042)

Two Admin screens and one dialog:

| Screen / Dialog | Route | Decisions & required states |
|---|---|---|
| Audit log (`AuditLogPage`) | `/admin/audit-log` | Admin sidebar entry `"Audit log"` after `"Exam windows"`; breadcrumb `Administration / Audit log`. Filter row: `From` date, `To` date, `Actor`, and `"Kind of change"` `<select>` offering `"All"` plus the seven areas of `AUDIT_AREAS` (G18: `Accounts and roles`, `Enrollment and teaching`, `Publication of materials`, `Question banks`, `Assessments`, `Results`, `Operations`). Table: `Time` (local), `Actor` (`"System"` when null), `Action`, `Kind` (`ENTITY_TYPE_LABELS`), `Reason`, and `"Details"` button. `From` and `To` start empty. Exact empty states: `"No entries yet."` (without filter) and `"No entries match."` (with any filter set, including a date). |
| `AuditEntryDialog` | – | Displays Time, Actor, Kind, Action, **Identifier** (`entityId`), **Network address** (`ipAddress`), Reason, and side-by-side **Old values** and **New values** formatted JSON blocks (`white-space: pre-wrap; overflow-wrap: anywhere`) wrapping long values cleanly inside the dialog. |
| Backups (`BackupPage`) | `/admin/backups` | Admin sidebar entry `"Backups"` after `"Audit log"`; breadcrumb `Administration / Backups`. Button `"Start backup"` (disabled while running, text `"Backup running…"`). Error banners above table with exact contract messages: 409 `"A backup is already running."` and 500 `"The backup failed. Earlier backups are unchanged."`. Table: `Name`, `Time` (local browser time zone), `Started by`, `Database size` (MB), `Files size` (MB), and `"Copy command"` button per row (no `"Restore"` button on rows per decision D22). `"Restore"` panel below table with exact procedure sentence: `"A restore replaces all current data. It is run on the server machine: ./scripts/restore.sh <backup name>."`. |
