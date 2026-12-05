# ERD phiên bản 3 và đối chiếu dữ liệu Sprint 3

Task 3.5 — Nguyễn Lê Minh Hoàng, ngày 2026-12-05. Bản đối chiếu dựa trên `main` tại `eb07994`, ba file SQL trong `database/`, các `data-model.md` và bản nháp [SRS v3, mục 8](../requirements/srs-v3.md#8-data). Đây là bản hoàn tất đối chiếu kỹ thuật để review; SRS v3 và thiết kế vẫn chờ nhóm duyệt. Không ghi nhận quyết định mới thay Product Owner hoặc Tech Lead.

## Sản phẩm của task

- [ERD v3](erd.md): một trang tổng quan và sáu trang chi tiết, cùng [nguồn draw.io](drawio/er-schema.drawio), SVG và PNG trong `images/`.
- [Lược đồ quan hệ v3](relational-schema.md): một trang tổng quan và sáu trang chi tiết, cùng [nguồn draw.io](drawio/luoc-do-quan-he.drawio), SVG và PNG.
- [Từ điển dữ liệu v3](data-dictionary.md): toàn bộ cột, kiểu PostgreSQL, NULL, DEFAULT, PK, FK, UNIQUE, CHECK, index, trigger và đầu ra view. Sinh từ catalog, kèm ý nghĩa dữ liệu.

Giữ nguyên mô hình hiện có: **35 thực thể Chen, 58 quan hệ, 38 bảng nghiệp vụ, 291 cột nghiệp vụ, 21 ENUM, 91 FK và 6 view**. Ba bảng không phải thực thể Chen độc lập là `user_roles` (quan hệ `granted to`), `response_options` (`ticks`) và `exception_attempts` (`applies to`). Bảng `session` có ba cột, là hạ tầng đăng nhập, được ghi riêng trong từ điển và không thêm vào ERD nghiệp vụ.

Task này không thay đổi SQL, Prisma, seed hoặc API. Các feature 009–012 đều tuyên bố dùng schema hiện có; ERD v3 mô tả cách chúng sử dụng cấu trúc đó. Không cần tạo bảng mới để phân biệt phiên bản tài liệu.

## Đối chiếu phạm vi Sprint 3

| Phạm vi | ERD | Thực thể và ánh xạ SQL cần kiểm | Kết quả đối chiếu |
|---|---|---|---|
| 009 — UC-47 đến UC-51: công bố, đọc, mở bài làm/đáp án, xuất điểm | 3, 5 | `Result` → `results`; `ResultItemMark` → `result_item_marks`; thuộc tính `release` của Assessment → bốn cột `*_released_by`, `*_released_at` trong `assessments` | Cột công bố và mở nội dung đã có. Sinh viên dùng bản đã công bố mới nhất; file xuất điểm không thành thực thể/bảng riêng. |
| 010 — UC-46, UC-52, UC-53: phúc khảo và sửa điểm | 4, 5 | `ReviewRequest` → `review_requests`, `requests review` → `attempt_id`, `cites` → `assessment_item_id` có thể NULL; `leads to` → `results.review_request_id` | Yêu cầu toàn lượt và yêu cầu một câu đều biểu diễn được. Sửa điểm tạo Result mới, giữ lịch sử và nguyên nhân. |
| 010 — UC-54: chấm lại | 2, 3, 5 | `RegradeDecision` → `regrade_decisions`, hai vai `from version`, `to version` → hai FK đến `question_versions`; `graded with` → `result_item_marks.marking_version_id` | Phân biệt phiên bản câu đã giao với phiên bản đáp án dùng chấm. Không đổi FK `assessment_items.question_version_id` của đề đã công bố. |
| 010 — UC-55: ngoại lệ | 4 | `AssessmentException` → `assessment_exceptions`; `applies to` → `exception_attempts` | Một ngoại lệ có thể chưa gắn lượt nào và gắn tối đa một lượt. Nhiều ngoại lệ có thể cùng áp dụng cho một lượt. Thi bù dùng khung của `extra_attempt`; gia hạn dùng `extra_minutes`. |
| 011 — UC-56 đến UC-63: thông báo, thông báo lớp, nhắc hạn, tiến độ và tham gia | 1, 3, 4, 6 | `Announcement` → `announcements`; `NotificationEvent` → `notification_events`; `Notification` → `notifications`; đọc các bảng lớp, ghi danh, đề và lượt làm | Đủ nguồn thông báo và trạng thái đọc theo người nhận. Tiến độ/tham gia là dữ liệu dẫn xuất, không thêm thực thể Progress hoặc Participation. Nhắc hạn dùng sự kiện `deadline_reminder`, không thêm bảng Reminder. |
| 012 — UC-23 đến UC-25: kiểm toán, sao lưu, phục hồi | 6 | `AuditLog` → `audit_logs`; `actor_id` có thể NULL | Nhật ký chỉ ghi thêm. Backup và safety copy là thư mục/tệp trên server, không phải bản ghi database; không thêm thực thể Backup vào ERD. |
| 005 — UC-44, UC-45: retire phiên bản và archive câu hỏi, chuyển từ Sprint 2 | 2 | `question_versions.status = 'retired'`; `questions.archived_at` | Cột và giá trị ENUM đã có; không xóa tham chiếu của đề, lượt làm hoặc kết quả cũ. |
| 006 — UC-34: thay thế đề, chuyển từ Sprint 2 | 3 | Quan hệ đệ quy `replaces` → `assessments.replaces_assessment_id` | FK tùy chọn và UNIQUE cho tối đa một đề thay thế mỗi đề gốc; trigger kiểm cùng lớp và không có vòng. |

Nguồn chi tiết: [005](../../specs/005-question-bank/data-model.md), [006](../../specs/006-assessment-setup/data-model.md), [009](../../specs/009-result-publishing/data-model.md), [010](../../specs/010-review-regrade-exceptions/data-model.md), [011](../../specs/011-notifications-progress/data-model.md), [012](../../specs/012-audit-backup/data-model.md). Số UC là số trong bản nháp SRS v3, chưa phải một baseline mới đã được chấp nhận.

## Khóa, lịch sử và trách nhiệm kiểm luật

| Quy tắc | Database bảo đảm | Service hoặc job phải bảo đảm |
|---|---|---|
| Lịch sử phiên bản điểm | `uq_results_version (attempt_id, version_no)`; `results_immutable`; `result_item_marks_append_only`; R12 kiểm đủ điểm từng câu và tổng tại COMMIT | Khóa/giao dịch khi chọn số phiên bản; xác thực người sửa; không sửa điểm lượt đã hủy. |
| Công bố kết quả | Cặp người/giờ công bố nhất quán; `results_release_once` gán giờ server và cấm công bố lại một dòng | Chỉ giảng viên phụ trách được công bố; thông báo và audit cùng giao dịch; sinh viên đọc view công bố, không đọc kết quả hiện hành chưa công bố. |
| Phúc khảo toàn lượt hoặc một câu | `uq_review_requests_open` dùng `NULLS NOT DISTINCT` và `WHERE status = 'open'`; R11 kiểm câu thuộc đề của lượt | Quyền sở hữu, hạn phúc khảo 7 ngày, lý do và quyết định theo contract. Không suy từ ENUM `withdrawn` rằng API cho rút yêu cầu. |
| Đáp án dùng chấm lại | R10 kiểm cùng câu hỏi, phiên bản sửa đã duyệt, nối từ phiên bản đã giao hoặc quyết định chấm lại gần nhất; R12 kiểm cơ sở chấm của điểm từng câu | Kiểm cùng dạng câu/số phương án; điều phối chấm lần đầu với chấm lại; xem G31 trước khi triển khai. |
| Ngoại lệ | FK và R9 kiểm ghi danh/đề/lượt khớp, trạng thái hợp lệ; PK `exception_attempts.exception_id` giới hạn một lượt mỗi ngoại lệ | Quyền giảng viên phụ trách, phạm vi lớp đã đóng, giới hạn phút theo API và các quyết định còn mở. |
| Nguồn và người nhận thông báo | CHECK `num_nonnulls(announcement_id, event_id) = 1`; UNIQUE từng `(recipient_id, source_id)`; FK đến người nhận | Chọn người nhận, quyền đọc của chính người nhận, nội dung payload không lộ điểm/đáp án. `entity_type`/`entity_id` là tham chiếu đa hình do ứng dụng quản lý, không phải FK đến mọi bảng. |
| Trạng thái đã đọc | `ck_notifications_read` yêu cầu `read_at >= created_at`; trigger khóa người nhận, nguồn và thời điểm tạo | `UPDATE ... WHERE recipient_id = ... AND read_at IS NULL` đặt mốc một lần bằng giờ database. Database không cấm mọi cách đặt lại `read_at`. |
| Một nhắc hạn mỗi đề | Index tra nguồn và UNIQUE người nhận/sự kiện; không có UNIQUE cho `(event_type, entity_type, entity_id)` | Plan 011 D10 kiểm sự kiện đã có và chỉ một job chạy trong một tiến trình API. Bảo đảm nhiều tiến trình chưa có; không ghi trên ERD rằng SQL tự chống trùng nhắc hạn theo đề. |
| Tiến độ và điểm được xem | Các view tính từ dữ liệu nguồn; `v_published_results` và `v_published_assessment_scores` chỉ lấy bản đã công bố | Lọc ghi danh active, đề published, quyền người xem; participation theo từng đề đọc thêm bảng nguồn. Không dùng view điểm giảng viên trả dữ liệu cho sinh viên. |
| Kiểm toán và backup | `audit_logs_append_only`, `audit_logs_no_truncate`; actor có thể NULL | Ghi audit cùng thay đổi, lọc dữ liệu nhạy cảm; quản lý tệp backup/manifest và thao tác phục hồi theo 012. |

`PublicationVersion` vẫn là thực thể thường, khóa `id`: `(publication_id, changed_at)` không là khóa vì timestamp có thể trùng trong một câu lệnh. Quyết định sửa này của ngày 26/11 được giữ nguyên trong cả ERD và ánh xạ SQL.

`responses` dùng PK ghép `(attempt_id, assessment_item_id)`. `response_options` dùng PK ghép `(attempt_id, assessment_item_id, option_id)` và FK ghép về `responses`; đây là phần SCR-1 đã có từ Sprint 2, không phải schema change mới của Sprint 3.

## Các quyết định chưa chốt

Giữ nguyên trạng thái các câu hỏi trong [Questions_Human.md, phần G](../../Questions_Human.md). Không tick đáp án và không tự đổi spec trong task ERD.

- G4, G10, G11: hành vi của đề đã hủy, hạn phúc khảo và ngoại lệ trong lớp đã đóng. Cấu trúc hiện tại biểu diễn được; PO chốt hành vi trước khi code.
- G13: phạm vi nhắc hạn; thiết kế hiện tại dùng sự kiện có sẵn và một API process như plan 011, không có bảng hay UNIQUE mới.
- G19: audit khi retire phiên bản. Nếu chốt ghi thêm audit thì dùng `audit_logs`, không thêm quan hệ/thực thể.
- G28, G29: dữ liệu seed Sprint 3. Không sửa seed khi hoàn thành từ điển/ERD.
- G31: điều phối chấm tự động và chấm lại; phương án khóa dòng là đề xuất của plan, chưa phải chức năng được xác nhận trong code.
- G36: môi trường chạy `pg_dump` và luồng bắt đầu backup. Dù chọn phương án nào, bản backup hiện được thiết kế là tệp/thư mục ngoài database.

Nếu quyết định sau này yêu cầu thêm cấu trúc SQL, mở change request theo CONTRIBUTING và cập nhật đồng thời từ điển, ERD, lược đồ quan hệ và Prisma. Bản này không tuyên bố feature 009–012 đã được triển khai.

## Kiểm chứng

Kiểm tra ngày 2026-12-05 trên PostgreSQL 18.6 tạm, độc lập với database dùng để chạy ứng dụng:

- Nạp lần lượt `01_schema.sql`, `02_business_rules.sql`, `03_views.sql`; **200/200** ca của `database/tests/smoke_test.sql` đạt, dữ liệu kiểm thử rollback.
- Sinh từ điển từ catalog rồi chạy `node scripts/data-dictionary.mjs --check`; đối chiếu tên bảng/cột, kiểu, NULL, mặc định, khóa, CHECK, index, trigger, ENUM và cột view.
- Đối chiếu 38 bảng nghiệp vụ và 291 cột với Mermaid và nguồn lược đồ quan hệ draw.io; 35 thực thể và 58 quan hệ Chen với trang tổng quan và sáu trang chi tiết.
- Kiểm tra XML, tham chiếu cell và nội dung SVG/draw.io; render và xem lại PNG của các sơ đồ. Cập nhật chú thích Sprint 3, không đổi hình học của thực thể/quan hệ.

Giữ các nhật ký kiểm chứng cũ trong `erd.md` và `relational-schema.md` như lịch sử. Những dòng “chưa commit/chưa push/chưa introspect Prisma” của các mốc cũ không mô tả tình trạng hiện tại; trạng thái phiên bản 3 nằm ở đầu tài liệu và tại đây.
