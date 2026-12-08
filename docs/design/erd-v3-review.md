# ERD phiên bản 3 và đối chiếu dữ liệu Sprint 3

Task 3.5 — Nguyễn Lê Minh Hoàng, lập ngày 2026-12-05, cập nhật ngày 2026-12-08 theo `main` tại `7512218`. Bản đối chiếu dùng ba file SQL trong `database/`, các `data-model.md` và [SRS v3, mục 8](../requirements/srs-v3.md#8-data), được Product Owner chấp nhận ngày 05/12/2026 và đã merge trong PR #44. SQL không đổi từ lần kiểm chứng ngày 05/12. Thiết kế ERD v3 này được gửi nhóm review; không thay đổi các quyết định đã duyệt và không tự đặt tag baseline.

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

Nguồn chi tiết: [005](../../specs/005-question-bank/data-model.md), [006](../../specs/006-assessment-setup/data-model.md), [009](../../specs/009-result-publishing/data-model.md), [010](../../specs/010-review-regrade-exceptions/data-model.md), [011](../../specs/011-notifications-progress/data-model.md), [012](../../specs/012-audit-backup/data-model.md). Số UC và hành vi theo SRS v3 đã được Product Owner chấp nhận ngày 05/12/2026, gồm quyết định 42–53.

## Khóa, lịch sử và trách nhiệm kiểm luật

| Quy tắc | Database bảo đảm | Service hoặc job phải bảo đảm |
|---|---|---|
| Lịch sử phiên bản điểm | `uq_results_version (attempt_id, version_no)`; `results_immutable`; `result_item_marks_append_only`; R12 kiểm đủ điểm từng câu và tổng tại COMMIT | Khóa/giao dịch khi chọn số phiên bản; xác thực người sửa; không sửa điểm lượt đã hủy. |
| Công bố kết quả | Cặp người/giờ công bố nhất quán; `results_release_once` gán giờ server và cấm công bố lại một dòng | Chỉ giảng viên phụ trách được công bố; thông báo và audit cùng giao dịch; sinh viên đọc view công bố, không đọc kết quả hiện hành chưa công bố. |
| Phúc khảo toàn lượt hoặc một câu | `uq_review_requests_open` dùng `NULLS NOT DISTINCT` và `WHERE status = 'open'`; R11 kiểm câu thuộc đề của lượt | Quyền sở hữu, hạn phúc khảo 7 ngày, lý do và quyết định theo contract. Không suy từ ENUM `withdrawn` rằng API cho rút yêu cầu. |
| Đáp án dùng chấm lại | R10 kiểm cùng câu hỏi, phiên bản sửa đã duyệt, nối từ phiên bản đã giao hoặc quyết định chấm lại gần nhất; R12 kiểm cơ sở chấm của điểm từng câu | Kiểm cùng dạng câu/số phương án; điều phối chấm lần đầu với chấm lại theo G31 đã chốt và thứ tự khóa trong plan 010. |
| Ngoại lệ | FK và R9 kiểm ghi danh/đề/lượt khớp, trạng thái hợp lệ; PK `exception_attempts.exception_id` giới hạn một lượt mỗi ngoại lệ | Quyền giảng viên phụ trách, giới hạn phút theo API. Trong lớp đã đóng: từ chối thêm giờ/thêm lượt, vẫn cho hủy lượt (G11). |
| Nguồn và người nhận thông báo | CHECK `num_nonnulls(announcement_id, event_id) = 1`; UNIQUE từng `(recipient_id, source_id)`; FK đến người nhận | Chọn người nhận, quyền đọc của chính người nhận, nội dung payload không lộ điểm/đáp án. `entity_type`/`entity_id` là tham chiếu đa hình do ứng dụng quản lý, không phải FK đến mọi bảng. |
| Trạng thái đã đọc | `ck_notifications_read` yêu cầu `read_at >= created_at`; trigger khóa người nhận, nguồn và thời điểm tạo | `UPDATE ... WHERE recipient_id = ... AND read_at IS NULL` đặt mốc một lần bằng giờ database. Database không cấm mọi cách đặt lại `read_at`. |
| Một nhắc hạn mỗi đề | Index tra nguồn và UNIQUE người nhận/sự kiện; không có UNIQUE cho `(event_type, entity_type, entity_id)` | Plan 011 D10 kiểm sự kiện đã có và chỉ một job chạy trong một tiến trình API. Bảo đảm nhiều tiến trình chưa có; không ghi trên ERD rằng SQL tự chống trùng nhắc hạn theo đề. |
| Tiến độ và điểm được xem | Các view tính từ dữ liệu nguồn; `v_published_results` và `v_published_assessment_scores` chỉ lấy bản đã công bố | Lọc ghi danh active, đề published, quyền người xem; participation theo từng đề đọc thêm bảng nguồn. Không dùng view điểm giảng viên trả dữ liệu cho sinh viên. |
| Kiểm toán và backup | `audit_logs_append_only`, `audit_logs_no_truncate`; actor có thể NULL | Ghi audit cùng thay đổi; payload có cấu trúc không chứa điểm, bài làm hoặc đáp án. Lý do tự do được lưu và hiển thị nguyên văn cho Admin (G17). Quản lý tệp backup/manifest và phục hồi theo 012. |

`PublicationVersion` vẫn là thực thể thường, khóa `id`: `(publication_id, changed_at)` không là khóa vì timestamp có thể trùng trong một câu lệnh. Quyết định sửa này của ngày 26/11 được giữ nguyên trong cả ERD và ánh xạ SQL.

`responses` dùng PK ghép `(attempt_id, assessment_item_id)`. `response_options` dùng PK ghép `(attempt_id, assessment_item_id, option_id)` và FK ghép về `responses`; đây là phần SCR-1 đã có từ Sprint 2, không phải schema change mới của Sprint 3.

## Các quyết định áp dụng ngày 05/12/2026

Phần G của [Questions_Human.md](../../Questions_Human.md) đã được trả lời và merge trong PR #44. Bản cập nhật ngày 08/12 áp dụng các đáp án đó, không trình bày lại như những câu đang chờ chốt và không tự đổi spec.

- G4 B: đề đã hủy không được công bố thêm kết quả, mở nội dung, xuất điểm, chấm lại hoặc tạo phúc khảo mới. Kết quả đã công bố vẫn đọc được; yêu cầu phúc khảo đã mở vẫn được quyết định, theo phần làm rõ trong SRS quyết định 44. Không đổi bảng hay quan hệ.
- G10 A: hạn phúc khảo tính riêng cho từng lượt, từ lần đầu công bố kết quả của lượt đó. G11 C: lớp đã đóng từ chối thêm giờ/thêm lượt, vẫn cho hủy lượt. Các điều kiện được kiểm ở service.
- G13 A: giữ nhắc hạn theo UC-62 và một API process như plan 011; nếu task 3.8 trễ được cắt phần nhắc hạn và sửa Done-when tương ứng. Dùng sự kiện có sẵn, không thêm bảng hoặc UNIQUE.
- G17 A, G18 B: lưu/hiện lý do audit nguyên văn; lọc theo bảy nhóm hành động ở tầng API/UI, không thêm cột nhóm vào `audit_logs`.
- G19 B: retire phiên bản ghi `question_version.retire` vào `audit_logs`, gồm mã ngân hàng, mã câu hỏi và phiên bản, không có nội dung câu hỏi. Người làm và thời điểm lấy từ audit, không thêm cột retire vào `question_versions`.
- G28 A, G29 A: seed bổ sung vào `SE101-A` và thêm phiên bản đã duyệt của Q3 trong các task feature tương ứng. Task ERD không tự sửa seed.
- G31 A: điều phối chấm lần đầu/chấm lại bằng khóa và thứ tự khóa của plan 010 đã được Tech Lead giữ lại. Đây là yêu cầu triển khai, không đồng nghĩa code Sprint 3 đã được hoàn thành.
- G36 A: API image cài PostgreSQL client 18; Admin bắt đầu backup trên trang. Backup, manifest và safety copy vẫn là tệp/thư mục ngoài database.

Các giả định còn lại trong SRS mục 9 vẫn được giữ: trạng thái tiến độ In progress, giới hạn nội dung thông báo lớp, bản nháp thay thế đã hủy vẫn chặn lần thay thế thứ hai, phạm vi người được retire phiên bản, trạng thái session sau restore và các mục tiêu thời gian backup/restore. Chúng không yêu cầu cấu trúc SQL mới trong phạm vi hiện tại.

Nếu quyết định sau này yêu cầu thêm cấu trúc SQL, mở change request theo CONTRIBUTING và cập nhật đồng thời từ điển, ERD, lược đồ quan hệ và Prisma. Bản này không tuyên bố feature 009–012 đã được triển khai.

## Kiểm chứng

Kiểm tra SQL ngày 2026-12-05 trên PostgreSQL 18.6 tạm, độc lập với database dùng để chạy ứng dụng; đối chiếu lại tài liệu ngày 2026-12-08 sau khi rebase lên `7512218`:

- Nạp lần lượt `01_schema.sql`, `02_business_rules.sql`, `03_views.sql`; **200/200** ca của `database/tests/smoke_test.sql` đạt, dữ liệu kiểm thử rollback.
- Sinh từ điển từ catalog rồi chạy `node scripts/data-dictionary.mjs --check`; đối chiếu tên bảng/cột, kiểu, NULL, mặc định, khóa, CHECK, index, trigger, ENUM và cột view.
- Đối chiếu 38 bảng nghiệp vụ và 291 cột với Mermaid và nguồn lược đồ quan hệ draw.io; 35 thực thể và 58 quan hệ Chen với trang tổng quan và sáu trang chi tiết.
- Kiểm tra XML, tham chiếu cell và nội dung SVG/draw.io; render và xem lại PNG của các sơ đồ. Cập nhật chú thích Sprint 3, không đổi hình học của thực thể/quan hệ.

Giữ các nhật ký kiểm chứng cũ trong `erd.md` và `relational-schema.md` như lịch sử. Những dòng “chưa commit/chưa push/chưa introspect Prisma” của các mốc cũ không mô tả tình trạng hiện tại; trạng thái phiên bản 3 nằm ở đầu tài liệu và tại đây.
