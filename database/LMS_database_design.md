# Thiết kế CSDL quan hệ — LMS Nhóm 9

**Phạm vi.** Thiết kế dựa trên tab **Business Description** (ER1–ER13, nguồn chính thức), tài liệu **Pipeline và tech stack** (PostgreSQL, Prisma, autosave, deadline do server quyết định, nộp bài idempotent) và tab **Notes**: *một giảng viên làm trưởng nhóm chuyên môn, đề thi do giảng viên soạn và trưởng nhóm duyệt*. Quy trình làm theo slide *Entity Relationship Model*: tìm tập thực thể từ danh từ, tìm quan hệ từ động từ (loại và bậc), ánh xạ ERD sang lược đồ quan hệ, rồi kiểm tra chuẩn hóa.

**Kết quả.** Lược đồ có 38 bảng nghiệp vụ, 21 kiểu ENUM, 69 trigger cho luật liên bảng và 6 view cho dữ liệu dẫn xuất, đạt **3NF**. Script đã chạy trên PostgreSQL 18.7 với 200/200 ca kiểm thử đạt (lần gần nhất: 2026-11-24, sau thay đổi SCR-1 thêm dạng câu nhiều đáp án). Các kịch bản tranh chấp hai phiên đều cho kết quả đúng: autosave với nộp bài, công bố đề với thêm câu, kích hoạt lớp với bỏ giảng viên phụ trách, bắt đầu lượt với đình chỉ ghi danh hoặc đóng lớp, mở đáp án với bắt đầu lượt, công bố đề hoặc học liệu với đóng lớp. Bản này đã qua hai lượt review độc lập, đã sửa theo review và đã cập nhật theo sáu quyết định nghiệp vụ nhóm chốt ngày 2026-11-12 (mục 4).

---

## 1. Phân tích thực thể và mối quan hệ

### 1.1 Nguyên tắc thiết kế

| Nguyên tắc | Cách áp dụng |
|---|---|
| Không ghi đè lịch sử học vụ | Có bốn cách giữ lịch sử, tùy loại dữ liệu: **(a) phiên bản hóa** (`material_versions`, `question_versions`, `results`); **(b) dòng có hiệu lực theo thời gian** (`user_roles`, `teaching_assignments`, `question_bank_grants`); **(c) một danh tính kèm bảng lịch sử** (`enrollments` + `enrollment_status_history`, `material_publications` + `material_publication_versions`); **(d) nhật ký chỉ ghi thêm** (`audit_logs`). |
| Không xóa cứng | Dùng `archived_at`, `valid_to`, `revoked_at` hoặc trạng thái. FK mặc định là `RESTRICT`; vì FK chỉ chặn khi đã có dòng con, các bảng học vụ và quyết định còn có trigger cấm DELETE (danh sách ở mục 3.3). Chỉ đáp án của phiên bản câu hỏi *nháp* mới bị xóa dây chuyền (`CASCADE`). |
| Thuộc tính dẫn xuất không lưu | Giống thuộc tính *age* suy từ *dob* trong slide, các giá trị tổng điểm tối đa, kết quả hiện hành, điểm được chọn và tiến độ được tính bằng view. Ngoại lệ có chủ đích là `results.total_marks`, xem mục 3.4. |
| Luật được kiểm ở ba tầng | (1) FK, UNIQUE, CHECK và unique index một phần (khai báo); (2) trigger cho luật liên bảng không khai báo được nếu muốn giữ 3NF; (3) service NestJS cho quyền và chính sách cấu hình, ví dụ hạn phúc khảo 7 ngày. |
| Server giữ đồng hồ | Trigger gán theo giờ server, bỏ qua giá trị client gửi lên: `started_at`, `deadline_at`, `finalized_at` của lượt làm; `saved_at` của câu trả lời; `published_at` của đề; `reviewed_at`, `published_at` của kết quả; `closed_at` của yêu cầu xem xét; `requested_at` của yêu cầu duyệt đề; `changed_at` của hai bảng lịch sử. Các mốc còn lại (`approved_at`, `decided_at`, `submitted_at`, `granted_at`, `revoked_at`, `answers_released_at`…) vẫn nhận giá trị từ service. CSDL đặt múi giờ UTC. |
| Danh tính bất biến | Cột định danh như `class_id` của ghi danh, vai trò trong phân công hay nội dung phiên bản không sửa được. Muốn đổi thì tạo dòng mới, nên lịch sử luôn còn. Bảng lịch sử, quyết định và điểm không xóa được. |
| Khóa | PK dùng `uuid` sinh bằng `uuidv7()` (PostgreSQL 18). UUID v7 tăng theo thời gian nên chèn B-tree gần như tuần tự; id không đoán được khi xuất hiện trên URL; Prisma trả về kiểu `string`, nên tránh lỗi serialize `BigInt`. Khóa tự nhiên được giữ bằng UNIQUE. |

### 1.2 Danh sách thực thể (38 bảng)

Ký hiệu loại: **M** là thực thể mạnh, **Y** là thực thể yếu (khóa nhận diện chứa khóa thực thể chủ), **LK** là bảng liên kết N-N có thuộc tính riêng, **ISA** là chuyên biệt hóa 1-1.

| # | Bảng | Ý nghĩa | Loại | Nguồn |
|---|---|---|---|---|
| **Nhóm 1** | **Danh tính và tổ chức** | | | |
| 1 | `users` | Mỗi người một danh tính; đổi email không tạo người mới | M | ER1 |
| 2 | `roles` | Danh mục vai trò Student, Lecturer, Admin | M | ER1 |
| 3 | `user_roles` | Gán vai trò, có lịch sử cấp và thu hồi | LK | ER1, BP7 |
| 4 | `departments` | Bộ môn (nhóm chuyên môn), có một trưởng nhóm | M | Notes |
| 5 | `student_profiles` | Thuộc tính riêng của sinh viên (MSSV) | ISA | ER1 |
| 6 | `lecturer_profiles` | Thuộc tính riêng của giảng viên (mã GV, bộ môn) | ISA | ER1, Notes |
| **Nhóm 2** | **Cấu trúc học vụ** | | | |
| 7 | `academic_terms` | Học kỳ | M | ER2 |
| 8 | `courses` | Học phần trong danh mục | M | ER2 |
| 9 | `classes` | Lớp: một học phần mở trong một học kỳ | M | ER2 |
| 10 | `enrollments` | Sinh viên tham gia lớp | LK | ER3 |
| 11 | `enrollment_status_history` | Lịch sử trạng thái ghi danh | Y | ER3 |
| 12 | `teaching_assignments` | Phân công giảng viên phụ trách hoặc hỗ trợ lớp | LK | ER2, ER3 |
| **Nhóm 3** | **Học liệu** | | | |
| 13 | `materials` | Học liệu của học phần (đề cương là một loại học liệu) | M | ER4 |
| 14 | `material_versions` | Phiên bản file hoặc liên kết | Y | ER4 |
| 15 | `material_publications` | Công bố học liệu cho lớp, theo chương hoặc tuần | LK | ER4 |
| 16 | `material_publication_versions` | Lịch sử các phiên bản đã công bố của một publication | M | ER4 |
| **Nhóm 4** | **Ngân hàng câu hỏi** | | | |
| 17 | `question_banks` | Ngân hàng câu hỏi của học phần | M | ER5 |
| 18 | `question_bank_grants` | Quyền dùng ngân hàng được cấp tường minh cho giảng viên | LK | ER5 |
| 19 | `questions` | Danh tính ổn định của câu hỏi | M | ER5 |
| 20 | `question_versions` | Nội dung, dạng câu, trạng thái duyệt | Y | ER5 |
| 21 | `question_options` | Phương án của câu một đáp án, nhiều đáp án hoặc đúng/sai | Y | ER5 |
| 22 | `question_accepted_answers` | Các đáp án được chấp nhận cho câu điền khuyết | Y | ER5 |
| **Nhóm 5** | **Đề kiểm tra** | | | |
| 23 | `assessments` | Bài luyện tập hoặc bài tính điểm của lớp | M | ER6, ER7 |
| 24 | `assessment_approvals` | Mỗi lần trình trưởng bộ môn duyệt đề | Y | Notes |
| 25 | `assessment_items` | Câu trong đề: phiên bản câu hỏi, thứ tự, điểm tối đa | LK | ER6 |
| **Nhóm 6** | **Làm bài** | | | |
| 26 | `attempts` | Một lượt làm bài của một ghi danh | LK | ER8 |
| 27 | `responses` | Câu trả lời hiện hành cho từng câu trong lượt | Y | ER8 |
| 28 | `response_options` | Các phương án đã chọn của một câu trả lời dạng nhiều đáp án | LK | ER8 |
| 29 | `assessment_exceptions` | Gia hạn, thêm lượt, hủy bài | M | ER11 |
| 30 | `exception_attempts` | Liên kết tùy chọn từ ngoại lệ tới lượt làm | LK | ER11 |
| **Nhóm 7** | **Kết quả** | | | |
| 31 | `results` | Các phiên bản kết quả của một lượt | Y | ER9 |
| 32 | `result_item_marks` | Điểm từng câu và cơ sở chấm của mỗi phiên bản | Y | ER9 |
| 33 | `regrade_decisions` | Quyết định chấm lại, nối đáp án gốc với đáp án sửa | M | ER7, BP5 |
| 34 | `review_requests` | Yêu cầu xem xét kết quả (phúc khảo) | M | ER10 |
| **Nhóm 8** | **Giao tiếp và kiểm toán** | | | |
| 35 | `announcements` | Thông báo chung của lớp | M | ER12 |
| 36 | `notification_events` | Sự kiện nghiệp vụ dùng chung cho nhiều người nhận | M | ER12 |
| 37 | `notifications` | Thông báo cá nhân, lưu trạng thái đã đọc của từng người | LK | ER12 |
| 38 | `audit_logs` | Nhật ký thay đổi quan trọng, chỉ ghi thêm | M | BP7 |

Ngoài ra có bảng hạ tầng `session` (connect-pg-simple), không thuộc ERD nghiệp vụ. Theo ER13, các đối tượng sau **không** thành thực thể: trang, dashboard, thống kê (dùng view), thời khóa biểu (suy ra từ giờ mở/đóng đề và khung thi), GPA, điểm danh, nộp file bài tập.

### 1.3 Các mối quan hệ

**Quan hệ 1-1**

| Quan hệ | Bản số | Hiện thực | Lý do |
|---|---|---|---|
| `users` – `student_profiles`, `users` – `lecturer_profiles` | 1 : 0..1 (ISA) | PK của profile đồng thời là FK tới `users` | Một người có thể giữ nhiều vai trò (ER1). Thuộc tính riêng như MSSV, mã GV, bộ môn không làm `users` thêm nhiều cột NULL. |
| `lecturer_profiles` *làm trưởng* `departments` | 0..1 : 0..1 | `departments.leader_id` UNIQUE và FK ghép `(leader_id, id)` → `lecturer_profiles(user_id, department_id)` | Trưởng nhóm phải là thành viên của chính bộ môn đó. FK ghép kiểm điều này mà không cần lưu thêm cột. |
| `assessments` *thay thế* `assessments` (đệ quy) | 0..1 : 0..1 | `replaces_assessment_id` UNIQUE | ER7: đổi bộ câu hỏi sau khi công bố phải tạo đề mới liên kết với đề gốc, không âm thầm sửa đề cũ. |
| `assessment_exceptions` – `attempts` | 1 : 0..1, N : 1 | Bảng `exception_attempts` (PK = `exception_id`) | Liên kết là tùy chọn. Nếu đặt cột `attempt_id` NULL được trong bảng ngoại lệ thì sẽ có phụ thuộc `attempt_id → (enrollment_id, assessment_id)`, vi phạm 3NF. Tách thành relation riêng là cách ánh xạ quan hệ 1-n thứ nhất trong slide. Liên kết có hiệu lực theo loại ngoại lệ: gia hạn thì cộng phút vào deadline; hủy bài thì chuyển lượt sang cancelled; thêm lượt thì đánh dấu lượt bị thay thế. |

**Quan hệ 1-N** (FK đặt ở phía N)

| Phía 1 → phía N | Ghi chú |
|---|---|
| `departments` → `lecturer_profiles`, `courses` | Bộ môn quản lý giảng viên và học phần, nên biết trưởng nhóm nào duyệt đề nào. |
| `courses` → `classes`, `materials`, `question_banks`; `academic_terms` → `classes` | ER2, ER4, ER5. Mã lớp là duy nhất trong học kỳ. |
| `materials` → `material_versions`; `questions` → `question_versions` → `question_options` / `question_accepted_answers` | Thực thể yếu: `UNIQUE(chủ, version_no)`. Phương án là thuộc tính đa trị nên tách bảng theo quy tắc của slide. |
| `classes` → `assessments`, `announcements`; `assessments` → `assessment_approvals` | Mỗi lần trình duyệt là một dòng, nên giữ được lịch sử từ chối và duyệt lại. |
| `enrollments` → `enrollment_status_history` | Ghi danh giữ một danh tính; khi kích hoạt lại thì cập nhật dòng cũ và ghi lịch sử (ER3). |
| `material_publications` → `material_publication_versions`; `material_versions` → `material_publication_versions` | Publication giữ một danh tính `(class, material)`; mỗi lần gán hoặc đổi phiên bản công bố ghi một dòng lịch sử, nên biết lớp đã thấy phiên bản nào từ lúc nào (ER4). |
| `attempts` → `responses`, `results`, `review_requests`; `results` → `result_item_marks` | Kết quả có nhiều phiên bản, không bao giờ bị ghi đè (ER9). |
| `assessment_items` → `regrade_decisions`; `question_versions` → `regrade_decisions` (hai vai: gốc và sửa) | ER7: chấm lại phải nối phiên bản đáp án gốc với phiên bản đã sửa. |
| `regrade_decisions`, `review_requests` → `results` (0..1 : N) | Phiên bản điểm mới trỏ về quyết định đã tạo ra nó (ER10: "links any resulting correction"). |
| `announcements`, `notification_events` → `notifications`; `users` → `notifications` | Một sự kiện gửi tới nhiều người; trạng thái đã đọc nằm ở từng thông báo cá nhân (ER12). |

**Quan hệ N-N** (bảng liên kết có thuộc tính riêng)

| N-N | Bảng liên kết | Thuộc tính riêng và lý do |
|---|---|---|
| `users` ↔ `roles` | `user_roles` | Người cấp, thời điểm cấp và thu hồi. Một người có nhiều vai trò (ER1). |
| sinh viên ↔ `classes` | `enrollments` | Trạng thái, ngày hiệu lực, người duyệt. `UNIQUE(class_id, student_id)`: mỗi cặp một danh tính; học lại ở lớp khác tạo ghi danh mới (ER3). |
| giảng viên ↔ `classes` | `teaching_assignments` | Phụ trách hoặc hỗ trợ, ủy quyền xử lý danh sách lớp, khoảng hiệu lực. Đổi vai trò thì đóng dòng cũ và mở dòng mới, nên lịch sử được giữ. |
| giảng viên ↔ `question_banks` | `question_bank_grants` | Quyền `use`, `author`, `manage`. Được phân công dạy lớp không có nghĩa được vào mọi ngân hàng (ER5). |
| `classes` ↔ `material_versions` | `material_publications` | Chương hoặc tuần, điều kiện mở, cho phép tải. Danh tính là `(class, material)`, phiên bản là con trỏ đổi được một cách tường minh; mỗi lần đổi phải ghi một dòng `material_publication_versions` (ER4). |
| `assessments` ↔ `question_versions` | `assessment_items` | Thứ tự, điểm tối đa. `UNIQUE(assessment_id, question_id)`: một câu hỏi không xuất hiện hai lần trong đề, kể cả khác phiên bản (ER6). |
| `enrollments` ↔ `assessments` | `attempts` | Số lượt, deadline riêng, trạng thái. Mỗi cặp có thể có nhiều lượt theo chính sách đề (ER8). |
| `attempts` ↔ `assessment_items` | `responses` | Phương án chọn hoặc chữ điền, `revision`. Tối đa một câu trả lời hiện hành cho mỗi cặp (ER8). |
| `responses` ↔ `question_options` | `response_options` | Không có thuộc tính riêng. Các phương án đã chọn của một câu trả lời dạng nhiều đáp án; các dạng câu khác dùng `responses.selected_option_id` (ER8, SCR-1). |
| `results` ↔ `assessment_items` | `result_item_marks` | Điểm đạt được và phiên bản đáp án đã dùng để chấm (ER9). |
| `enrollments` ↔ `assessments` | `assessment_exceptions` | Loại ngoại lệ, lý do, người duyệt, điều kiện hiệu lực (ER11). |

### 1.4 Bổ sung từ tab Notes

Bảng `departments` (có `leader_id`), cột `courses.department_id`, `lecturer_profiles.department_id` và bảng `assessment_approvals` hiện thực ghi chú *trưởng nhóm duyệt đề*. Theo quyết định ngày 2026-11-12 (BR21), chỉ đề **giữa kỳ và cuối kỳ** (`purpose` là `midterm` hoặc `final`) cần trưởng nhóm duyệt, với vòng đời `draft → pending_approval → approved → published`. Mọi đề khác (quiz tuần, đề luyện tập, `other`, kể cả khi tính điểm) đi thẳng `draft → published`, không tạo được yêu cầu duyệt và không bao giờ ở trạng thái `pending_approval` hay `approved`. Mỗi lần chuyển sang `pending_approval` cần một yêu cầu duyệt mới (`pending`), và trưởng bộ môn chỉ quyết định được khi đề đang chờ duyệt. Vì vậy một lần duyệt cũ không thể dùng lại cho bộ câu hỏi đã sửa: giờ trình duyệt do server gán và tăng dần theo từng đề, yêu cầu duyệt không xóa được, và trong lúc chờ duyệt hoặc đã duyệt thì tiêu đề, hướng dẫn, giờ mở/đóng, thời lượng của đề bị khóa.

Yêu cầu này chưa được khách hàng xác nhận. Nếu nhóm quyết định bỏ, phần phải gỡ gồm: bảng `assessment_approvals` và `departments`; cột `courses.department_id`, `lecturer_profiles.department_id` (đang `NOT NULL`) cùng UNIQUE `(user_id, department_id)` và FK trưởng nhóm; hai giá trị `pending_approval`, `approved` của `assessment_status` và kiểu `approval_status`; CHECK `ck_assessments_approval_scope`; phần duyệt đề trong trigger R5 (`assessments_guard`, `assessment_approvals_guard`); các ca kiểm thử mục 8. Các nhóm bảng khác không bị ảnh hưởng. Hiện trạng cần lưu ý: bộ môn chưa có trưởng nhóm thì không đề giữa kỳ hay cuối kỳ nào của bộ môn đó công bố được, và CSDL không cấm trưởng nhóm duyệt đề do chính mình trình.

---

## 2. Sơ đồ ERD (Mermaid)

Ký hiệu: `||` là đúng 1, `|o` là 0..1, `o{` là 0..N, `|{` là 1..N. **Nét liền** là quan hệ xác định (khóa của bảng con chứa khóa bảng cha, tức thực thể yếu hoặc bảng liên kết); **nét đứt** là tham chiếu thường. Các FK chỉ người thực hiện (`created_by`, `granted_by`, `approved_by`, …) trỏ tới `users` không được vẽ đường để sơ đồ dễ đọc. Phía N chỉ vẽ `|{` (ít nhất một) khi CSDL thật sự ép điều đó bằng trigger hoãn: lịch sử trạng thái ghi danh và lịch sử phiên bản công bố. Học liệu và câu hỏi có thể tồn tại khi chưa có phiên bản nào, nên vẽ `o{`.

### 2.1 Sơ đồ tổng quan (chỉ thực thể và quan hệ, phù hợp để trình chiếu)

```mermaid
erDiagram
    users ||--o{ user_roles : "is granted"
    roles ||--o{ user_roles : "granted to"
    users ||--o| student_profiles : "is a student"
    users ||--o| lecturer_profiles : "is a lecturer"
    departments ||..o{ lecturer_profiles : "includes"
    lecturer_profiles |o..o| departments : "heads"
    departments ||..o{ courses : "manages"
    courses ||..o{ classes : "offered as"
    academic_terms ||--o{ classes : "has"
    classes ||--o{ enrollments : "has"
    student_profiles ||--o{ enrollments : "enrolls"
    enrollments ||--|{ enrollment_status_history : "has history"
    classes ||--o{ teaching_assignments : "has assignment"
    lecturer_profiles ||--o{ teaching_assignments : "holds"
    courses ||..o{ materials : "has"
    materials ||--o{ material_versions : "has version"
    classes ||--o{ material_publications : "publishes"
    material_versions ||..o{ material_publications : "published as"
    material_publications ||..|{ material_publication_versions : "has version history"
    material_versions ||..o{ material_publication_versions : "recorded in"
    courses ||--o{ question_banks : "has"
    question_banks ||--o{ question_bank_grants : "shared via"
    lecturer_profiles ||--o{ question_bank_grants : "is granted"
    question_banks ||..o{ questions : "contains"
    questions ||--o{ question_versions : "has version"
    question_versions ||--o{ question_options : "has option"
    question_versions ||--o{ question_accepted_answers : "has answer"
    classes ||..o{ assessments : "has"
    assessments |o..o| assessments : "replaces"
    assessments ||..o{ assessment_approvals : "submitted for"
    assessments ||--o{ assessment_items : "includes"
    question_versions ||..o{ assessment_items : "selected by"
    enrollments ||--o{ attempts : "takes"
    assessments ||--o{ attempts : "has attempt"
    attempts ||--o{ responses : "records"
    assessment_items ||--o{ responses : "answered by"
    question_options |o..o{ responses : "selected by"
    responses ||--o{ response_options : "ticks"
    question_options ||--o{ response_options : "ticked in"
    assessments ||..o{ assessment_exceptions : "has exception"
    enrollments ||..o{ assessment_exceptions : "is granted"
    assessment_exceptions ||--o| exception_attempts : "applies to"
    attempts ||..o{ exception_attempts : "affected by"
    attempts ||--o{ results : "has version"
    results ||--o{ result_item_marks : "has mark"
    assessment_items ||--o{ result_item_marks : "marked in"
    question_versions ||..o{ result_item_marks : "basis for"
    assessment_items ||..o{ regrade_decisions : "regraded by"
    question_versions ||..o{ regrade_decisions : "from / to version"
    regrade_decisions |o..o{ results : "produces"
    attempts ||..o{ review_requests : "has review request"
    assessment_items |o..o{ review_requests : "cited by"
    review_requests |o..o{ results : "leads to"
    classes ||..o{ announcements : "posts"
    users ||..o{ announcements : "writes"
    announcements |o..o{ notifications : "triggers"
    notification_events |o..o{ notifications : "triggers"
    users ||..o{ notifications : "receives"
    users |o..o{ notification_events : "causes"
    users |o..o{ audit_logs : "performs"
```

### 2.2 Sơ đồ đầy đủ (tất cả cột)

Nội dung đầy đủ nằm trong file [`erd.mmd`](erd.mmd). Sơ đồ đã được render thử bằng Mermaid 10.9.1 và 11.4.1, không có lỗi cú pháp. Thực thể `material_publication_versions` và hai quan hệ của nó thêm ngày 2026-11-11 dùng cùng cú pháp nhưng chưa render lại; hãy dán thử trước khi nộp. Có thể dán vào https://mermaid.live, GitHub hoặc Notion.

---

## 3. Lược đồ CSDL chi tiết (PostgreSQL 18)

Ký hiệu: **PK** khóa chính, **FK →** khóa ngoại, **UQ** duy nhất, **NN** NOT NULL, **DF** DEFAULT, **CK** CHECK. Mọi cột `id` có kiểu `uuid PK DF uuidv7()`. Mọi cột `created_at` có kiểu `timestamptz NN DF now()`. Các FK chỉ người thực hiện đều trỏ tới `users(id)`.

### 3.1 Kiểu ENUM

| Kiểu | Giá trị |
|---|---|
| `user_status` | active, suspended, deactivated |
| `class_status` | draft, active, closed |
| `enrollment_status` | active, suspended, withdrawn, completed |
| `teaching_role` | responsible, supporting |
| `material_category` | syllabus, lecture, reading, exercise, other |
| `unit_type` | chapter, week |
| `publication_status` | draft, published, hidden |
| `bank_permission` | use, author, manage |
| `question_type` | single_choice, multiple_choice, true_false, fill_blank |
| `question_version_status` | draft, approved, retired |
| `assessment_kind` | practice, assessed |
| `assessment_purpose` | weekly_quiz, midterm, final, other |
| `assessment_status` | draft, pending_approval, approved, published, cancelled |
| `score_policy` | highest, latest |
| `approval_status` | pending, approved, rejected |
| `exception_type` | time_extension, extra_attempt, cancellation |
| `attempt_status` | in_progress, submitted, auto_submitted, cancelled |
| `result_status` | graded, cancelled |
| `result_basis` | auto, manual, regrade, review |
| `review_status` | open, accepted, rejected, withdrawn |
| `notification_event_type` | material_update, assessment_change, deadline_reminder, submission_confirmed, result_published, result_corrected, review_decision, exception_decision |

### 3.2 Các bảng

#### Nhóm 1 — Danh tính và tổ chức

**users**

| Cột | Kiểu | Khóa | Ràng buộc |
|---|---|---|---|
| id | uuid | PK | DF uuidv7() |
| email | varchar(254) | UQ | NN; CK viết thường và đúng dạng email |
| password_hash | text | | Chuỗi Argon2id; NULL nghĩa là không có mật khẩu cục bộ, đăng nhập bằng tài khoản Microsoft của trường |
| must_change_password | boolean | | NN DF false; CK chỉ true khi có `password_hash` (mật khẩu tạm, phải đổi ở lần đăng nhập đầu) |
| full_name | varchar(150) | | NN |
| status | user_status | | NN DF 'active' |
| created_at, updated_at | timestamptz | | NN DF now() |

Đăng nhập (BR22): sinh viên và giảng viên dùng tài khoản Microsoft của trường, hệ thống khớp theo `email`, nên `password_hash` của họ là NULL. Chỉ Admin và tài khoản thử có mật khẩu cục bộ; mật khẩu cấp lúc tạo là mật khẩu tạm (`must_change_password = true`) và service hạ cờ khi người dùng đổi mật khẩu. CSDL không biết vai trò của tài khoản nên việc "ai được có mật khẩu cục bộ" do service kiểm.

**roles** (dữ liệu khởi tạo: STUDENT, LECTURER, ADMIN)

| Cột | Kiểu | Khóa | Ràng buộc |
|---|---|---|---|
| code | varchar(20) | PK | CK `^[A-Z_]+$` |
| name | varchar(50) | | NN |
| description | text | | |

**user_roles**

| Cột | Kiểu | Khóa | Ràng buộc |
|---|---|---|---|
| id | uuid | PK | |
| user_id | uuid | FK → users | NN |
| role_code | varchar(20) | FK → roles | NN |
| granted_by | uuid | FK → users | NULL chỉ dùng cho admin khởi tạo |
| granted_at | timestamptz | | NN DF now() |
| revoked_by | uuid | FK → users | |
| revoked_at | timestamptz | | CK ≥ granted_at; NULL nghĩa là đang hiệu lực |

Ràng buộc bảng: UQ một phần `(user_id, role_code) WHERE revoked_at IS NULL`; CK có `revoked_by` thì phải có `revoked_at`. Trigger: `user_id`, `role_code`, `granted_by`, `granted_at` bất biến; chỉ thu hồi một lần và không thu hồi ở tương lai (đã thu hồi thì `revoked_at`, `revoked_by` không sửa, cấp lại là thêm dòng mới); không xóa.

**departments**

| Cột | Kiểu | Khóa | Ràng buộc |
|---|---|---|---|
| id | uuid | PK | |
| code | varchar(20) | UQ | NN |
| name | varchar(150) | | NN |
| leader_id | uuid | UQ; FK ghép `(leader_id, id)` → lecturer_profiles(user_id, department_id) | Trưởng nhóm thuộc chính bộ môn |
| created_at | timestamptz | | |

Ràng buộc bảng: UQ `(leader_id, id)`. Về logic thì đã được UQ `(leader_id)` bao hàm, nhưng Prisma cần ràng buộc này để hiểu quan hệ 1-1 dùng FK ghép.

**student_profiles**

| Cột | Kiểu | Khóa | Ràng buộc |
|---|---|---|---|
| user_id | uuid | PK, FK → users | |
| student_code | varchar(20) | UQ | NN (MSSV) |
| intake_year | smallint | | CK 1950–2100 |

**lecturer_profiles**

| Cột | Kiểu | Khóa | Ràng buộc |
|---|---|---|---|
| user_id | uuid | PK, FK → users | |
| staff_code | varchar(20) | UQ | NN |
| department_id | uuid | FK → departments | NN |
| academic_title | varchar(50) | | |

Ràng buộc bảng: UQ `(user_id, department_id)`, dùng làm đích cho FK trưởng bộ môn.

#### Nhóm 2 — Cấu trúc học vụ

**academic_terms**

| Cột | Kiểu | Khóa | Ràng buộc |
|---|---|---|---|
| id | uuid | PK | |
| code | varchar(10) | UQ | NN (ví dụ 20261) |
| name | varchar(100) | | NN |
| start_date, end_date | date | | NN; CK end_date > start_date |

**courses**

| Cột | Kiểu | Khóa | Ràng buộc |
|---|---|---|---|
| id | uuid | PK | |
| code | varchar(20) | UQ | NN (ví dụ IT3090) |
| title | varchar(200) | | NN |
| credits | smallint | | CK 1–20 |
| department_id | uuid | FK → departments | NN |
| created_at, archived_at | timestamptz | | archived_at NULL nghĩa là còn dùng |

**classes**

| Cột | Kiểu | Khóa | Ràng buộc |
|---|---|---|---|
| id | uuid | PK | |
| course_id | uuid | FK → courses | NN |
| term_id | uuid | FK → academic_terms | NN |
| class_code | varchar(20) | | NN |
| status | class_status | | NN DF 'draft' |
| created_by | uuid | FK → users | NN |
| created_at, updated_at | timestamptz | | |

Ràng buộc bảng: UQ `(term_id, class_code)`. Trigger hoãn tới COMMIT: lớp `active` phải có đúng một giảng viên phụ trách.

**enrollments**

| Cột | Kiểu | Khóa | Ràng buộc |
|---|---|---|---|
| id | uuid | PK | |
| class_id | uuid | FK → classes | NN |
| student_id | uuid | FK → student_profiles | NN |
| status | enrollment_status | | NN DF 'active' |
| approved_by | uuid | FK → users | NN |
| enrolled_at | timestamptz | | NN DF now() |
| ended_at | timestamptz | | CK ≥ enrolled_at |

Ràng buộc bảng: UQ `(class_id, student_id)`; CK `status ∈ {active, suspended}` khi và chỉ khi `ended_at IS NULL`.

Trigger:
- ghi danh active và phân công giảng dạy đang hiệu lực trong cùng lớp loại trừ nhau;
- `class_id`, `student_id`, `approved_by`, `enrolled_at` bất biến, và không xóa;
- mỗi lần tạo hoặc đổi trạng thái phải ghi một dòng `enrollment_status_history` trong cùng giao dịch (kiểm tại COMMIT).

**enrollment_status_history**

| Cột | Kiểu | Khóa | Ràng buộc |
|---|---|---|---|
| id | uuid | PK | |
| enrollment_id | uuid | FK → enrollments | NN |
| status | enrollment_status | | NN |
| changed_by | uuid | FK → users | NN |
| changed_at | timestamptz | | NN; trigger gán giờ server |
| reason | text | | |

Bảng chỉ ghi thêm: chặn UPDATE và DELETE.

**teaching_assignments**

| Cột | Kiểu | Khóa | Ràng buộc |
|---|---|---|---|
| id | uuid | PK | |
| class_id | uuid | FK → classes | NN |
| lecturer_id | uuid | FK → lecturer_profiles | NN |
| teaching_role | teaching_role | | NN |
| can_manage_roster | boolean | | NN DF false; CK chỉ GV phụ trách được ủy quyền |
| assigned_by | uuid | FK → users | NN |
| valid_from | timestamptz | | NN DF now() |
| valid_to | timestamptz | | NULL nghĩa là đang hiệu lực; CK ≥ valid_from |
| end_reason | text | | |

Ràng buộc bảng: UQ một phần `(class_id, lecturer_id) WHERE valid_to IS NULL`; UQ một phần `(class_id) WHERE teaching_role='responsible' AND valid_to IS NULL`, tức tối đa một giảng viên phụ trách.

Trigger:
- dòng mới phải đang hiệu lực;
- `valid_to` chỉ đặt một lần và không đặt ở tương lai;
- vai trò và ủy quyền bất biến: muốn đổi thì đóng dòng cũ, mở dòng mới;
- không xóa.

#### Nhóm 3 — Học liệu

**materials**

| Cột | Kiểu | Khóa | Ràng buộc |
|---|---|---|---|
| id | uuid | PK | |
| course_id | uuid | FK → courses | NN |
| title | varchar(200) | | NN |
| category | material_category | | NN DF 'lecture' |
| description | text | | |
| created_by | uuid | FK → users | NN |
| created_at, archived_at | timestamptz | | |

**material_versions**

| Cột | Kiểu | Khóa | Ràng buộc |
|---|---|---|---|
| id | uuid | PK | |
| material_id | uuid | FK → materials | NN |
| version_no | integer | | NN; CK > 0 |
| storage_key | varchar(500) | UQ | Đường dẫn file trong Docker volume |
| file_name | varchar(255) | | |
| mime_type | varchar(100) | | |
| size_bytes | integer | | CK > 0 (≤ 2 GB; dùng integer để Prisma không trả BigInt) |
| external_url | varchar(2048) | | CK bắt đầu bằng `http://` hoặc `https://` |
| change_note | text | | |
| created_by | uuid | FK → users | NN |
| created_at | timestamptz | | |

Ràng buộc bảng: UQ `(material_id, version_no)`; UQ `(id, material_id)` (đích FK ghép); CK có đúng một nguồn, file hoặc link (`num_nonnulls(storage_key, external_url) = 1`); CK ba cột metadata file chỉ có khi có `storage_key`. Trigger: phiên bản bất biến sau khi tạo.

**material_publications**

| Cột | Kiểu | Khóa | Ràng buộc |
|---|---|---|---|
| id | uuid | PK | |
| class_id | uuid | FK → classes | NN |
| material_id | uuid | FK ghép (cùng material_version_id) | NN |
| material_version_id | uuid | FK ghép `(material_version_id, material_id)` → material_versions(id, material_id) | NN |
| unit_type | unit_type | | NN (chương hoặc tuần) |
| unit_no | smallint | | NN; CK > 0 |
| sort_order | smallint | | NN DF 0 |
| status | publication_status | | NN DF 'draft' |
| release_at | timestamptz | | NULL nghĩa là mở ngay khi công bố |
| available_until | timestamptz | | CK > release_at |
| allow_download | boolean | | NN DF true (false là chỉ xem trước) |
| published_by | uuid | FK → users | Đi cặp với published_at |
| published_at | timestamptz | | Bắt buộc khi status ≠ draft |
| created_at, updated_at | timestamptz | | |

Ràng buộc bảng: UQ `(class_id, material_id)`.

Trigger:
- học liệu phải cùng học phần với lớp; `class_id` và `material_id` bất biến;
- lớp đã đóng (`closed`) chỉ đọc: publication không được chuyển sang `published`, dù là tạo mới hay cập nhật (luật `material_publications_class_closed`, khóa `FOR SHARE` dòng lớp); gỡ sang `hidden` thì vẫn được;
- muốn đổi phiên bản thì cập nhật `material_version_id` một cách tường minh và ghi một dòng `material_publication_versions` trong cùng giao dịch; trigger hoãn kiểm tại COMMIT rằng phiên bản đang công bố khớp dòng lịch sử mới nhất (publication mới cũng cần dòng lịch sử đầu tiên);
- không xóa: muốn gỡ thì chuyển `status` sang `hidden`.

**material_publication_versions**

| Cột | Kiểu | Khóa | Ràng buộc |
|---|---|---|---|
| id | uuid | PK | |
| publication_id | uuid | FK → material_publications | NN |
| material_version_id | uuid | FK → material_versions | NN; trigger: thuộc đúng học liệu của publication |
| changed_by | uuid | FK → users | NN |
| changed_at | timestamptz | | NN; trigger gán giờ server |
| note | text | | |

Bảng chỉ ghi thêm: chặn UPDATE và DELETE. Mỗi dòng nghĩa là "từ `changed_at`, publication này công bố phiên bản này". Chỉ mục: `(publication_id, changed_at)`.

#### Nhóm 4 — Ngân hàng câu hỏi

**question_banks**

| Cột | Kiểu | Khóa | Ràng buộc |
|---|---|---|---|
| id | uuid | PK | |
| course_id | uuid | FK → courses | NN |
| name | varchar(150) | | NN; UQ `(course_id, name)` |
| description | text | | |
| created_by | uuid | FK → users | NN |
| created_at, archived_at | timestamptz | | |

**question_bank_grants**

| Cột | Kiểu | Khóa | Ràng buộc |
|---|---|---|---|
| id | uuid | PK | |
| bank_id | uuid | FK → question_banks | NN |
| lecturer_id | uuid | FK → lecturer_profiles | NN |
| permission | bank_permission | | NN (use: chọn câu vào đề; author: soạn câu; manage: duyệt câu và cấp quyền) |
| granted_by | uuid | FK → users | NN |
| granted_at | timestamptz | | NN DF now() |
| revoked_by | uuid | FK → users | |
| revoked_at | timestamptz | | CK ≥ granted_at |

Ràng buộc bảng: UQ một phần `(bank_id, lecturer_id) WHERE revoked_at IS NULL`. Trigger: `bank_id`, `lecturer_id`, `permission`, `granted_by`, `granted_at` bất biến; chỉ thu hồi một lần và không thu hồi ở tương lai; không xóa.

**questions**

| Cột | Kiểu | Khóa | Ràng buộc |
|---|---|---|---|
| id | uuid | PK | |
| bank_id | uuid | FK → question_banks | NN |
| topic | varchar(150) | | |
| created_by | uuid | FK → users | NN |
| created_at, archived_at | timestamptz | | |

**question_versions**

| Cột | Kiểu | Khóa | Ràng buộc |
|---|---|---|---|
| id | uuid | PK | |
| question_id | uuid | FK → questions | NN |
| version_no | integer | | NN; CK > 0 |
| question_type | question_type | | NN |
| prompt | text | | NN |
| feedback | text | | Lời giải, chỉ hiện khi mở đáp án |
| case_sensitive | boolean | | NN DF false (luật so khớp câu điền khuyết) |
| normalize_whitespace | boolean | | NN DF true |
| status | question_version_status | | NN DF 'draft' |
| created_by | uuid | FK → users | NN |
| created_at | timestamptz | | |
| reviewed_by | uuid | FK → users | Bắt buộc khi status ≠ draft; CK khác `created_by` |
| reviewed_at | timestamptz | | Đi cặp với reviewed_by |

Ràng buộc bảng: UQ `(question_id, version_no)`; UQ `(id, question_id)` (đích FK ghép); CK `reviewed_by <> created_by`: phiên bản câu hỏi do một giảng viên khác người soạn duyệt (BR17). Trigger: phiên bản mới phải ở `draft`; khi duyệt, kiểm đáp án hợp lệ với dạng câu (một đáp án: ≥ 2 phương án và đúng 1 phương án đúng; nhiều đáp án: ≥ 2 phương án và ≥ 1 phương án đúng; đúng/sai: 2 phương án, đúng 1 phương án đúng; điền khuyết: ≥ 1 đáp án chấp nhận). Phiên bản đã duyệt thì bất biến, chỉ được chuyển `approved → retired`.

**question_options**

| Cột | Kiểu | Khóa | Ràng buộc |
|---|---|---|---|
| id | uuid | PK | |
| question_version_id | uuid | FK → question_versions ON DELETE CASCADE | NN |
| position | smallint | | NN; CK > 0; UQ `(question_version_id, position)` |
| content | text | | NN |
| is_correct | boolean | | NN DF false |

Số phương án đúng không còn do index ép (index một phần `uq_question_options_one_correct` đã bỏ ở SCR-1, vì dạng nhiều đáp án cần nhiều phương án đúng). Luật `question_versions_answer_key` kiểm theo dạng câu khi duyệt; bản nháp chưa bị ràng buộc.

**question_accepted_answers**

| Cột | Kiểu | Khóa | Ràng buộc |
|---|---|---|---|
| id | uuid | PK | |
| question_version_id | uuid | FK → question_versions ON DELETE CASCADE | NN |
| answer_text | varchar(500) | | NN; UQ `(question_version_id, answer_text)` |

Với cả hai bảng trên, trigger chỉ cho thêm, sửa, xóa khi phiên bản câu hỏi còn là `draft`.

#### Nhóm 5 — Đề kiểm tra

**assessments**

| Cột | Kiểu | Khóa | Ràng buộc |
|---|---|---|---|
| id | uuid | PK | |
| class_id | uuid | FK → classes | NN; không đổi được |
| title | varchar(200) | | NN |
| instructions | text | | |
| kind | assessment_kind | | NN |
| purpose | assessment_purpose | | NN; CK midterm/final phải là assessed |
| status | assessment_status | | NN DF 'draft' |
| open_at, close_at | timestamptz | | CK close_at > open_at |
| duration_minutes | integer | | CK 1–600 |
| max_attempts | smallint | | NN DF 1; CK 1–100 |
| score_policy | score_policy | | NN DF 'highest' |
| window_starts_at, window_ends_at | timestamptz | | Khung thi do Admin ghi nhận; CK đi cặp và end > start |
| window_recorded_by | uuid | FK → users | Đi cặp với khung thi |
| replaces_assessment_id | uuid | UQ; FK → assessments | CK ≠ id; trigger: đề gốc cùng lớp, chuỗi thay thế không tạo vòng |
| created_by | uuid | FK → users | NN |
| created_at, updated_at | timestamptz | | |
| published_by, published_at | uuid, timestamptz | FK → users | Đi cặp; gán một lần đúng lúc công bố, sau đó không sửa |
| responses_released_by, responses_released_at | uuid, timestamptz | FK → users | Cho sinh viên xem lại bài làm; đi cặp |
| answers_released_by, answers_released_at | uuid, timestamptz | FK → users | Mở đáp án và lời giải; đi cặp |

CK cấp dòng:
- giờ mở và đóng đề nằm trong khung thi;
- đề `published` phải có open_at, close_at, duration_minutes;
- đề midterm/final ở trạng thái `published` phải có khung thi;
- chỉ đề midterm/final mới ở trạng thái `pending_approval` hoặc `approved` (`ck_assessments_approval_scope`, BR21);
- đề `assessed` chỉ mở đáp án sau giờ đóng.

Trigger:
- chỉ cho các chuyển trạng thái hợp lệ;
- trình duyệt hoặc công bố phải có ≥ 1 câu;
- vào `pending_approval` phải có yêu cầu duyệt `pending`;
- `approved` khi lần trình duyệt gần nhất được duyệt;
- đề midterm/final chỉ công bố từ `approved`; đề khác công bố thẳng từ `draft`;
- lớp đã đóng (`closed`) chỉ đọc: không công bố đề (luật `assessments_class_closed`, khóa `FOR SHARE` dòng lớp nên đóng lớp chạy song song không lọt);
- `published_at` do server gán; `published_by`, `published_at` chỉ gán trong câu lệnh chuyển sang `published` và sau đó không sửa;
- sau khi rời `draft` thì khóa kind, purpose, max_attempts, score_policy;
- khi đề đang `pending_approval` hoặc `approved` thì khóa thêm title, instructions, open_at, close_at, duration_minutes (kể cả ngay trong câu lệnh công bố); muốn sửa phải đưa đề về `draft` và trình duyệt lại. Khung thi `window_*` do Admin ghi vẫn sửa được;
- mở đáp án (`answers_released_at`) của đề tính điểm bị từ chối khi còn lượt `in_progress` hoặc còn khung thi bù (ngoại lệ `extra_attempt`) có `effective_until` chưa qua; ngoại lệ gia hạn chưa dùng không chặn, vì nó không mở được lượt sau giờ đóng;
- đề thay thế phải cùng lớp với đề gốc và không tạo vòng;
- không xóa: muốn bỏ thì chuyển sang `cancelled`.

**assessment_approvals**

| Cột | Kiểu | Khóa | Ràng buộc |
|---|---|---|---|
| id | uuid | PK | |
| assessment_id | uuid | FK → assessments | NN; UQ một phần `(assessment_id) WHERE status='pending'` |
| requested_by | uuid | FK → users | NN |
| requested_at | timestamptz | | NN; trigger gán giờ server, phải sau mọi yêu cầu trước của cùng đề |
| status | approval_status | | NN DF 'pending' |
| decided_by | uuid | FK → users | CK đã quyết định khi và chỉ khi status ≠ pending; trigger: phải là trưởng bộ môn quản lý học phần |
| decided_at | timestamptz | | Đi cặp với decided_by |
| decision_note | text | | CK bắt buộc khi rejected |

Trigger:
- yêu cầu mới phải ở `pending`, chỉ tạo được cho đề midterm/final (luật `assessment_approvals_exam_only`) và khi đề đang draft hoặc chờ duyệt;
- chỉ quyết định được khi đề đang `pending_approval`;
- quyết định đã chốt thì không sửa được;
- không xóa.

**assessment_items**

| Cột | Kiểu | Khóa | Ràng buộc |
|---|---|---|---|
| id | uuid | PK | |
| assessment_id | uuid | FK → assessments | NN |
| question_id | uuid | FK ghép (cùng question_version_id) | NN; UQ `(assessment_id, question_id)` |
| question_version_id | uuid | FK ghép `(question_version_id, question_id)` → question_versions(id, question_id) | NN |
| position | smallint | | NN; CK > 0; UQ `(assessment_id, position)` |
| max_mark | numeric(6,2) | | NN; CK > 0 |

Trigger: chỉ sửa được khi đề còn `draft`; phiên bản câu hỏi phải `approved` và thuộc ngân hàng của cùng học phần.

#### Nhóm 6 — Làm bài

**attempts**

| Cột | Kiểu | Khóa | Ràng buộc |
|---|---|---|---|
| id | uuid | PK | |
| enrollment_id | uuid | FK → enrollments | NN |
| assessment_id | uuid | FK → assessments | NN |
| attempt_no | smallint | | NN; CK > 0; UQ `(enrollment_id, assessment_id, attempt_no)` |
| status | attempt_status | | NN DF 'in_progress' |
| started_at | timestamptz | | NN; trigger luôn gán giờ server |
| deadline_at | timestamptz | | NN DF now() (giá trị tạm để Prisma không bắt buộc nhập); CK > started_at; trigger luôn tính `min(bắt đầu + thời lượng, giờ đóng hoặc hạn của khung thi bù)` rồi cộng phút từ các ngoại lệ gia hạn |
| finalized_at | timestamptz | | CK NULL khi và chỉ khi in_progress; trigger gán khi chốt, sau đó không đổi |

Ràng buộc bảng: UQ một phần `(enrollment_id, assessment_id) WHERE status='in_progress'`.

Trigger:
- ghi danh và đề cùng lớp, lớp đang active (khóa `FOR SHARE` dòng ghi danh, dòng lớp và dòng đề, nên đình chỉ ghi danh, đóng lớp hay mở đáp án chạy song song không lọt);
- chỉ ghi danh active và đề published mới tạo được lượt;
- đề tính điểm đã mở đáp án thì không bắt đầu lượt mới;
- `attempt_no ≤ max_attempts + số ngoại lệ extra_attempt`; lượt bị hủy vẫn giữ số thứ tự nên vẫn tính là một lượt đã dùng;
- bắt đầu trong giờ mở đề, hoặc trong khung thi bù của một ngoại lệ `extra_attempt` có đủ `effective_from` và `effective_until` (BR18); ngoại lệ `time_extension` không mở được lượt ngoài giờ mở đề;
- gia hạn được duyệt trước sẽ tự áp khi bắt đầu lượt;
- lượt đang làm không phụ thuộc trạng thái ghi danh sau khi đã bắt đầu: ghi danh thôi `active` thì lượt vẫn lưu và nộp được, chỉ không bắt đầu được lượt mới;
- deadline chỉ đổi qua ngoại lệ gia hạn và chỉ khi lượt đang làm;
- `finalized_at` chỉ gán một lần; job chỉ tự nộp lượt đã quá deadline;
- các chuyển trạng thái hợp lệ;
- không xóa, kể cả lượt chưa có câu trả lời.

**responses**

| Cột | Kiểu | Khóa | Ràng buộc |
|---|---|---|---|
| attempt_id | uuid | PK, FK → attempts | |
| assessment_item_id | uuid | PK, FK → assessment_items | |
| selected_option_id | uuid | FK → question_options | |
| text_answer | varchar(1000) | | CK tối đa một dạng trả lời; cả hai NULL nghĩa là chưa trả lời |
| revision | integer | | NN DF 1; CK > 0 (số thứ tự từ client) |
| saved_at | timestamptz | | NN; trigger gán giờ server |

Bảng đặt `fillfactor = 80` để autosave dùng được HOT update. Câu `multiple_choice` có một dòng ở đây với cả hai cột trả lời NULL; các phương án đã chọn nằm ở `response_options`, và trigger từ chối `selected_option_id` cho dạng câu này (`responses_option_in_version`).

**response_options**

| Cột | Kiểu | Khóa | Ràng buộc |
|---|---|---|---|
| attempt_id | uuid | PK, FK ghép → responses | |
| assessment_item_id | uuid | PK, FK ghép → responses | |
| option_id | uuid | PK, FK → question_options | |

Thêm ở SCR-1 (2026-11-24). Bảng liên kết toàn khóa: mỗi dòng là một phương án sinh viên đã chọn trong một câu nhiều đáp án. Trigger `response_options_guard`:

- chỉ thêm hoặc xóa khi lượt còn `in_progress` và chưa quá deadline theo giờ server, khóa `FOR SHARE` dòng lượt như `responses` (`response_options_attempt_open`);
- item phải là câu `multiple_choice` (`response_options_multiple_choice_only`);
- phương án phải thuộc phiên bản câu hỏi của item (`response_options_option_in_version`);
- không sửa dòng: đổi lựa chọn là xóa rồi thêm (`response_options_no_update`).

Khác `responses`, bảng này cho xóa khi lượt còn mở (bỏ chọn một phương án). Bảng không có `revision`: ứng dụng chỉ thay tập phương án trong cùng giao dịch mà dòng `responses` của câu đó thật sự được ghi (`specs/007-exam-taking/plan.md`, D12); database không kiểm điều này.

Trigger:
- chỉ ghi khi lượt `in_progress` và giờ server ≤ deadline (khóa `FOR SHARE` dòng attempt);
- câu thuộc đúng đề của lượt;
- phương án thuộc đúng phiên bản câu hỏi;
- dạng trả lời khớp dạng câu;
- `revision` không tăng thì bỏ qua lặng lẽ;
- không xóa: bỏ chọn bằng cách lưu NULL với revision mới, nên request cũ không thể "hồi sinh" câu trả lời đã bỏ.

**assessment_exceptions**

| Cột | Kiểu | Khóa | Ràng buộc |
|---|---|---|---|
| id | uuid | PK | |
| assessment_id | uuid | FK → assessments | NN |
| enrollment_id | uuid | FK → enrollments | NN; trigger: cùng lớp với đề |
| exception_type | exception_type | | NN |
| reason | text | | NN |
| extra_minutes | integer | | CK > 0; CK có giá trị khi và chỉ khi time_extension |
| score_policy | score_policy | | CK có giá trị khi và chỉ khi extra_attempt |
| effective_from, effective_until | timestamptz | | Điều kiện hiệu lực; CK until > from; với `extra_attempt`, đủ cả hai là khung thi bù |
| approved_by | uuid | FK → users | NN |
| approved_at | timestamptz | | NN DF now() |

Thi bù (BR18) chỉ cấp bằng ngoại lệ `extra_attempt` có khung giờ riêng. Ngoại lệ `time_extension` chỉ cộng phút cho lượt đã bắt đầu trong giờ mở/đóng bình thường của đề; khung hiệu lực của nó chỉ quyết định lượt nào được tự áp gia hạn.

Trigger: enrollment thuộc lớp của đề; mọi cột của quyết định (kể cả `reason`, `effective_from`, `effective_until`) bất biến sau khi tạo, muốn đổi thì tạo ngoại lệ mới; không xóa.

**exception_attempts**

| Cột | Kiểu | Khóa | Ràng buộc |
|---|---|---|---|
| exception_id | uuid | PK, FK → assessment_exceptions | |
| attempt_id | uuid | FK → attempts | NN; trigger: lượt của đúng (enrollment, đề) trong ngoại lệ |

Trigger:
- điều kiện theo loại: gia hạn cần lượt đang làm; thêm lượt cần lượt đã nộp (lượt bị thay thế); hủy bài cần lượt chưa hủy;
- hiệu lực tự động: gia hạn cộng `extra_minutes` vào deadline, hủy bài chuyển lượt sang `cancelled`;
- bảng chỉ ghi thêm.

#### Nhóm 7 — Kết quả

**results**

| Cột | Kiểu | Khóa | Ràng buộc |
|---|---|---|---|
| id | uuid | PK | |
| attempt_id | uuid | FK → attempts | NN |
| version_no | smallint | | NN; CK > 0; UQ `(attempt_id, version_no)` (chặn Result ban đầu bị trùng) |
| status | result_status | | NN DF 'graded' |
| total_marks | numeric(7,2) | | CK có giá trị và ≥ 0 khi và chỉ khi graded |
| basis | result_basis | | NN DF 'auto' |
| regrade_decision_id | uuid | FK → regrade_decisions | CK có giá trị khi và chỉ khi basis = regrade |
| review_request_id | uuid | FK → review_requests | CK bắt buộc khi basis = review |
| change_reason | text | | CK bắt buộc khi version_no > 1 |
| created_by | uuid | FK → users | NULL nghĩa là hệ thống chấm; CK bắt buộc khi basis ≠ auto |
| created_at | timestamptz | | |
| reviewed_by, reviewed_at | uuid, timestamptz | FK → users | Đi cặp; gán một lần, giờ do server gán |
| published_by, published_at | uuid, timestamptz | FK → users | Đi cặp; gán một lần, giờ do server gán, không gỡ công bố; sinh viên chỉ thấy bản đã công bố mới nhất |

Trigger:
- chỉ chấm lượt đã chốt;
- chỉ ghi thêm (sau khi tạo, chỉ gán được cột rà soát và công bố, mỗi cặp một lần; không xóa);
- trigger hoãn: phiên bản graded phải có điểm cho mọi câu của đề và `total_marks = Σ result_item_marks.awarded_mark`.

**result_item_marks**

| Cột | Kiểu | Khóa | Ràng buộc |
|---|---|---|---|
| result_id | uuid | PK, FK → results | |
| assessment_item_id | uuid | PK, FK → assessment_items | |
| awarded_mark | numeric(6,2) | | NN; CK ≥ 0; trigger: ≤ max_mark |
| marking_version_id | uuid | FK → question_versions | NN; phiên bản đáp án đã dùng để chấm |

Trigger: câu thuộc đề của lượt; phiên bản chấm là phiên bản đã giao trong đề hoặc phiên bản sửa của một quyết định chấm lại cho câu đó; bất biến sau khi ghi. Chỉ mục: `(assessment_item_id)`, `(marking_version_id)`.

**regrade_decisions**

| Cột | Kiểu | Khóa | Ràng buộc |
|---|---|---|---|
| id | uuid | PK | |
| assessment_item_id | uuid | FK → assessment_items | NN |
| from_question_version_id | uuid | FK → question_versions | NN; trigger: là phiên bản đã giao trong đề, hoặc phiên bản sửa của quyết định chấm lại gần nhất cho câu đó |
| to_question_version_id | uuid | FK → question_versions | NN; CK ≠ from; trigger: cùng câu hỏi, đã duyệt |
| reason | text | | NN |
| decided_by | uuid | FK → users | NN |
| decided_at | timestamptz | | NN DF now() |

**review_requests**

| Cột | Kiểu | Khóa | Ràng buộc |
|---|---|---|---|
| id | uuid | PK | |
| attempt_id | uuid | FK → attempts | NN; người yêu cầu suy ra qua attempt → enrollment |
| assessment_item_id | uuid | FK → assessment_items | NULL nghĩa là xem xét toàn bài |
| reason | text | | NN |
| status | review_status | | NN DF 'open' |
| assigned_to | uuid | FK → users | Giảng viên phụ trách xử lý |
| submitted_at | timestamptz | | NN DF now() |
| closed_at | timestamptz | | CK NULL khi và chỉ khi open; trigger gán giờ server khi đóng |
| decided_by | uuid | FK → users | CK có giá trị khi và chỉ khi accepted hoặc rejected |
| decision_note | text | | CK bắt buộc khi accepted hoặc rejected |

Ràng buộc bảng: UQ một phần `(attempt_id, assessment_item_id) NULLS NOT DISTINCT WHERE status='open'`, tức mỗi mục tiêu (cả bài hoặc một câu) có tối đa một yêu cầu đang mở. Chỉ mục: `(attempt_id)` cho lịch sử yêu cầu của một lượt.

Trigger:
- chỉ yêu cầu với lượt đã nộp và đã có kết quả công bố; câu được nêu phải thuộc đề;
- yêu cầu mới phải ở `open`; chỉ chuyển `open` → `accepted` / `rejected` / `withdrawn`;
- yêu cầu đã đóng thì cả dòng bất biến (không sửa quyết định, không mở lại);
- không xóa.

#### Nhóm 8 — Giao tiếp và kiểm toán

**announcements**

| Cột | Kiểu | Khóa | Ràng buộc |
|---|---|---|---|
| id | uuid | PK | |
| class_id | uuid | FK → classes | NN |
| author_id | uuid | FK → users | NN |
| title | varchar(200) | | NN |
| body | text | | NN |
| published_at | timestamptz | | |
| created_at, updated_at | timestamptz | | |

**notification_events**

| Cột | Kiểu | Khóa | Ràng buộc |
|---|---|---|---|
| id | uuid | PK | |
| event_type | notification_event_type | | NN |
| entity_type | varchar(50) | | NN (ví dụ 'assessment', 'result') |
| entity_id | uuid | | NN |
| payload | jsonb | | NN DF '{}' |
| actor_id | uuid | FK → users | NULL nghĩa là hệ thống (không bịa tác giả) |
| created_at | timestamptz | | |

**notifications**

| Cột | Kiểu | Khóa | Ràng buộc |
|---|---|---|---|
| id | uuid | PK | |
| recipient_id | uuid | FK → users | NN |
| announcement_id | uuid | FK → announcements | UQ `(recipient_id, announcement_id)` |
| event_id | uuid | FK → notification_events | UQ `(recipient_id, event_id)` |
| created_at | timestamptz | | NN DF now() |
| delivered_at | timestamptz | | Dùng cho kênh email nếu bật |
| read_at | timestamptz | | CK ≥ created_at |

Ràng buộc bảng: CK có đúng một nguồn (`num_nonnulls(announcement_id, event_id) = 1`).

**audit_logs**

| Cột | Kiểu | Khóa | Ràng buộc |
|---|---|---|---|
| id | uuid | PK | |
| actor_id | uuid | FK → users | NULL nghĩa là hệ thống hoặc job |
| action | varchar(100) | | NN (ví dụ 'result.publish') |
| entity_type | varchar(50) | | NN |
| entity_id | uuid | | |
| old_data, new_data | jsonb | | |
| reason | text | | |
| ip_address | inet | | |
| occurred_at | timestamptz | | NN DF now() |

Trigger: chặn mọi UPDATE và DELETE (chỉ ghi thêm).

### 3.3 Luật nghiệp vụ và cơ chế đảm bảo

| Luật | Cơ chế |
|---|---|
| Tối đa một lượt đang làm cho mỗi (enrollment, đề) | Unique index một phần `uq_attempts_one_active` |
| Chốt bài một lần, không tạo hai Result ban đầu | `UPDATE … WHERE status='in_progress'` (cập nhật có điều kiện); trigger gán `finalized_at` một lần và chặn ghi lại; `UNIQUE(attempt_id, version_no)` |
| Lượt không bắt đầu sau khi ghi danh bị đình chỉ hoặc lớp đã đóng, kể cả khi hai việc chạy song song | Trigger `attempts_guard` khóa `FOR SHARE` dòng ghi danh, dòng lớp và dòng đề rồi mới kiểm trạng thái |
| Lượt đang làm vẫn tiếp tục khi ghi danh thôi active | Không cần cơ chế riêng: trạng thái ghi danh chỉ được kiểm lúc bắt đầu lượt; autosave (`responses_guard`) và nộp bài chỉ xét trạng thái và deadline của lượt |
| Lượt bị hủy vẫn tính là một lượt đã dùng | Lượt không xóa được, số thứ tự bất biến và `UNIQUE(enrollment_id, assessment_id, attempt_no)`; giới hạn tính theo `attempt_no ≤ max_attempts + số ngoại lệ extra_attempt` |
| Lớp đã đóng chỉ đọc: không công bố thêm đề hay học liệu | Trigger `assessments_guard` (chuyển sang `published`) và `material_publications_guard` (INSERT hoặc UPDATE sang `published`) khóa `FOR SHARE` dòng lớp rồi từ chối khi lớp `closed`; bắt đầu lượt trong lớp không active đã bị `attempts_guard` chặn |
| Đăng nhập: sinh viên, giảng viên dùng tài khoản Microsoft; chỉ Admin và tài khoản thử có mật khẩu cục bộ, tạm lúc tạo (BR22) | `users.password_hash` được NULL; `must_change_password` với CHECK `ck_users_must_change_password`. Khớp tài khoản theo `email` (UNIQUE, viết thường); loại tài khoản nào được có mật khẩu do service kiểm |
| Phiên bản câu hỏi do giảng viên khác người soạn duyệt (BR17) | CHECK `ck_question_versions_reviewer_not_author` (`reviewed_by <> created_by`); người soạn không đổi được (luật `question_versions_author_immutable`) |
| Request autosave cũ đến muộn không ghi đè | `revision` cùng upsert `ON CONFLICT … DO UPDATE`; trigger bỏ qua nếu revision không tăng; không cho xóa câu trả lời |
| Không lưu sau deadline hoặc sau khi nộp, kể cả khi job chạy trễ | Trigger `responses_guard` dùng giờ server và khóa `FOR SHARE` |
| Câu nhiều đáp án: phương án đã chọn chỉ thêm hoặc xóa khi lượt còn mở, thuộc đúng phiên bản câu hỏi, chỉ cho câu `multiple_choice` | Trigger `response_options_guard`; `responses_guard` từ chối `selected_option_id` cho dạng câu này |
| Thời gian làm bài do server quyết định | Trigger gán `started_at`, `deadline_at`, `finalized_at` theo giờ server; deadline chỉ đổi qua ngoại lệ gia hạn; CSDL đặt múi giờ UTC |
| Ngoại lệ có hiệu lực thật | `exception_attempts`: gia hạn cộng phút vào deadline, hủy bài chuyển lượt sang cancelled, thêm lượt loại lượt bị thay thế khỏi điểm; gia hạn duyệt trước tự áp khi bắt đầu; thi bù chỉ cấp bằng `extra_attempt` có khung thời hạn rõ ràng, gia hạn không mở được lượt ngoài giờ mở đề (BR18) |
| Lớp active có đúng một giảng viên phụ trách | Unique index một phần (≤ 1) và trigger hoãn tới COMMIT (≥ 1), nên vẫn đổi người trong một giao dịch được; khóa dòng lớp nên kích hoạt lớp và bỏ người phụ trách chạy song song cũng không lọt |
| Một câu hỏi không lặp trong đề | `UNIQUE(assessment_id, question_id)` và FK ghép tới `(id, question_id)` |
| Công bố thì bộ câu và cơ sở chấm cố định | Trigger khóa `assessment_items` (khóa `FOR SHARE` dòng đề); phiên bản câu hỏi sinh ra ở draft, đã duyệt thì bất biến |
| Chỉ đề GK/CK cần trưởng bộ môn duyệt, đề khác công bố thẳng (BR21); GK/CK nằm trong khung Admin ghi | Trigger vòng đời đề (GK/CK chỉ công bố từ `approved`; mỗi lần trình duyệt cần yêu cầu mới; chỉ quyết định khi đề đang chờ duyệt), trigger yêu cầu duyệt (chỉ nhận đề GK/CK, người duyệt là trưởng bộ môn), CHECK `ck_assessments_approval_scope`, CHECK khung thi |
| Không dùng lại một lần duyệt cũ cho nội dung đã sửa | `requested_at` do server gán và phải sau mọi yêu cầu trước của đề (luật `assessment_approvals_order`), nên "lần trình duyệt gần nhất" luôn xác định duy nhất; yêu cầu duyệt không xóa được; đề đang chờ duyệt/đã duyệt thì khóa bộ câu, tiêu đề, hướng dẫn, giờ mở/đóng, thời lượng |
| Đề thay thế liên kết đúng đề gốc | `replaces_assessment_id` UNIQUE; trigger: cùng lớp với đề gốc, chuỗi thay thế không tạo vòng |
| Sửa điểm tạo phiên bản mới, giữ lý do | `results` chỉ ghi thêm, CK `change_reason`, `result_item_marks` bất biến; trigger hoãn kiểm đủ điểm mọi câu và tổng khớp |
| Cơ sở chấm là đáp án thật sự đã dùng | Trigger: `marking_version_id` là phiên bản đã giao trong đề hoặc phiên bản sửa của một quyết định chấm lại cho câu đó; `from` của quyết định chấm lại là phiên bản đã giao hoặc phiên bản sửa của quyết định gần nhất, `to` phải đã duyệt |
| Rà soát và công bố kết quả không bị gỡ hay ghi lùi ngày | Trigger `results_release_once`: mỗi cặp (người, giờ) gán một lần, giờ do server gán; hạn phúc khảo tính từ `published_at` nên không dịch được |
| Quyết định xem xét không bị sửa | Trigger: yêu cầu sinh ra ở `open`, chỉ `open` → `accepted` / `rejected` / `withdrawn`, `closed_at` do server gán, đã đóng thì cả dòng bất biến |
| Cột định danh và quyết định không bị sửa | Trigger bất biến cho cột định danh; quyền (`user_roles`, `question_bank_grants`) và phân công chỉ đóng một lần, không đóng ở tương lai; mọi cột của `assessment_exceptions` bất biến; `published_by`, `published_at` của đề gán một lần |
| Bản ghi học vụ và quyết định không bị xóa | Trigger cấm DELETE trên `user_roles`, `enrollments`, `teaching_assignments`, `question_bank_grants`, `material_publications`, `assessments`, `assessment_approvals`, `attempts`, `assessment_exceptions`, `review_requests`, `results`, `responses`; chặn cả UPDATE và DELETE trên `audit_logs`, `enrollment_status_history`, `material_publication_versions`, `regrade_decisions`, `exception_attempts`, `result_item_marks`. Phiên bản câu hỏi chỉ xóa được khi còn nháp. Các bảng còn lại (danh mục, học liệu, câu hỏi, thông báo) chỉ được FK `RESTRICT` bảo vệ |
| TRUNCATE | Chỉ `audit_logs`, `results`, `result_item_marks` có trigger chặn TRUNCATE (và mọi TRUNCATE … CASCADE lan tới ba bảng này). Trigger mức dòng không chạy khi TRUNCATE, nên role ứng dụng không được cấp quyền TRUNCATE (mục Vận hành) |
| Trạng thái ghi danh khớp lịch sử | Trigger hoãn so với dòng `enrollment_status_history` mới nhất |
| Đổi phiên bản học liệu công bố thì giữ lịch sử (ER4) | `material_publication_versions` chỉ ghi thêm; trigger hoãn so `material_publications.material_version_id` với dòng lịch sử mới nhất; trigger kiểm phiên bản thuộc đúng học liệu |
| Công bố điểm và mở đáp án là hai thao tác riêng | `results.published_*` và `assessments.answers_released_*`; đề tính điểm chỉ mở đáp án sau giờ đóng |
| Mở đáp án khi mọi lần thi được bảo vệ đã kết thúc (ER7) | Trigger `assessments_guard`: từ chối khi còn lượt `in_progress` hoặc còn khung thi bù (ngoại lệ `extra_attempt`) có `effective_until` chưa qua; trigger `attempts_guard`: đề tính điểm đã mở đáp án thì không bắt đầu lượt mới. Hai trigger cùng khóa dòng đề nên hai thao tác chạy song song không lọt |
| Sinh viên chỉ thấy điểm đã công bố | `v_published_results`, `v_published_assessment_scores`; `v_current_results` và `v_assessment_scores` (tính cả bản chưa công bố) chỉ dùng cho giảng viên |
| Tối đa một yêu cầu xem xét đang mở cho mỗi mục tiêu | Unique một phần `NULLS NOT DISTINCT` |
| Admin không tự xem đáp án hay bài làm; hạn phúc khảo 7 ngày; xung đột lợi ích; vai trò của người thực hiện (ví dụ `window_recorded_by` phải là Admin) | Service NestJS (guard và policy): đây là luật phân quyền và tham số cấu hình. CSDL chỉ lưu ai đã làm gì, nên NestJS phải là nơi duy nhất ghi dữ liệu |

### 3.4 Kiểm tra chuẩn hóa

- **1NF:** mọi cột nguyên tố. Thuộc tính đa trị được tách bảng: vai trò → `user_roles`, phương án → `question_options`, đáp án chấp nhận → `question_accepted_answers`.
- **2NF:** chỉ `responses`, `response_options` và `result_item_marks` có PK ghép. Mọi thuộc tính không khóa của `responses` và `result_item_marks` phụ thuộc vào cả cặp khóa; `response_options` là bảng toàn khóa. Không lưu `assessment_id` trong `responses`, vì `attempt_id → assessment_id` sẽ là phụ thuộc bộ phận.
- **3NF:** không có phụ thuộc bắc cầu vào thuộc tính không khóa. Ví dụ: `classes` không chứa tên học phần; `attempts` không chứa `class_id`; `review_requests` không chứa người yêu cầu (suy ra qua attempt); `material_publication_versions` không chứa `material_id` (suy ra qua publication). Tính "cùng lớp", "cùng đề" và "cùng học liệu" được kiểm bằng trigger thay vì lưu lặp cột.
- **Hai trường hợp đạt 3NF nhưng không đạt BCNF, có chủ đích:** `assessment_items` có phụ thuộc `question_version_id → question_id`, và `material_publications` có `material_version_id → material_id`. Vế phải là **thuộc tính khóa**, vì nằm trong khóa ứng viên `(assessment_id, question_id)` hoặc `(class_id, material_id)`, nên vẫn đạt 3NF. Đổi lại, FK ghép kiểm được luật nghiệp vụ một cách khai báo.
- **Ảnh chụp có kiểm soát:** `results.total_marks` bằng tổng điểm từng câu. Giá trị này được lưu vì phiên bản kết quả là bất biến (không có bất thường cập nhật) và ER9 yêu cầu ghi tổng điểm; trigger hoãn bảo đảm luôn khớp. `attempts.deadline_at` **không** phải thuộc tính dẫn xuất: đó là quyết định được chốt khi bắt đầu, không đổi khi đề đổi giờ đóng.
- **Trạng thái hiện hành kèm bảng lịch sử:** `enrollments.status` và `material_publications.material_version_id` lặp lại giá trị của dòng lịch sử mới nhất. Đây là con trỏ "hiện hành" được giữ để đọc nhanh và để khai báo FK, UNIQUE; trigger hoãn bảo đảm hai nơi luôn khớp tại COMMIT.

### 3.5 Chỉ mục theo đường truy cập

| Truy vấn | Chỉ mục |
|---|---|
| Job 30 giây tìm lượt quá hạn | `ix_attempts_due (deadline_at) WHERE status='in_progress'` |
| Polling thông báo chưa đọc mỗi 60 giây | `ix_notifications_unread (recipient_id) WHERE read_at IS NULL`, `ix_notifications_recipient (recipient_id, created_at DESC)` |
| Lớp của tôi (sinh viên, giảng viên) | `ix_enrollments_student`, `ix_teaching_assignments_lecturer (lecturer_id, valid_to)` |
| Danh sách kết quả theo đề | `ix_attempts_assessment (assessment_id, status)`, `uq_results_version` |
| Điểm được chọn (`v_assessment_scores`, `v_published_assessment_scores`) | Lọc bằng hằng số `assessment_id = …`, `assessment_id = ANY(mảng)` hoặc `enrollment_id = …` thì dùng index (khoảng 1–4 ms ở 12 nghìn lượt). View dùng `DISTINCT ON` nên điều kiện join hoặc `IN (subquery)` không đẩy vào được và phải quét mọi lượt (khoảng 80–100 ms ở cùng dữ liệu): service lấy danh sách đề của lớp trước rồi truyền mảng id |
| Phiên bản kết quả mới nhất (`v_current_results`, `v_published_results`) | Viết bằng `NOT EXISTS (bản mới hơn)` nên dùng được `uq_results_version`. Theo đo đạc trong lượt review, bản dùng `DISTINCT ON` phải quét toàn bảng: 234 ms so với 2,2 ms ở 248 nghìn kết quả |
| Chấm lại theo câu | `ix_responses_item`, `ix_result_item_marks_item` |
| Lịch sử yêu cầu xem xét của một lượt (kể cả đã đóng) | `ix_review_requests_attempt (attempt_id)`; index một phần `uq_review_requests_open` chỉ phủ yêu cầu đang mở |
| Ai đã nhận/đã đọc một thông báo lớp hay sự kiện; kiểm FK khi xóa nguồn | `ix_notifications_announcement (announcement_id) WHERE announcement_id IS NOT NULL`, `ix_notifications_event (event_id) WHERE event_id IS NOT NULL` |
| Lịch sử phiên bản công bố của một publication; dòng mới nhất cho trigger hoãn | `ix_material_publication_versions_publication (publication_id, changed_at)` |
| Xóa phiên bản câu hỏi nháp (kiểm FK) | `ix_result_item_marks_version (marking_version_id)` |
| Tra cứu audit | `ix_audit_logs_entity (entity_type, entity_id, occurred_at DESC)`, `ix_audit_logs_actor` |

Các FK chỉ người thực hiện (`*_by`) không đánh index: `users` không bị xóa hay đổi khóa, và các cột này không nằm trên đường truy vấn nóng. `responses.selected_option_id` cũng **cố ý** không có index để autosave giữ được HOT update. Cái giá là mỗi lần xóa một phương án nháp, Postgres phải quét để kiểm FK: lượt review đo khoảng 70 ms khi `responses` có 1,5 triệu dòng, chấp nhận được với thao tác soạn đề. Nếu bảng lớn hơn nhiều thì thêm index này.

---

## 4. (Bổ sung) Script DDL PostgreSQL và kiểm chứng

| File | Nội dung |
|---|---|
| `01_schema.sql` | 21 ENUM, 38 bảng nghiệp vụ và bảng `session`, khóa, CHECK, 110 chỉ mục (kể cả chỉ mục của PK và UNIQUE), dữ liệu khởi tạo `roles` |
| `02_business_rules.sql` | Luật R0–R12 với 69 trigger (30 hàm trigger). Lỗi trả SQLSTATE 23514; tên luật nằm ở CONSTRAINT, DETAIL và đầu thông báo `[tên_luật]`, để backend ánh xạ sang HTTP 409/422 |
| `03_views.sql` | `v_current_results`, `v_published_results`, `v_assessment_totals`, `v_assessment_scores`, `v_published_assessment_scores`, `v_enrollment_progress` |
| `tests/smoke_test.sql` | 200 ca kiểm thử tự kiểm, chạy trong một giao dịch rồi ROLLBACK; có một ca chờ thật 2,5 giây để thử hết giờ |
| `erd.mmd` | ERD đầy đủ |

**Chạy:**

```bash
psql -v ON_ERROR_STOP=1 -d lms -f 01_schema.sql -f 02_business_rules.sql -f 03_views.sql
```

```bash
psql -v ON_ERROR_STOP=1 -d lms -f tests/smoke_test.sql
```

**Kết quả kiểm chứng trên PostgreSQL 18.7 (2026-11-24, sau SCR-1):**
- Cả ba file nạp không lỗi.
- **200/200 ca kiểm thử PASS**, bao gồm:
  - SCR-1, dạng câu nhiều đáp án: đáp án hợp lệ khi duyệt, câu một đáp án có hai phương án đúng bị chặn ở bước duyệt, các phương án đã chọn (thêm, bỏ chọn, thay cả tập, sai dạng câu, sai phiên bản, sau khi nộp);
  - đổi giảng viên phụ trách trong một giao dịch;
  - request autosave cũ đến muộn; lưu sau deadline; job tự nộp; nộp lại idempotent;
  - server bỏ qua giờ client gửi;
  - duyệt, từ chối đề và chặn dùng lại lần duyệt cũ;
  - chấm lại và phúc khảo;
  - ngoại lệ gia hạn, thêm lượt, hủy bài và khung thi bù;
  - bất biến lịch sử; audit chỉ ghi thêm;
  - cấm xóa bản ghi học vụ và quyết định; công bố, rà soát, thu hồi quyền chỉ một lần;
  - lịch sử phiên bản công bố; cơ sở chấm và chuỗi quyết định chấm lại;
  - mở đáp án khi còn lượt đang làm hoặc còn khung thi bù; đề thay thế cùng lớp, không tạo vòng;
  - điểm được chọn phía sinh viên chỉ tính kết quả đã công bố;
  - sáu quyết định ngày 2026-11-12: tài khoản không có mật khẩu cục bộ và cờ buộc đổi mật khẩu; người soạn không tự duyệt câu hỏi; quiz tuần tính điểm công bố thẳng, không tạo được yêu cầu duyệt; gia hạn không mở lượt thi bù và không chặn mở đáp án; lớp đã đóng không công bố thêm đề hay học liệu; lượt bị hủy vẫn tính vào số lượt, lượt đang làm vẫn lưu được khi ghi danh bị đình chỉ.
- Bảy kịch bản tranh chấp chạy bằng hai phiên song song đều đúng (phiên sau chờ phiên trước COMMIT rồi bị từ chối):
  - autosave đến khi đang nộp bài thì bị từ chối;
  - thêm câu khi đang công bố đề thì bị từ chối;
  - bỏ giảng viên phụ trách khi lớp vừa được kích hoạt thì bị từ chối;
  - bắt đầu lượt khi ghi danh đang bị đình chỉ, hoặc khi lớp đang bị đóng, thì bị từ chối;
  - mở đáp án khi một lượt đang được bắt đầu thì bị từ chối; bắt đầu lượt khi đáp án đang được mở thì bị từ chối.
- Thêm ngày 2026-11-12, cũng chạy bằng hai phiên: công bố đề, hoặc chuyển publication sang `published`, khi lớp đang bị đóng thì chờ rồi bị từ chối; chiều ngược lại (công bố trước, đóng lớp sau) thì lệnh đóng lớp chờ và cả hai đều thành công.

**Review độc lập.** Một lượt review riêng đã tìm ra các lỗ hổng mà bộ kiểm thử đầu chưa phủ, và tất cả đã được sửa cùng với ca kiểm thử tương ứng:
- lách quy trình duyệt đề;
- client tự đặt deadline;
- ngoại lệ chưa có hiệu lực;
- ghi lại thời điểm chốt;
- phiên bản câu hỏi sinh ra đã duyệt;
- đọc dòng cha không khóa khi chạy song song;
- cột định danh sửa được;
- kết quả thiếu điểm câu;
- múi giờ.

Theo review, lược đồ không có vi phạm 3NF nào.

**Review độc lập lần hai.** Lượt này chạy lại toàn bộ script trên một cụm PostgreSQL 18.6 riêng, đối chiếu với tab Business Description và thử lách từng luật bằng câu lệnh cụ thể. Các lỗ hổng sau đã được sửa, mỗi lỗi có ca kiểm thử viết trước khi sửa:
- lách duyệt đề bằng cách ghi lùi `requested_at` hoặc xóa yêu cầu duyệt; sửa thời lượng, tiêu đề sau khi trưởng bộ môn đã duyệt;
- xóa được lượt làm chưa có câu trả lời, ngoại lệ, yêu cầu duyệt, yêu cầu xem xét, đề và publication;
- gỡ hoặc ghi lùi ngày công bố kết quả; sửa quyết định xem xét đã đóng; kích hoạt lại dòng quyền đã thu hồi; nới khung thi bù sau khi duyệt;
- mở đáp án đề tính điểm khi lượt được gia hạn hoặc thi bù còn đang làm (ER7);
- đổi phiên bản học liệu công bố không để lại lịch sử (ER4);
- bắt đầu lượt lọt qua lúc ghi danh đang bị đình chỉ hoặc lớp đang đóng;
- cơ sở chấm nhận cả phiên bản nháp; quyết định chấm lại nhận phiên bản gốc chưa từng giao;
- điểm được chọn phía sinh viên tính cả kết quả chưa công bố; đề thay thế trỏ sang lớp khác hoặc tạo vòng.

**Quyết định nghiệp vụ ngày 2026-11-12.** Nhóm chốt sáu điểm; ba điểm đầu trả lời các câu review còn để ngỏ. Thay đổi trong lược đồ:

| Quyết định | Thay đổi |
|---|---|
| Đăng nhập (BR22): sinh viên, giảng viên dùng tài khoản Microsoft của trường, khớp theo email; chỉ Admin và tài khoản thử có mật khẩu cục bộ, tạm lúc tạo | `users.password_hash` được NULL; thêm `users.must_change_password` và CHECK `ck_users_must_change_password` |
| Duyệt câu hỏi (BR17): người duyệt khác người soạn | CHECK `ck_question_versions_reviewer_not_author`; luật `question_versions_author_immutable` giữ nguyên người soạn từ lúc draft |
| Phạm vi duyệt đề (BR21): chỉ đề giữa kỳ, cuối kỳ | CHECK `ck_assessments_practice_no_approval` đổi thành `ck_assessments_approval_scope`, xét theo `purpose` thay cho `kind`; luật `assessments_need_approval` xét theo `purpose`; luật mới `assessment_approvals_exam_only` |
| Thi bù (BR18): chỉ bằng ngoại lệ `extra_attempt` có khung riêng | `attempts_guard` (luật `attempts_window`) và điều kiện mở đáp án `assessments_answers_sittings_open` chỉ còn xét `extra_attempt`; `time_extension` chỉ cộng phút |
| Lớp đã đóng chỉ đọc | Luật mới `assessments_class_closed` và `material_publications_class_closed`; trigger `material_publications_guard` chạy thêm khi UPDATE cột `status` |
| Lượt bị hủy vẫn tính là lượt đã dùng; lượt đang làm tiếp tục khi ghi danh thôi active; không xóa tự động | Không đổi lược đồ: các trigger hiện có đã cho đúng hành vi này (mục 3.3), chỉ thêm ca kiểm thử. CSDL không có job hay trigger nào tự xóa dữ liệu nghiệp vụ; `CASCADE` duy nhất là đáp án của phiên bản câu hỏi nháp khi chính phiên bản đó bị xóa tay. Bảng hạ tầng `session` do connect-pg-simple tự dọn phiên hết hạn, không phải dữ liệu nghiệp vụ |

Số bảng, view, chỉ mục và trigger không đổi (37, 6, 110, 68). Đổi mục đích của đề khi còn `draft` vẫn được, nên một yêu cầu duyệt `pending` tạo lúc đề còn là giữa kỳ có thể nằm lại sau khi đề đổi thành quiz; yêu cầu đó không quyết định được và không ảnh hưởng việc công bố.

Các điểm review nêu nhưng **chưa sửa vì chờ nhóm quyết định**: chưa có cấu trúc ghi "quyết định sự cố" khi ghi danh đổi trạng thái lúc lượt đang làm (theo quyết định ngày 2026-11-12, lượt vẫn lưu và nộp được); hủy lượt trực tiếp không cần ngoại lệ; chưa kiểm vai trò Student/Lecturer khi ghi danh hoặc phân công; `updated_at` không có trigger duy trì; một số mốc thời gian quyết định vẫn do service gửi. Lớp đã đóng: đổi `material_version_id` của một publication đang `published` vẫn được ở CSDL (luật chỉ chặn việc chuyển sang `published`), service cần chặn nếu nhóm muốn cấm cả thao tác này.

**Mẫu SQL cho các thao tác quan trọng** (dùng `prisma.$queryRaw` hoặc `$executeRaw`):

```sql
-- Autosave: request cũ (revision nhỏ hơn) không ghi đè; 0 dòng trả về = request cũ/lặp
INSERT INTO responses (attempt_id, assessment_item_id, selected_option_id, text_answer, revision)
VALUES ($1, $2, $3, $4, $5)
ON CONFLICT (attempt_id, assessment_item_id) DO UPDATE
   SET selected_option_id = EXCLUDED.selected_option_id,
       text_answer        = EXCLUDED.text_answer,
       revision           = EXCLUDED.revision
 WHERE responses.revision < EXCLUDED.revision
RETURNING revision, saved_at;

-- Nộp tay và tự nộp dùng chung: cập nhật có điều kiện, chỉ chốt một lần (finalized_at do trigger gán)
UPDATE attempts SET status = 'submitted'
 WHERE id = $1 AND status = 'in_progress'
RETURNING id, finalized_at;   -- 0 dòng: đã chốt trước đó → trả về trạng thái hiện tại (idempotent)

-- Job 30 giây: nhiều instance chạy song song cũng không tranh nhau
WITH due AS (SELECT id FROM attempts
              WHERE status = 'in_progress' AND deadline_at < now()
              FOR UPDATE SKIP LOCKED LIMIT 500)
UPDATE attempts t SET status = 'auto_submitted'
  FROM due WHERE t.id = due.id
RETURNING t.id;               -- sau đó chấm và tạo results version 1 trong cùng giao dịch

-- Đổi phiên bản học liệu đang công bố: hai câu lệnh trong cùng một giao dịch (thiếu câu thứ hai thì COMMIT báo lỗi)
UPDATE material_publications SET material_version_id = $2, updated_at = now() WHERE id = $1;
INSERT INTO material_publication_versions (publication_id, material_version_id, changed_by, note)
VALUES ($1, $2, $3, $4);     -- changed_at do trigger gán

-- Công bố kết quả: chỉ gửi người công bố, giờ do trigger gán; 0 dòng = đã công bố trước đó
UPDATE results SET published_by = $2 WHERE id = $1 AND published_at IS NULL
RETURNING published_at;
```

**Lưu ý khi dùng Prisma:**
- Khai báo khóa bằng `@id @default(dbgenerated("uuidv7()")) @db.Uuid`.
- Giữ tên model do introspect sinh ra cho bảng `classes`; không sửa tay `schema.prisma` (quyết định ngày 2026-11-14).
- **Các file SQL trong `database/` là nguồn duy nhất của mọi thay đổi schema; không dùng migration của Prisma và không bao giờ chạy `prisma db push`** (quyết định ngày 2026-11-14, theo constitution). DDL do Prisma sinh sẽ làm mất CHECK, trigger, view và `NULLS NOT DISTINCT`. Sau mỗi lần sửa schema, nạp lại các file 01/02/03 rồi chạy `prisma db pull` để sinh lại `schema.prisma`.
- Unique index một phần cần Prisma ORM từ 7.4 trở lên và bật `previewFeatures = ["partialIndexes"]`. Bản cũ hơn đọc chúng thành UNIQUE thường, không còn `WHERE`; vì schema chỉ đổi qua các file SQL nên điều này không làm hỏng database, nhưng `schema.prisma` sẽ mô tả sai các luật "một dòng đang hiệu lực".
- Các cột do trigger gán (`started_at`, `deadline_at`, `finalized_at`, `saved_at`, `published_at`, `reviewed_at`, `closed_at`, `requested_at`, `changed_at`) phải đọc lại từ kết quả trả về (`RETURNING`), không dùng giá trị service đã gửi.
- Tên luật mới mà backend cần ánh xạ: `*_no_delete`, `*_revoked_once`, `results_published_once`, `results_reviewed_once`, `review_requests_final`, `review_requests_initial_status`, `assessments_published_once`, `assessments_under_approval_locked`, `assessments_answers_sittings_open`, `assessments_replaces_same_class`, `assessments_replaces_cycle`, `assessment_approvals_order`, `attempts_answers_released`, `material_publications_history_in_sync`, `material_publication_versions_same_material`, `result_item_marks_marking_basis`, `regrade_decisions_from_version`. Thêm ngày 2026-11-12: `assessment_approvals_exam_only`, `assessments_class_closed`, `material_publications_class_closed`, và ba CHECK `ck_users_must_change_password`, `ck_question_versions_reviewer_not_author`, `ck_assessments_approval_scope` (thay `ck_assessments_practice_no_approval`).
- Composite FK tới `(id, question_id)`, `(id, material_id)`, `(user_id, department_id)` khai báo bằng `@relation(fields: [...], references: [...])` cùng `@@unique`.
- Lỗi từ trigger hoãn chỉ xuất hiện lúc COMMIT. Khi cần báo lỗi sớm, chạy `SET CONSTRAINTS ALL IMMEDIATE` trước câu lệnh cuối của giao dịch.
- Autosave nên dùng `$queryRaw` với câu upsert ở trên. Với request cũ, `upsert` của Prisma trả về null và `update` báo P2025, nên không phân biệt được request cũ với lỗi thật.
- Không có cột `bigint`, nên Prisma không trả `BigInt` (vốn làm `JSON.stringify` lỗi).

**Vận hành:**
- `01_schema.sql` đặt múi giờ của CSDL là UTC. Với Docker, nên đặt thêm `TZ=UTC` cho container; giao diện đổi sang giờ Việt Nam khi hiển thị.
- Dùng hai role: role sở hữu để chạy các file SQL, role ứng dụng `lms_app` để chạy NestJS. Thu hồi quyền ghi lịch sử của role ứng dụng, vì trigger không chặn được chủ sở hữu bảng, và không cấp quyền TRUNCATE trên bất kỳ bảng nào (trigger mức dòng không chạy khi TRUNCATE):

  ```sql
  REVOKE UPDATE, DELETE ON audit_logs, enrollment_status_history, material_publication_versions, result_item_marks FROM lms_app;
  REVOKE TRUNCATE ON ALL TABLES IN SCHEMA public FROM lms_app;
  ```

- Giao dịch nộp bài phải khóa dòng `attempts` trước (`SELECT … FOR UPDATE`), rồi mới lưu các câu còn chờ, cuối cùng đổi trạng thái. Làm theo thứ tự này để không deadlock với autosave đang chạy. Gặp lỗi 40P01 thì retry.
