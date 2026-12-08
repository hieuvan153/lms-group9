# Lược đồ quan hệ phiên bản 3

Task 3.5 — Nguyễn Lê Minh Hoàng, cập nhật ngày 2026-12-08 theo `main` tại `7512218`; SQL không đổi từ lần kiểm chứng 05/12. Xem [từ điển dữ liệu v3](data-dictionary.md) để tra đầy đủ kiểu, NULL, DEFAULT, khóa, CHECK, index và trigger; [đối chiếu Sprint 3](erd-v3-review.md) ghi phạm vi và kết quả kiểm tra. SRS v3 đã được PO chấp nhận ngày 05/12/2026; bộ thiết kế này được gửi nhóm review.

Map từ [ERD](erd.md) ngày 2026-11-03; nhóm chưa duyệt. Dùng được cho phần thiết kế CSDL trong SRS (1.3), kiến trúc (1.5) và các task ERD (1.6, 2.5, 3.5). Bản để sửa bằng draw.io, mỗi lược đồ một trang: [luoc-do-quan-he.drawio](drawio/luoc-do-quan-he.drawio). Mỗi lược đồ có bản PNG cùng tên để chèn vào báo cáo. Chữ trên hình viết bằng tiếng Anh, giải thích trong note viết bằng tiếng Việt.

SQL và tài liệu đầy đủ nằm ở thư mục code `database/`: `01_schema.sql` (bảng, khóa, CHECK, index), `02_business_rules.sql` (69 trigger), `03_views.sql` (6 view), `tests/smoke_test.sql` và `LMS_database_design.md` (phân tích đầy đủ, lý do từng quyết định).

Tổng cộng 38 bảng, 291 cột (86 cột được NULL), 21 kiểu ENUM và 91 khóa ngoại. 61 khóa ngoại nghiệp vụ có mũi tên trên hình; 30 cột `*_by` (người thực hiện) cũng là FK tới `users.id` nhưng không vẽ mũi tên cho gọn.

## Cách map

| Trên ERD | Thành | Ví dụ |
|---|---|---|
| Thực thể | Một bảng, khóa chính `id` kiểu `uuid` sinh bằng `uuidv7()` | `roles` dùng khóa tự nhiên `code` |
| Thuộc tính thường | Một cột | |
| Thuộc tính phức hợp | Mỗi thành phần một cột, bỏ tên gộp | `file` thành `storage_key`, `file_name`, `mime_type`, `size_bytes` |
| Thuộc tính dẫn xuất (nét đứt) | Không thành cột, tính bằng view | `max_total` trong `v_assessment_totals` |
| Thực thể yếu | FK tới thực thể chủ, UNIQUE (chủ, khóa riêng phần); khóa chính là `id` thay thế | `material_versions` có UNIQUE (`material_id`, `version_no`) |
| Thực thể liên kết, quan hệ N:M | Một bảng riêng: hai FK cộng thuộc tính của quan hệ | `enrollments`, `attempts`; `granted to` thành `user_roles` |
| Quan hệ 1:N | Cột FK ở phía `n`, `NOT NULL` khi dòng phía `n` bắt buộc có dòng phía `1` | `classes.course_id`; `material_publication_versions.publication_id` (`has history`) |
| Quan hệ phía (0,1) | FK được NULL; thành bảng riêng nếu cột NULL gây phụ thuộc bắc cầu | `results.review_request_id`; `applies to` thành `exception_attempts` |
| Quan hệ (0,1)–(0,1) | FK có UNIQUE | `assessments.replaces_assessment_id`, `departments.leader_id` |
| Chuyên biệt hóa (`is a`) | Khóa chính của bảng con cũng là FK tới bảng cha | `student_profiles.user_id`, `lecturer_profiles.user_id` |
| Quan hệ "ai thực hiện" (không vẽ) | Cột `*_by` FK tới `users.id` | `classes.created_by` |

## Tổng quan

Cả 38 bảng nghiệp vụ trên một trang, chỉ có khóa chính và cột FK nghiệp vụ, chia 6 khung theo 6 lược đồ chi tiết bên dưới. Mũi tên đi từ cột FK tới cột được tham chiếu; các mũi tên tới cùng một cột nhập chung một đường ở chấm tròn. Có 61 FK nghiệp vụ; 30 FK người thực hiện không vẽ mũi tên. Đường cắt nhau không có chấm không biểu thị liên kết. Bảng `session` ghi riêng trong từ điển dữ liệu, không thêm vào sáu khung nghiệp vụ.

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

Từ 2026-11-12 (BR22) `users.password_hash` được NULL: sinh viên và giảng viên đăng nhập bằng tài khoản Microsoft của trường, khớp theo `email`, nên không có mật khẩu cục bộ. Cột `users.must_change_password` (`boolean NOT NULL DEFAULT false`) đánh dấu mật khẩu tạm của Admin và tài khoản thử; CHECK `ck_users_must_change_password` chỉ cho bật khi có `password_hash`. Sprint 3 dùng nguyên các khóa hiện có của 38 bảng nghiệp vụ sau SCR-1.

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
| `question_options` | QuestionOption | `id` | `question_version_id` → `question_versions.id` | (`question_version_id`, `position`) |
| `question_accepted_answers` | AcceptedAnswer | `id` | `question_version_id` → `question_versions.id` | (`question_version_id`, `answer_text`) |

Từ 2026-11-26 PublicationVersion là thực thể thường, không còn là thực thể yếu, nên `material_publication_versions` map như mọi thực thể: khóa chính `id`, quan hệ `has history` thành FK `publication_id` `NOT NULL`, không cần UNIQUE. `changed_at` không làm khóa riêng phần được: trigger gán `statement_timestamp()`, nên các dòng của một publication thêm trong cùng một câu lệnh có cùng giờ; dòng mới nhất xét `changed_at` rồi `id`. Bảng không đổi.

### Lược đồ 3: đề kiểm tra

3 bảng, 5 khóa ngoại nghiệp vụ.

![Lược đồ quan hệ 3 Đề kiểm tra](images/luoc-do-quan-he-3-de-kiem-tra.svg)

| Bảng | Từ ERD | Khóa chính | Khóa ngoại | UNIQUE |
|---|---|---|---|---|
| `assessments` | Assessment | `id` | `class_id` → `classes.id`; `replaces_assessment_id` → `assessments.id`; 5 cột `*_by` | `replaces_assessment_id` |
| `assessment_approvals` | AssessmentApproval | `id` | `assessment_id` → `assessments.id`; 2 cột `*_by` | `assessment_id` khi `status = 'pending'` |
| `assessment_items` | AssessmentItem | `id` | `assessment_id` → `assessments.id`; (`question_version_id`, `question_id`) → `question_versions` (`id`, `question_id`) | (`assessment_id`, `position`); (`assessment_id`, `question_id`) |

### Lược đồ 4: làm bài

5 bảng, 11 khóa ngoại nghiệp vụ.

![Lược đồ quan hệ 4 Làm bài](images/luoc-do-quan-he-4-lam-bai.svg)

| Bảng | Từ ERD | Khóa chính | Khóa ngoại | UNIQUE |
|---|---|---|---|---|
| `attempts` | Attempt | `id` | `assessment_id` → `assessments.id`; `enrollment_id` → `enrollments.id` | (`enrollment_id`, `assessment_id`, `attempt_no`); (`enrollment_id`, `assessment_id`) khi `status = 'in_progress'` |
| `responses` | Response | (`attempt_id`, `assessment_item_id`) | `assessment_item_id` → `assessment_items.id`; `attempt_id` → `attempts.id`; `selected_option_id` → `question_options.id` |  |
| `response_options` | Quan hệ `ticks` | (`attempt_id`, `assessment_item_id`, `option_id`) | (`attempt_id`, `assessment_item_id`) → `responses` (`attempt_id`, `assessment_item_id`); `option_id` → `question_options.id` |  |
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

Bốn FK ghép. Ba FK đầu giữ cho hai đường tham chiếu luôn khớp nhau. Bảng đích phải có UNIQUE trên cặp cột được tham chiếu, dù cột đầu của cặp đã là khóa chính.

- **`material_publications`:** (`material_version_id`, `material_id`) → `material_versions` (`id`, `material_id`), nên phiên bản đang công bố luôn thuộc đúng học liệu của dòng đó. UNIQUE (`class_id`, `material_id`) giữ danh tính "học liệu này ở lớp này"
- **`assessment_items`:** (`question_version_id`, `question_id`) → `question_versions` (`id`, `question_id`). Nhờ có `question_id`, UNIQUE (`assessment_id`, `question_id`) chặn một câu hỏi xuất hiện hai lần trong đề, kể cả khi khác phiên bản (ER6)
- **`departments`:** (`leader_id`, `id`) → `lecturer_profiles` (`user_id`, `department_id`), nên trưởng bộ môn phải là giảng viên của chính bộ môn đó
- **`response_options`** (thêm ngày 2026-11-24, SCR-1): (`attempt_id`, `assessment_item_id`) → khóa chính ghép của `responses`. Đây là FK tới khóa chính nên không cần UNIQUE thêm; nó bảo đảm các phương án đã chọn luôn thuộc một câu trả lời đã có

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
| Thi bù chỉ cấp bằng ngoại lệ `extra_attempt` có khung giờ riêng (BR18) | Trigger bắt đầu lượt: ngoài giờ mở đề chỉ nhận khung của `extra_attempt`; `time_extension` chỉ cộng phút cho lượt bắt đầu trong giờ mở đề |
| Lượt bị hủy vẫn tính là lượt đã dùng; lượt đang làm tiếp tục khi ghi danh thôi active | Không cần thêm gì: số thứ tự lượt bất biến, không xóa được và giới hạn tính theo số thứ tự; trạng thái ghi danh chỉ được kiểm lúc bắt đầu lượt |
| Công bố đề thì khóa bộ câu; phiên bản câu hỏi đã duyệt không sửa được | Trigger |
| Phiên bản câu hỏi do giảng viên khác người soạn duyệt (BR17) | CHECK `ck_question_versions_reviewer_not_author`; luật `question_versions_author_immutable` (người soạn không đổi được) |
| Chỉ đề giữa kỳ, cuối kỳ phải được trưởng bộ môn duyệt, mỗi lần trình duyệt cần yêu cầu mới; đề khác công bố thẳng (BR21) | Trigger vòng đời đề và trigger yêu cầu duyệt (R5), CHECK `ck_assessments_approval_scope` |
| Lớp đã đóng chỉ đọc: không công bố thêm đề hay học liệu | Trigger trên `assessments` và `material_publications` khóa dòng lớp rồi từ chối khi lớp `closed`; bắt đầu lượt trong lớp không active đã bị chặn từ trước |
| Đăng nhập bằng Microsoft, chỉ Admin và tài khoản thử có mật khẩu cục bộ, tạm lúc tạo (BR22) | `users.password_hash` được NULL, `must_change_password` và CHECK; loại tài khoản nào được có mật khẩu do service kiểm |
| Sửa điểm tạo phiên bản mới; mỗi phiên bản đủ điểm mọi câu, tổng khớp | Trigger chặn sửa cột điểm của `results`; trigger hoãn kiểm `result_item_marks` |
| Lịch sử không bị sửa hay xóa | Trigger chặn sửa cột định danh; chặn DELETE ở bảng thành viên, quyền, điểm, lượt làm, ngoại lệ, yêu cầu duyệt đề, yêu cầu phúc khảo, đề và publication; chặn UPDATE, DELETE ở bảng nhật ký. TRUNCATE chỉ bị chặn ở 3 bảng, phần còn lại dựa vào việc thu quyền của role ứng dụng |
| Công bố và quyết định chỉ ghi một lần | Giờ công bố, rà soát kết quả và giờ công bố đề do server gán, không gỡ hay ghi lùi được; yêu cầu phúc khảo chỉ đi từ `open` sang một trạng thái chốt; thu hồi vai trò và quyền ngân hàng không mở lại tại chỗ |
| Đổi phiên bản học liệu đã công bố thì giữ lịch sử (ER4) | `material_publication_versions` chỉ ghi thêm; trigger hoãn bảo đảm dòng mới nhất khớp phiên bản đang công bố |
| Không mở đáp án khi còn lượt đang làm hoặc còn khung thi bù của `extra_attempt` (ER7) | Trigger trên `assessments`; đề tính điểm đã mở đáp án thì không bắt đầu lượt mới |
| Yêu cầu duyệt đề không ghi lùi được; đề đang chờ duyệt hoặc đã duyệt thì khóa tiêu đề, hướng dẫn, giờ mở, giờ đóng, thời lượng | Trigger gán `requested_at` theo giờ server và ép thứ tự các yêu cầu |
| Cơ sở chấm phải là phiên bản đã giao hoặc phiên bản sửa của một quyết định chấm lại | Trigger trên `result_item_marks` và `regrade_decisions` |
| Admin không tự xem đáp án; hạn phúc khảo 7 ngày; vai trò của người thực hiện | Service NestJS (guard, policy); CSDL chỉ lưu ai đã làm gì |

Bảng đầy đủ ở mục 3.3 của `LMS_database_design.md`.

## Đã kiểm tra

Ngày 2026-12-05 (task 3.5): nạp lại ba file SQL vào PostgreSQL 18.6 tạm; 200/200 ca smoke test đạt. Đối chiếu catalog với từ điển, Mermaid và các trang draw.io; giữ nguyên SQL, cập nhật chú thích và hình xuất phiên bản 3. Bảng kỹ thuật `session` ngoài ERD có 3 cột và 2 index; toàn database có 39 bảng và 110 index (108 index nghiệp vụ). Các mốc dưới đây là lịch sử; phần “chưa làm/chưa commit” của mốc cũ không mô tả bản hiện tại.

Dựng lại 36 bảng trên một PostgreSQL 18.6 tạm ngày 2026-11-03:

- Ba file SQL nạp không lỗi; 115/115 ca trong `tests/smoke_test.sql` đạt; ba kịch bản hai phiên chạy song song (autosave khi đang nộp, thêm câu khi đang công bố, bỏ giảng viên phụ trách khi lớp vừa kích hoạt) đều bị chặn đúng
- Một lượt review độc lập tìm ra 9 lỗ hổng, đã sửa hết và thêm ca kiểm thử tương ứng; review không thấy vi phạm 3NF
- Mục "Các bảng" và hình được sinh từ catalog của database đó (`dump_catalog.sql`, `gen_diagrams.py`), không gõ tay
- Script kiểm bố cục: không có bảng chồng nhau, mũi tên cắt qua bảng hay hộp ghi chú; mũi tên không cắt nhau, trừ một chỗ đã nói ở trên
- File `.drawio` hiển thị đúng cả 6 trang trong viewer của draw.io; chưa thử sửa trực tiếp trong app draw.io
- Ngày 2026-11-05 đổi toàn bộ chữ trên hình sang tiếng Anh; script kiểm thêm chữ tràn hộp ghi chú và nhãn đè bảng

Ngày 2026-11-11, sau lượt review thứ hai (Review CSDL và repo 2026-11-11):

- Sửa ở local các lỗi M1–M5 và các mục Minor bắt buộc, viết ca kiểm thử trước rồi mới sửa. Schema giờ có 37 bảng, 6 view, 110 index, 68 trigger; 162/162 ca đạt, đã nạp lại và chạy lại trên một PostgreSQL 18.6 tạm khác
- Bảy kịch bản hai phiên chạy song song đều bị chặn đúng (thêm mở đáp án khi có lượt đang bắt đầu, bắt đầu lượt khi enrollment đang bị đình chỉ hoặc lớp đang đóng); phần này mới chạy một lần
- `catalog.json` trùng với catalog xuất lại; script vẽ báo 0 lỗi cho cả 12 sơ đồ, chỉ lược đồ 2 đổi
- Chưa đụng tới, chờ nhóm chốt: bộ môn và luật duyệt đề (`department_id NOT NULL`, phạm vi duyệt), incident decision khi đổi enrollment lúc đang thi, thi bù qua `time_extension`, hủy lượt không cần ngoại lệ, các cột không có yêu cầu nghiệp vụ

Ngày 2026-11-12, sửa schema theo sáu quyết định nghiệp vụ nhóm chốt cùng ngày (đã chạy lại trên một PostgreSQL 18 tạm):

- Đăng nhập (BR22): `users.password_hash` được NULL, thêm `users.must_change_password` và CHECK `ck_users_must_change_password`
- Duyệt câu hỏi (BR17): CHECK `ck_question_versions_reviewer_not_author`, kèm luật `question_versions_author_immutable` để không đổi người soạn rồi tự duyệt
- Phạm vi duyệt đề (BR21): CHECK `ck_assessments_practice_no_approval` đổi tên thành `ck_assessments_approval_scope` và xét theo `purpose`; luật `assessments_need_approval` xét theo `purpose`; luật mới `assessment_approvals_exam_only`
- Thi bù (BR18): luật `attempts_window` và `assessments_answers_sittings_open` chỉ còn xét `extra_attempt`
- Lớp đã đóng chỉ đọc: luật mới `assessments_class_closed`, `material_publications_class_closed`
- Lượt bị hủy vẫn tính lượt, lượt đang làm tiếp tục khi ghi danh thôi active, không xóa tự động: đọc lại trigger thấy đã đúng, không đổi schema, chỉ thêm ca kiểm thử
- Vẫn 37 bảng, 6 view, 110 index, 68 trigger; 183/183 ca đạt (162 ca cũ và 21 ca mới). Hai kịch bản hai phiên mới (công bố đề hoặc học liệu khi lớp đang bị đóng) bị chặn đúng
- Xuất lại `catalog.json` từ database vừa kiểm thử: chỉ bảng `users` đổi (thêm một cột, một cột thành NULL được); khóa chính, khóa ngoại, UNIQUE của mọi bảng giữ nguyên nên mục "Các bảng" ở trên không phải sinh lại. Không tìm thấy script sinh mục này trong `database/diagrams` hay trong vault; `gen_diagrams.py` chỉ sinh hình
- Sinh lại hình: script báo 0 lỗi cho cả 14 hình. Lược đồ 1 đổi (bảng `users` thêm dòng `must_change_password`, `password_hash` thành `text?`; `roles` và `user_roles` dời xuống 24 px, hình rộng thêm 42 px); lược đồ 0, 2–6 không đổi. Đã mở PNG lược đồ 1: chữ đọc được, không có bảng hay mũi tên đè nhau
- Các mục "chờ nhóm chốt" của ngày 11/11 đã có quyết định: phạm vi duyệt đề, thi bù qua `time_extension`, lượt đang làm khi enrollment đổi trạng thái. Còn để ngỏ: hủy lượt không cần ngoại lệ, các cột không có yêu cầu nghiệp vụ, `department_id NOT NULL`

Ngày 2026-11-24, thay đổi schema SCR-1 (dạng câu nhiều đáp án, `specs/005-question-bank/plan.md`):

- `question_type` thêm giá trị `multiple_choice`; bỏ index một phần `uq_question_options_one_correct` (số phương án đúng do luật `question_versions_answer_key` kiểm khi duyệt); bảng mới `response_options` cho các phương án đã chọn của một câu trả lời nhiều đáp án; trigger mới `response_options_guard`
- 38 bảng, 6 view, 110 index (bớt một index UNIQUE, thêm index của khóa chính mới), 69 trigger; 200/200 ca đạt trên PostgreSQL 18.7 (183 ca cũ, một ca đổi kỳ vọng, 17 ca mới)
- Xuất lại `catalog.json` và sinh lại hình: script báo 0 lỗi cho cả 14 hình. Lược đồ 4 đổi (thêm `response_options`, hai stub dời xuống, hình rộng thêm 210 px); lược đồ 2 đổi (bảng `question_options` bớt dòng UQ); lược đồ 0 thêm bảng mới vào khung 4. Lược đồ 1, 3, 5, 6 giống hệt bản cũ
- `backend/prisma/schema.prisma` được đọc lại từ database (`npm run db:pull`); `npm run db:check` đạt

Ghi chú lịch sử ngày 12/11: lúc đó nhóm chưa duyệt; chưa viết `schema.prisma` từ SQL; các thay đổi ngày 11/11 đã commit ở local trên nhánh `db/review-fixes` (commit `3baf52a`), chưa đẩy lên đâu; các thay đổi ngày 12/11 nằm ở working tree. Phần này đã được các lần tích hợp sau thay thế; xem trạng thái phiên bản 3 ở đầu tài liệu.
