# Class Diagram

Vẽ ngày 2026-11-11. Sơ đồ 1 đến 3 là lớp ứng dụng (application classes): domain model, không phải lược đồ vật lý, mỗi lớp có thuộc tính chính và các thao tác nghiệp vụ. Sơ đồ 4a và 4b là lớp giải pháp (solution classes) của Sprint 1: trang React, controller, service và hạ tầng của API NestJS. Sơ đồ 4c, 4d và 4e (vẽ ngày 2026-11-29) là lớp giải pháp của Sprint 2: ngân hàng câu hỏi, soạn và duyệt đề, làm bài và chấm điểm. Nhóm chưa duyệt. ERD ở [ERD](erd.md) được đối chiếu lại với mô hình này trước khi chốt.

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
- Riêng sơ đồ 4a đến 4e: đường liền có mũi tên hở là association có hướng (lớp ở gốc giữ tham chiếu tới lớp ở đầu mũi tên, NestJS inject qua constructor); đường đứt có mũi tên hở là dependency (gọi, tạo, nhận hoặc trả về); đường đứt có tam giác rỗng là realization (lớp cài đặt interface)
- Riêng sơ đồ 4c đến 4e: hộp «utility» là một file chỉ gồm hàm (không có lớp), tên hộp là tên file. Ngăn thao tác của một trang React ghi các hook của `api.ts` mà trang và các hộp thoại, phần con của nó gọi; mỗi hook gửi một request tới controller mà trang phụ thuộc. Hook đọc dữ liệu của Sprint 1 (`useSession`, `useCourses`, `useClass`, `useClasses`) và hook giao diện `useRoleView` không ghi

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

| Feature | Module | Lớp mới theo plan |
|---|---|---|
| 009 Công bố kết quả | `results`, `assessments` | `ResultsController`, `ResultsService`, `ResultsExportService`, `AssessmentReleaseController`, `AssessmentReleaseService`; trang `ClassResultsPage`, `AttemptResultPage`, `MyResultsPage`, `MyResultPage`; tab `ClassResultsTab`; hộp thoại `PublishResultsDialog`, `ReleaseDialog` |
| 010 Phúc khảo, chấm lại, ngoại lệ | `results` (phúc khảo, chấm lại), `attempts` (ngoại lệ) | `ReviewRequestsController`, `ReviewRequestsService`, `ResultCorrectionService`, `RegradesController`, `RegradeService`, `ExceptionsController`, `ExceptionsService`; trang `RegradePage`, `ExceptionsPage`; tab `ReviewRequestsTab` và `ReviewPanel` của `MyResultPage`; hộp thoại `RequestReviewDialog`, `DecideReviewDialog`, `RecordExceptionDialog` |
| 011 Thông báo và tiến độ | `notifications` | `NotificationsController`, `AnnouncementsController`, `AnnouncementsService`, `DeadlineReminderJob`, `ProgressController`, `ProgressService`; trang `NotificationsPage`, `MyProgressPage`; `NotificationBell`, tab `AnnouncementsTab`, `ParticipationTab`; hộp thoại `PostAnnouncementDialog` |
| 012 Audit log và sao lưu | `admin` | `AuditLogController`, `AuditLogService`, `BackupController`, `BackupService`; trang `AuditLogPage`, `BackupPage`; hộp thoại `AuditEntryDialog` |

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
