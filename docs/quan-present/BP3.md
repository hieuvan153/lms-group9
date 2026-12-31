# BP3 — Câu hỏi và đề (Assessment preparation / Questions & Assessments)

> Tài liệu để Quân hiểu trọn vẹn **BP3 – câu hỏi và đề**: nghiệp vụ, dữ liệu, từng màn hình, luồng chạy, code ở đâu và các phần **sửa giao diện**. Đọc kèm `docs/design/erd.md` (ERD 2 & ERD 3), `DESIGN.md` (Feature 005 & 006), `docs/design/ui-sketch.md`.

## 1. BP3 là gì

| Thuộc tính | Giá trị |
|---|---|
| Nhóm nghiệp vụ | **BP3 Assessment preparation** — mã chức năng `F3.1–F3.8` |
| Module backend | `assessments` (`backend/src/assessments`) — gồm cả ngân hàng câu hỏi |
| Thư mục frontend | `frontend/src/features/assessments` |
| Vai trò | **Lecturer** (soạn câu hỏi, tạo nháp đề, thêm câu, trình duyệt) · **Reviewer** = Lecturer có quyền `manage` và **không phải tác giả** (duyệt câu hỏi) · **Lead Lecturer** (duyệt đề midterm/final) · **Admin** (tạo ngân hàng, cấp quyền, ghi khung giờ thi) · **Responsible Lecturer** (công bố / hủy / thay thế đề) |
| User story | **US-3.1..3.7** (Sprint 2) + **US-3.8** (Sprint 3); đều *Must* |
| Mục tiêu | Mọi câu hỏi đưa vào đề đều qua **cơ chế 4 mắt (four-eyes)**, không thể sửa âm thầm sau khi duyệt; đề **đóng băng khi công bố**; phân cấp kiểm duyệt theo mức quan trọng của bài thi |

## 2. Luật nghiệp vụ chi phối

| Luật | Nội dung (tóm tắt) |
|---|---|
| **BR4** | **Công bố đề = đóng băng** bộ câu hỏi, thang điểm, cấu hình. Đề sai thì không sửa thẳng mà công bố **đề thay thế** (`replaces_assessment_id`), hệ thống hủy đề cũ cùng transaction |
| **BR12** | Admin **không** đọc nội dung câu hỏi/đáp án; chỉ ghi khung giờ thi (màn `Exam windows` chỉ có thời gian) |
| **BR16** | Lớp `closed` là **chỉ đọc**: không tạo/công bố đề mới; đề đã công bố vẫn xem được |
| **BR17** | **Four-eyes**: người duyệt câu hỏi phải khác tác giả (`reviewer_id !== created_by`); chặn xung đột lợi ích (người có quyền trên ngân hàng của học phần không được làm bài) |
| **BR21** | **Đề midterm/final bắt buộc**: (1) Lead Lecturer duyệt đề, (2) Admin ghi khung giờ thi bao trọn `open_at`/`close_at`. Quiz tuần/luyện tập **không cần** duyệt |

## 3. Mô hình dữ liệu (ERD 2 "Học liệu & ngân hàng câu hỏi" + ERD 3 "Đề kiểm tra")

| Thực thể | Vai trò | Ghi chú |
|---|---|---|
| **QuestionBank** | Ngân hàng câu hỏi gắn với học phần | Admin tạo; cấp quyền qua `QuestionBankGrant` |
| **QuestionBankGrant** | Cấp quyền theo **3 mức**: `use < author < manage` | Quyền theo ngân hàng, không phải role toàn cục |
| **Question** | Câu hỏi | Có `archived` (không xóa cứng) |
| **QuestionVersion** | **Thực thể yếu**, khóa riêng phần `version_no` | Mỗi lần Save = **một phiên bản mới** (không ghi đè); dạng câu cố định từ v1 |
| **QuestionOption** | Phương án của câu (single/multiple/true-false) | |
| **AcceptedAnswer** | Đáp án chấp nhận cho câu điền khuyết | Kèm cờ phân biệt hoa/thường & khoảng trắng |
| **Assessment** | Đề kiểm tra gắn với lớp | Có `kind` (practice/assessed), `purpose` (weekly/…/midterm/final) |
| **AssessmentApproval** | Yêu cầu duyệt đề (midterm/final) | Trạng thái pending/withdrawn/approved/rejected |
| **AssessmentItem** | Câu hỏi nằm trong đề | Trỏ tới **`question_version_id`** (không phải question_id) + `marks` |

Enum (từ `frontend/src/features/assessments/api.ts`):

- `QuestionType`: `single_choice` · `multiple_choice` · `true_false` · `fill_in_blank`
- `QuestionVersionStatus`: `draft` · `approved` · `retired` (một chiều, không quay ngược)
- `AssessmentStatus`: `draft` · `pending_approval` · `approved` · `published` · `cancelled`
- `AssessmentKind`: `practice` · `assessed` · `AssessmentPurpose`: `weekly` · `midterm` · `final` · …

## 4. Màn hình của BP3

| Màn hình | Route | Vai trò thấy | File frontend |
|---|---|---|---|
| Ngân hàng (Admin) | `/admin/question-banks` | Admin | `QuestionBanksAdminPage.tsx` |
| Ngân hàng của tôi (GV) | `/question-banks` | Lecturer | `MyQuestionBanksPage.tsx` |
| Câu hỏi của 1 ngân hàng | `/question-banks/:bankId` | Lecturer (quyền trên bank) | `QuestionBankPage.tsx` |
| Soạn câu hỏi mới / Sửa (tạo version) | `/question-banks/:bankId/questions/new`, `/questions/:questionId/edit` | Lecturer (`author`/`manage`) | `QuestionEditorPage.tsx` |
| Xem & **duyệt** câu hỏi | `/questions/:questionId` | Lecturer (`manage`, khác tác giả) | `QuestionPage.tsx` |
| Tab **Assessments** của lớp | `/classes/:classId/assessments` | Responsible + Supporting | `ClassAssessmentsPage.tsx` |
| Soạn đề | `/assessments/:assessmentId/edit` | Lecturer của lớp | `AssessmentEditorPage.tsx` |
| Duyệt đề (danh sách) | `/exam-approvals` | Lead Lecturer | `ExamApprovalsPage.tsx` |
| Duyệt đề (chi tiết) | `/exam-approvals/:assessmentId` | Lead Lecturer | `ExamReviewPage.tsx` |
| Khung giờ thi (Admin) | `/admin/exam-windows` | Admin | `ExamWindowsPage.tsx` |
| Hộp thoại | — | — | `CreateBankDialog`, `BankGrantsDialog`, `QuestionPickerDialog`, `CancelAssessmentDialog`, `ConfirmActionDialog`, `RecordWindowDialog` |

Các thành phần dùng chung trong feature: `AnswerKeyFields.tsx` (nhập đáp án theo dạng câu), `AssessmentSettingsForm.tsx` / `AssessmentSettingsView.tsx`, `AssessmentItemsTable.tsx`, `AssessmentActions.tsx`, `ApprovalHistoryPanel.tsx`, `ExamWindowPanel.tsx`, `badges.tsx`, và logic thuần `answer-key.ts`, `item-order.ts`, `readiness.ts`, `marks.ts`, `settings-form.ts`, `date-time.ts`.

## 5. Luồng end-to-end

### 5a. Ngân hàng câu hỏi — soạn & duyệt (UC-26..30, UC-44, UC-45 — BR17)

1. **Admin tạo ngân hàng + cấp quyền**: `CreateBankDialog`/`BankGrantsDialog` → `POST /api/question-banks`, `POST /api/question-banks/:id/grants`. Quyền 3 mức `use < author < manage`.
2. **Soạn câu hỏi**: `QuestionEditorPage` → `POST /api/question-banks/:bankId/questions` → `QuestionsService.create` ([questions.service.ts](file:///Users/nguyenthithuy/Desktop/SE_PROJECT/lms-group9/backend/src/assessments/questions.service.ts#L132)) kiểm `BankPolicy.require(..., 'author')` → `validateAnswerKey` ([answer-key.ts](file:///Users/nguyenthithuy/Desktop/SE_PROJECT/lms-group9/backend/src/assessments/answer-key.ts)) → tạo `question` + `version_no = 1` trong 1 transaction.
3. **Sửa câu hỏi = tạo version mới**: `QuestionsService.addVersion` ([questions.service.ts:152](file:///Users/nguyenthithuy/Desktop/SE_PROJECT/lms-group9/backend/src/assessments/questions.service.ts#L152)) kiểm `requireUnarchived`, lấy `_max.version_no + 1`, tạo bản `draft`. Hai người lưu cùng lúc → DB chặn bằng `409 uq_question_versions_no`.
4. **Duyệt câu hỏi (4 mắt)**: `QuestionPage` (UI ẩn nút Approve nếu bạn là tác giả, hiện câu *"Written by you: another lecturer with the manage permission must approve it"*) → `QuestionsService.approve` ([questions.service.ts:182](file:///Users/nguyenthithuy/Desktop/SE_PROJECT/lms-group9/backend/src/assessments/questions.service.ts#L182)). 3 điều kiện: có quyền `manage` · version đang `draft` · **`reviewer_id !== created_by`**. Vi phạm → `409 ck_question_versions_reviewer_not_author`. Sau khi `approved`, nội dung & đáp án bị **khóa cứng** (`question_versions_immutable`).
5. **Vòng đời**: `draft → approved → retired` (một chiều). Chỉ bản `approved` **mới được chọn vào đề**; hết dùng thì `retire` version hoặc `archive` câu hỏi — đề cũ/kết quả cũ giữ nguyên.

### 5b. Đề kiểm tra — soạn, duyệt & công bố (UC-31..36, UC-43 — BR4, BR16, BR21)

1. **Tạo nháp & thêm câu**: `AssessmentEditorPage` → `AssessmentsService.createDraft` ([assessments.service.ts:151](file:///Users/nguyenthithuy/Desktop/SE_PROJECT/lms-group9/backend/src/assessments/assessments.service.ts#L151)) kiểm `ClassPolicy.classRoleOf`; `addItem` ([assessments.service.ts:259](file:///Users/nguyenthithuy/Desktop/SE_PROJECT/lms-group9/backend/src/assessments/assessments.service.ts#L259)) kiểm `BankPolicy` (`use`) + từ chối câu `archived`. DB chặn câu chưa duyệt & câu trùng trong cùng đề (`uq_assessment_items_question`).
2. **Rẽ nhánh theo mục đích đề (BR21)**:
   - **Quiz tuần/luyện tập**: không cần duyệt → `draft → published`.
   - **Midterm/final**: bắt buộc qua 2 cửa:
     1. **Trình duyệt** (`submitForApproval`, [assessment-approvals.service.ts:54](file:///Users/nguyenthithuy/Desktop/SE_PROJECT/lms-group9/backend/src/assessments/assessment-approvals.service.ts#L54)) → Lead Lecturer đọc toàn bộ đề kèm đáp án (ngoại lệ hợp lệ của BR21) → `decide` ([assessment-approvals.service.ts:139](file:///Users/nguyenthithuy/Desktop/SE_PROJECT/lms-group9/backend/src/assessments/assessment-approvals.service.ts#L139)) kiểm `AssessmentPolicy.isLeadLecturerOfClass`, ghi quyết định vào `approval_requests` **trước** rồi mới đổi trạng thái đề + Audit Log. Reject phải kèm lý do.
     2. **Admin ghi khung giờ thi** — khung phải bao trọn `open_at`/`close_at` (`ck_assessments_in_window`); Admin **không** thấy đề/đáp án (BR12). Sau công bố, khung bị khóa (`exam_window_locked`).
3. **Công bố**: chỉ **Responsible Lecturer**. UI hiện checklist *"Before publishing"* (`readiness.ts`), nhưng DB vẫn kiểm lại. `AssessmentsService.publish` ([assessments.service.ts:453](file:///Users/nguyenthithuy/Desktop/SE_PROJECT/lms-group9/backend/src/assessments/assessments.service.ts#L453)) chạy 1 transaction: `updateMany` điều kiện `status IN ('draft','approved')` → nếu là đề thay thế thì `cancelReplaced` (hủy đề cũ + lượt đang làm dở) → `NotificationsService.notify` cho sinh viên `active` → Audit Log. Vi phạm luật DB → `409` kèm mã luật (`assessments_have_items`, `ck_assessments_publish_ready`, `ck_assessments_exam_window`, `assessments_need_approval`, `assessments_class_closed`).
4. **Hủy & Thay thế**: đề đã công bố sai thì **không sửa thẳng**; dùng *Replace published assessment* (BR4) — công bố đề thay thế, hệ thống hủy đề cũ cùng transaction.

> Điểm "ăn tiền": đề tham chiếu trực tiếp tới **`question_version_id`**, nên sửa câu hỏi về sau **không** làm sai đề cũ/điểm cũ; câu đã `approved` bị khóa cứng.

## 6. Code backend (module `assessments`)

| File | Vai trò |
|---|---|
| [questions.service.ts](file:///Users/nguyenthithuy/Desktop/SE_PROJECT/lms-group9/backend/src/assessments/questions.service.ts) | `create` (:132), `addVersion` (:152), `approve` (:182) |
| [assessments.service.ts](file:///Users/nguyenthithuy/Desktop/SE_PROJECT/lms-group9/backend/src/assessments/assessments.service.ts) | `createDraft` (:151), `addItem` (:259), `publish` (:453) |
| [assessment-approvals.service.ts](file:///Users/nguyenthithuy/Desktop/SE_PROJECT/lms-group9/backend/src/assessments/assessment-approvals.service.ts) | `submitForApproval` (:54), `decide` (:139) |
| [assessment-release.service.ts](file:///Users/nguyenthithuy/Desktop/SE_PROJECT/lms-group9/backend/src/assessments/assessment-release.service.ts) | Hủy / thay thế đề |
| [question-banks.service.ts](file:///Users/nguyenthithuy/Desktop/SE_PROJECT/lms-group9/backend/src/assessments/question-banks.service.ts) | Tạo ngân hàng, cấp/thu quyền |
| [answer-key.ts](file:///Users/nguyenthithuy/Desktop/SE_PROJECT/lms-group9/backend/src/assessments/answer-key.ts) | Kiểm đáp án khớp dạng câu |
| [assessment-views.ts](file:///Users/nguyenthithuy/Desktop/SE_PROJECT/lms-group9/backend/src/assessments/assessment-views.ts) / [question-views.ts](file:///Users/nguyenthithuy/Desktop/SE_PROJECT/lms-group9/backend/src/assessments/question-views.ts) | Hình dạng dữ liệu trả về |
| Controller | [questions.controller.ts](file:///Users/nguyenthithuy/Desktop/SE_PROJECT/lms-group9/backend/src/assessments/questions.controller.ts), [assessments.controller.ts](file:///Users/nguyenthithuy/Desktop/SE_PROJECT/lms-group9/backend/src/assessments/assessments.controller.ts), [assessment-approvals.controller.ts](file:///Users/nguyenthithuy/Desktop/SE_PROJECT/lms-group9/backend/src/assessments/assessment-approvals.controller.ts), [assessment-release.controller.ts](file:///Users/nguyenthithuy/Desktop/SE_PROJECT/lms-group9/backend/src/assessments/assessment-release.controller.ts), [question-banks.controller.ts](file:///Users/nguyenthithuy/Desktop/SE_PROJECT/lms-group9/backend/src/assessments/question-banks.controller.ts) |
| Policy | [bank-policy.service.ts](file:///Users/nguyenthithuy/Desktop/SE_PROJECT/lms-group9/backend/src/policy/bank-policy.service.ts) (`use < author < manage`), [assessment-policy.service.ts](file:///Users/nguyenthithuy/Desktop/SE_PROJECT/lms-group9/backend/src/policy/assessment-policy.service.ts) (`isLeadLecturerOfClass`) |

## 7. Sửa giao diện BP3 (đã làm)

| Việc | Nội dung | Nguồn |
|---|---|---|
| **Feature 005 — Question bank** | Dựng trực tiếp từ plan D7 (không vẽ wireframe): màn Admin ngân hàng, dialog tạo ngân hàng, dialog **Access** (cấp/thu quyền 3 mức, revoke đổi tại chỗ thành xác nhận — không mở dialog trên dialog), màn ngân hàng của GV, danh sách câu hỏi, editor câu hỏi (tối đa 768 px), màn **duyệt câu hỏi** (mỗi version 1 card, mới nhất trước). Badge: `Draft`/`Approved`/`Retired` | `DESIGN.md` §"Feature 005 Question bank" |
| **Feature 006 — Assessment setup** | Tab **Assessments** (chỉ responsible/supporting; ẩn nút "New assessment" khi lớp `closed`); dialog tạo đề; **Settings form** (Kind = 2 choice card; Purpose/Duration; Opens/Closes; Attempts/Score rule khóa phụ thuộc); **Assessment editor** 2 cột từ 1024 px (Questions + Settings trái, cột 300 px "Before publishing" / "Exam window" / "Approval history" phải); dialog **Add questions** 760 px; **Exam approvals** + **Exam review**; **Exam windows** (Admin — không có chữ nào của câu hỏi) | `DESIGN.md` §"Feature 006 Assessment setup" |
| **Sửa sau PR #31 (30 Nov 2026)** | `Publish` và `Submit for approval` **bị khóa** khi thay đổi câu hỏi chưa lưu/đang lưu; khi bị khóa hiện chữ *"Question changes are not saved yet."*; lưu marks lỗi giữ nguyên field error và chặn cả 2 nút | `DESIGN.md` dòng 100 |
| **Check responsive** | Feature 006 kiểm ở **1280 px** và cửa sổ **605 px** (cột nội dung 375 px) với `npm run dev:mock` | `DESIGN.md` |
| **Trạng thái lỗi/empty** | 403 → trang *Not allowed* (`app/NotAllowedPage.tsx`); danh sách lỗi → `ErrorBanner` trên card; 409 hiện **tại nơi bấm** (dialog/confirmation/picker/record window) | `DESIGN.md` |

> Lưu ý chung (không riêng BP3): nút của màn Sprint 1/005/006 cao 32–36 px (< 44 px), và icon search che placeholder do padding global — ghi ở `DESIGN.md` §"Known gaps of the whole client".

## 8. Hiểu nhanh — điểm dễ bị hỏi

- **Sửa câu hỏi = tạo version mới**; câu `approved` khóa cứng → đề cũ/điểm cũ không bao giờ sai theo.
- **Đề trỏ tới `question_version_id`**, không phải `question_id`.
- **Four-eyes (BR17)**: người duyệt phải **khác tác giả**; khoa nhỏ cần Admin cấp `manage` cho giảng viên khác để review chéo.
- **Quiz tuần công bố thẳng; midterm/final phải qua 2 cửa** (Lead Lecturer duyệt + Admin ghi khung giờ thi). Admin ghi khung giờ nhưng **không đọc đề** (BR12).
- **Công bố = đóng băng** (BR4); sửa đề đã công bố → công bố **đề thay thế**, không sửa thẳng.
