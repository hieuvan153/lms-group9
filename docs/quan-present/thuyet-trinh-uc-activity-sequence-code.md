# KỊCH BẢN THUYẾT TRÌNH (UC → ACTIVITY → SEQUENCE → DEMO) & CẨM NANG ÁP VÀO CODE `lms-group9`

> Tài liệu phục vụ trực tiếp cho buổi bảo vệ/thuyết trình đồ án LMS Nhóm 9 theo đúng format:
> **CRUD thực thể nền → Đi từng Use Case (Giải thích UC → Luồng nghiệp vụ ở Activity/State → Luồng chạy trong hệ thống ở Sequence) → Demo thực tế → Đỡ câu hỏi nghiệp vụ khi cô ngắt ngang hoặc quay lại từng slide.**

---

## PHẦN 1. DẠY NHANH BẢN CHẤT 4 LOẠI SƠ ĐỒ & CÁCH ÁP THẲNG VÀO CODE NÀY

Trước khi cầm slide nói, bạn cần nắm chắc **mối liên hệ 1-1** giữa sơ đồ thiết kế và code thật trong `lms-group9`. Nắm được khung này thì cô có chỉ bất kỳ slide nào hay cắt ngang giữa chừng, bạn vẫn trả lời trôi chảy mà không cần học thuộc lòng.

### 1.1. Bốn câu hỏi ứng với 4 loại sơ đồ

| Loại sơ đồ | Trả lời câu hỏi gì? | Khi thuyết trình nói trọng tâm gì? | Áp vào code `lms-group9` nằm ở đâu? |
|---|---|---|---|
| **Use Case (UC)** | **AI** (Actor) dùng hệ thống để làm **VIỆC GÌ**? | Nêu đúng Actor (Student, Lecturer, Responsible Lecturer, Lead Lecturer, Admin, Microsoft, Scheduler), mục tiêu, tiền điều kiện và luật BR chi phối. | Danh sách màn hình ở `frontend/src/features/*` và danh sách endpoint ở `backend/src/*/*.controller.ts`. |
| **Activity Diagram** | **LUỒNG NGHIỆP VỤ** đi qua những bước nào, ai làm bước nào (swimlane), **RẼ NHÁNH / TỪ CHỐI** ở đâu? | Chỉ ra các điểm hình thoi (decision): khi nào đi tiếp luồng chính, khi nào bị chặn (ví dụ: sai quyền, thiếu cấu hình, quá hạn). | Các bước kiểm tra trong `*.service.ts`, `policy/*.service.ts` và các nhánh từ chối trong `database/02_business_rules.sql`. |
| **State Diagram** | **VÒNG ĐỜI** của 1 bản ghi chuyển trạng thái thế nào? Trạng thái nào là **ĐÓNG BĂNG / CUỐI**? | Nói rõ: từ trạng thái A sang B cần sự kiện gì + điều kiện gì; trạng thái nào không quay ngược được (`approved`, `published`, `cancelled`, `accepted/rejected`). | Các `enum` trong `database/01_schema.sql` (`class_status`, `question_version_status`, `assessment_status`, `attempt_status`, `review_status`...) + trigger chặn chuyển trạng thái sai trong `database/02_business_rules.sql`. |
| **Sequence Diagram** | Bên trong hệ thống, **CÁC LỚP GỌI NHAU THEO THỨ TỰ NÀO**? | Đọc từ trái sang phải theo từng lifeline: `React Page/Hook → Controller → Policy/Service → PrismaService (PostgreSQL) → Trả kết quả`. | Đọc đúng theo đường gọi thật: `frontend/.../api.ts` → `backend/.../*.controller.ts` → `*.service.ts` → `prisma` / SQL trigger. |

### 1.2. "Đặc sản kiến trúc" của `lms-group9` (nói ra là ăn điểm cứng)

Hệ thống chia **3 tầng logic** (Presentation: React SPA qua Caddy; Application: NestJS Modular Monolith; Data: PostgreSQL 18 + File Storage Volume) và áp dụng triết lý **phòng thủ nhiều lớp (Defense-in-Depth)** cực kỳ rõ ràng:

1. **Frontend không quyết định quyền hay thời gian:**
   - Nút bấm bị ẩn trên UI (ví dụ tác giả câu hỏi không thấy nút *Approve*, hoặc sinh viên không thấy trang *Audit log*) chỉ để trải nghiệm gọn hơn.
   - Quyền thật luôn bị chặn ở Server (`SessionGuard` → `RolesGuard` → `*Policy`), thời gian thật luôn lấy từ đồng hồ PostgreSQL (`DbClock.now()` / `statement_timestamp()`).
2. **Tách bạch "AI được làm" (Service/Policy) và "LUẬT DỮ LIỆU" (PostgreSQL Trigger):**
   - `backend/src/policy/` kiểm tra quyền theo phạm vi: `ClassPolicy` (dạy lớp nào, có phải giảng viên phụ trách không), `BankPolicy` (`use < author < manage`), `AssessmentPolicy` (có phải trưởng nhóm chuyên môn của học phần không).
   - `database/02_business_rules.sql` chứa các trigger và constraint bảo vệ toàn vẹn nghiệp vụ ở tầng DB. Khi vi phạm, trigger ném lỗi có tiền tố `[mã_luật]` (ví dụ `[ck_question_versions_reviewer_not_author]`, `[responses_attempt_open]`).
   - `backend/src/prisma/db-error.ts` bắt lỗi Prisma, dùng Regex đọc `[mã_luật]` rồi dịch thành **HTTP 409 Conflict** kèm thông báo dễ hiểu (`ruleRefused`) trả về cho React.
3. **Không xóa cứng dữ liệu học thuật (Immutable / Versioning / Append-only):**
   - Sửa câu hỏi = tạo `question_versions` mới, bản đã duyệt bị khóa cứng.
   - Sửa điểm (phúc khảo/chấm lại) = tạo `results` version `n + 1`, giữ nguyên lịch sử bản cũ.
   - Hết dùng câu hỏi = `retire` phiên bản hoặc `archive` câu hỏi, không `DELETE`.
   - `audit_logs` là bảng chỉ cho phép thêm (`append-only`), ngay cả role DB của ứng dụng (`database/setup/app_role.sql`) cũng không có quyền `UPDATE/DELETE`.

---

## PHẦN 2. CẤU TRÚC SLIDE & NỘI DUNG THUYẾT TRÌNH CHI TIẾT

### MỞ ĐẦU (1–2 phút): Bức tranh tổng thể & CRUD thực thể nền

**Nội dung nói:**
- Hệ thống LMS hỗ trợ quản trị đào tạo, phân phối học liệu, ngân hàng câu hỏi, thi trắc nghiệm trực tuyến có chấm tự động, công bố điểm – phúc khảo và kiểm toán (63 Use Cases, 23 Business Rules BR1–BR23, chia 3 sơ đồ UC).
- **Phân biệt hai loại chức năng:**
  1. **Nhóm CRUD thực thể danh mục nền (không cần vẽ Activity/Sequence dài):** Quản lý Học phần (`Courses`), Học kỳ (`Terms`), Lớp học phần (`Classes`), Phân công giảng dạy (`Teaching Assignments`), Tài khoản & Vai trò (`Accounts`, `Roles`).
     - *Lưu ý nghiệp vụ ngay cả ở CRUD nền:*
       - Không xóa cứng dữ liệu học thuật (BR15).
       - Luôn phải còn ít nhất **1 Admin đang hoạt động** — hệ thống chặn trường hợp Admin cuối cùng tự khóa hoặc 2 Admin khóa lẫn nhau cùng lúc (BR1).
       - Lớp chỉ được chuyển từ `draft → active` khi có **đúng 1 Responsible Lecturer** (BR16, State 1); lớp `closed` là chỉ đọc cho mọi thao tác mới.
  2. **Nhóm luồng nghiệp vụ lõi (8 luồng chính dưới đây):** Mỗi luồng đi đúng mạch **UC → Activity/State (nghiệp vụ) → Sequence (đi trong hệ thống)**.

---

### LUỒNG 1: ĐĂNG NHẬP & PHÂN QUYỀN (UC-1, UC-2, UC-3 | BR1, BR22)

- **Sơ đồ dùng trên slide:** Use Case 1 (`use-case-1-quan-tri-lop-hoc-va-hoc-lieu.svg`) → Sequence 1 (`sequence-1-dang-nhap.svg`).

**1. Giải thích UC:**
- **Actor:** `User` (Student, Lecturer, Admin) + Actor phụ `Microsoft identity platform` (Entra ID).
- **Mục tiêu:** Xác thực người dùng vào hệ thống, cấp phiên làm việc (session) và phân đúng phạm vi màn hình theo vai trò.
- **Luật nghiệp vụ cốt lõi (BR22):**
  - Sinh viên và giảng viên đăng nhập bằng **Microsoft Entra ID (OpenID Connect — Authorization Code Flow)**.
  - **Không có tự đăng ký (self-registration):** Microsoft chỉ xác minh "bạn là ai", còn LMS chỉ cho vào nếu email đó **đã tồn tại sẵn trong bảng `users` với trạng thái `active`**.
  - Tài khoản Admin và tài khoản test dùng đăng nhập cục bộ (email + mật khẩu Argon2id); mật khẩu tạm bắt buộc đổi ở lần đăng nhập đầu; sai 5 lần/15 phút bị khóa tạm 15 phút (kể cả email không tồn tại, tránh dò tài khoản).
  - Tài khoản không tồn tại và tài khoản bị khóa (`suspended`) trả về **cùng một thông báo trung tính** (tránh lộ danh sách email).

**2. Luồng chạy trong hệ thống (Sequence 1) & Áp vào code:**
1. Người dùng bấm đăng nhập Microsoft trên `frontend/src/features/auth/SignInPage.tsx` → gọi `GET /api/auth/microsoft`.
2. `AuthController` tạo `state` (chống CSRF) và `nonce`, redirect `302` sang Microsoft Entra ID.
3. Sau khi xác thực, Microsoft redirect về `AuthController.handleCallback(code, state)` (`backend/src/auth/auth.controller.ts:30`).
4. `AuthService.completeSignIn` (`backend/src/auth/auth.service.ts:136`) kiểm tra `state`, gọi `MicrosoftOidcClient` (`backend/src/auth/microsoft-oidc.client.ts`) đổi `code` lấy `ID token`, giải mã lấy email.
5. Tra bảng `users` qua `PrismaService`: nếu tìm thấy user `active` → gọi `regenerate()` session (chống session fixation), đặt **HttpOnly cookie** (không lưu token ở `localStorage`), redirect về trang chủ và gọi `GET /api/me/classes`.
6. Ở mọi request tiếp theo: `SessionGuard` (`backend/src/auth/session.guard.ts`) xác thực cookie → `RolesGuard` (`backend/src/auth/roles.guard.ts`) kiểm vai trò → `*Policy` kiểm quyền chi tiết trên từng lớp/ngân hàng.

---

### LUỒNG 2: NHẬP DANH SÁCH LỚP / GHI DANH (UC-11, UC-12 | BR1, BR2, BR16)

- **Sơ đồ dùng trên slide:** Use Case 1 → Activity 1 (`activity-1-nhap-danh-sach-lop.svg`) + State 2 (`state-2-ghi-danh.svg`) → Sequence 2 (`sequence-2-nhap-danh-sach-lop.svg`).

**1. Giải thích UC:**
- **Actor:** `Admin` (hoặc `Responsible Lecturer` nếu đã được Admin ủy quyền quản lý roster).
- **Mục tiêu:** Nhập hàng loạt sinh viên vào lớp học phần từ file Excel và ghi nhận lịch sử ghi danh.

**2. Luồng nghiệp vụ (Activity 1 & State 2):**
- **Rẽ nhánh 1 (cấp file):** File hỏng / sai cấu trúc → từ chối toàn bộ file (HTTP 400).
- **Vòng lặp từng dòng (Row-by-row):** Hệ thống **không hủy cả file vì 1 dòng lỗi** — dòng hợp lệ vẫn được nhập, dòng lỗi bị ghi vào báo cáo kèm lý do.
  - Kiểm hợp lệ: thiếu/sai định dạng MSSV hoặc email; email thuộc về MSSV khác; hoặc **người đó đang được phân công dạy chính lớp này** (BR1: một người không thể vừa dạy vừa học cùng một lớp).
  - Kiểm tài khoản: chưa có tài khoản → tự động tạo mới với role `Student`.
  - Kiểm ghi danh: đã ghi danh rồi → bỏ qua (đặc biệt: nếu đang `suspended` hay `withdrawn`, import lại **không tự kích hoạt lại** sang `active` mà báo nguyên trạng thái hiện tại, tránh ghi đè quyết định kỷ luật/rút môn).
- **Đầu ra:** Bảng tổng kết (bao nhiêu dòng ghi danh mới, bao nhiêu tài khoản mới, bỏ qua, bị loại + số dòng lỗi).
- **Vòng đời ghi danh (State 2):** `active` ↔ `suspended` / `withdrawn` / `completed`. Mọi lần đổi trạng thái bằng tay đều bắt buộc có **lý do** và ghi thêm 1 dòng lịch sử. Sau khi ghi danh kết thúc, sinh viên mất quyền xem học liệu/làm bài mới nhưng **vẫn xem được điểm đã công bố của mình** (BR2).

**3. Luồng chạy trong hệ thống (Sequence 2) & Áp vào code:**
1. `frontend/src/features/classes/RosterPage.tsx` gọi hook `useImportRoster` (`frontend/src/features/classes/api.ts`) gửi file Excel lên `ClassesController.importRoster` (`backend/src/classes/classes.controller.ts:148`).
2. `RosterImportService.importRoster` (`backend/src/classes/roster-import.service.ts:77`) kiểm quyền qua `ClassPolicy`, đọc workbook qua `roster-workbook.ts`.
3. Lặp từng dòng: validate format → `findOrCreateStudent` → ghi `enrollments` + bảng lịch sử ghi danh qua `PrismaService`.
4. Tầng DB giữ luật cuối cùng bằng trigger `membership_exclusive` (chặn trùng vai trò dạy/học trong cùng lớp) và `enrollments_exclusive` trong `database/02_business_rules.sql`.

---

### LUỒNG 3: CÔNG BỐ & TẢI HỌC LIỆU (UC-16..20 | BR3, BR16, BR20)

- **Sơ đồ dùng trên slide:** Use Case 1 → Activity 2 (`activity-2-cong-bo-va-xem-hoc-lieu.svg`) + State 3 (`state-3-cong-bo-hoc-lieu.svg`) → Sequence 3 (`sequence-3-cong-bo-va-tai-hoc-lieu.svg`).

**1. Giải thích UC:**
- **Actor:** `Lecturer` (tạo học liệu, tải phiên bản mới), `Responsible Lecturer` (công bố, đổi phiên bản đang công bố, ẩn), `Student` (xem và tải học liệu).
- **Mục tiêu:** Phân phối học liệu có kiểm soát phiên bản, khung thời gian mở và bảo vệ tuyệt đối trước truy cập trái phép.

**2. Luồng nghiệp vụ (Activity 2 & State 3):**
- **Tải file lên:** Chỉ nhận PDF, Office, ảnh, zip (tối đa 50 MB) hoặc link ngoài. Tùy chọn "không cho tải xuống" chỉ bật được với PDF và ảnh (BR3).
- **Công bố:** Chỉ `Responsible Lecturer` công bố được; học liệu phải thuộc cùng học phần với lớp (`material_publications_same_course`) và lớp chưa đóng (`closed`). Đổi sang phiên bản mới là hành động tường minh và giữ lịch sử (State 3: `draft → published ↔ hidden`, không bao giờ xóa publication). Nếu công bố ngay (không hẹn giờ tương lai), hệ thống gửi thông báo cho sinh viên đang học.
- **Xem/Tải học liệu:** Sinh viên mở học liệu — kể cả khi copy **link trực tiếp (direct link)** dán sang trình duyệt khác — hệ thống đều chặn nếu: ghi danh không `active`, học liệu đang `draft/hidden`, hoặc chưa tới/đã qua khung giờ mở.

**3. Luồng chạy trong hệ thống (Sequence 3) & Áp vào code:**
1. **Công bố:** `PublishMaterialPage.tsx` → `usePublishMaterial` → `MaterialsController.publish` (`backend/src/materials/materials.controller.ts:92`) → `MaterialsService.publish` (`backend/src/materials/materials.service.ts:323`) kiểm `ClassPolicy.isResponsibleLecturer` → ghi `material_publications` + lịch sử + thông báo.
2. **Tải file:** `ClassMaterialsPage.tsx` mở URL `GET /api/publications/:id/file` → `MaterialsController.file` (`:147`) → `MaterialsService.openFile` (`:614`) kiểm tra quyền truy cập → chỉ khi hợp lệ mới đọc luồng nhị phân từ `LocalVolumeStorage` (`backend/src/materials/local-volume-storage.ts`). Thư mục lưu file **không hề public ra ngoài mạng**.

---

### LUỒNG 4: NGÂN HÀNG CÂU HỎI — SOẠN & DUYỆT CÂU HỎI (UC-26..30, UC-44, UC-45 | BR17)
*(Trọng tâm phần Quân trình bày & demo)*

- **Sơ đồ dùng trên slide:** Use Case 2 (`use-case-2-soan-de-va-lam-bai.svg`) → Activity 3 (`activity-3-soan-va-duyet-cau-hoi.svg`) + State 4 (`state-4-phien-ban-cau-hoi.svg`) → Sequence 7 (`sequence-7-soan-va-duyet-cau-hoi.svg`).

**1. Giải thích UC:**
- **Actor:** `Admin` (tạo ngân hàng, cấp quyền manage), `Lecturer` có quyền `author` hoặc `manage` (soạn/sửa câu hỏi), `Reviewer` là `Lecturer` có quyền `manage` **và không phải tác giả** (duyệt câu hỏi).
- **Mục tiêu:** Đảm bảo mọi câu hỏi đưa vào đề thi đều qua cơ chế **4 mắt (four-eyes principle)** và không thể bị âm thầm sửa sau khi đã duyệt.

**2. Luồng nghiệp vụ (Activity 3 & State 4):**
- **Phân quyền 3 mức trên ngân hàng:** `use < author < manage`. Không có quyền (hoặc ngân hàng không tồn tại) đều trả cùng lỗi `403 Not allowed` (tránh dò ID ngân hàng).
- **Soạn & Sửa:** Hỗ trợ 4 dạng trắc nghiệm chấm tự động: Single choice, Multiple answers (2–5 đáp án, chấm đúng tuyệt đối không điểm lẻ), True/False, Fill-in-the-blank (cấu hình phân biệt hoa/thường và khoảng trắng). Dạng câu cố định từ phiên bản 1, không đổi được.
  - **Mỗi lần bấm Save tạo một phiên bản `draft` mới** (`v1, v2, v3...`), không bao giờ ghi đè bản cũ. Nếu 2 người lưu cùng lúc, CSDL chặn bản thứ 2 bằng `409 uq_question_versions_no`.
- **Duyệt (Approve):** Kiểm tra 3 điều kiện chặt chẽ:
  1. Người duyệt có quyền `manage` trên ngân hàng.
  2. Phiên bản đang ở trạng thái `draft` (và câu hỏi chưa bị `archived`).
  3. **Người duyệt phải khác tác giả (`reviewer_id !== created_by`)** — BR17.
- **Vòng đời (State 4):** `draft → approved → retired` (một chiều, không quay ngược). Khi đã `approved`, nội dung & đáp án bị khóa cứng (`question_versions_immutable`), và **chỉ bản `approved` mới được chọn vào đề thi**. Khi không muốn dùng cho đề mới nữa thì `retire` phiên bản (hoặc `archive` câu hỏi) — các đề cũ và kết quả cũ vẫn nguyên vẹn.

**3. Luồng chạy trong hệ thống (Sequence 7) & Áp vào code:**
1. **Tạo câu hỏi:** `QuestionEditorPage.tsx` → `QuestionsController.create` → `QuestionsService.create` (`backend/src/assessments/questions.service.ts:132`): gọi `BankPolicy.require(actor, bankId, 'author')` → `validateAnswerKey` (`backend/src/assessments/answer-key.ts`) kiểm đáp án khớp dạng câu → nested `prisma.questions.create` tạo đồng thời `question` + `version_no = 1` trong 1 transaction.
2. **Sửa câu hỏi:** `QuestionsService.addVersion` (`:152`) kiểm `requireUnarchived`, lấy `_max.version_no + 1` và tạo phiên bản `draft` mới.
3. **Duyệt câu hỏi:** `QuestionPage.tsx` (UI ẩn nút Approve nếu bạn là tác giả, hiện chữ *"Written by you: another lecturer with the manage permission must approve it"*) → `QuestionsController.approve` → `QuestionsService.approve` (`:182`):
   - Kiểm `BankPolicy.require(..., 'manage')`, `current.status === 'draft'`, `current.created_by !== reviewer.id` (nếu trùng ném `409 ck_question_versions_reviewer_not_author`).
   - Chạy SQL `UPDATE question_versions SET status = 'approved', reviewed_by = ..., reviewed_at = statement_timestamp() WHERE id = ... AND status = 'draft'`.
   - Trigger DB kiểm tra lại đáp án (`question_versions_answer_key`) và người duyệt khác tác giả trước khi commit.

---

### LUỒNG 5: SOẠN, DUYỆT & CÔNG BỐ ĐỀ KIỂM TRA (UC-31..36, UC-43 | BR4, BR16, BR21)
*(Trọng tâm phần Quân trình bày & demo)*

- **Sơ đồ dùng trên slide:** Use Case 2 → Activity 4 (`activity-4-soan-duyet-va-cong-bo-de.svg`) + State 5 (`state-5-de-kiem-tra.svg`) + State 6 (`state-6-yeu-cau-duyet-de.svg`) → Sequence 4 (`sequence-4-soan-va-cong-bo-de.svg`) & Sequence 8 (`sequence-8-duyet-de-thi.svg`).

**1. Giải thích UC:**
- **Actor:** `Lecturer` (soạn nháp, thêm câu hỏi, trình duyệt), `Lead Lecturer` (trưởng nhóm chuyên môn duyệt đề giữa kỳ/cuối kỳ), `Admin` (ghi khung giờ thi cho đề giữa kỳ/cuối kỳ), `Responsible Lecturer` (công bố, hủy, thay thế đề).
- **Mục tiêu:** Soạn đề từ các câu hỏi đã duyệt, tách quy trình kiểm duyệt theo mức độ quan trọng của bài thi, và đóng băng đề khi công bố.

**2. Luồng nghiệp vụ (Activity 4, State 5 & State 6):**
- **Tạo nháp & Thêm câu hỏi:** Chỉ sửa được khi đề ở trạng thái `draft`. Mỗi câu thêm vào phải là phiên bản `approved`, giảng viên có quyền `use` trên ngân hàng, và **không lặp lại cùng một câu hỏi trong cùng một đề** (`uq_assessment_items_question`).
- **Rẽ nhánh quan trọng theo mục đích đề (BR21):**
  - **Quiz tuần / Quiz luyện tập:** Không cần duyệt → đi thẳng từ `draft → published`.
  - **Đề Giữa kỳ (`midterm`) / Cuối kỳ (`final`):** Bắt buộc qua 2 cửa:
    1. **Trình duyệt (`draft → pending_approval`):** `Lead Lecturer` của nhóm chuyên môn đọc toàn bộ đề kèm đáp án (ngoại lệ hợp lệ của BR21 dù không dạy lớp đó và không có quyền trên ngân hàng) rồi bấm `Approve` (đề sang `approved`) hoặc `Reject` kèm lý do bắt buộc (đề về lại `draft`). Giảng viên lớp cũng có thể rút đề đang chờ về `draft`, hoặc trả đề `approved` về `draft` để sửa (nhưng phải duyệt lại từ đầu).
    2. **Admin ghi khung giờ thi (Exam Window):** Khung giờ thi phải bao trọn `open_at` và `close_at` của đề (`ck_assessments_in_window`). Admin ghi khung thi **nhưng tuyệt đối không đọc được nội dung câu hỏi hay đáp án** (BR12). Sau khi công bố, khung thi bị khóa (`exam_window_locked`).
- **Công bố (Publish):** Chỉ `Responsible Lecturer` được bấm. UI hiển thị checklist *"Before publishing"* (đủ giờ mở/đóng, thời lượng, ít nhất 1 câu hỏi, có duyệt + khung thi nếu là đề thi), nhưng DB vẫn kiểm lại toàn bộ qua constraint/trigger. Công bố xong: **bộ câu hỏi, điểm số và cấu hình bị đóng băng hoàn toàn**, thông báo được gửi cho sinh viên đang học và ghi Audit Log.
- **Hủy & Thay thế:** Đề đã công bố sai thì không sửa trực tiếp mà công bố **đề thay thế** (`replaces_assessment_id`) — hệ thống hủy đề cũ trong cùng 1 transaction. Hủy đề thì mọi lượt đang làm dở cũng bị hủy.

**3. Luồng chạy trong hệ thống (Sequence 4 & Sequence 8) & Áp vào code:**
1. **Tạo & thêm câu:** `AssessmentEditorPage.tsx` → `AssessmentsController` → `AssessmentsService.createDraft` (`backend/src/assessments/assessments.service.ts:151`) kiểm `ClassPolicy.classRoleOf`; `addItem` (`:259`) kiểm `BankPolicy` (`use`) + từ chối câu `archived`, DB chặn câu chưa duyệt/trùng câu.
2. **Duyệt đề (Sequence 8):** `AssessmentApprovalsService.submitForApproval` (`backend/src/assessments/assessment-approvals.service.ts:54`) khóa dòng đề tránh deadlock rồi mở `approval_request`. Trưởng bộ môn mở `ExamApprovalsPage.tsx` / `ExamReviewPage.tsx` → `AssessmentApprovalsService.decide` (`:139`) kiểm `AssessmentPolicy.isLeadLecturerOfClass`, ghi quyết định vào `approval_requests` trước rồi mới đổi trạng thái đề sang `approved` hoặc `draft` + ghi `AuditLog`.
3. **Công bố (Sequence 4):** `AssessmentsService.publish` (`:453`) kiểm `responsibleAccess` → chạy 1 `prisma.transaction`: `updateMany` có điều kiện `status IN ('draft', 'approved')` → nếu là đề thay thế thì gọi `cancelReplaced` → gọi `NotificationsService.notify` cho toàn bộ sinh viên `active` → ghi `AuditLog` `assessment.publish`. Nếu vi phạm luật DB, trả `409` kèm mã luật (`assessments_have_items`, `ck_assessments_publish_ready`, `ck_assessments_exam_window`, `assessments_need_approval`, `assessments_class_closed`).

---

### LUỒNG 6: LÀM BÀI, LƯU TỰ ĐỘNG, TỰ NỘP & CHẤM TỰ ĐỘNG (UC-37..42 | BR5–BR8, BR17, BR23)

- **Sơ đồ dùng trên slide:** Use Case 2 → Activity 5 (`activity-5-lam-bai-va-cham-diem.svg`) + State 7 (`state-7-luot-lam-bai.svg`) → Sequence 5 (`sequence-5-lam-bai-va-nop-bai.svg`) & Sequence 9 (`sequence-9-tu-nop-va-cham-bai.svg`).

**1. Giải thích UC:**
- **Actor:** `Student` (xem lịch thi, bắt đầu/tiếp tục lượt, làm bài, nộp bài) + Actor phụ `Scheduler` (2 job chạy nền: tự nộp bài quá hạn và chấm bài tự động).
- **Mục tiêu:** Đảm bảo công bằng về thời gian, chịu lỗi khi rớt mạng/F5, không lộ đáp án về trình duyệt, chốt bài đúng 1 lần và tách biệt chấm bài khỏi thao tác nộp bài.

**2. Luồng nghiệp vụ (Activity 5 & State 7):**
- **Bắt đầu / Tiếp tục (Start / Resume):**
  - Nếu đã có lượt `in_progress` → mở lại đúng lượt đó, giữ nguyên deadline (mỗi SV tối đa 1 lượt đang làm cho 1 đề).
  - Nếu mở lượt mới → kiểm tra: trong khung giờ mở (hoặc khung thi bù từ ngoại lệ), còn số lượt (`assessed` mặc định 1 lượt; `practice` nhiều lượt lấy điểm cao nhất), lớp & ghi danh còn `active`, đề đang `published`, đáp án chưa bị mở, và **xung đột lợi ích (BR17):** người đang có quyền trên ngân hàng câu hỏi của học phần không được làm bài.
  - `deadline = min(started_at + duration, close_at)`, tính bằng **giờ của PostgreSQL** (SV đổi giờ máy tính vô tác dụng).
  - Mỗi lượt có thứ tự câu hỏi và phương án trộn riêng (`deterministic` theo `attemptId`), F5 không bị đảo lại.
- **Lưu tự động (Autosave — BR7):**
  - Mọi câu trả lời gửi kèm `revision` tăng dần; request mạng đến chậm mang `revision` cũ bị bỏ qua (không ghi đè câu mới chọn).
  - Mất mạng → UI hiện *"Not saved"*, giữ câu trong hàng đợi và tự thử lại theo backoff (1s, 2s, 4s, 8s, 15s).
  - Hết giờ hoặc lượt đã chốt → DB từ chối bằng `409 responses_attempt_open`.
  - Nếu đề bị hủy trong lúc đang làm → lượt chuyển sang `cancelled`.
- **Nộp bài & Ngoại lệ giữa chừng (BR7, BR23):**
  - Chốt bài **đúng 1 lần** theo 1 trong 3 đường: SV bấm Submit (`submitted`), đồng hồ UI về 0 tự nộp (nếu vừa được gia hạn thêm giờ, server trả `409 deadline_extended` để UI cập nhật deadline mới và cho làm tiếp!), hoặc SV tắt máy thì `AutoSubmitJob` chốt `auto_submitted`.
  - **BR23 (Ghi danh đổi trong lúc đang làm bài):** SV bị `suspended/withdrawn` giữa giờ thi → lượt đang làm vẫn cho làm hết giờ, nhưng khi nộp hệ thống ghi Audit Log và báo cho `Responsible Lecturer`, đồng thời chặn không cho mở lượt mới.
- **Chấm tự động tách rời (Decoupled Grading — BR8):**
  - Nộp bài **không gọi trực tiếp** hàm chấm. `GradingJob` chạy định kỳ mỗi 10 giây, quét các lượt đã chốt chưa có kết quả → chấm theo đúng đáp án của `question_version` đã đóng băng trong đề → sinh **Result v1** ở trạng thái `graded` nhưng **chưa công bố** (`published_at = NULL`). Lợi ích: chấm chậm/lỗi không bao giờ làm treo hay hỏng thao tác nộp bài của SV.

**3. Luồng chạy trong hệ thống (Sequence 5 & Sequence 9) & Áp vào code:**
1. **Frontend:** `AttemptPage.tsx` dùng `useAutosave.ts` (`frontend/src/features/attempts/useAutosave.ts`) quản lý hàng đợi lưu, debounce 800ms cho câu điền khuyết, retry khi lỗi mạng.
2. **Backend làm bài:** `AttemptsService.startOrResume` (`backend/src/attempts/attempts.service.ts:75`), `saveResponse` (`:127`), `submit` (`:179`).
   - Kiểm xung đột lợi ích: `BankPolicy.hasGrantInCourse`.
   - Không lộ đáp án: `attempt-views.ts` chỉ `SELECT` cột đề bài và lựa chọn, tuyệt đối không đọc cột đáp án đúng.
   - Trộn đề theo lượt: `attempt-order.ts`.
3. **2 Background Jobs (Sequence 9):**
   - `AutoSubmitJob` (`backend/src/attempts/auto-submit.job.ts:14`, chu kỳ 30s): bước 1 hủy các lượt `in_progress` của đề đã bị hủy (`S5`), bước 2 chốt từng lô 200 lượt quá hạn dùng `FOR UPDATE SKIP LOCKED` (`S4`) để tránh xung đột với SV đang bấm nộp hoặc chạy đa tiến trình.
   - `GradingJob` (`backend/src/results/grading.job.ts:11`, chu kỳ 10s): gọi `GradingService.gradePending()` → `grading.rules.ts` chấm từng dạng câu → tạo Result v1.

---

### LUỒNG 7: CÔNG BỐ ĐIỂM, PHÚC KHẢO & SỬA ĐIỂM (UC-47..55 | BR10–BR13, BR19)

- **Sơ đồ dùng trên slide:** Use Case 3 (`use-case-3-ket-qua-va-thong-bao.svg`) → State 8 (`state-8-yeu-cau-phuc-khao.svg`) + State 9 (`state-9-ket-qua.svg`) → Sequence 6 (`sequence-6-cong-bo-diem-va-phuc-khao.svg`) & Sequence 10 (`sequence-10-phuc-khao-va-sua-diem.svg`).
*(Lưu ý khi thuyết trình: Sprint 3 tập trung vào máy trạng thái chặt chẽ nên dùng State 8 & State 9 thay cho Activity riêng, rồi vào thẳng Sequence 6 & 10).*

**1. Giải thích UC:**
- **Actor:** `Responsible Lecturer` (công bố điểm, mở bài làm/đáp án, xuất Excel, quyết định phúc khảo, chấm lại cả đề), `Supporting Lecturer` (chỉ xem danh sách kết quả và yêu cầu phúc khảo), `Student` (xem kết quả đã công bố của chính mình, gửi yêu cầu phúc khảo).

**2. Luồng nghiệp vụ (State 8 & State 9):**
- **3 nấc hiển thị độc lập (BR10):**
  1. *Publish results:* SV thấy tổng điểm (ghi `published_at` một lần, không gỡ được — `results_published_once`). Không công bố được nếu lớp đã đóng hoặc đề đã bị hủy.
  2. *Release responses:* SV xem lại câu hỏi và bài làm của mình.
  3. *Release answers:* SV xem đáp án đúng, điểm từng câu và giải thích — **chỉ mở được sau khi toàn bộ các ca thi (kể cả gia hạn/thi bù) đã kết thúc**.
- **Yêu cầu phúc khảo (State 8 — BR13):**
  - SV gửi yêu cầu cho cả bài hoặc 1 câu cụ thể kèm lý do trong hạn **đúng 7 × 24 giờ kể từ lần công bố đầu tiên** của lượt đó (sửa điểm sau này không reset lại hạn 7 ngày).
  - Mỗi mục tiêu chỉ có **tối đa 1 yêu cầu đang `open`** (`uq_review_requests_open`). Không có thao tác rút lại (`withdrawn`).
  - Không gửi mới được cho đề đã bị hủy, nhưng yêu cầu đã gửi từ trước vẫn được giải quyết kể cả sau khi hết hạn 7 ngày, đề bị hủy hay lớp đã đóng.
- **Quyết định phúc khảo & Phiên bản kết quả (State 9 — BR11):**
  - Chỉ `Responsible Lecturer` quyết định, luôn kèm ghi chú, quyết định xong là cuối cùng (`open → accepted | rejected`, không đổi lại).
  - **Reject:** Giữ nguyên điểm, gửi thông báo `review_decision` cho SV.
  - **Accept:** Phải có ít nhất 1 câu đổi điểm (`review_no_change`). Hệ thống **không sửa dòng điểm cũ** mà tạo **Result version `n + 1`** (`basis = 'review'`), công bố ngay nếu version `n` đã công bố, và gửi thông báo `review_decision`.
  - **Chống ghi đè điểm (Optimistic Concurrency):** Dialog gửi kèm `baseVersionNo` (số phiên bản GV đang nhìn). Nếu trong lúc GV đang gõ mà có đợt chấm lại tạo ra bản mới hơn → server chặn ngay bằng `409 result_changed`, buộc tải lại trang.
  - **Chấm lại hàng loạt (Regrade — BR19):** Khi phát hiện đáp án gốc sai, GV phụ trách chọn phiên bản câu hỏi sửa → `RegradeService` tạo thêm phiên bản kết quả mới cho toàn bộ lượt đã nộp của đề và chỉ gửi thông báo `result_corrected` cho những SV có tổng điểm đã công bố thay đổi.

**3. Luồng chạy trong hệ thống (Sequence 6 & Sequence 10) & Áp vào code:**
1. **Công bố điểm (Sequence 6):** `ClassResultsPage.tsx` → `ResultsService.publish` (`backend/src/results/results.service.ts:267`): chạy transaction 30s theo **thứ tự khóa chống deadlock**: khóa dòng lớp `FOR SHARE` → kiểm lại quyền `Responsible Lecturer` → khóa dòng đề `FOR SHARE` → lấy advisory lock của đề (`lockAssessmentResults` trong `result-locks.ts`) → khóa các lượt `submitted/auto_submitted` `FOR SHARE` → chạy 1 lệnh `UPDATE` ghi `published_by` (trigger đặt `published_at`) → gửi thông báo `result_published` + ghi `AuditLog`.
2. **SV xem điểm (Sequence 6):** `MyResultPage.tsx` → `ResultsService.getOwnResult` (`:229`) đọc qua SQL View `v_published_results` (`database/03_views.sql`). Xem của người khác / chưa công bố / không tồn tại đều trả `403 not_allowed`.
3. **Phúc khảo & Sửa điểm (Sequence 10):**
   - `RequestReviewDialog.tsx` → `ReviewRequestsService.requestReview` (`backend/src/results/review-requests.service.ts:56`): kiểm quyền qua `v_published_results`, kiểm đề chưa hủy, kiểm hạn 7 ngày bằng `DbClock.now(tx)`, ghi yêu cầu (DB tự chặn trùng bằng `uq_review_requests_open`).
   - `DecideReviewDialog.tsx` → `ReviewRequestsService.decideReview` (`:166`): khóa theo đúng lock order, `UPDATE ... WHERE status = 'open'` chống 2 lần bấm song song (`409 review_requests_final`), nếu Accept gọi `ResultCorrectionService.correct` (`backend/src/results/result-correction.service.ts:51`) kiểm `baseVersionNo` → ghi version `n + 1` + `AuditLog` (`result.correct` và `review_request.decide`) + thông báo trong cùng 1 transaction.

---

### LUỒNG 8: NGOẠI LỆ THI, THÔNG BÁO, AUDIT LOG & SAO LƯU (UC-23..25, UC-46, UC-56..63 | BR15, BR18, BR20)

- **Sơ đồ dùng trên slide:** Use Case 1, 2, 3 → State 7 (nhánh ngoại lệ), State 10 (`state-10-thong-bao.svg`), State 11 (`state-11-ban-sao-luu.svg`).

**Tóm tắt ngắn gọn để nói trước khi bước sang Demo:**
1. **Ngoại lệ thi (UC-46, BR18):** `ExceptionsService` (`backend/src/attempts/exceptions.service.ts`) hỗ trợ 3 loại tách biệt do `Responsible Lecturer` ghi kèm lý do:
   - *Time extension:* Cộng thêm phút vào deadline lượt đang làm (khóa `FOR UPDATE`); nếu chưa bắt đầu thì tự áp vào lượt kế tiếp bằng trigger `attempts_apply_extensions`.
   - *Extra attempt:* Cho thêm lượt (có thể mở khung thi bù riêng), cho phép đánh dấu thay thế lượt cũ (lượt cũ vẫn còn dữ liệu nhưng không tính điểm ở view `v_assessment_scores`).
   - *Cancellation:* Hủy một lượt làm bài (kể cả đã chốt, kể cả trong lớp đã đóng — vẫn tính là 1 lượt đã dùng, kết quả không còn hiệu lực).
2. **Thông báo & Nhắc hạn (UC-58..63, BR20):** `NotificationsService` ghi 1 `NotificationEvent` + N dòng `notifications` (trạng thái `unread → read` lưu riêng từng người nhận, không xóa — State 10). `DeadlineReminderJob` nhắc 1 lần khi đề còn ≤ 24h cho SV đang học chưa nộp.
3. **Audit Log (UC-23, BR15, BR12):** `AuditLogService` (`backend/src/admin/audit-log.service.ts:21`) ghi mọi thay đổi quan trọng (quyền, ghi danh, học liệu, đề thi, kết quả, phúc khảo, backup). **Chú ý bảo mật BR12:** Audit log kết quả chỉ lưu mã định danh và số phiên bản, **không lưu điểm số cũ/mới** để Admin không xem được điểm chi tiết của sinh viên. Bản ghi không thể sửa/xóa vì vừa có trigger DB vừa bị tước quyền `UPDATE/DELETE` trong `database/setup/app_role.sql`.
4. **Sao lưu & Khôi phục (UC-24, UC-25):** `BackupService` (`backend/src/admin/backup.service.ts:41`) cho Admin bấm tạo backup (gồm dump PostgreSQL + toàn bộ file học liệu). Trong lúc chạy ghi vào thư mục `.partial` (State 11: không liệt kê trên UI); xong cả 2 phần mới ghi `manifest.json` và đổi tên thành Complete; nếu lỗi thì xóa sạch `.partial` nên không bao giờ để lại bản backup hỏng. Khôi phục chạy qua script máy chủ `scripts/restore.sh` (không mở trang restore trên web để giảm rủi ro).

---

## PHẦN 3. KỊCH BẢN DEMO (6 PHÚT — NỐI NGAY SAU SLIDE)

**Câu chuyện xuyên suốt:** Một bài kiểm tra đi trọn vòng đời từ Ngân hàng câu hỏi → Công bố → SV làm & F5 → Tự chấm → Công bố điểm → Phúc khảo & sửa điểm v2 → Audit Log → Backup.

**Chuẩn bị trước giờ G (đọc `Quan/cacmail_sudungduoc.txt`):**
- Chạy reset + seed sạch tại `/Users/nguyenthithuy/Desktop/SE_PROJECT/lms-group9`:
  ```bash
  docker compose run --rm db-setup node dist/scripts/db-setup.js --reset --yes
  docker compose exec -T api node dist/scripts/seed.js
  ```
- Mở sẵn **3 phiên trình duyệt tách biệt** vào `https://localhost` (1: Chrome thường `l1@lms.test` - Giảng viên phụ trách; 2: Chrome ẩn danh `s1@lms.test` - Sinh viên; 3: Firefox hoặc Profile 2 `admin@lms.test` - Admin; hoặc tài khoản Microsoft đã chuẩn bị trong `cacmail_sudungduoc.txt`).
- Tạo sẵn nháp `Week 4 quiz` (3 câu đã duyệt: 2đ, 1đ, 2đ = 5đ) ở lớp `SE101-A`, **chưa công bố**.

| Bước | Tài khoản | Thao tác trên màn hình | Câu chốt nghiệp vụ nói với cô |
|---|---|---|---|
| **1** | GV (`l1`) | `Question banks` → `SE101 question bank` | Câu hỏi có phiên bản `draft/approved`; phải do giảng viên **khác tác giả** có quyền `manage` duyệt mới dùng được (BR17). |
| **2** | GV (`l1`) | `SE101-A` → `Assessments` → `Week 4 quiz` → chỉ checklist `Before publishing` → bấm `Publish` | Sau khi công bố, bộ câu hỏi, thang điểm và cấu hình bị đóng băng hoàn toàn (BR4). |
| **3** | SV (`s1`) | Bấm chuông thông báo → `Week 4 quiz` → `Start` → `Start attempt` | SV nhận thông báo tức thì; thời gian và deadline do server PostgreSQL giữ (BR5). |
| **4** | SV (`s1`) | Chọn 2 câu đầu đúng; câu 3 điền đúng chữ `stand-up meeting` → click ra ngoài chờ `Saved` → **bấm F5** | Mỗi câu trả lời được autosave kèm revision; F5 không mất bài, đồng hồ vẫn tiếp tục chạy và thứ tự câu hỏi giữ nguyên của riêng lượt này (BR7). |
| **5** | SV (`s1`) | Bấm `Submit` → `Submit attempt` | Chốt bài đúng một lần; nếu tắt máy hết giờ thì `AutoSubmitJob` tự nộp. |
| **6** | GV (`l1`) | `SE101-A` → `Results` → `Week 4 quiz` → mở bài `s1` (3/5 điểm) → quay ra bấm `Publish results` và `Release responses` | `GradingJob` chấm nền ra v1 (3/5 vì `stand-up meeting` chưa khớp key). Tách riêng công bố điểm và mở bài làm (BR10). |
| **7** | SV (`s1`) | Chuông → mở `Week 4 quiz` (thấy 3/5 và bài làm, chưa thấy đáp án) → `Request a review` cho câu điền khuyết kèm lý do | SV chỉ thấy bài của mình, có 7 ngày gửi phúc khảo cho từng câu hoặc cả bài (BR13). |
| **8** | GV (`l1`) | `SE101-A` → `Review requests` → `Decide` → sửa điểm câu 3 từ `0` lên `2`, chọn `Accept`, nhập ghi chú → `Save decision` | Chỉ giảng viên phụ trách quyết định; chấp nhận sinh **Result v2**, giữ nguyên v1 làm lịch sử (BR11). |
| **9** | SV (`s1`) | Chuông → mở kết quả mới | Điểm cập nhật `5/5`, gắn nhãn `Corrected (version 2)` và xem được lịch sử cả 2 phiên bản. |
| **10** | Admin | `Audit log` → lọc `Results` → mở `Details` dòng quyết định phúc khảo | Mọi thay đổi trọng yếu đều có vết ai làm – lúc nào; không lộ điểm số cho Admin (BR12) và không ai xóa/sửa được log (BR15). |
| **11** | Admin | `Backups` → `Start backup` | 1 nút sao lưu cả DB và file học liệu qua cơ chế `.partial` an toàn; khôi phục bằng script máy chủ. |

---

## PHẦN 4. BỘ CÂU HỎI "CÔ NGỨA MẮT LÀ HỎI NGAY" (XOÁY SÂU NGHIỆP VỤ) & CÁCH ĐỠ CHUẨN

> Kinh nghiệm: Cô hỏi không phải để đánh đố cú pháp code, mà để kiểm tra xem nhóm có **nghĩ tới góc khuất nghiệp vụ** và **code có thật sự làm đúng như sơ đồ không**. Khi trả lời, luôn theo công thức: **Chốt Có/Không → Giải thích lý do nghiệp vụ (BR) → Chỉ tên lớp/file/trigger trong code.**

### Nhóm A: Câu hỏi hay bị ngắt ngang khi thuyết trình Use Case & Actor

1. **Cô hỏi: *"Tại sao Responsible Lecturer và Lead Lecturer không làm thành 2 Role riêng trong bảng roles mà lại vẽ kế thừa từ Lecturer?"***
   - **Trả lời:** Vì đó là **quyền theo ngữ cảnh (scoped role)** chứ không phải chức danh cố định toàn trường. Một giảng viên có thể là `Responsible Lecturer` ở lớp SE101-A, nhưng chỉ là `Supporting Lecturer` ở lớp SE102-B, và là `Lead Lecturer` của bộ môn SE. Nếu biến thành role toàn cục sẽ bị lộ quyền sang lớp/môn khác.
   - **Bằng chứng code:** Bảng `teaching_assignments` (cột vai trò trên từng lớp) và `ClassPolicy.isResponsibleLecturer` / `AssessmentPolicy.isLeadLecturerOfClass` (`backend/src/policy/`).

2. **Cô hỏi: *"Sao trong Use Case không vẽ 'Check permission', 'Validate configuration' thành elip `«include»`?"***
   - **Trả lời:** Theo đúng chuẩn UML Requirement Modeling, kiểm tra quyền hay kiểm tra hợp lệ chỉ là bước xử lý bên trong hệ thống của một UC, không phải mục tiêu độc lập mang lại giá trị cho Actor. Nhóm chuyển chúng thành Note/tiền điều kiện trong SRS, và chỉ giữ `«include»` cho hành vi dùng chung thực sự từ 2 UC trở lên (như `Notify affected users`, `Correct score`).

3. **Cô hỏi: *"Tại sao một người có thể giữ nhiều role (vừa Lecturer vừa Student), vậy lỡ ông giảng viên tự ghi danh vào lớp mình dạy để xem đáp án rồi thi thì sao?"***
   - **Trả lời:** Nghiệp vụ trường đại học thực tế có nghiên cứu sinh / giảng viên học thêm lớp khác, nên cho phép user giữ nhiều role (BR1). Nhưng hệ thống chặn 2 tầng:
     1. **Cùng một lớp:** Trigger DB `membership_exclusive` cấm tuyệt đối việc vừa có `teaching_assignment` active vừa có `enrollment` active.
     2. **Cùng một học phần (BR17):** Dù dạy lớp khác, nếu user có bất kỳ quyền nào trên Ngân hàng câu hỏi của học phần đó, `BankPolicy.hasGrantInCourse` trả `409 attempt_conflict_of_interest` khi mở lượt thi.

### Nhóm B: Câu hỏi xoáy khi nói về Câu hỏi & Đề thi (Phần của Quân)

4. **Cô hỏi: *"Nếu tác giả sửa một câu hỏi đã duyệt rồi công bố đề mới thì đề cũ/điểm cũ của sinh viên khóa trước có bị sai theo không?"***
   - **Trả lời:** Không bao giờ. Câu hỏi đã `approved` bị khóa cứng (`question_versions_immutable`). Khi sửa, hệ thống tạo **phiên bản nháp mới** (`v2`). Đề thi tham chiếu trực tiếp tới **`question_version_id`** (không phải `question_id`), nên đề cũ và bài làm cũ vẫn giữ nguyên đề bài + đáp án của `v1`.
   - **Code:** `backend/src/assessments/questions.service.ts` (`addVersion`), `database/02_business_rules.sql`.

5. **Cô hỏi: *"Trong một khoa nhỏ chỉ có đúng 1 giảng viên dạy môn đó, quy định 'người duyệt phải khác tác giả' có bị tắc không?"***
   - **Trả lời:** Có lưu ý rất thực tế: theo BR17, để đảm bảo kiểm soát 4 mắt tránh sai sót đáp án, Admin cấp quyền `manage` trên ngân hàng cho ít nhất 1 giảng viên khác trong cùng bộ môn/nhóm chuyên môn (hoặc Trưởng nhóm chuyên môn) để review chéo. Đây là quy trình kiểm định chất lượng học thuật giống quy trình phản biện đề thi thật.

6. **Cô hỏi: *"Vì sao quiz tuần công bố thẳng được mà giữa kỳ/cuối kỳ lại bắt cả Trưởng bộ môn duyệt lẫn Admin ghi khung giờ thi?"***
   - **Trả lời:** Theo đúng phân cấp rủi ro học thuật (BR21, BR4):
     - Quiz tuần/luyện tập diễn ra thường xuyên, trọng số nhỏ → giao quyền chủ động cho `Responsible Lecturer` để không tạo nút thắt cổ chai.
     - Giữa kỳ/cuối kỳ ảnh hưởng điểm tổng kết và lịch thi toàn trường → `Lead Lecturer` kiểm soát chất lượng chuyên môn (có quyền xem đáp án), còn `Admin` (phòng Đào tạo) kiểm soát khung giờ thi chung (nhưng **không thấy đề/đáp án**, đảm bảo BR12).

7. **Cô hỏi: *"Đề đã công bố rồi phát hiện sai đề bài thì sửa thế nào? Tại sao không cho sửa thẳng?"***
   - **Trả lời:** Không cho sửa thẳng vì sinh viên thi trước và sinh viên thi sau sẽ làm 2 đề khác nhau, gây bất công và sai lệch dữ liệu chấm.
     - Nếu chỉ sai **đáp án chấm (answer key)** của câu đã làm → dùng chức năng **Regrade** (BR19): tạo phiên bản câu hỏi sửa, chấm lại hàng loạt tất cả bài đã nộp và sinh Result version mới.
     - Nếu sai **nội dung đề bài** cần đổi đề → dùng **Replace published assessment** (BR4): tạo đề thay thế kế thừa các câu vẫn `approved`, khi công bố đề mới sẽ tự động hủy đề cũ (và hủy các lượt đang làm dở) trong cùng 1 transaction.

### Nhóm C: Câu hỏi xoáy khi nói về Thi cử, Chấm điểm & Phúc khảo

8. **Cô hỏi: *"Sinh viên đổi đồng hồ trên laptop lùi lại 1 tiếng để làm bài lâu hơn được không?"***
   - **Trả lời:** Không. Đồng hồ đếm ngược trên React chỉ để hiển thị cho sinh viên nhìn. Mọi mốc `started_at`, `deadline_at`, thời điểm lưu câu trả lời và chốt bài đều do PostgreSQL đặt bằng đồng hồ server (`statement_timestamp()`). Lưu sau deadline bị trigger `responses_guard` từ chối ngay lập tức (`409 responses_attempt_open`).

9. **Cô hỏi: *"Sinh viên bấm F12 mở DevTools xem Network có thấy đáp án đúng lúc đang thi không?"***
   - **Trả lời:** Không. Ở tầng backend (`backend/src/attempts/attempt-views.ts`), truy vấn trả đề thi cho sinh viên chỉ chọn tường minh cột đề bài và nội dung lựa chọn, hoàn toàn không query trường đáp án đúng hay lời giải thích.

10. **Cô hỏi: *"Tại sao nộp bài xong không chấm luôn mà phải để `GradingJob` chạy nền mỗi 10 giây?"***
    - **Trả lời:** Để tách rời (decouple) 2 nghiệp vụ có mức ưu tiên khác nhau. Khi cả lớp 30–200 sinh viên bấm nộp cùng một giây cuối cùng, việc quan trọng nhất là **chốt thành công bài làm** nhanh và chắc chắn. Nếu chấm lỗi hoặc chậm mà gộp chung transaction với nộp bài thì sinh viên bị mất lượt nộp. Tách ra job nền giúp nộp bài cực nhanh, và nếu chấm gặp sự cố nhất thời thì 10 giây sau job tự quét chấm lại không sót bài nào.

11. **Cô hỏi: *"Đang thi giữa chừng mà phòng đào tạo khóa ghi danh (suspend) sinh viên đó thì sao? Cắt luôn bài đang làm à?"***
    - **Trả lời:** Không cắt ngang (BR23). Hệ thống chỉ kiểm tra ghi danh `active` lúc **bắt đầu lượt mới**. Lượt đang chạy vẫn được phép làm tới hết giờ để tránh tranh chấp dữ liệu dở dang, nhưng khi nộp hệ thống sẽ ghi Audit Log và gửi thông báo cảnh báo cho `Responsible Lecturer` tự xem xét (và giảng viên phụ trách có thể dùng ngoại lệ `Cancellation` để hủy lượt đó nếu cần).

12. **Cô hỏi: *"Hai giảng viên (hoặc 1 bên bấm Chấm lại, 1 bên bấm Chấp nhận phúc khảo) thao tác cùng lúc trên cùng 1 bài thi thì có bị ghi đè điểm nhau không?"***
    - **Trả lời:** Không. Hệ thống kết hợp 2 lớp bảo vệ:
      1. **Khóa bi quan có thứ tự cố định (Lock Ordering):** Các giao dịch liên quan đến điểm đều lấy khóa theo cùng 1 thứ tự (`classes FOR SHARE` → `assessments FOR SHARE` → `pg_advisory_xact_lock` theo `assessmentId` → `attempts FOR SHARE`) nên không bị ghi chồng và tránh deadlock (`backend/src/results/result-locks.ts`).
      2. **Khóa lạc quan (Optimistic Concurrency) ở phúc khảo:** Dialog gửi kèm `baseVersionNo` là phiên bản điểm GV đang xem; nếu vừa có đợt Regrade nâng lên phiên bản mới hơn, `ResultCorrectionService.correct` trả `409 result_changed` yêu cầu GV tải lại xem điểm mới trước khi quyết định.

13. **Cô hỏi: *"Lỡ sinh viên phúc khảo xong được tăng điểm, có được cộng thêm 7 ngày nữa để phúc khảo tiếp không?"***
    - **Trả lời:** Không (BR13). Hạn 7 × 24 giờ luôn tính từ **`firstPublishedAt`** (lần công bố đầu tiên của lượt làm bài đó, tính qua `MIN(published_at)`), không reset khi có phiên bản điểm sửa, tránh kéo dài vòng lặp phúc khảo vô hạn. Còn phía giảng viên thì không bị giới hạn 7 ngày: yêu cầu gửi đúng hạn vẫn giải quyết được sau đó.

14. **Cô hỏi: *"Admin có quyền cao nhất, vậy Admin có vào xem bài làm / sửa điểm / xóa Audit Log để che dấu vết được không?"***
    - **Trả lời:** Tuyệt đối không.
      - **Quyền riêng tư (BR12):** Role `ADMIN` bị chặn ngay ở `RolesGuard` trên các endpoint xem đề, bài làm, chấm điểm; trong Audit Log của kết quả cũng không lưu số điểm.
      - **Chống xóa log (BR15):** Bảng `audit_logs` vừa bị chặn `UPDATE/DELETE` bằng trigger DB, vừa bị tước quyền `UPDATE/DELETE` ở tài khoản PostgreSQL mà API sử dụng (`database/setup/app_role.sql`).

15. **Cô hỏi: *"Lớp đã đóng (`closed`) cuối kỳ rồi mà phát hiện sinh viên gian lận hoặc có đơn phúc khảo gửi từ trước thì xử lý thế nào?"***
    - **Trả lời:** Đóng lớp khóa mọi hành động tạo nội dung/công bố mới (BR16: không nhập roster, không công bố học liệu/đề/điểm, không đăng thông báo, không gia hạn/thêm lượt). Tuy nhiên, 3 ngoại lệ hậu kiểm vẫn được phép để đảm bảo công bằng học thuật:
      1. Quyết định đơn phúc khảo gửi trong hạn (và tạo Result version mới nếu chấp nhận).
      2. Chấm lại (Regrade) nếu phát hiện đáp án gốc sai.
      3. Ghi ngoại lệ **Hủy lượt làm bài (`cancellation`)** nếu phát hiện vi phạm quy chế thi (BR18).

---

## PHẦN 5. CHECKLIST LUYỆN NÓI TRƯỚC KHI LÊN SÂN KHẤU

- [ ] Mở sẵn đúng 3 nhóm hình trong `lms-group9/docs/design/images/` để chỉ trực tiếp khi cô hỏi:
  - UC: `use-case-1`, `use-case-2`, `use-case-3`
  - Activity: `activity-1` đến `activity-5` (đặc biệt `activity-3` và `activity-4` cho phần Quân)
  - Sequence: `sequence-1` đến `sequence-10` (đặc biệt `sequence-4`, `sequence-7`, `sequence-8` cho phần Quân)
- [ ] Nhớ quy tắc **1 câu UC → 2 câu Activity (luồng chính + nhánh từ chối) → 2 câu Sequence (đường đi qua tầng + chốt DB/Transaction)** để mỗi luồng chỉ mất 45–60 giây, không sa đà đọc từng mũi tên.
- [ ] Nhớ mở sẵn file `database/02_business_rules.sql`, `backend/src/assessments/questions.service.ts`, `backend/src/assessments/assessments.service.ts`, `backend/src/prisma/db-error.ts` trong IDE nếu cô yêu cầu show code chứng minh.
