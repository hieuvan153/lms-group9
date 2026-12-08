# Prototype các màn Sprint 3 (Task 3.4 — Features 009, 010, 011, 012)

Bản mẫu bấm được toàn bộ các màn MVP còn lại của Sprint 3 (`plan task 3.4`: `009 T065`, `010 T066`, `011 T066`, `012 T042`), đồng bộ 100% với bảng màu, shell và token đã chốt trong [`DESIGN.md`](../../../DESIGN.md) ở gốc repository và khớp đúng từng câu chữ, trạng thái và quy tắc trong `plan.md` (D9 cho 009–011, D7 cho 012). Mọi số liệu trong bản mẫu là dữ liệu giả lập (mock).

File bản mẫu: [`sprint3-prototype.html`](sprint3-prototype.html).

## Cách mở

- Mở trực tiếp `docs/design/prototype/sprint3-prototype.html` trên Chrome, Edge hoặc Firefox (tải Inter + Tailwind CDN).
- Hoặc chạy từ gốc repo: `python3 -m http.server 8766` rồi mở `http://127.0.0.1:8766/docs/design/prototype/sprint3-prototype.html`.
- Bấm nút **Prototype** ở góc dưới bên phải để chuyển nhanh giữa 15 màn hình của 4 feature và bật/tắt đầy đủ 18 công tắc trạng thái biên (bell `0 / 3 / 99+`, supporting lecturer, một công tắc lớp đóng `Class closed` tác động cả trang Results của bài, Exceptions và Announcements, bài huỷ, `"There was nothing new to publish."`, 3 mức công bố điểm, lượt bị huỷ phía sinh viên, 5 trạng thái panel Review, các trạng thái rỗng, lỗi 409/500…).
- Hỗ trợ mở thẳng màn/trạng thái qua query string `?screen=<id>&demo=<state>`:
  - `publish-dialog`, `release-dialog`, `cancelled-assessment`, `nothing-to-publish`, `marks-only`, `responses-only`, `student-attempt-cancelled`, `review-ended`, `review-decided`, `request-review`, `decide-dialog`, `confirm-regrade`, `record-exception`, `record-exception-closed`, `post-announcement`, `audit-details`, `backup-running`, `backup-error-409`, `backup-error-500`, `bell-99plus`.

## Danh sách màn hình & ánh xạ tới route thật

| Feature | Màn / Hộp thoại | `?screen=` trong prototype | Route client thật | Vai trò |
|---|---|---|---|---|
| **009 · Result publishing** | Results (Class tab + Export cả lớp cho responsible lecturer) | `009-class-results` | `/classes/:classId/results` | Lecturer |
| **009 · Result publishing** | Assessment results + Publish / Release dialogs | `009-assessment-results` | `/classes/:classId/results/:assessmentId` | Lecturer |
| **009 · Result publishing** | Attempt result (Lecturer) | `009-attempt-result` | `/classes/:classId/attempts/:attemptId/result` | Lecturer |
| **009 · Result publishing** | My results (có Attempt, Counts, dòng Cancelled) | `009-my-results` | `/my-results` | Student |
| **009 · Result publishing** | My result (3 mức Marks / Responses / Answers + Corrected + Cancelled) | `009-my-result` | `/my-results/:attemptId` | Student |
| **010 · Review, regrade & exceptions** | Panel `Review` (5 trạng thái) + dialog `Request a review` | `009-my-result` | `/my-results/:attemptId` | Student |
| **010 · Review, regrade & exceptions** | Review requests (Class tab, `Open attempt` + dialog `Decide`) | `010-review-requests` | `/classes/:classId/review-requests` | Lecturer |
| **010 · Review, regrade & exceptions** | Regrade a question + dialog `Confirm regrade` | `010-regrade` | `/classes/:classId/results/:assessmentId/regrade` | Lecturer |
| **010 · Review, regrade & exceptions** | Exceptions (responsible và supporting đều xem; chỉ responsible thấy nút `Record exception`) + dialog `Record exception` (active & closed class) | `010-exceptions` | `/classes/:classId/assessments/:assessmentId/exceptions` | Lecturer |
| **010 · Review, regrade & exceptions** | Student `Assessments` row `"Make-up attempt until …"` | `010-makeup-row` | `/my-assessments` | Student |
| **011 · Notifications & progress** | Header `NotificationBell` (`0`, `1–99`, `99+`) + `Notifications` (có phân trang) | `011-notifications` | `/notifications` | All roles |
| **011 · Notifications & progress** | Announcements (Class tab) + dialog `Post announcement` | `011-announcements` | `/classes/:classId/announcements` | Lecturer & Student |
| **011 · Notifications & progress** | My progress (5 nhãn trạng thái G14) | `011-my-progress` | `/my-progress` | Student |
| **011 · Notifications & progress** | Participation (Class tab) + danh sách `Not submitted` | `011-participation` | `/classes/:classId/participation` | Lecturer |
| **012 · Audit log & backup** | Audit log (7 khu vực G18 + dialog Details có Identifier, Network address, JSON cũ/mới) | `012-audit-log` | `/admin/audit-log` | Admin |
| **012 · Audit log & backup** | Backups (`Backup running…`, lỗi 409/500, `Copy command` từng dòng, panel `Restore`) | `012-backups` | `/admin/backups` | Admin |

## Ảnh chụp kiểm thử (1280px & 375px)

Lưu tại [`screenshots-sprint3/`](screenshots-sprint3/):

- [009 Assessment results (1280px)](screenshots-sprint3/01-009-assessment-results.png)
- [009 My result (Marks only) + 010 Review panel (1280px)](screenshots-sprint3/02-009-my-result-review.png)
- [010 Review requests + Decide dialog (1280px)](screenshots-sprint3/03-010-decide-dialog.png)
- [010 Regrade a question + Confirm dialog (1280px)](screenshots-sprint3/04-010-regrade.png)
- [010 Exceptions + Record dialog (1280px)](screenshots-sprint3/05-010-exceptions-dialog.png)
- [011 Notifications + Bell badge + Pager (1280px)](screenshots-sprint3/06-011-notifications.png)
- [011 My progress — 5 state labels (1280px)](screenshots-sprint3/07-011-my-progress.png)
- [011 Participation + Not submitted (1280px)](screenshots-sprint3/08-011-participation.png)
- [012 Audit log + Details JSON dialog (1280px)](screenshots-sprint3/09-012-audit-details.png)
- [012 Backups + Copy command & Restore panel (1280px)](screenshots-sprint3/10-012-backups.png)
- [011 My progress — Mobile 375px](screenshots-sprint3/11-011-my-progress-mobile.png)

## Ghi chú tương phản & quyết định Sprint 3

- **Tương phản WCAG AA (≥ 4.5:1):** Các token `.badge-*` trong `frontend/src/index.css` đã đạt 5.2:1–6.8:1 từ Task 2.9. Toàn bộ màn hình Sprint 3 dùng `#4B5563` (7.6:1 trên trắng) cho tiêu đề bảng và chân trang `Showing …` — các feature Sprint 3 tạo pager cục bộ (G30) và **không** kế thừa chữ `text-gray-400` cũ của `features/assessments/ListPager.tsx`. Các điểm tương phản còn tồn đọng ở màn Sprint 1/2 cũ vẫn được ghi nhận rõ trong mục `Known gaps` của `DESIGN.md`.
- **Chi tiết specs v3 (05 Dec 2026):** Đã đối chiếu nguyên văn câu chữ, route client và trạng thái biên của G4 (assessment cancelled ẩn mọi nút publish/release/regrade/exceptions/cancel attempt), G11 (lớp đóng chỉ cho Cancellation nhưng vẫn cho regrade/exceptions), G14 (5 nhãn trên `My progress`), G15 (`/my-assessments`), G18 (7 khu vực Audit log), G25 (`Assessment replaced`), G26 (`"The class is closed. It is read-only."`), và D22 (không có nút Restore trên từng dòng Backup).
