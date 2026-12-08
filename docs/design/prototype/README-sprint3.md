# Prototype các màn Sprint 3 (Task 3.4 — Features 009, 010, 011, 012)

Bản mẫu bấm được toàn bộ các màn MVP còn lại của Sprint 3 (`plan task 3.4`: `009 T065`, `010 T066`, `011 T066`, `012 T042`), đồng bộ 100% với bảng màu, shell và token đã chốt trong [`DESIGN.md`](../../../DESIGN.md) ở gốc repository. Mọi số liệu trong bản mẫu là dữ liệu giả lập (mock).

File bản mẫu: [`sprint3-prototype.html`](sprint3-prototype.html).

## Cách mở

- Mở trực tiếp `docs/design/prototype/sprint3-prototype.html` trên Chrome, Edge hoặc Firefox (tải Inter + Tailwind CDN).
- Hoặc chạy từ gốc repo: `python3 -m http.server 8766` rồi mở `http://127.0.0.1:8766/docs/design/prototype/sprint3-prototype.html`.
- Bấm nút **Prototype** ở góc dưới bên phải để chuyển nhanh giữa 15 màn hình của 4 feature và bật/tắt toàn bộ trạng thái biên (bell `0 / 3 / 99+`, lớp đóng, bài huỷ, 3 mức công bố kết quả, 5 trạng thái panel Review, lỗi backup 409/500…).
- Hỗ trợ mở thẳng màn/trạng thái qua query string: `?screen=<id>&demo=<state>` (ví dụ `?screen=011-my-progress`, `?screen=012-audit-log&demo=audit-details`, `?screen=009-assessment-results&demo=publish-dialog`).

## Danh sách màn hình & ánh xạ tới app thật

| Feature | Màn / Hộp thoại | `?screen=` trong prototype | Route thật | Vai trò |
|---|---|---|---|---|
| **009 · Result publishing** | Results (Class tab) | `009-class-results` | `/classes/:classId/results` | Lecturer |
| **009 · Result publishing** | Assessment results + Publish / Release dialogs | `009-assessment-results` | `/assessments/:assessmentId/results` | Lecturer |
| **009 · Result publishing** | Attempt result (Lecturer) | `009-attempt-result` | `/attempts/:attemptId/result` | Lecturer |
| **009 · Result publishing** | My results | `009-my-results` | `/my-results` | Student |
| **009 · Result publishing** | My result (3 mức công bố + Corrected + Cancelled) | `009-my-result` | `/my-results/:attemptId` | Student |
| **010 · Review, regrade & exceptions** | Panel `Review` (5 trạng thái) + dialog `Request a review` | `009-my-result` | `/my-results/:attemptId` | Student |
| **010 · Review, regrade & exceptions** | Review requests (Class tab) + dialog `Decide` | `010-review-requests` | `/classes/:classId/review-requests` | Lecturer |
| **010 · Review, regrade & exceptions** | Regrade a question | `010-regrade` | `/assessments/:assessmentId/regrade` | Lecturer |
| **010 · Review, regrade & exceptions** | Exceptions + dialog `Record exception` (active & closed class) | `010-exceptions` | `/assessments/:assessmentId/exceptions` | Lecturer |
| **010 · Review, regrade & exceptions** | Student `Assessments` row `"Make-up attempt until …"` | `010-makeup-row` | `/my-assessments` | Student |
| **011 · Notifications & progress** | Header `NotificationBell` (`0`, `1–99`, `99+`) + `Notifications` | `011-notifications` | `/notifications` | All roles |
| **011 · Notifications & progress** | Announcements (Class tab) + dialog `Post announcement` | `011-announcements` | `/classes/:classId/announcements` | Lecturer & Student |
| **011 · Notifications & progress** | My progress (5 nhãn trạng thái G14) | `011-my-progress` | `/my-progress` | Student |
| **011 · Notifications & progress** | Participation (Class tab) + danh sách `Not submitted` | `011-participation` | `/classes/:classId/participation` | Lecturer |
| **012 · Audit log & backup** | Audit log (7 khu vực G18 + dialog JSON cũ/mới) | `012-audit-log` | `/admin/audit-log` | Admin |
| **012 · Audit log & backup** | Backups (`Backup running…`, lỗi 409/500, panel `Restore`) | `012-backups` | `/admin/backups` | Admin |

## Ảnh chụp kiểm thử (1280px & 375px)

Lưu tại [`screenshots-sprint3/`](screenshots-sprint3/):

- [009 Assessment results (1280px)](screenshots-sprint3/01-009-assessment-results.png)
- [009 My result + 010 Review panel (1280px)](screenshots-sprint3/02-009-my-result-review.png)
- [010 Review requests + Decide dialog (1280px)](screenshots-sprint3/03-010-decide-dialog.png)
- [010 Regrade a question (1280px)](screenshots-sprint3/04-010-regrade.png)
- [010 Exceptions + Record dialog (1280px)](screenshots-sprint3/05-010-exceptions-dialog.png)
- [011 Notifications + Bell badge (1280px)](screenshots-sprint3/06-011-notifications.png)
- [011 My progress — 5 state labels (1280px)](screenshots-sprint3/07-011-my-progress.png)
- [011 Participation + Not submitted (1280px)](screenshots-sprint3/08-011-participation.png)
- [012 Audit log + Details JSON dialog (1280px)](screenshots-sprint3/09-012-audit-details.png)
- [012 Backups + Restore panel (1280px)](screenshots-sprint3/10-012-backups.png)
- [011 My progress — Mobile 375px](screenshots-sprint3/11-011-my-progress-mobile.png)

## Đóng góp ý kiến từ Sprint 2 (Acceptance criterion của Task 3.4)

- **Tương phản WCAG AA (≥ 4.5:1):** Tất cả bảng, tiêu đề cột, footer `Showing …` và badge trong bộ màn hình Sprint 3 sử dụng `#4B5563` / `#1F2937` và các token đạt chuẩn trong `DESIGN.md` (không dùng `gray-400` trên nền trắng).
- **Đồng bộ quyền & luồng:** Giữ nhất quán `AppLayout.tsx`, `shared/ui/Dialog`, `FormField`, `ErrorBanner`, `DialogActions` ("Cancel" bên trái, nút hành động chính bên phải), và bộ điều khiển native với `accent-color: #79152E`.
- **Chi tiết specs v3 (05 Dec 2026):** Đã đưa đủ quyết định G4 (assessment cancelled chặn review mới), G14 (5 nhãn trạng thái trên `My progress`), G15 (thông báo bài kiểm tra điều hướng tới `/my-assessments`), G18 (7 khu vực lọc ở `Audit log`), G25 (câu thông báo `Assessment replaced`), và nhóm lỗi/trạng thái biên của 009–012 vào cả prototype lẫn `DESIGN.md`.
