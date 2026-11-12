# Class Diagram

Vẽ ngày 2026-11-11. Đây là domain model ở mức phân tích, không phải lược đồ vật lý: mỗi lớp có vài thuộc tính chính và các thao tác nghiệp vụ. Nhóm chưa duyệt. ERD ở [ERD](erd.md) được đối chiếu lại với mô hình này trước khi chốt.

Bản để sửa bằng draw.io, mỗi sơ đồ một trang: [class-diagram.drawio](drawio/class-diagram.drawio). Mỗi sơ đồ có bản PNG cùng tên. Chữ trên hình viết bằng tiếng Anh.

Sơ đồ 1 và 2 được vẽ lại ngày 2026-11-12 theo Quyết định; sơ đồ 3 giữ nguyên.

## Cách đọc

- Hộp ba ngăn: tên lớp, thuộc tính `name: Type`, thao tác. `[0..1]` sau thuộc tính nghĩa là có thể để trống
- Hình thoi đặc: composition, phần không tồn tại nếu thiếu toàn thể (phiên bản, phương án, câu trong đề, câu trả lời, điểm từng câu)
- Hộp xám chỉ có tên: lớp vẽ chi tiết ở sơ đồ khác
- Không còn nét đứt «unconfirmed»: Department và AssessmentApproval (BR21) đã được chốt ngày 2026-11-12 nên vẽ nét liền
- Ghi chú màu xanh nêu ràng buộc không vẽ được bằng quan hệ, kèm số BR

## Thay đổi ngày 2026-11-12

- **User (BR22):** `passwordHash: String [0..1]` để trống với sinh viên và giảng viên vì họ đăng nhập bằng Microsoft; thêm `mustChangePassword: Boolean` cho mật khẩu tạm. Cột tương ứng trong CSDL là `password_hash` (cho phép NULL) và `must_change_password`. Thao tác đổi tên thành `signIn()` và `changeLocalPassword()`
- **Department (BR21):** quan hệ `leader` là trưởng nhóm chuyên môn, người duyệt đề giữa kỳ và cuối kỳ
- **AssessmentApproval (BR21):** chỉ cần cho đề giữa kỳ và cuối kỳ
- **QuestionVersion (BR17):** ràng buộc `{reviewer ≠ author}`, phiên bản câu hỏi do một giảng viên không phải tác giả duyệt

## Chia 3 sơ đồ

| Sơ đồ | Lớp vẽ chi tiết |
|---|---|
| 1 Người dùng và lớp học | User, RoleAssignment, StudentProfile, LecturerProfile, Department, AcademicTerm, Course, Class, Enrollment, EnrollmentStatusChange, TeachingAssignment |
| 2 Học liệu và đề kiểm tra | Material, MaterialVersion, MaterialPublication, MaterialPublicationVersion, QuestionBank, BankGrant, Question, QuestionVersion, QuestionOption, AcceptedAnswer, Assessment, AssessmentItem, AssessmentApproval |
| 3 Làm bài và kết quả | Attempt, Response, AssessmentException, Result, ResultItemMark, RegradeDecision, ReviewRequest, Announcement, NotificationEvent, Notification, AuditLog |

`MaterialPublicationVersion` là lớp mới so với thiết kế ngày 03/11: lịch sử các phiên bản mà một lần công bố học liệu đã trỏ tới (ER4).

## 1 Người dùng và lớp học

![Class Diagram 1 Người dùng và lớp học](images/class-diagram-1-nguoi-dung-va-lop-hoc.svg)

## 2 Học liệu và đề kiểm tra

![Class Diagram 2 Học liệu và đề kiểm tra](images/class-diagram-2-hoc-lieu-va-de-kiem-tra.svg)

## 3 Làm bài và kết quả

![Class Diagram 3 Làm bài và kết quả](images/class-diagram-3-lam-bai-va-ket-qua.svg)
