# Class Diagram

Vẽ ngày 2026-11-11. Sơ đồ 1 đến 3 là lớp ứng dụng (application classes): domain model, không phải lược đồ vật lý, mỗi lớp có thuộc tính chính và các thao tác nghiệp vụ. Sơ đồ 4a và 4b là lớp giải pháp (solution classes) của Sprint 1: trang React, controller, service và hạ tầng của API NestJS. Sơ đồ 4c, 4d và 4e (vẽ ngày 2026-11-29) là lớp giải pháp của Sprint 2: ngân hàng câu hỏi, soạn và duyệt đề, làm bài và chấm điểm. Sơ đồ 4f, 4g1 và 4g2 (vẽ ngày 2026-12-15 theo code trên `main` 718bccc) là lớp giải pháp của Sprint 3: công bố kết quả và thay đề đã công bố (feature 009, US-3.8 của feature 006), phúc khảo và chấm lại, ngoại lệ (feature 010). Lớp của feature 011 và 012 chưa vẽ: 011 mới xây một phần, 012 chưa xây. Nhóm chưa duyệt. ERD ở [ERD](erd.md) được đối chiếu lại với mô hình này trước khi chốt.

Bản để sửa bằng draw.io, mỗi sơ đồ một trang: [class-diagram.drawio](drawio/class-diagram.drawio). Mỗi sơ đồ có bản PNG cùng tên. Chữ trên hình viết bằng tiếng Anh.

Sơ đồ 1 và 2 được vẽ lại ngày 2026-11-12 theo Quyết định. Cùng ngày, lần 2: cả ba sơ đồ được chỉnh ký hiệu theo slide bài 14 (Models for Program Design) và bài 15 (Reuse and Design Principles), và thêm sơ đồ 4a, 4b.

## Cách đọc

- Hộp ba ngăn: tên lớp, thuộc tính, thao tác. Lớp chỉ giữ dữ liệu thì ngăn thao tác để trống
- Dấu đứng trước mỗi thành viên là visibility: `-` private (thuộc tính), `+` public (thao tác). Thuộc tính viết `-name: Type`, thao tác viết `+name(tham số): Kiểu trả về`
- `[0..1]` sau thuộc tính hoặc kiểu trả về nghĩa là giá trị có thể không có
- Đường liền không mũi tên: association, hai đầu ghi bội số, giữa ghi tên quan hệ
- Hình thoi đặc: composition, phần không tồn tại nếu thiếu toàn thể (phiên bản, phương án, câu trong đề, câu trả lời, điểm từng câu)
- Hộp tím «enumeration»: các giá trị được phép của một kiểu trạng thái. Cả ba sơ đồ 1 đến 3 đều vẽ hộp này cho mọi thuộc tính `status`
- Hộp xám chỉ có tên: lớp vẽ chi tiết ở sơ đồ khác
- Sơ đồ 1 đến 3 không còn hộp nét đứt «unconfirmed»: Department và AssessmentApproval (BR21) đã được chốt ngày 2026-11-12 nên vẽ nét liền
- Ghi chú màu xanh nêu ràng buộc không vẽ được bằng quan hệ, kèm số BR. `{reviewer ≠ author}` nối hai association author và reviewer của QuestionVersion
- Riêng sơ đồ 4a đến 4g2: đường liền có mũi tên hở là association có hướng (lớp ở gốc giữ tham chiếu tới lớp ở đầu mũi tên, NestJS inject qua constructor); đường đứt có mũi tên hở là dependency (gọi, tạo, nhận hoặc trả về); đường đứt có tam giác rỗng là realization (lớp cài đặt interface)
- Riêng sơ đồ 4c đến 4g2: hộp «utility» là một file chỉ gồm hàm (không có lớp), tên hộp là tên file. Ngăn thao tác của một trang React ghi các hook của `api.ts` mà trang và các hộp thoại, phần con của nó gọi; mỗi hook gửi một request tới controller mà trang phụ thuộc. Hook đọc dữ liệu của Sprint 1 (`useSession`, `useCourses`, `useClass`, `useClasses`) và hook giao diện `useRoleView` không ghi
- Riêng sơ đồ 4f đến 4g2: lớp đã vẽ ở sơ đồ trước mà Sprint 3 thêm thao tác (`AssessmentsController`, `AssessmentsService`, `AssessmentEditorPage`, `AttemptsController`, `AttemptsService`, `attempt-statements`, `attempt-views`) được vẽ thành hộp thường chỉ với thao tác của Sprint 3, kèm ghi chú; các thao tác cũ nằm ở 4d và 4e. Hộp xám không có thao tác mới. Hộp «utility» `result-queries`, `result-locks`, `review-window`, `marking-basis`, `attempt-statements`, `attempt-views` là file chỉ gồm hàm

## Thay đổi ngày 2026-11-12

- **User (BR22):** `passwordHash: String [0..1]` để trống với sinh viên và giảng viên vì họ đăng nhập bằng Microsoft; thêm `mustChangePassword: Boolean` cho mật khẩu tạm. Cột tương ứng trong CSDL là `password_hash` (cho phép NULL) và `must_change_password`. Thao tác đổi tên thành `signIn()` và `changeLocalPassword()`
- **Department (BR21):** quan hệ `leader` là trưởng nhóm chuyên môn, người duyệt đề giữa kỳ và cuối kỳ
- **AssessmentApproval (BR21):** chỉ cần cho đề giữa kỳ và cuối kỳ
- **QuestionVersion (BR17):** ràng buộc `{reviewer ≠ author}`, phiên bản câu hỏi do một giảng viên không phải tác giả duyệt

## Thay đổi ngày 2026-11-12 (lần 2)

- **Visibility:** mọi thuộc tính có dấu `-`, mọi thao tác có dấu `+`, theo ví dụ ở slide bài 15
- **Thao tác:** lớp nào có hành vi thì có thao tác thay vì ngăn trống. User: `signIn()`, `changeLocalPassword()`, `suspend()`, `reactivate()`. RoleAssignment: `revoke()`. Class: `activate()`, `close()`, `assignLecturer(lecturer, role)`, `enroll(student)`. Enrollment: `changeStatus(status, reason)`. TeachingAssignment: `end()`, `setRosterDelegation(allowed)`. Material: `addVersion(file, note)`. MaterialPublication: `publish()`, `hide()`, `switchVersion(version)`. QuestionBank: `grantAccess(lecturer, permission)`. BankGrant: `revoke()`. Question: `addVersion()`. QuestionVersion: `approve(reviewer)`, `retire()`. Assessment: `submitForApproval()`, `publish()`, `releaseAnswers()`, `replace()`. AssessmentApproval: `approve(note)`, `reject(note)`. Attempt: `start()`, `saveResponse(item, answer)`, `submit()`, `cancel()`. ReviewRequest: `accept(note)`, `reject(note)`, `withdraw()`. Result: `publish()`, `correct(reason)`. RegradeDecision: `apply()`. Announcement: `publish()`. Notification: `markRead()`
- **QuestionVersion (BR17):** vẽ hai association tới LecturerProfile, `author` (0..* tới 1) và `reviewer` (0..* tới 0..1); ràng buộc `{reviewer ≠ author}` nằm giữa hai đường này. LecturerProfile chuyển xuống dưới QuestionVersion, quan hệ `receives` với BankGrant chạy dọc mép phải
- **«enumeration»:** thêm UserStatus, ClassStatus (sơ đồ 1); PublicationStatus, AssessmentStatus, ApprovalStatus, QuestionVersionStatus (sơ đồ 2); AttemptStatus, ReviewStatus, ResultStatus (sơ đồ 3). Giá trị lấy từ các kiểu ENUM trong `database/01_schema.sql`
- **Sơ đồ 4a, 4b:** mới, lớp thiết kế của Sprint 1. Một trang không chứa nổi 21 lớp có tham số mà vẫn đọc được ở cỡ chữ của sơ đồ 1 đến 3, nên tách hai: 4a cho đăng nhập và phân quyền, 4b cho lớp học và học liệu

## Thay đổi ngày 2026-11-24

- **Sơ đồ 2, Question:** thêm thuộc tính `archivedAt` và thao tác `archive()` (lưu trữ câu hỏi thay cho xóa, quyết định 14/11 và 22/11)
- **Sơ đồ 2, Assessment:** thêm ba thao tác `reorderItems(order)`, `withdraw()` (rút đề đang chờ duyệt) và `cancel(reason)`, theo `specs/006-assessment-setup/plan.md`
- Lớp giải pháp của Sprint 2 (`QuestionBanksController`, `QuestionBanksService`, `QuestionsController`, `QuestionsService`, `BankPolicy`, `AssessmentsController`, `AssessmentsService`, `NotificationsService`) chưa có sơ đồ riêng như 4a và 4b; tên và thao tác của chúng nằm trong plan của feature 005 và 006, và Sequence 4 đã dùng các tên này
- **Sơ đồ 3, Response (cùng thay đổi schema SCR-1, 2026-11-24):** quan hệ `selected` giữa Response và QuestionOption đổi bản số từ 0..1 thành 0..*, kèm ghi chú: tối đa một phương án, chỉ câu nhiều đáp án mới chọn nhiều. Ở CSDL đó là cột `responses.selected_option_id` cho các dạng câu chọn một và bảng `response_options` cho câu nhiều đáp án. Sơ đồ 2 không đổi vì kiểu `QuestionType` chỉ xuất hiện như kiểu của thuộc tính `questionType`

## Thay đổi ngày 2026-11-29

- **Sơ đồ 4c, 4d, 4e:** mới, lớp thiết kế của Sprint 2, vẽ theo code đã viết ("as built") của các nhánh feature 005 đến 008 (đỉnh của chồng nhánh là `feat/bp5-auto-grading`), và theo PR #32 (nhánh `feat/bp4-exam-frontend`, commit `f27d8db`, đang review) cho các trang của feature 007. Câu ngày 24/11 ở trên ("chưa có sơ đồ riêng như 4a và 4b") giữ nguyên làm lịch sử: từ hôm nay các lớp đó có sơ đồ 4c và 4d
- **Trang React:** trang của Sprint 2 không có hàm xử lý mang tên thao tác như trang của Sprint 1; việc gọi API nằm trong hook của `api.ts` (TanStack Query). Vì vậy ngăn thao tác của trang ở 4c đến 4e ghi các hook đó (xem "Cách đọc")
- **Không vẽ vì chưa có trong code (dời sang Sprint 3):** `QuestionsService.retire`, `QuestionsService.archive` và hai endpoint của chúng (tasks T041, T057 của feature 005); `AssessmentsService.replace` (task T048 của feature 006). Plan của 005 và 006 vẫn ghi các thao tác này trong bảng D1
- **Khác plan, vẽ theo code:** `AutoSubmitJob` và `GradingJob` không có `start()`, `stop()` như plan 007 D1 và 008 D1; chúng cài đặt `OnModuleInit` và `OnModuleDestroy` của NestJS, nên NestJS gọi `onModuleInit()` khi API khởi động và `onModuleDestroy()` khi tắt. `AttemptsController` đặt tên `listMine`, `getMine` thay cho `listMyAssessments`, `getMyAssessment` của plan 007 D1. `AssessmentApprovalsService` không giữ `NotificationsService`: theo spec 006, chỉ công bố và hủy đề gửi thông báo (FR-015, FR-032)
- **DbClock:** lớp hạ tầng mới của module `prisma` (`now()` đọc giờ của PostgreSQL). Không có hộp riêng; các service ghi nó thành thuộc tính `clock`, như `prisma`
- **Sơ đồ 4a, ClassPolicy:** thêm `classRoleOf(user, classId): ClassRole [0..1]` và `isTeachingCourse(user, courseId): Boolean`. Hai thao tác này có từ feature 002 nhưng sơ đồ chưa vẽ; feature 004 dùng cả hai, feature 006 dùng `classRoleOf` (`AssessmentsService`, thuộc tính `classes`). Hộp ClassPolicy cao thêm hai dòng, không hộp nào khác đổi chỗ
- **Sơ đồ 2, theo những gì Sprint 2 đã làm:** Assessment thêm `instructions [0..1]`, khung thi `windowStartsAt [0..1]`, `windowEndsAt [0..1]` (Admin ghi nhận, feature 006), `publishedAt [0..1]`, và hai thao tác `returnToDraft()` (đề đã duyệt trở về nháp) và `recordExamWindow(start, end)`. QuestionVersion thêm `caseSensitive: Boolean` và `normalizeWhitespace: Boolean`, luật so khớp của câu điền khuyết (feature 005 lưu, feature 008 chấm theo). QuestionBank thêm `description [0..1]`. Các hộp chỉ dài thêm: Assessment rộng thêm 15 px, vòng `replaces` dưới nó, LecturerProfile, ghi chú `{reviewer ≠ author}` và các nhãn của chúng dời xuống; đường `submitted for` dời xuống ngăn thao tác; hình cao 1220 px thay vì 1170

## Thay đổi ngày 2026-12-01

Rà theo spec và plan của Sprint 3 (feature 009 đến 012) sau khi đối chiếu với code của Sprint 2, cùng lúc với bản nháp SRS v3 (`docs/requirements/srs-v3.md`).

- **Sơ đồ 3, ReviewRequest:** bỏ thao tác `withdraw()`. Theo quyết định D10 ngày 14/11, sinh viên không rút được yêu cầu phúc khảo; spec và plan của feature 010 không làm thao tác này. Hộp «enumeration» ReviewStatus vẫn giữ `withdrawn` vì enum `review_status` của CSDL có giá trị đó, nhưng không thao tác nào ghi nó (`specs/010-review-regrade-exceptions/data-model.md`, mục 1)
- **Sơ đồ 3, các lớp còn lại:** không đổi. Plan của 009 đến 012 không yêu cầu đổi schema, nên Result, ResultItemMark, RegradeDecision, AssessmentException, Announcement, NotificationEvent, Notification và AuditLog giữ nguyên thuộc tính
- **Lớp thiết kế của Sprint 3 chưa vẽ.** Sơ đồ 4c đến 4e được vẽ theo code đã viết; code của Sprint 3 chưa có nên chưa có sơ đồ 4f trở đi. Bảng dưới ghi tên lớp mới theo bảng D1 của từng plan, để vẽ khi code đã có và để đọc Sequence 6 và 10. Lớp đã có mà Sprint 3 thêm thao tác: `NotificationsService`, `AttemptsService`, `GradingService`, `AssessmentsService`, `QuestionsService`
- **Cập nhật ngày 2026-12-15:** các lớp của feature 009 và 010 trong bảng dưới đã có code và được vẽ ở sơ đồ 4f, 4g1, 4g2; bảng giữ nguyên làm lịch sử, chỗ khác nhau giữa bảng và code nằm ở mục "Thay đổi ngày 2026-12-15"

| Feature | Module | Lớp mới theo plan |
|---|---|---|
| 009 Công bố kết quả | `results`, `assessments` | `ResultsController`, `ResultsService`, `ResultsExportService`, `AssessmentReleaseController`, `AssessmentReleaseService`; trang `ClassResultsPage`, `AttemptResultPage`, `MyResultsPage`, `MyResultPage`; tab `ClassResultsTab`; hộp thoại `PublishResultsDialog`, `ReleaseDialog` |
| 010 Phúc khảo, chấm lại, ngoại lệ | `results` (phúc khảo, chấm lại), `attempts` (ngoại lệ) | `ReviewRequestsController`, `ReviewRequestsService`, `ResultCorrectionService`, `RegradesController`, `RegradeService`, `ExceptionsController`, `ExceptionsService`; trang `RegradePage`, `ExceptionsPage`; tab `ReviewRequestsTab` và `ReviewPanel` của `MyResultPage`; hộp thoại `RequestReviewDialog`, `DecideReviewDialog`, `RecordExceptionDialog` |
| 011 Thông báo và tiến độ | `notifications` | `NotificationsController`, `AnnouncementsController`, `AnnouncementsService`, `DeadlineReminderJob`, `ProgressController`, `ProgressService`; trang `NotificationsPage`, `MyProgressPage`; `NotificationBell`, tab `AnnouncementsTab`, `ParticipationTab`; hộp thoại `PostAnnouncementDialog` |
| 012 Audit log và sao lưu | `admin` | `AuditLogController`, `AuditLogService`, `BackupController`, `BackupService`; trang `AuditLogPage`, `BackupPage`; hộp thoại `AuditEntryDialog` |

## Thay đổi ngày 2026-12-15

Vẽ lại ngày 2026-12-15 theo code của feature 009 (PR #50, gộp ngày 9/12) và feature 010 (PR #51, gộp vào nhánh 009, PR #53 đưa lên `main` ngày 12/12), `main` 718bccc. Sơ đồ 4f, 4g1, 4g2 là mới; sơ đồ 1 đến 4e không đổi. Feature 011 (thông báo, tiến độ) mới xây một phần: backend có `NotificationsService` với constructor, `listForUser`, `countUnread`, `markRead` (PR #49), frontend dùng backend giả (PR #46); feature 012 (audit log, sao lưu) chưa xây. Lớp của hai feature này giữ nguyên như bảng ngày 2026-12-01 ("as planned"), không vẽ. Bảng ngày 2026-12-01 giữ làm lịch sử. Tên lớp của feature 009 và 010 trong bảng đó đều có trong code; chỗ khác nhau như sau.

**Feature 009, sơ đồ 4f**

- **Thao tác của trang React:** plan 009 D1 ghi `open()`, `publishResults()`, `releaseResponses()`, `releaseAnswers()`, `openAttempt(attemptId)`, `load()`, `exportToExcel()`. Code theo khuôn của Sprint 2: trang gọi hook của `api.ts` (`useClassResults`, `useAssessmentResults`, `usePublishResults`, `useReleaseResponses`, `useReleaseAnswers`, `useAttemptResult`, `useMyResults`, `useMyResult`); mở một attempt là điều hướng, không phải thao tác. "Export to Excel" của `ClassResultsTab` là một thẻ `<a href="/api/classes/:classId/results/export">`, không có hook (`ClassResultsTab.tsx:34`)
- **Hộp thoại không có thao tác riêng:** `PublishResultsDialog` và `ReleaseDialog` chỉ nhận hàm gọi lại từ `ClassResultsPage` (`PublishResultsDialog.tsx`, `ReleaseDialog.tsx`), nên không có hộp riêng
- **`ResultsService` không giữ `DbClock`:** thời điểm công bố do trigger `results_release_once` gán (`02_business_rules.sql:1149`), service chỉ ghi `published_by`; đúng như plan 009 D1, điểm 2. Giao dịch công bố chạy `$transaction` với giới hạn 30 giây thay cho `PrismaService.transaction` (`results.service.ts:41`, `:267`), vì có thể chờ khóa kết quả phía sau một lần chấm lại
- **`ResultsExportService`:** thêm thuộc tính `clock` và thao tác private `dateStamp()`; ngày trong tên file tính theo `Asia/Ho_Chi_Minh` vì API chạy theo UTC (`results-export.service.ts:12`, `:32`). Kiểu trả về `ExportedWorkbook` = `{ fileName, buffer }`; controller bọc thành `StreamableFile`
- **`AssessmentReleaseService` giữ `AssessmentsService`:** kiểm quyền sớm qua `responsibleAccess`, kiểm lại trong giao dịch (khóa dòng lớp `FOR SHARE`, rồi dòng đề `FOR NO KEY UPDATE`); giờ mở lấy từ `DbClock`, CSDL không gán; không có thông báo (`assessment-release.service.ts:46`, `:63`, `:25`)
- **Lớp có trong code, chưa có trong bảng ngày 1/12:** `result-queries.ts` (SQL thô trên các view; chính view chọn attempt được tính điểm, plan 009 D3), `result-locks.ts` (`lockAssessmentResults`, plan 010 "Lock order", dùng chung với 009 D4), `review-window.ts`. Ba file này vẽ thành hộp «utility»
- **US-3.8, thay đề đã công bố (feature 006):** `AssessmentsController.replace` (`assessments.controller.ts:139`), `AssessmentsService.replace` và private `cancelReplaced` (`assessments.service.ts:377`, `:353`); `publish` của bản thay thế hủy đề gốc trong cùng giao dịch (`:453`). Phía giao diện: hook `useReplaceAssessment` (`assessments/api.ts:804`), do `AssessmentActions` (phần của `AssessmentEditorPage`) gọi (`AssessmentActions.tsx:47`). Ghi chú ngày 2026-11-29 ("không vẽ vì chưa có trong code: `AssessmentsService.replace`, task T048") không còn đúng: thao tác này có từ Sprint 3. `QuestionsService.retire` và `archive` (feature 005) vẫn chưa có trong code của `main` và vẫn chưa vẽ
- **`ClassPolicy` và `DbClock`:** `classRoleOf(user, classId, client?)`, `isResponsibleLecturer(user, classId, client?)` và `DbClock.now(client?)` nhận thêm client của giao dịch làm tham số cuối, để kiểm tra trong giao dịch dùng chính kết nối của giao dịch (`class-policy.service.ts:56`, `:68`, `:89`; `db-clock.ts:18`). Hộp `ClassPolicy` ở 4a chưa vẽ tham số này; ghi ở 4f và 4g1, 4g2 thành ghi chú

**Feature 010, sơ đồ 4g1 và 4g2**

- **Tách hai sơ đồ:** một trang không chứa nổi hơn 30 hộp ở cỡ chữ của 4c đến 4e. 4g1 là module `results` (phúc khảo, sửa điểm, chấm lại), 4g2 là module `attempts` (ngoại lệ và chỗ attempts dùng chúng)
- **Tên thao tác của controller:** plan 010 D1 ghi `RegradesController.listForAssessment`, `listOptions`, `regrade` và `ExceptionsController.listForAssessment`, `record`. Code đặt `list`, `options`, `regrade` (`regrades.controller.ts:17`, `:22`, `:27`) và `list`, `record` (`exceptions.controller.ts:23`, `:32`); tên của service giữ như plan
- **Thao tác của trang:** plan ghi `ReviewPanel.loadReviewRequests()`, `ReviewRequestsTab.load(status)`, `decide(requestId, decision, note)` trên tab. Code: hook `useAttemptReviewState`, `useClassReviewRequests(classId, status, page)`; `decide` nằm ở `DecideReviewDialog` (`useDecideReview`), tab chỉ mở hộp thoại
- **`ResultCorrectionService` không có thuộc tính:** không inject gì, nhận `tx` từ bên gọi (`result-correction.service.ts:50`). Hai service gọi nó là `ReviewRequestsService` và `RegradeService`
- **`RegradeService` không giữ `DbClock`:** giờ quyết định là `statement_timestamp()` trong câu `INSERT` (`regrade.service.ts:236`), sau các khóa. `ReviewRequestsService` và `ExceptionsService` có `clock` (hạn phúc khảo, khung thi bù)
- **Chấm lại dùng lớp của feature 008:** `RegradeService` gọi `loadGradingInput` và `gradeItem` (4e, hộp xám) và hộp «utility» mới `marking-basis` (`effectiveMarkingVersions`, `loadVersionKey`, `translateAnswer`, `marking-basis.ts`). `grading-input.ts` được sửa để dùng `effectiveMarkingVersions`, nên lần chấm đầu của attempt nộp sau cũng dùng phiên bản đã sửa (plan 010 D6)
- **Ngoại lệ do CSDL áp dụng:** class diagram 3 ghi `Attempt.cancel()` cho ngoại lệ hủy; trong code `ExceptionsService` không hủy gì, nó chèn `assessment_exceptions` và `exception_attempts`, trigger `exception_attempts_apply` mới cộng phút vào `deadline_at` hoặc đặt attempt về `cancelled` (`02_business_rules.sql:1018`)
- **Attempts dùng ngoại lệ ở bốn chỗ (4g2):** `AttemptsController.submit` nhận thân `{ automatic }` và `AttemptsService.submit` trả 409 `deadline_extended` khi hạn đã dời (`attempts.service.ts:179`, `:189`; `attempts.controller.ts:72`); `finalizeAttempt(db, attemptId, { automatic })` chỉ chốt khi đã đến hạn hoặc đề bị hủy (`attempt-statements.ts:106`); `listMyAssessments` và `getMyAssessment` đọc ngoại lệ `extra_attempt` của người gọi, `makeupUntil` cho ra cuối khung thi bù đang hiệu lực (`attempt-views.ts:190`); `attemptsAllowed` cộng số ngoại lệ đó (`attempt-views.ts:205`). `attempt-views.ts` trước giờ nằm trong danh sách "chưa vẽ"; chỉ hai hàm này được vẽ
- **`RecordExceptionDialog` đọc attempt qua feature 009:** hook `useAssessmentAttempts` gọi `GET /api/assessments/:assessmentId/results` (`attempts/api.ts:441`), nên ở 4g2 hộp thoại phụ thuộc `ResultsController` (hộp xám, vẽ ở 4f)

**Sơ đồ 1 đến 3 (mô hình miền):** không vẽ lại. Chỗ lệch với những gì Sprint 3 đã xây: Assessment (sơ đồ 2) chưa có `responsesReleasedAt`, `answersReleasedAt` và thao tác `releaseResponses()` (chỉ có `releaseAnswers()`); Result (sơ đồ 3) chưa có `reviewedAt`, `reviewedBy`, `publishedBy`; AssessmentException chưa có `approvedBy`, `approvedAt`; ReviewRequest chưa có quan hệ `assignedTo` và `decidedBy` (hai cột này có trong `01_schema.sql` và `ReviewRequestsService` ghi chúng); ReviewStatus vẫn có `withdrawn`, không thao tác nào ghi (quyết định D10, đã ghi ngày 2026-12-01)

## Chia sơ đồ

| Sơ đồ | Lớp vẽ chi tiết |
|---|---|
| 1 Người dùng và lớp học | User, RoleAssignment, StudentProfile, LecturerProfile, Department, AcademicTerm, Course, Class, Enrollment, EnrollmentStatusChange, TeachingAssignment |
| 2 Học liệu và đề kiểm tra | Material, MaterialVersion, MaterialPublication, MaterialPublicationVersion, QuestionBank, BankGrant, Question, QuestionVersion, QuestionOption, AcceptedAnswer, Assessment, AssessmentItem, AssessmentApproval |
| 3 Làm bài và kết quả | Attempt, Response, AssessmentException, Result, ResultItemMark, RegradeDecision, ReviewRequest, Announcement, NotificationEvent, Notification, AuditLog |
| 4a Lớp thiết kế Sprint 1: đăng nhập và phân quyền | SignInPage, AuthController, AuthService, MicrosoftOidcClient, Session, SessionGuard, RolesGuard, ClassPolicy, UsersService, PrismaService |
| 4b Lớp thiết kế Sprint 1: lớp học và học liệu | MyClassesPage, RosterPage, PublishMaterialPage, ClassMaterialsPage, ClassesController, ClassesService, EnrollmentsService, RosterImportService, MaterialsController, MaterialsService, FileStorage, LocalVolumeStorage |
| 4c Lớp thiết kế Sprint 2: ngân hàng câu hỏi | MyQuestionBanksPage, QuestionBanksAdminPage, BankGrantsDialog, QuestionBankPage, QuestionEditorPage, QuestionPage, QuestionBanksController, QuestionsController, QuestionBanksService, QuestionsService, BankPolicy, answer-key |
| 4d Lớp thiết kế Sprint 2: soạn và duyệt đề | ExamApprovalsPage, ExamReviewPage, AssessmentEditorPage, ClassAssessmentsPage, ExamWindowsPage, AssessmentApprovalsController, AssessmentsController, AssessmentApprovalsService, AssessmentsService, AssessmentPolicy, NotificationsService |
| 4e Lớp thiết kế Sprint 2: làm bài và chấm điểm | MyAssessmentsPage, AttemptPage, useAutosave, SaveQueue (PR #32), AttemptsController, AttemptsService, attempt-statements, AutoSubmitJob, GradingJob, GradingService, grading.rules, grading-input, OnModuleInit, OnModuleDestroy |
| 4f Lớp thiết kế Sprint 3: công bố kết quả | ClassResultsTab, ClassResultsPage, AttemptResultPage, MyResultsPage, MyResultPage, AssessmentEditorPage (chỉ thao tác Sprint 3), ResultsController, AssessmentReleaseController, AssessmentsController (chỉ thao tác Sprint 3), ResultsService, ResultsExportService, AssessmentReleaseService, AssessmentsService (chỉ thao tác Sprint 3), result-queries |
| 4g1 Lớp thiết kế Sprint 3: phúc khảo, sửa điểm, chấm lại | ReviewPanel, RequestReviewDialog, ReviewRequestsTab, DecideReviewDialog, RegradePage, ReviewRequestsController, RegradesController, ReviewRequestsService, ResultCorrectionService, RegradeService, result-locks, review-window, marking-basis |
| 4g2 Lớp thiết kế Sprint 3: ngoại lệ | ExceptionsPage, RecordExceptionDialog, ExceptionsController, ExceptionsService, AttemptsController (chỉ thao tác Sprint 3), AttemptsService (chỉ thao tác Sprint 3), attempt-statements (chỉ thao tác Sprint 3), attempt-views |

`MaterialPublicationVersion` là lớp mới so với thiết kế ngày 03/11: lịch sử các phiên bản mà một lần công bố học liệu đã trỏ tới (ER4).

## 1 Người dùng và lớp học

![Class Diagram 1 Người dùng và lớp học](images/class-diagram-1-nguoi-dung-va-lop-hoc.svg)

## 2 Học liệu và đề kiểm tra

![Class Diagram 2 Học liệu và đề kiểm tra](images/class-diagram-2-hoc-lieu-va-de-kiem-tra.svg)

## 3 Làm bài và kết quả

![Class Diagram 3 Làm bài và kết quả](images/class-diagram-3-lam-bai-va-ket-qua.svg)

## 4a Lớp thiết kế Sprint 1: đăng nhập và phân quyền

Module `auth` và `policy` của API, service tài khoản của module `admin`, và PrismaService là cổng vào PostgreSQL. Các thao tác ở đây là các message của [Sequence Diagram](sequence-diagram.md) 1.

![Class Diagram 4a Lớp thiết kế Sprint 1 Đăng nhập và phân quyền](images/class-diagram-4a-lop-thiet-ke-sprint-1-dang-nhap-va-phan-quyen.svg)

## 4b Lớp thiết kế Sprint 1: lớp học và học liệu

Module `classes` và `materials` cùng các trang React gọi tới chúng. Mỗi service được inject PrismaService và ClassPolicy; hai lớp này vẽ chi tiết ở 4a nên ở đây ghi thành thuộc tính `prisma`, `policy` thay vì kéo mũi tên. Các thao tác ở đây là các message của [Sequence Diagram](sequence-diagram.md) 2 và 3.

![Class Diagram 4b Lớp thiết kế Sprint 1 Lớp học và học liệu](images/class-diagram-4b-lop-thiet-ke-sprint-1-lop-hoc-va-hoc-lieu.svg)

## 4c Lớp thiết kế Sprint 2: ngân hàng câu hỏi

Phần ngân hàng câu hỏi của module `assessments` (feature 005), BankPolicy của module `policy` và các trang React gọi tới chúng. Hai service giữ tham chiếu tới BankPolicy và hỏi nó trước khi đụng dữ liệu; PrismaService vẽ ở 4a nên ghi thành thuộc tính `prisma`. Các thao tác ở đây là các message của [Sequence Diagram](sequence-diagram.md) 7.

![Class Diagram 4c Lớp thiết kế Sprint 2 Ngân hàng câu hỏi](images/class-diagram-4c-lop-thiet-ke-sprint-2-ngan-hang-cau-hoi.svg)

## 4d Lớp thiết kế Sprint 2: soạn và duyệt đề

Phần soạn đề, trình duyệt và khung thi của module `assessments` (feature 006), AssessmentPolicy, NotificationsService và các trang React. BankPolicy vẽ ở 4c nên là hộp xám; QuestionBanksController và QuestionsController (4c) là hộp xám vì hộp thoại chọn câu hỏi của AssessmentEditorPage đọc qua chúng. Các thao tác ở đây là các message của [Sequence Diagram](sequence-diagram.md) 4.

![Class Diagram 4d Lớp thiết kế Sprint 2 Soạn và duyệt đề](images/class-diagram-4d-lop-thiet-ke-sprint-2-soan-va-duyet-de.svg)

## 4e Lớp thiết kế Sprint 2: làm bài và chấm điểm

Module `attempts` (feature 007), module `results` (feature 008), hai job chạy theo chu kỳ và client làm bài. AttemptsService không gọi GradingService: GradingJob tự lấy mọi lượt làm đã nộp mà chưa có kết quả. Các thao tác ở đây là các message của [Sequence Diagram](sequence-diagram.md) 5.

![Class Diagram 4e Lớp thiết kế Sprint 2 Làm bài và chấm điểm](images/class-diagram-4e-lop-thiet-ke-sprint-2-lam-bai-va-cham-diem.svg)

MyAssessmentsPage, AttemptPage, useAutosave và SaveQueue là client của PR #32 (nhánh `feat/bp4-exam-frontend`, commit `f27d8db`), đang review và chưa gộp vào nhánh này; hình vẽ theo code của PR. Nếu PR đổi tên hook hay thao tác khi sửa theo review thì phải sửa lại hình.

## 4f Lớp thiết kế Sprint 3: công bố kết quả

Module `results` (feature 009), hai thao tác công bố của module `assessments` (`AssessmentReleaseController`, `AssessmentReleaseService`), thao tác thay đề đã công bố của feature 006 (US-3.8) và các trang React của kết quả. `ResultsService` kiểm quyền bằng `ClassPolicy` (thuộc tính `classes`), công bố trong một giao dịch có khóa `result-locks` và gửi thông báo qua `NotificationsService` (4d, hộp xám); PrismaService, DbClock vẽ ở 4a và 4d nên ghi thành thuộc tính. Các thao tác ở đây là các message của [Sequence Diagram](sequence-diagram.md) 6.

![Class Diagram 4f Lớp thiết kế Sprint 3 Công bố kết quả](images/class-diagram-4f-lop-thiet-ke-sprint-3-cong-bo-ket-qua.svg)

## 4g1 Lớp thiết kế Sprint 3: phúc khảo, sửa điểm, chấm lại

Phần phúc khảo, sửa điểm và chấm lại của module `results` (feature 010). `ReviewRequestsService` và `RegradeService` cùng giữ `ResultCorrectionService`, chỗ duy nhất tạo phiên bản kết quả sau phiên bản đầu, và cùng dùng `result-locks`. `RegradeService` dùng lại `loadGradingInput` và `gradeItem` của feature 008 (4e, hộp xám). Các thao tác ở đây là các message của [Sequence Diagram](sequence-diagram.md) 10.

![Class Diagram 4g1 Lớp thiết kế Sprint 3 Phúc khảo, sửa điểm, chấm lại](images/class-diagram-4g1-lop-thiet-ke-sprint-3-phuc-khao-cham-lai.svg)

## 4g2 Lớp thiết kế Sprint 3: ngoại lệ

Phần ngoại lệ (gia hạn thời gian, thêm lượt làm, hủy lượt làm) của module `attempts` (feature 010) và chỗ code của attempts dùng chúng: nộp tự động, chốt lượt làm, danh sách đề của sinh viên có khung thi bù. `ExceptionsService` chỉ chèn ngoại lệ và liên kết với attempt; trigger của CSDL áp hiệu lực (xem ghi chú trên hình). Ngoại lệ chưa có Sequence Diagram riêng ([Sequence Diagram](sequence-diagram.md) 10 chỉ nhắc `ExceptionsService`); `submit` là message của Sequence Diagram 5.

![Class Diagram 4g2 Lớp thiết kế Sprint 3 Ngoại lệ](images/class-diagram-4g2-lop-thiet-ke-sprint-3-ngoai-le.svg)

Feature 011 và 012 chưa vẽ: lớp của hai feature này vẫn như bảng ngày 2026-12-01 ("as planned"), vì 011 mới xây một phần (`NotificationsService`, PR #49; frontend dùng backend giả, PR #46) và 012 chưa xây.

## Lớp thiết kế Sprint 1 và thao tác

| Lớp | Tầng | Thao tác |
|---|---|---|
| SignInPage | Trang React | `signIn()`, `signInLocal(email, password)`, `showMessage(text)` |
| MyClassesPage | Trang React | `load()`, `openClass(classId)` |
| RosterPage | Trang React | `importRoster(file)`, `changeStatus(enrollmentId, status, reason)`, `showSummary(summary)` |
| PublishMaterialPage | Trang React | `publish(versionId, unit, releaseAt)`, `switchVersion(versionId)`, `hide()` |
| ClassMaterialsPage | Trang React | `load()`, `openMaterial(publicationId)` |
| AuthController | Controller, module auth | `signIn(): Redirect`, `handleCallback(code, state): Redirect`, `login(email, password): Redirect`, `changePassword(current, next)`, `signOut()` |
| ClassesController | Controller, module classes | `listMyClasses(): ClassSummary[]`, `createClass(dto): Class`, `activate(classId)`, `close(classId)`, `assignLecturer(classId, dto)`, `importRoster(classId, file): ImportSummary`, `changeEnrollmentStatus(enrollmentId, dto)` |
| MaterialsController | Controller, module materials | `createMaterial(courseId, dto): Material`, `uploadVersion(materialId, file, note): MaterialVersion`, `publish(classId, dto): MaterialPublication`, `switchVersion(publicationId, versionId)`, `hide(publicationId)`, `listForClass(classId): MaterialPublication[]`, `download(publicationId): FileStream` |
| SessionGuard | Guard, module auth | `canActivate(context): Boolean` |
| RolesGuard | Guard, module auth | `canActivate(context): Boolean` |
| AuthService | Service, module auth | `startSignIn(): Url`, `completeSignIn(code, state): Session`, `loginLocal(email, password): Session`, `createSession(user): Session`, `findSession(sessionId): Session [0..1]`, `endSession(sessionId)`, `changeLocalPassword(user, current, next)`, private `verifyState(state)` |
| MicrosoftOidcClient | Hạ tầng, module auth | `buildAuthorizationUrl(state, nonce): Url`, `exchangeCode(code, nonce): Claims`, private `verifyIdToken(idToken, nonce): Claims`; thuộc tính `tenantId`, `clientId`, `clientSecret`, `redirectUri`, `allowedDomain` |
| Session | Lớp dữ liệu, module auth | `isExpired(): Boolean`; thuộc tính `id`, `csrfToken`, `createdAt`, `expiresAt` |
| ClassPolicy | Service, module policy | `canManageRoster(user, classId): Boolean`, `isResponsibleLecturer(user, classId): Boolean`, `isTeaching(userId, classId): Boolean`, `hasActiveEnrollment(userId, classId): Boolean`, `canViewMaterial(user, publication): Boolean`; thêm khi làm feature 002: `classRoleOf(user, classId): ClassRole [0..1]`, `isTeachingCourse(user, courseId): Boolean` |
| UsersService | Service, module auth | `findByEmail(email): User [0..1]`, `findOrCreateStudent(studentCode, fullName, email): User`, `getActiveRoles(userId): RoleType[]`, `createAccount(dto): User`, `setStatus(userId, status)`; thêm khi làm feature 002: `findByStudentCode(studentCode): User [0..1]`, `listAccounts(filter): Account[]`, `getAccount(id): Account`, `resetPassword(userId, temporaryPassword)`, `grantRole(userId, role)`, `revokeRole(userId, role)` |
| ClassesService | Service, module classes | `listForUser(userId): ClassSummary[]`, `create(dto): Class`, `activate(classId)`, `close(classId)`, `assignLecturer(classId, lecturerId, role)` |
| EnrollmentsService | Service, module classes | `enroll(classId, studentId): EnrollResult`, `changeStatus(enrollmentId, status, reason, actor)`, `findActive(classId, userId): Enrollment [0..1]` |
| RosterImportService | Service, module classes | `importRoster(classId, file, actor): ImportSummary`, private `parseWorkbook(file): RosterRow[]`, private `validateRows(rows): RosterRow[]` |
| MaterialsService | Service, module materials | `createMaterial(courseId, dto, actor): Material`, `addVersion(materialId, file, note): MaterialVersion`, `publish(classId, dto, actor): MaterialPublication`, `switchVersion(publicationId, versionId, actor)`, `hide(publicationId, actor)`, `listReleased(classId, user): MaterialPublication[]`, `openFile(publicationId, user): FileStream` |
| FileStorage | «interface», module materials | `save(key, content): StoredFile`, `read(key): FileStream`, `delete(key)` |
| LocalVolumeStorage | Cài đặt FileStorage (Docker volume) | `save(key, content): StoredFile`, `read(key): FileStream`, `delete(key)`; thuộc tính `rootDir` |
| PrismaService | Hạ tầng, bọc Prisma client | `findUnique(model, where)`, `findMany(model, where)`, `create(model, data)`, `update(model, where, data)`, `upsert(model, where, data)`, `transaction(work)` |

Quan hệ chính: trang phụ thuộc controller; controller giữ tham chiếu tới service; AuthService giữ tham chiếu tới MicrosoftOidcClient, UsersService, PrismaService; SessionGuard giữ tham chiếu tới AuthService, RolesGuard phụ thuộc SessionGuard; RosterImportService giữ tham chiếu tới EnrollmentsService và UsersService; MaterialsService giữ tham chiếu tới FileStorage; LocalVolumeStorage là realization của FileStorage. Tên tham số `model` của PrismaService là tên thực thể, ví dụ `findUnique(User, where)`; Prisma thật viết `prisma.user.findUnique(...)`.

Chưa vẽ trong 4a, 4b: màn hình và controller cho tài khoản, học phần, học kỳ (US-7.4, US-1.1); chúng theo cùng khuôn controller gọi service.

## Lớp thiết kế Sprint 2 và thao tác

Với trang React, cột "Thao tác" ghi các hook của `api.ts` mà trang và các phần con của nó gọi (xem "Cách đọc"). Kiểu trả về là tên đối tượng trong `contracts/api.md` của feature.

| Lớp | Tầng | Thao tác |
|---|---|---|
| MyQuestionBanksPage | Trang React | `useMyQuestionBanks(page)` |
| QuestionBanksAdminPage | Trang React, gồm `CreateBankDialog` | `useQuestionBanks(filter)`, `useCreateQuestionBank()`; mở BankGrantsDialog |
| BankGrantsDialog | Hộp thoại React, dùng chung cho QuestionBanksAdminPage và QuestionBankPage | `useBankGrants(bankId)`, `useGrantCandidates(bankId, search)`, `useGrantBankPermission()`, `useRevokeBankGrant()` |
| QuestionBankPage | Trang React | `useQuestionBank(bankId)`, `useQuestions(bankId, filter)`; mở BankGrantsDialog khi có quyền manage |
| QuestionEditorPage | Trang React | `useQuestionBank(bankId)`, `useQuestion(questionId)`, `useCreateQuestion(bankId)`, `useAddQuestionVersion(questionId)` |
| QuestionPage | Trang React | `useQuestion(questionId)`, `useQuestionBank(bankId)`, `useApproveQuestionVersion()` |
| ClassAssessmentsPage | Trang React, gồm `NewAssessmentDialog` | `useClassAssessments(classId, page)`, `useCreateAssessment(classId)` |
| AssessmentEditorPage | Trang React, gồm `AssessmentItemsTable`, `QuestionPickerDialog`, `AssessmentActions`, `CancelAssessmentDialog` | `useAssessment(assessmentId)`, `useUpdateAssessment()`, `useAddAssessmentItem()`, `useUpdateAssessmentItem()`, `useRemoveAssessmentItem()`, `useReorderAssessmentItems()`, `useMyQuestionBanks(page)`, `useQuestions(bankId, filter)`, `usePublishAssessment()`, `useSubmitForApproval()`, `useWithdrawFromApproval()`, `useReturnToDraft()`, `useCancelAssessment()` |
| ExamApprovalsPage | Trang React | `useApprovalRequests(filter)` |
| ExamReviewPage | Trang React | `useAssessment(assessmentId)`, `useDecideApproval()` |
| ExamWindowsPage | Trang React, gồm `RecordWindowDialog` | `useExamWindows(classId)`, `useRecordExamWindow()` |
| MyAssessmentsPage | Trang React, PR #32 | `useMyAssessments(filter)`, `useStartAttempt()` |
| AttemptPage | Trang React, PR #32 | `useAttempt(attemptId)`, `useSubmitAttempt()`, `useAutosave(options)`, `useCountdown(deadlineAt, serverNow)` |
| useAutosave | Hook React, PR #32 | `changeAnswer(itemId, value)`, `changeTextAnswer(itemId, text)`, `flushTextAnswer(itemId)`, `reconcileFromServer(responses)`, `waitForInFlight(maxMs)`, `getNotSavedItemIds(): String[]`, `stop()` |
| SaveQueue | Lớp TypeScript trong `autosave.ts`, PR #32 | `init(attemptItems, responses)`, `change(itemId, value)`, `markPending(itemId, value)`, `reconcileFromServer(responses)`, `handleOnline()`, `waitForInFlight(maxMs)`, `getNotSavedItemIds(): String[]`, `overallStatusInfo(): OverallStatusInfo`, `stop()`, private `dispatch(entry)`, private `scheduleRetry(entry)`; thuộc tính `transport`, `retryDelaysMs`, `items` |
| QuestionBanksController | Controller, module assessments | `list(query): QuestionBank[]`, `create(dto): QuestionBank`, `get(bankId): QuestionBank`, `listGrants(bankId): BankGrant[]`, `grantCandidates(bankId, query): GrantCandidate[]`, `grant(bankId, dto): BankGrant`, `revokeGrant(bankId, grantId): BankGrant` |
| QuestionsController | Controller, module assessments | `list(bankId, query): QuestionSummary[]`, `create(bankId, dto): Question`, `get(questionId): Question`, `addVersion(questionId, dto): QuestionVersion`, `approve(versionId): QuestionVersion` |
| AssessmentsController | Controller, module assessments | `create(classId, dto): AssessmentDetail`, `listForClass(classId, query): AssessmentSummary[]`, `get(assessmentId): AssessmentDetail`, `update(assessmentId, dto): AssessmentDetail`, `addItem(assessmentId, dto): AssessmentItem`, `reorderItems(assessmentId, dto): AssessmentItem[]`, `updateItem(assessmentId, itemId, dto): AssessmentItem`, `removeItem(assessmentId, itemId)`, `publish(assessmentId): AssessmentDetail`, `cancel(assessmentId, dto): AssessmentDetail`, `listExamWindows(classId): ExamWindowRow[]`, `recordExamWindow(assessmentId, dto): ExamWindowRow` |
| AssessmentApprovalsController | Controller, module assessments | `submit(assessmentId): ApprovalRequest`, `withdraw(assessmentId): AssessmentDetail`, `returnToDraft(assessmentId): AssessmentDetail`, `list(query): ApprovalRequest[]`, `decide(approvalId, dto): ApprovalRequest` |
| AttemptsController | Controller, module attempts | `listMine(query): StudentAssessment[]`, `getMine(assessmentId): StudentAssessment`, `startOrResume(assessmentId): AttemptView`, `get(attemptId): AttemptView \| AttemptConfirmation`, `saveResponse(attemptId, itemId, dto): SaveResult`, `submit(attemptId): AttemptConfirmation` |
| QuestionBanksService | Service, module assessments | `list(user, query): QuestionBank[]`, `create(input, actor): QuestionBank`, `get(bankId, user): QuestionBank`, `listGrants(bankId, user): BankGrant[]`, `searchGrantCandidates(bankId, search, user): GrantCandidate[]`, `grantAccess(bankId, lecturerId, permission, actor): BankGrant`, `revokeGrant(bankId, grantId, actor): BankGrant`, private `authorizeGrants(bankId, user)` |
| QuestionsService | Service, module assessments | `listForBank(bankId, user, filter): QuestionSummary[]`, `get(questionId, user): Question`, `create(bankId, input, actor): Question`, `addVersion(questionId, input, actor): QuestionVersion`, `approve(versionId, reviewer): QuestionVersion` |
| answer-key | Hàm, module assessments (`answer-key.ts`) | `validateAnswerKey(type, key): String[]`, `toKeyRows(type, key): KeyRows` |
| BankPolicy | Service, module policy | `permissionOf(user, bankId): BankPermission [0..1]`, `require(user, bankId, minimum): BankPermission`, `hasGrantInCourse(userId, courseId): Boolean` |
| AssessmentsService | Service, module assessments | `createDraft(classId, dto, actor): AssessmentDetail`, `listForClass(classId, user, query): AssessmentSummary[]`, `get(assessmentId, user): AssessmentDetail`, `updateDraft(assessmentId, dto, actor): AssessmentDetail`, `addItem(assessmentId, input, actor): AssessmentItem`, `updateItem(assessmentId, itemId, maxMark, actor): AssessmentItem`, `removeItem(assessmentId, itemId, actor)`, `reorderItems(assessmentId, itemIds, actor): AssessmentItem[]`, `publish(assessmentId, actor): AssessmentDetail`, `cancel(assessmentId, reason, actor): AssessmentDetail`, `listExamWindows(classId): ExamWindowRow[]`, `recordExamWindow(assessmentId, dto, actor): ExamWindowRow`, `lecturerAccess(assessmentId, user)`, `responsibleAccess(assessmentId, user)`, `detail(assessmentId, user, myClassRole): AssessmentDetail`, private `activeStudents(tx, classId): String[]`; thuộc tính `prisma`, `clock`, `classes` |
| AssessmentApprovalsService | Service, module assessments | `submitForApproval(assessmentId, actor): ApprovalRequest`, `withdraw(assessmentId, actor): AssessmentDetail`, `returnToDraft(assessmentId, actor): AssessmentDetail`, `decide(approvalId, decision, note, actor): ApprovalRequest`, `listForLead(user, query): ApprovalRequest[]`; thuộc tính `prisma`, `clock` |
| AssessmentPolicy | Service, module policy | `isLeadLecturerOfClass(user, classId): Boolean`, `ledDepartmentIds(user): String[]` |
| NotificationsService | Service, module notifications | `notify(tx, event, recipientIds)`: một NotificationEvent và một Notification cho mỗi người nhận, trong transaction của bên gọi |
| AttemptsService | Service, module attempts | `startOrResume(assessmentId, student): AttemptView`, `get(attemptId, student): AttemptView \| AttemptConfirmation`, `saveResponse(attemptId, itemId, dto, student): SaveResult`, `submit(attemptId, student): AttemptConfirmation`, `finalizeOverdueAttempts(limit): Integer`, `cancelAttemptsOfCancelledAssessments(): Integer`, `listMyAssessments(student, query): StudentAssessment[]`, `getMyAssessment(assessmentId, student): StudentAssessment`, private `visibleAssessment(assessmentId, student)`, private `findOwnAttempt(attemptId, student)`, private `afterFinalize(tx, finalized, actorId)`; thuộc tính `prisma`, `clock` |
| attempt-statements | Hàm, module attempts (`attempt-statements.ts`) | `insertAttempt(db, enrollmentId, assessmentId): StartedAttempt`, `upsertResponse(db, attemptId, itemId, answer, revision): StoredResponse [0..1]`, `finalizeAttempt(db, attemptId): FinalizedAttempt [0..1]`, `finalizeOverdue(db, limit): FinalizedAttempt[]`, `cancelForCancelledAssessment(db, attemptId)`, `replaceResponseOptions(db, attemptId, itemId, optionIds)` (S1 đến S6 của plan 007) |
| AutoSubmitJob | Job, module attempts | `onModuleInit()`, `onModuleDestroy()`, `tick()`, private `run()`; thuộc tính `config` (đọc `AUTO_SUBMIT_INTERVAL_MS`, mặc định 30 giây) |
| GradingJob | Job, module results | `onModuleInit()`, `onModuleDestroy()`, `tick()`; thuộc tính `config` (đọc `GRADING_INTERVAL_MS`, mặc định 10 giây) |
| GradingService | Service, module results | `grade(attemptId): GradeOutcome`, `gradePending(limit): GradingRun` |
| grading.rules | Hàm, module results (`grading.rules.ts`) | `gradeItem(key, answer, maxMark): Decimal`, `normalizeAnswer(text, rules): String`, `matchesAccepted(text, key): Boolean` |
| grading-input | Hàm, module results (`grading-input.ts`) | `loadGradingInput(tx, attemptId): GradingEntry[]` |
| OnModuleInit, OnModuleDestroy | «interface» của NestJS | `onModuleInit()`, `onModuleDestroy()` |
| DbClock | Hạ tầng, module prisma (không có hộp riêng) | `now(): DateTime`: giờ của PostgreSQL (`SELECT now()`), để không service nào lấy giờ của tiến trình API |

Quan hệ chính: trang phụ thuộc controller qua hook; QuestionBanksAdminPage và QuestionBankPage cùng mở BankGrantsDialog; AttemptPage phụ thuộc useAutosave, useAutosave giữ một SaveQueue và gửi câu trả lời tới `AttemptsController.saveResponse`; controller giữ tham chiếu tới service; QuestionBanksService, QuestionsService giữ tham chiếu tới BankPolicy, AssessmentsService giữ BankPolicy, AssessmentPolicy và NotificationsService; AssessmentApprovalsService giữ AssessmentsService (kiểm quyền và đọc đề qua `lecturerAccess`, `detail`) và AssessmentPolicy; AttemptsService giữ BankPolicy (`hasGrantInCourse`, BR17) và NotificationsService, và phụ thuộc attempt-statements; AutoSubmitJob giữ AttemptsService, GradingJob giữ GradingService; hai job là realization của OnModuleInit và OnModuleDestroy: NestJS gọi `onModuleInit()` khi API khởi động (một `tick()` ngay, rồi `setInterval`) và `onModuleDestroy()` khi tắt. GradingService phụ thuộc grading-input và grading.rules. Không có quan hệ từ AttemptsService tới GradingService.

Chưa vẽ trong 4c đến 4e: các file `question-views.ts`, `assessment-views.ts`, `attempt-views.ts` (đổi hàng của Prisma thành đối tượng của API); `attempt-order.ts` (thứ tự câu và phương án theo từng lượt làm, ghi ở ghi chú của 4e); DTO và module NestJS; các phần giao diện chỉ hiển thị (`badges.tsx`, `ListPager`, `ApprovalHistoryPanel`, `ExamWindowPanel`, `QuestionMap`, `QuestionView`, `SaveStatus`, `SubmitDialog`, `AssessmentRulesDialog`, `AttemptConfirmation`); bản kiểm đáp án phía client (`features/assessments/answer-key.ts`, chép lại `validateAnswerKey` để báo lỗi sớm). Hook `useSaveResponse` có trong `api.ts` của PR #32 nhưng không trang nào gọi; autosave gọi thẳng `saveResponseRequest`.

## Lớp thiết kế Sprint 3 và thao tác

Cột "Thao tác" của trang React ghi các hook của `api.ts`, như ở bảng Sprint 2. Kiểu trả về là tên đối tượng trong `contracts/api.md` của feature; `RegradeOverview`, `RegradeOptions` lấy từ `features/results/api.ts` vì contract không đặt tên. Lớp đã có từ Sprint 2 chỉ ghi thao tác của Sprint 3.

| Lớp | Tầng | Thao tác |
|---|---|---|
| ClassResultsTab | Trang React (tab của trang lớp), 4f | `useClassResults(classId)`; nút "Export to Excel" là liên kết tới `GET /api/classes/:classId/results/export`, không có hook |
| ClassResultsPage | Trang React, gồm `PublishResultsDialog`, `ReleaseDialog`, `ResultsPager`, 4f | `useClassResults(classId)`, `useAssessmentResults(assessmentId, page)`, `usePublishResults(assessmentId)`, `useReleaseResponses(assessmentId)`, `useReleaseAnswers(assessmentId)` |
| AttemptResultPage | Trang React, gồm `ResultItemList`, 4f | `useAttemptResult(attemptId)` |
| MyResultsPage | Trang React, 4f | `useMyResults(page, classId)` |
| MyResultPage | Trang React, gồm `ResultItemList` và ReviewPanel, 4f | `useMyResult(attemptId)` |
| AssessmentEditorPage | Trang React, chỉ thao tác Sprint 3, 4f | `useReplaceAssessment()` (do `AssessmentActions` gọi) |
| ResultsController | Controller, module results, 4f | `listForClass(classId): AssessmentResultsOverview[]`, `listForAssessment(assessmentId, query): AttemptResultRow[]`, `getAttemptResult(attemptId): AttemptResultDetail`, `publish(assessmentId): PublishOutcome`, `listOwnResults(query): MyResultSummary[]`, `getOwnResult(attemptId): MyResultDetail`, `exportClassResults(classId): StreamableFile` |
| AssessmentReleaseController | Controller, module assessments, 4f | `releaseResponses(assessmentId): ReleaseState`, `releaseAnswers(assessmentId): ReleaseState` |
| AssessmentsController | Controller, module assessments, chỉ thao tác Sprint 3, 4f | `replace(assessmentId): ReplacementResult`, `publish(assessmentId): AssessmentDetail` (đổi: bản thay thế hủy đề gốc) |
| ResultsService | Service, module results, 4f | `listForClass(classId, actor): AssessmentResultsOverview[]`, `listForAssessment(assessmentId, actor, query): AttemptResultRow[]`, `getAttemptResult(attemptId, actor): AttemptResultDetail`, `listOwnResults(student, query): MyResultSummary[]`, `getOwnResult(attemptId, student): MyResultDetail`, `publish(assessmentId, actor): PublishOutcome`, private `publishIn(tx, assessmentId, classId, actor)`, private `requireLecturer(classId, actor)`; thuộc tính `prisma`, `classes` |
| ResultsExportService | Service, module results, 4f | `exportClassResults(classId, actor): ExportedWorkbook`, private `dateStamp(): String`; thuộc tính `prisma`, `classes`, `clock` |
| AssessmentReleaseService | Service, module assessments, 4f | `releaseResponses(assessmentId, actor): ReleaseState`, `releaseAnswers(assessmentId, actor): ReleaseState`, private `release(assessmentId, actor, which): ReleaseState`; thuộc tính `prisma`, `clock`, `classes`; giữ `AssessmentsService` |
| AssessmentsService | Service, module assessments, chỉ thao tác Sprint 3, 4f | `replace(assessmentId, actor): ReplacementResult`, `publish(assessmentId, actor): AssessmentDetail`, private `cancelReplaced(tx, originalId, actor, now)` |
| result-queries | Hàm, module results (`result-queries.ts`), 4f | `attemptRows(db, assessmentId, page): AttemptRows`, `selectedAttemptIds(db, assessmentId): String[]`, `figures(db, assessmentId): Figures`, `overview(db, classId): OverviewRow[]`, `ownPublished(db, studentId, query): OwnResultRows`, `ownPublishedOne(db, studentId, attemptId): OwnResultRow [0..1]`, `exportRows(db, classId): ExportRows` |
| result-locks | Hàm, module results (`result-locks.ts`), 4g1 | `lockAssessmentResults(tx, assessmentId)`: `pg_advisory_xact_lock` theo khóa `(20090, hash của id đề)`; hộp xám ở 4f |
| ReviewPanel | Phần của MyResultPage, 4g1 | `useAttemptReviewState(attemptId)`; mở RequestReviewDialog |
| RequestReviewDialog | Hộp thoại React, 4g1 | `useRequestReview(attemptId)` |
| ReviewRequestsTab | Trang React (tab của trang lớp), 4g1 | `useClassReviewRequests(classId, status, page)`; mở DecideReviewDialog |
| DecideReviewDialog | Hộp thoại React, 4g1 | `useAttemptResult(attemptId)`, `useDecideReview()` |
| RegradePage | Trang React, 4g1 | `useRegrades(assessmentId)`, `useRegradeOptions(itemId)`, `useRegrade(assessmentId)` |
| ReviewRequestsController | Controller, module results, 4g1 | `requestReview(attemptId, dto): ReviewRequest`, `listForAttempt(attemptId): AttemptReviewState`, `listForClass(classId, query): ReviewRequest[]`, `decide(requestId, dto): ReviewRequest` |
| RegradesController | Controller, module results, 4g1 | `list(assessmentId): RegradeOverview`, `options(itemId): RegradeOptions`, `regrade(assessmentId, dto): RegradeOutcome` |
| ReviewRequestsService | Service, module results, 4g1 | `requestReview(attemptId, dto, student): ReviewRequest`, `listForAttempt(attemptId, user): AttemptReviewState`, `listForClass(classId, actor, query): ReviewRequest[]`, `decideReview(requestId, dto, actor): ReviewRequest`, private `decideIn(tx, request, classId, dto, actor)`, private `firstPublishedAt(db, attemptId): DateTime [0..1]`, private `requireLecturer(classId, actor)`; thuộc tính `prisma`, `classes`, `clock`; giữ `ResultCorrectionService`, `NotificationsService` |
| ResultCorrectionService | Service, module results, 4g1 | `correct(tx, input): CorrectionOutcome`, private `newMarks(current, changes)`, private `audit(tx, input, outcome)`; không có thuộc tính |
| RegradeService | Service, module results, 4g1 | `listForAssessment(assessmentId, actor): RegradeOverview`, `listOptions(itemId, actor): RegradeOptions`, `regrade(assessmentId, dto, actor): RegradeOutcome`, private `regradeIn(tx, assessmentId, classId, item, dto, actor)`, private `checkCorrectedVersion(tx, item, toId)`, private `requireLecturer(classId, actor)`; thuộc tính `prisma`, `classes`; giữ `ResultCorrectionService`, `NotificationsService` |
| review-window | Hàm, module results (`review-window.ts`), 4g1 | `reviewDeadline(firstPublishedAt): DateTime`; hằng `REVIEW_WINDOW_DAYS = 7` |
| marking-basis | Hàm, module results (`marking-basis.ts`), 4g1 | `effectiveMarkingVersions(tx, assessmentId): Map<String, String>`, `loadVersionKey(tx, questionVersionId): VersionKey`, `translateAnswer(answer, deliveredOptions, markingOptions): Answer` |
| ExceptionsPage | Trang React, 4g2 | `useExceptions(assessmentId, page)`; mở RecordExceptionDialog |
| RecordExceptionDialog | Hộp thoại React, 4g2 | `useAssessmentAttempts(assessmentId)`, `useRecordException(assessmentId)` |
| ExceptionsController | Controller, module attempts, 4g2 | `list(assessmentId, query): AssessmentException[]`, `record(assessmentId, dto): AssessmentException` |
| ExceptionsService | Service, module attempts, 4g2 | `listForAssessment(assessmentId, actor, query): AssessmentException[]`, `record(assessmentId, dto, actor): AssessmentException`, private `findTarget(assessmentId, dto, actor)`, private `recordIn(tx, assessmentId, target, dto, actor)`, private `checkExtraAttempt(assessment, dto, now)`, private `linkedAttempt(tx, assessmentId, enrollmentId, dto): String [0..1]`, private `report(tx, exceptionId, assessmentId, target, dto, attemptId, actor)`; thuộc tính `prisma`, `classes`, `clock`; giữ `NotificationsService` |
| AttemptsController | Controller, module attempts, chỉ thao tác Sprint 3, 4g2 | `listMine(query): StudentAssessment[]` (thêm `makeupUntil`), `getMine(assessmentId): StudentAssessment`, `submit(attemptId, dto): AttemptConfirmation` (thân `{ automatic }`) |
| AttemptsService | Service, module attempts, chỉ thao tác Sprint 3, 4g2 | `submit(attemptId, student, options): AttemptConfirmation`, `listMyAssessments(student, query): StudentAssessment[]`, `getMyAssessment(assessmentId, student): StudentAssessment`, private `toStudentAssessments(rows, student)` |
| attempt-statements | Hàm, module attempts, chỉ thao tác Sprint 3, 4g2 | `finalizeAttempt(db, attemptId, options): FinalizedAttempt [0..1]` (S3, thêm tùy chọn `automatic`) |
| attempt-views | Hàm, module attempts (`attempt-views.ts`), chỉ hai hàm của Sprint 3, 4g2 | `makeupUntil(windows, now): DateTime [0..1]`, `toStudentAssessment(row, attempts, extraAttempts, now, makeupEnd): StudentAssessment` |

Quan hệ chính: trang phụ thuộc controller qua hook; ClassResultsPage mở PublishResultsDialog và ReleaseDialog, ReviewRequestsTab mở DecideReviewDialog, ReviewPanel mở RequestReviewDialog, ExceptionsPage mở RecordExceptionDialog; DecideReviewDialog và RecordExceptionDialog còn phụ thuộc `ResultsController` (đọc một attempt, đọc các attempt của đề). Controller giữ tham chiếu tới service của nó; ResultsController giữ cả ResultsService và ResultsExportService. ResultsService giữ NotificationsService, phụ thuộc result-queries, result-locks (hộp xám ở 4f) và Result; ResultsExportService phụ thuộc result-queries; AssessmentReleaseService giữ AssessmentsService (kiểm quyền qua `responsibleAccess`) và phụ thuộc Assessment; AssessmentsService phụ thuộc Assessment. ReviewRequestsService và RegradeService cùng giữ ResultCorrectionService và NotificationsService, cùng phụ thuộc result-locks; ReviewRequestsService phụ thuộc review-window và ReviewRequest; RegradeService phụ thuộc marking-basis, grading-input, grading.rules (4e) và RegradeDecision; ResultCorrectionService phụ thuộc Result và ResultItemMark. ExceptionsService giữ NotificationsService và phụ thuộc AssessmentException; AttemptsService phụ thuộc attempt-statements và attempt-views; attempt-statements phụ thuộc Attempt. Mọi service giữ `prisma` và `classes` hoặc `clock` như thuộc tính, theo cách của 4b đến 4e.

Chưa vẽ trong 4f đến 4g2: các file `result-views.ts`, `review-request-views.ts` (đổi hàng của Prisma thành đối tượng của API), `version-keys.ts` (`loadVersionKeys`, `frozenKey`, dựng đáp án của một phiên bản câu hỏi, dùng cho `marking-basis` và `grading-input`), `route-id.ts` và `Id` của controller (kiểm id trong đường dẫn, id sai trả 403); DTO và module NestJS; hàm `auditAssessment` và các dòng `audit_logs` (AuditLog thuộc feature 012, giữ như đã lên kế hoạch); các phần giao diện chỉ hiển thị (`ResultItemList`, `ResultsPager`, `result-parts.tsx`, `LinkedAssessmentLine`). Lớp của feature 011 và 012 xem bảng ngày 2026-12-01.
