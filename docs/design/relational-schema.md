# Lược đồ quan hệ

Map từ [ERD](erd.md) ngày 2026-11-03; nhóm chưa duyệt. Dùng được cho phần thiết kế CSDL trong SRS (1.3), kiến trúc (1.5) và các task ERD (1.6, 2.5, 3.5). Bản để sửa bằng draw.io, mỗi lược đồ một trang: [luoc-do-quan-he.drawio](drawio/luoc-do-quan-he.drawio). Mỗi lược đồ có bản PNG cùng tên để chèn vào báo cáo. Chữ trên hình viết bằng tiếng Anh, giải thích trong note viết bằng tiếng Việt.

SQL và tài liệu đầy đủ nằm ở thư mục code `database/`: `01_schema.sql` (bảng, khóa, CHECK, index), `02_business_rules.sql` (68 trigger), `03_views.sql` (6 view), `tests/smoke_test.sql` và `LMS_database_design.md` (phân tích đầy đủ, lý do từng quyết định).

Tổng cộng 37 bảng, 287 cột (85 cột được NULL), 21 kiểu ENUM và 89 khóa ngoại. 59 khóa ngoại nghiệp vụ có mũi tên trên hình; 30 cột `*_by` (người thực hiện) cũng là FK tới `users.id` nhưng không vẽ mũi tên cho gọn.

## Cách map

| Trên ERD | Thành | Ví dụ |
|---|---|---|
| Thực thể | Một bảng, khóa chính `id` kiểu `uuid` sinh bằng `uuidv7()` | `roles` dùng khóa tự nhiên `code` |
| Thuộc tính thường | Một cột | |
| Thuộc tính phức hợp | Mỗi thành phần một cột, bỏ tên gộp | `file` thành `storage_key`, `file_name`, `mime_type`, `size_bytes` |
| Thuộc tính dẫn xuất (nét đứt) | Không thành cột, tính bằng view | `max_total` trong `v_assessment_totals` |
| Thực thể yếu | FK tới thực thể chủ, UNIQUE (chủ, khóa riêng phần); khóa chính là `id` thay thế | `material_versions` có UNIQUE (`material_id`, `version_no`); `material_publication_versions` không có UNIQUE vì khóa riêng phần là giờ đổi do server gán |
| Thực thể liên kết, quan hệ N:M | Một bảng riêng: hai FK cộng thuộc tính của quan hệ | `enrollments`, `attempts`; `granted to` thành `user_roles` |
| Quan hệ 1:N | Cột FK ở phía `n`, `NOT NULL` khi dòng phía `n` bắt buộc có dòng phía `1` | `classes.course_id` |
| Quan hệ phía (0,1) | FK được NULL; thành bảng riêng nếu cột NULL gây phụ thuộc bắc cầu | `results.review_request_id`; `applies to` thành `exception_attempts` |
| Quan hệ (0,1)–(0,1) | FK có UNIQUE | `assessments.replaces_assessment_id`, `departments.leader_id` |
| Chuyên biệt hóa (`is a`) | Khóa chính của bảng con cũng là FK tới bảng cha | `student_profiles.user_id`, `lecturer_profiles.user_id` |
| Quan hệ "ai thực hiện" (không vẽ) | Cột `*_by` FK tới `users.id` | `classes.created_by` |

## Tổng quan

Cả 37 bảng trên một trang, chỉ có khóa chính và cột FK nghiệp vụ, chia 6 khung theo 6 lược đồ chi tiết bên dưới. Mũi tên đi từ cột FK tới cột được tham chiếu; các mũi tên tới cùng một cột nhập chung một đường ở chấm tròn. Có 13 chỗ đường cắt nhau, không tránh hết được với 59 khóa ngoại.

![Lược đồ quan hệ 0 Tổng quan](images/luoc-do-quan-he-0-tong-quan.svg)

## Các bảng

Cột "Khóa ngoại" chỉ liệt kê FK nghiệp vụ, kèm số cột `*_by` của bảng. Kiểu dữ liệu và cột được NULL (dấu `?`) có trong hình.

### Lược đồ 1: người dùng và lớp học

12 bảng, 14 khóa ngoại nghiệp vụ.

![Lược đồ quan hệ 1 Người dùng và lớp học](images/luoc-do-quan-he-1-nguoi-dung-va-lop-hoc.svg)

| Bảng | Từ ERD | Khóa chính | Khóa ngoại | UNIQUE |
|---|---|---|---|---|
| `users` | User | `id` |  | `email` |
| `roles` | Role | `code` |  |  |
| `user_roles` | Quan hệ N:M `granted to` | `id` | `role_code` → `roles.code`; `user_id` → `users.id`; 2 cột `*_by` | (`user_id`, `role_code`) khi `revoked_at IS NULL` |
| `student_profiles` | Student (`is a` User) | `user_id` | `user_id` → `users.id` | `student_code` |
| `lecturer_profiles` | Lecturer (`is a` User) | `user_id` | `department_id` → `departments.id`; `user_id` → `users.id` | `staff_code`; (`user_id`, `department_id`) |
| `departments` | Department | `id` | (`leader_id`, `id`) → `lecturer_profiles` (`user_id`, `department_id`) | `code`; `leader_id`; (`leader_id`, `id`) |
| `academic_terms` | AcademicTerm | `id` |  | `code` |
| `courses` | Course | `id` | `department_id` → `departments.id` | `code` |
| `classes` | Class | `id` | `course_id` → `courses.id`; `term_id` → `academic_terms.id`; 1 cột `*_by` | (`term_id`, `class_code`) |
| `enrollments` | Enrollment | `id` | `class_id` → `classes.id`; `student_id` → `student_profiles.user_id`; 1 cột `*_by` | (`class_id`, `student_id`) |
| `enrollment_status_history` | EnrollmentStatusHistory | `id` | `enrollment_id` → `enrollments.id`; 1 cột `*_by` |  |
| `teaching_assignments` | TeachingAssignment | `id` | `class_id` → `classes.id`; `lecturer_id` → `lecturer_profiles.user_id`; 1 cột `*_by` | (`class_id`, `lecturer_id`) khi `valid_to IS NULL`; `class_id` khi `teaching_role = 'responsible' AND valid_to IS NULL` |

### Lược đồ 2: học liệu và ngân hàng câu hỏi

10 bảng, 13 khóa ngoại nghiệp vụ.

![Lược đồ quan hệ 2 Học liệu và ngân hàng câu hỏi](images/luoc-do-quan-he-2-hoc-lieu-va-ngan-hang-cau-hoi.svg)

| Bảng | Từ ERD | Khóa chính | Khóa ngoại | UNIQUE |
|---|---|---|---|---|
| `materials` | Material | `id` | `course_id` → `courses.id`; 1 cột `*_by` |  |
| `material_versions` | MaterialVersion | `id` | `material_id` → `materials.id`; 1 cột `*_by` | (`id`, `material_id`); (`material_id`, `version_no`); `storage_key` |
| `material_publications` | MaterialPublication | `id` | (`material_version_id`, `material_id`) → `material_versions` (`id`, `material_id`); `class_id` → `classes.id`; 1 cột `*_by` | (`class_id`, `material_id`) |
| `material_publication_versions` | PublicationVersion | `id` | `material_version_id` → `material_versions.id`; `publication_id` → `material_publications.id`; 1 cột `*_by` |  |
| `question_banks` | QuestionBank | `id` | `course_id` → `courses.id`; 1 cột `*_by` | (`course_id`, `name`) |
| `question_bank_grants` | QuestionBankGrant | `id` | `bank_id` → `question_banks.id`; `lecturer_id` → `lecturer_profiles.user_id`; 2 cột `*_by` | (`bank_id`, `lecturer_id`) khi `revoked_at IS NULL` |
| `questions` | Question | `id` | `bank_id` → `question_banks.id`; 1 cột `*_by` |  |
| `question_versions` | QuestionVersion | `id` | `question_id` → `questions.id`; 2 cột `*_by` | (`id`, `question_id`); (`question_id`, `version_no`) |
| `question_options` | QuestionOption | `id` | `question_version_id` → `question_versions.id` | `question_version_id` khi `is_correct`; (`question_version_id`, `position`) |
| `question_accepted_answers` | AcceptedAnswer | `id` | `question_version_id` → `question_versions.id` | (`question_version_id`, `answer_text`) |

### Lược đồ 3: đề kiểm tra

3 bảng, 5 khóa ngoại nghiệp vụ.

![Lược đồ quan hệ 3 Đề kiểm tra](images/luoc-do-quan-he-3-de-kiem-tra.svg)

| Bảng | Từ ERD | Khóa chính | Khóa ngoại | UNIQUE |
|---|---|---|---|---|
| `assessments` | Assessment | `id` | `class_id` → `classes.id`; `replaces_assessment_id` → `assessments.id`; 5 cột `*_by` | `replaces_assessment_id` |
| `assessment_approvals` | AssessmentApproval | `id` | `assessment_id` → `assessments.id`; 2 cột `*_by` | `assessment_id` khi `status = 'pending'` |
| `assessment_items` | AssessmentItem | `id` | `assessment_id` → `assessments.id`; (`question_version_id`, `question_id`) → `question_versions` (`id`, `question_id`) | (`assessment_id`, `position`); (`assessment_id`, `question_id`) |

### Lược đồ 4: làm bài

4 bảng, 9 khóa ngoại nghiệp vụ.

![Lược đồ quan hệ 4 Làm bài](images/luoc-do-quan-he-4-lam-bai.svg)

| Bảng | Từ ERD | Khóa chính | Khóa ngoại | UNIQUE |
|---|---|---|---|---|
| `attempts` | Attempt | `id` | `assessment_id` → `assessments.id`; `enrollment_id` → `enrollments.id` | (`enrollment_id`, `assessment_id`, `attempt_no`); (`enrollment_id`, `assessment_id`) khi `status = 'in_progress'` |
| `responses` | Response | (`attempt_id`, `assessment_item_id`) | `assessment_item_id` → `assessment_items.id`; `attempt_id` → `attempts.id`; `selected_option_id` → `question_options.id` |  |
| `assessment_exceptions` | AssessmentException | `id` | `assessment_id` → `assessments.id`; `enrollment_id` → `enrollments.id`; 1 cột `*_by` |  |
| `exception_attempts` | Quan hệ `applies to` | `exception_id` | `attempt_id` → `attempts.id`; `exception_id` → `assessment_exceptions.id` |  |

### Lược đồ 5: kết quả và phúc khảo

4 bảng, 11 khóa ngoại nghiệp vụ.

![Lược đồ quan hệ 5 Kết quả và phúc khảo](images/luoc-do-quan-he-5-ket-qua-va-phuc-khao.svg)

| Bảng | Từ ERD | Khóa chính | Khóa ngoại | UNIQUE |
|---|---|---|---|---|
| `results` | Result | `id` | `attempt_id` → `attempts.id`; `regrade_decision_id` → `regrade_decisions.id`; `review_request_id` → `review_requests.id`; 3 cột `*_by` | (`attempt_id`, `version_no`) |
| `result_item_marks` | ResultItemMark | (`result_id`, `assessment_item_id`) | `assessment_item_id` → `assessment_items.id`; `marking_version_id` → `question_versions.id`; `result_id` → `results.id` |  |
| `regrade_decisions` | RegradeDecision | `id` | `assessment_item_id` → `assessment_items.id`; `from_question_version_id` → `question_versions.id`; `to_question_version_id` → `question_versions.id`; 1 cột `*_by` |  |
| `review_requests` | ReviewRequest | `id` | `assessment_item_id` → `assessment_items.id`; `attempt_id` → `attempts.id`; 2 cột `*_by` | (`attempt_id`, `assessment_item_id`) khi `status = 'open'`, NULLS NOT DISTINCT |

### Lược đồ 6: thông báo và kiểm toán

4 bảng, 7 khóa ngoại nghiệp vụ.

![Lược đồ quan hệ 6 Thông báo và kiểm toán](images/luoc-do-quan-he-6-thong-bao-va-kiem-toan.svg)

| Bảng | Từ ERD | Khóa chính | Khóa ngoại | UNIQUE |
|---|---|---|---|---|
| `announcements` | Announcement | `id` | `author_id` → `users.id`; `class_id` → `classes.id` |  |
| `notification_events` | NotificationEvent | `id` | `actor_id` → `users.id` |  |
| `notifications` | Notification | `id` | `announcement_id` → `announcements.id`; `event_id` → `notification_events.id`; `recipient_id` → `users.id` | (`recipient_id`, `announcement_id`); (`recipient_id`, `event_id`) |
| `audit_logs` | AuditLog | `id` | `actor_id` → `users.id` |  |

## Trường hợp đặc biệt: FK ghép

Ba FK ghép giữ cho hai đường tham chiếu luôn khớp nhau. Bảng đích phải có UNIQUE trên cặp cột được tham chiếu, dù cột đầu của cặp đã là khóa chính.

- **`material_publications`:** (`material_version_id`, `material_id`) → `material_versions` (`id`, `material_id`), nên phiên bản đang công bố luôn thuộc đúng học liệu của dòng đó. UNIQUE (`class_id`, `material_id`) giữ danh tính "học liệu này ở lớp này"
- **`assessment_items`:** (`question_version_id`, `question_id`) → `question_versions` (`id`, `question_id`). Nhờ có `question_id`, UNIQUE (`assessment_id`, `question_id`) chặn một câu hỏi xuất hiện hai lần trong đề, kể cả khi khác phiên bản (ER6)
- **`departments`:** (`leader_id`, `id`) → `lecturer_profiles` (`user_id`, `department_id`), nên trưởng bộ môn phải là giảng viên của chính bộ môn đó

Hai bảng đầu có phụ thuộc `material_version_id → material_id` và `question_version_id → question_id`. Vế phải nằm trong khóa ứng viên (`class_id`, `material_id`) và (`assessment_id`, `question_id`) nên vẫn đạt 3NF nhưng không đạt BCNF. Đây là lựa chọn có chủ đích, đổi lại luật nghiệp vụ được kiểm bằng khai báo thay vì trigger.

Trên lược đồ 1, mũi tên `departments.leader_id` và `lecturer_profiles.department_id` cắt nhau một lần. Đây là hai FK ngược chiều giữa cùng hai bảng nên không xếp được cho khỏi cắt.

## Những gì FK không ép được

| Luật | Cách ép |
|---|---|
| Tối đa một lượt đang làm cho mỗi (ghi danh, đề) | Unique index một phần `uq_attempts_one_active` |
| Lớp active có đúng một giảng viên phụ trách | Unique index một phần (tối đa 1) và trigger hoãn tới COMMIT (ít nhất 1) |
| Thời gian làm bài do server quyết định, không lưu sau deadline | Trigger gán `started_at`, `deadline_at`, `finalized_at`, `saved_at` theo giờ server; CSDL đặt múi giờ UTC |
| Request autosave cũ đến muộn không ghi đè | Cột `revision` và upsert có điều kiện; trigger bỏ qua revision không tăng |
| Ngoại lệ có hiệu lực thật | `exception_attempts`: gia hạn cộng phút vào deadline, hủy bài chuyển lượt sang `cancelled`, thêm lượt loại lượt bị thay thế khỏi điểm |
| Công bố đề thì khóa bộ câu; phiên bản câu hỏi đã duyệt không sửa được | Trigger |
| Đề tính điểm phải được trưởng bộ môn duyệt, mỗi lần trình duyệt cần yêu cầu mới | Trigger vòng đời đề (R5, theo tab Notes) |
| Sửa điểm tạo phiên bản mới; mỗi phiên bản đủ điểm mọi câu, tổng khớp | Trigger chặn sửa cột điểm của `results`; trigger hoãn kiểm `result_item_marks` |
| Lịch sử không bị sửa hay xóa | Trigger chặn sửa cột định danh; chặn DELETE ở bảng thành viên, quyền, điểm, lượt làm, ngoại lệ, yêu cầu duyệt đề, yêu cầu phúc khảo, đề và publication; chặn UPDATE, DELETE ở bảng nhật ký. TRUNCATE chỉ bị chặn ở 3 bảng, phần còn lại dựa vào việc thu quyền của role ứng dụng |
| Công bố và quyết định chỉ ghi một lần | Giờ công bố, rà soát kết quả và giờ công bố đề do server gán, không gỡ hay ghi lùi được; yêu cầu phúc khảo chỉ đi từ `open` sang một trạng thái chốt; thu hồi vai trò và quyền ngân hàng không mở lại tại chỗ |
| Đổi phiên bản học liệu đã công bố thì giữ lịch sử (ER4) | `material_publication_versions` chỉ ghi thêm; trigger hoãn bảo đảm dòng mới nhất khớp phiên bản đang công bố |
| Không mở đáp án khi còn lượt đang làm hoặc còn khung thi bù (ER7) | Trigger trên `assessments`; đề tính điểm đã mở đáp án thì không bắt đầu lượt mới |
| Yêu cầu duyệt đề không ghi lùi được; đề đang chờ duyệt hoặc đã duyệt thì khóa tiêu đề, hướng dẫn, giờ mở, giờ đóng, thời lượng | Trigger gán `requested_at` theo giờ server và ép thứ tự các yêu cầu |
| Cơ sở chấm phải là phiên bản đã giao hoặc phiên bản sửa của một quyết định chấm lại | Trigger trên `result_item_marks` và `regrade_decisions` |
| Admin không tự xem đáp án; hạn phúc khảo 7 ngày; vai trò của người thực hiện | Service NestJS (guard, policy); CSDL chỉ lưu ai đã làm gì |

Bảng đầy đủ ở mục 3.3 của `LMS_database_design.md`.

## Đã kiểm tra

Dựng lại 36 bảng trên một PostgreSQL 18.6 tạm ngày 2026-11-03:

- Ba file SQL nạp không lỗi; 115/115 ca trong `tests/smoke_test.sql` đạt; ba kịch bản hai phiên chạy song song (autosave khi đang nộp, thêm câu khi đang công bố, bỏ giảng viên phụ trách khi lớp vừa kích hoạt) đều bị chặn đúng
- Một lượt review độc lập tìm ra 9 lỗ hổng, đã sửa hết và thêm ca kiểm thử tương ứng; review không thấy vi phạm 3NF
- Mục "Các bảng" và hình được sinh từ catalog của database đó (`dump_catalog.sql`, `gen_diagrams.py`), không gõ tay
- Script kiểm bố cục: không có bảng chồng nhau, mũi tên cắt qua bảng hay hộp ghi chú; mũi tên không cắt nhau, trừ một chỗ đã nói ở trên
- File `.drawio` hiển thị đúng cả 6 trang trong viewer của draw.io; chưa thử sửa trực tiếp trong app draw.io
- Ngày 2026-11-05 đổi toàn bộ chữ trên hình sang tiếng Anh; script kiểm thêm chữ tràn hộp ghi chú và nhãn đè bảng

Ngày 2026-11-11, sau lượt review thứ hai (Review CSDL và repo 2026-11-11):

- Sửa ở local các lỗi M1–M5 và các mục Minor bắt buộc, viết ca kiểm thử trước rồi mới sửa. Schema giờ có 37 bảng, 6 view, 110 index, 68 trigger; 162/162 ca đạt, đã nạp lại và chạy lại trên một PostgreSQL 18.6 tạm khác
- Bảy kịch bản hai phiên chạy song song đều bị chặn đúng (thêm mở đáp án khi có lượt đang bắt đầu, bắt đầu lượt khi enrollment đang bị đình chỉ hoặc lớp đang đóng); phần này do agent sửa chạy, chưa chạy lại lần hai
- `catalog.json` trùng với catalog xuất lại; script vẽ báo 0 lỗi cho cả 12 sơ đồ, chỉ lược đồ 2 đổi
- Chưa đụng tới, chờ nhóm chốt: bộ môn và luật duyệt đề (`department_id NOT NULL`, phạm vi duyệt), incident decision khi đổi enrollment lúc đang thi, thi bù qua `time_extension`, hủy lượt không cần ngoại lệ, các cột không có yêu cầu nghiệp vụ

Chưa làm: nhóm chưa duyệt; chưa viết `schema.prisma` từ SQL; các thay đổi ngày 11/11 đã commit ở local trên nhánh `db/review-fixes` (commit `e06814b`), chưa đẩy lên đâu.
