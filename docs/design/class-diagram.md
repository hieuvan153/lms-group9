# Class Diagram

Vẽ ngày 2026-11-11. Sơ đồ 1 đến 3 là lớp ứng dụng (application classes): domain model, không phải lược đồ vật lý, mỗi lớp có thuộc tính chính và các thao tác nghiệp vụ. Sơ đồ 4a và 4b là lớp giải pháp (solution classes) của Sprint 1: trang React, controller, service và hạ tầng của API NestJS. Nhóm chưa duyệt. ERD ở [ERD](erd.md) được đối chiếu lại với mô hình này trước khi chốt.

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
- Riêng sơ đồ 4a, 4b: đường liền có mũi tên hở là association có hướng (lớp ở gốc giữ tham chiếu tới lớp ở đầu mũi tên, NestJS inject qua constructor); đường đứt có mũi tên hở là dependency (gọi, tạo, nhận hoặc trả về); đường đứt có tam giác rỗng là realization (lớp cài đặt interface)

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

## Chia sơ đồ

| Sơ đồ | Lớp vẽ chi tiết |
|---|---|
| 1 Người dùng và lớp học | User, RoleAssignment, StudentProfile, LecturerProfile, Department, AcademicTerm, Course, Class, Enrollment, EnrollmentStatusChange, TeachingAssignment |
| 2 Học liệu và đề kiểm tra | Material, MaterialVersion, MaterialPublication, MaterialPublicationVersion, QuestionBank, BankGrant, Question, QuestionVersion, QuestionOption, AcceptedAnswer, Assessment, AssessmentItem, AssessmentApproval |
| 3 Làm bài và kết quả | Attempt, Response, AssessmentException, Result, ResultItemMark, RegradeDecision, ReviewRequest, Announcement, NotificationEvent, Notification, AuditLog |
| 4a Lớp thiết kế Sprint 1: đăng nhập và phân quyền | SignInPage, AuthController, AuthService, MicrosoftOidcClient, Session, SessionGuard, RolesGuard, ClassPolicy, UsersService, PrismaService |
| 4b Lớp thiết kế Sprint 1: lớp học và học liệu | MyClassesPage, RosterPage, PublishMaterialPage, ClassMaterialsPage, ClassesController, ClassesService, EnrollmentsService, RosterImportService, MaterialsController, MaterialsService, FileStorage, LocalVolumeStorage |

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
| ClassPolicy | Service, module policy | `canManageRoster(user, classId): Boolean`, `isResponsibleLecturer(user, classId): Boolean`, `isTeaching(userId, classId): Boolean`, `hasActiveEnrollment(userId, classId): Boolean`, `canViewMaterial(user, publication): Boolean` |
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
