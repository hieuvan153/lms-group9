# ERD phiên bản 3

Task 3.5 — Nguyễn Lê Minh Hoàng, cập nhật ngày 2026-12-08 theo `main` tại `7512218`. SRS v3 được PO chấp nhận ngày 05/12/2026 và đã merge trong PR #44; ERD áp dụng các quyết định đó, giữ nguyên cấu trúc SQL. Xem [đối chiếu Sprint 3 và kết quả kiểm chứng](erd-v3-review.md), [từ điển dữ liệu](data-dictionary.md) và [cách xuất hình từ nguồn draw.io](diagram-exports.md).

Vẽ ngày 2026-11-03 từ tab Business Description (ER1–ER13), Doc "Pipeline và tech stack" và tab Notes (trưởng bộ môn duyệt đề). Ký hiệu Chen như slide *Entity Relationship Model* của môn Database, cùng cách vẽ với dự án Database Lab. Nhóm chưa duyệt. Bản để sửa bằng draw.io, mỗi sơ đồ một trang: [er-schema.drawio](drawio/er-schema.drawio). Mỗi sơ đồ có bản PNG cùng tên để chèn vào báo cáo. Mô hình quan hệ: [Lược đồ quan hệ](relational-schema.md).

Chữ trên hình (tên quan hệ, chú giải, ràng buộc) viết bằng tiếng Anh; phần giải thích trong note viết bằng tiếng Việt, tên quan hệ để trong ngoặc như `granted to`.

## Cách đọc

Từ 2026-11-11 hình vẽ đúng ký hiệu trong slide *Entity Relationship Model* của môn Database, không dùng (min,max), viền đôi hay ký hiệu thực thể liên kết như bản ngày 03/11.

- Chữ nhật là tập thực thể, thoi là quan hệ, elip là thuộc tính; gạch chân là khóa. Khóa riêng phần của thực thể yếu (`version_no`, `position`, `answer_text`) cũng gạch chân, là khóa trong phạm vi thực thể chủ
- Elip có elip con: thuộc tính phức hợp. Elip nét đứt: thuộc tính dẫn xuất
- `1`, `n`, `m` đặt cạnh thực thể: một dòng ở đầu `1` ứng với nhiều dòng ở đầu `n`; quan hệ n–m ghi `n` và `m`
- Ký hiệu này không thể hiện được tham gia bắt buộc hay tùy chọn. Quy ước: dòng ở đầu `n` luôn có dòng ở đầu `1`, trừ các trường hợp ghi trong hộp ghi chú của từng hình
- Quan hệ đệ quy `replaces` của Assessment ghi tên vai ở hai đầu
- Ô xanh: phần thêm theo tab Notes. Ô xám nét đứt: thực thể vẽ chi tiết ở ERD khác
- Không vẽ `created_at`, `updated_at` và quan hệ "ai thực hiện" tới User (các cột `*_by`)

## Tổng quan

35 tập thực thể và 58 quan hệ, không vẽ thuộc tính. Màu nền cho biết thực thể được vẽ chi tiết ở ERD nào. Sau SCR-1, mô hình không phẳng có ba cặp đường phải cắt nhau. Bảng session là hạ tầng kỹ thuật nên không thuộc ERD nghiệp vụ.

![ER Schema 0 Tổng quan](images/er-schema-0-tong-quan.svg)

## Chia 6 sơ đồ

35 thực thể không vừa một trang nên chia theo nghiệp vụ. Thực thể thuộc sơ đồ khác vẽ thành ô xám, ghi "see ERD n". Hộp ghi chú trong mỗi hình liệt kê các ràng buộc ERD không vẽ được.

| Sơ đồ | Nghiệp vụ | Thực thể vẽ chi tiết |
|---|---|---|
| 1 Người dùng và lớp học | BP1, BP7 | User, Role, Student, Lecturer, Department, Course, Class, AcademicTerm, Enrollment, EnrollmentStatusHistory, TeachingAssignment |
| 2 Học liệu và ngân hàng câu hỏi | BP2, BP3 | Material, MaterialVersion, MaterialPublication, PublicationVersion, QuestionBank, QuestionBankGrant, Question, QuestionVersion, QuestionOption, AcceptedAnswer |
| 3 Đề kiểm tra | BP3 | Assessment, AssessmentApproval, AssessmentItem |
| 4 Làm bài | BP4 | AssessmentException, Attempt, Response |
| 5 Kết quả và phúc khảo | BP5 | Result, ResultItemMark, RegradeDecision, ReviewRequest |
| 6 Thông báo và kiểm toán | BP6, BP7 | Announcement, Notification, NotificationEvent, AuditLog |

## ERD 1: người dùng và lớp học

![ER Schema 1 Người dùng và lớp học](images/er-schema-1-nguoi-dung-va-lop-hoc.svg)

- **User** (đổi ngày 2026-11-12, BR22): sinh viên và giảng viên đăng nhập bằng tài khoản Microsoft của trường, khớp theo `email`, nên `password_hash` để trống. Chỉ Admin và tài khoản thử có mật khẩu cục bộ; `must_change_password` (thuộc tính mới) bật khi mật khẩu còn là mật khẩu tạm và chỉ bật được khi có mật khẩu
- **Student, Lecturer** là chuyên biệt hóa của User qua quan hệ `is a`, phía User (0,1): một người giữ được nhiều vai trò (ER1)
- **Role – User** là N:M `granted to`, có `granted_at`, `revoked_at` nên giữ được lịch sử cấp và thu hồi
- **Enrollment, TeachingAssignment** là thực thể riêng (ER13) vì ghi danh và phân công có trạng thái, ngày hiệu lực (ER3). Đổi trạng thái ghi danh thì thêm một dòng EnrollmentStatusHistory
- **Department** (ô xanh): Lecturer thuộc một bộ môn (`belongs to`), Course do bộ môn quản lý (`manages`); quan hệ trưởng bộ môn (`heads`) là 1–1 và tùy chọn ở cả hai phía

## ERD 2: học liệu và ngân hàng câu hỏi

![ER Schema 2 Học liệu và ngân hàng câu hỏi](images/er-schema-2-hoc-lieu-va-ngan-hang-cau-hoi.svg)

- **MaterialVersion, QuestionVersion** là thực thể yếu, khóa riêng phần `version_no`: sửa nội dung thì tạo phiên bản mới (ER4, ER5). Phiên bản câu hỏi do một giảng viên khác người soạn duyệt (BR17, chốt ngày 2026-11-12)
- **MaterialPublication** nối phiên bản với lớp. Danh tính là cặp (lớp, học liệu); phiên bản đang công bố đổi được một cách tường minh
- **PublicationVersion** (thêm ngày 2026-11-11, sửa ngày 2026-11-26): thực thể thường, khóa `id`, như EnrollmentStatusHistory ở ERD 1. Không là thực thể yếu khóa riêng phần `changed_at` được vì nhiều dòng của một publication có thể trùng `changed_at`: trigger gán giờ bắt đầu câu lệnh, nên các dòng thêm trong cùng một câu lệnh cùng giờ. Mỗi lần đổi phiên bản công bố thêm một dòng qua `has history` (mỗi dòng thuộc đúng một MaterialPublication), dòng đó `records` một MaterialVersion; dòng mới nhất (xét `changed_at` rồi `id`) luôn là phiên bản đang công bố (ER4)
- Một học liệu hay câu hỏi có thể chưa có phiên bản nào, điều này ghi trong hộp ghi chú vì ký hiệu 1–n không thể hiện được
- **QuestionBankGrant**: quyền vào ngân hàng cấp riêng cho từng giảng viên, không suy ra từ phân công lớp (ER5)
- **QuestionOption, AcceptedAnswer**: phương án và đáp án điền khuyết là thuộc tính đa trị nên tách thành thực thể yếu. Từ 2026-11-24 (SCR-1) có dạng câu nhiều đáp án: câu một đáp án có đúng 1 phương án đúng, câu nhiều đáp án có từ 1 phương án đúng trở lên (ghi ở hộp ghi chú, mục 3)
- Thuộc tính phức hợp: `file`, `position`, `access` (học liệu); `content`, `matching` (câu hỏi)

## ERD 3: đề kiểm tra

![ER Schema 3 Đề kiểm tra](images/er-schema-3-de-kiem-tra.svg)

- **Assessment** có 5 thuộc tính phức hợp: `classification`, `schedule`, `exam_window`, `attempt_policy`, `release`
- **`replaces`** là quan hệ đệ quy (0,1)–(0,1): đổi bộ câu sau khi công bố phải tạo đề mới trỏ về đề cũ (ER7)
- **AssessmentApproval** (ô xanh): mỗi lần trình duyệt (`submitted for`) là một dòng, nên giữ được lịch sử từ chối và duyệt lại. Từ 2026-11-12 (BR21) chỉ đề giữa kỳ và cuối kỳ mới trình duyệt; quiz tuần, đề luyện tập và `other` công bố thẳng `draft → published`
- Lớp đã đóng chỉ đọc (chốt ngày 2026-11-12): không công bố thêm đề, cũng không công bố thêm học liệu ở ERD 2
- **`max_total`** là thuộc tính dẫn xuất (tổng `max_mark` các câu), tính bằng view

## ERD 4: làm bài

![ER Schema 4 Làm bài](images/er-schema-4-lam-bai.svg)

- **Attempt** nối Enrollment với Assessment (`takes`, `has attempt`). **Response** nối Attempt với AssessmentItem (`records`, `answers`) và chọn tối đa một QuestionOption (`selects`)
- Từ 2026-11-24 (SCR-1): quan hệ nhiều-nhiều `ticks` giữa Response và QuestionOption cho câu nhiều đáp án, thành bảng `response_options`. Câu một đáp án và đúng/sai vẫn dùng `selects`; một câu trả lời chỉ dùng một trong hai quan hệ, tùy dạng câu
- **AssessmentException** gắn với đề (`has exception`) và ghi danh (`granted to`), áp vào tối đa một lượt (`applies to`). Quan hệ `applies to` thành bảng riêng để không có cột FK rỗng gây phụ thuộc bắc cầu
- `effective` (`effective_from`, `effective_until`) là khung hiệu lực của ngoại lệ. Từ 2026-11-12 (BR18) chỉ ngoại lệ thêm lượt (`extra_attempt`) dùng khung này làm khung thi bù; gia hạn (`time_extension`) chỉ cộng phút cho lượt bắt đầu trong giờ mở đề
- Lượt bị hủy vẫn tính là một lượt đã dùng; lượt đang làm vẫn lưu và nộp được khi ghi danh thôi active (chốt ngày 2026-11-12, mô hình không đổi)

## ERD 5: kết quả và phúc khảo

![ER Schema 5 Kết quả và phúc khảo](images/er-schema-5-ket-qua-va-phuc-khao.svg)

- **Result** là thực thể yếu của Attempt, khóa riêng phần `version_no`: sửa điểm tạo phiên bản mới, không ghi đè (ER9)
- **ResultItemMark**: điểm từng câu, kèm phiên bản câu hỏi đã dùng để chấm (`graded with`)
- **RegradeDecision** chấm lại một câu (`regrades`), nối đáp án gốc với đáp án sửa (`from version`, `to version`), tức hai vai tới QuestionVersion (ER7)
- **ReviewRequest** yêu cầu xem xét một lượt (`requests review`), có thể nêu một câu cụ thể (`cites`). Phiên bản kết quả mới ghi rõ nó do yêu cầu nào dẫn tới (`leads to`) hoặc quyết định chấm lại nào tạo ra (`produces`) (ER10)

## ERD 6: thông báo và kiểm toán

![ER Schema 6 Thông báo và kiểm toán](images/er-schema-6-thong-bao-va-kiem-toan.svg)

- **Notification** sinh ra từ Announcement hoặc NotificationEvent (`triggers`), (0,1) ở mỗi phía; luật "đúng một nguồn" nằm ở CHECK
- Mỗi người nhận một thông báo riêng (`receives`) nên trạng thái đã đọc lưu theo từng người (ER12)
- **AuditLog** chỉ ghi thêm; quan hệ `performs` là (0,1) vì có log do hệ thống ghi

## Đã kiểm tra

Ngày 2026-12-05 (task 3.5): đối chiếu đủ sáu ERD, cập nhật chú thích Sprint 3, sinh PNG và đồng bộ SVG/draw.io. Schema giữ nguyên: 35 thực thể, 58 quan hệ, ánh xạ 38 bảng nghiệp vụ; có thêm một bảng session kỹ thuật ngoài ERD. Chi tiết kiểm chứng và các quyết định đã áp dụng nằm trong [đối chiếu phiên bản 3](erd-v3-review.md). Các mốc dưới đây là lịch sử, không phải trạng thái hiện tại.

- Các hình ban đầu được tạo bằng tooling SQL-to-diagram ngoài repo. `database/diagrams/gen_diagrams.py` không được phân phối trong checkout này; không dùng đường dẫn đó như một lệnh có thể chạy. Nguồn draw.io đã commit là bản chỉnh sửa được; xem [hướng dẫn xuất SVG/PNG](diagram-exports.md) khi cập nhật sơ đồ.
- Script đối chiếu từng ERD với catalog của database thật (PostgreSQL 18.6 tạm): mọi cột trừ FK, `*_by`, `created_at`, `updated_at` đều có thuộc tính trên ERD; ngược lại, mọi thuộc tính đều có cột, trừ `max_total` (dẫn xuất). Cột `id` thay thế của thực thể yếu và của `user_roles` cố ý không vẽ
- Script kiểm bố cục: không có hình đè nhau, đường nối cắt nhau hay cắt qua hình, nhãn bản số đè nhau ở cả 6 sơ đồ
- File `.drawio` hiển thị đúng cả 6 trang trong viewer của draw.io; chưa thử sửa trực tiếp trong app draw.io
- Ngày 2026-11-05 đổi toàn bộ chữ trên hình sang tiếng Anh, kể cả tên trang trong `.drawio`; quét lại SVG và `.drawio` không còn chữ tiếng Việt
- Ngày 2026-11-11 vẽ lại cả 6 ERD theo ký hiệu của slide và thêm ERD tổng quan; script báo 0 lỗi cho từng hình. Đã xem lại ERD 1 và lược đồ tổng quan; các hình khác đã được xem
- Ngày 2026-11-11 sinh lại hình sau khi sửa schema theo Review CSDL và repo 2026-11-11: chỉ ERD 2 đổi (thêm PublicationVersion, Class dời xuống dưới MaterialPublication); script báo 0 lỗi cho cả 12 sơ đồ. File `.drawio` mới chưa mở lại trong draw.io
- Ngày 2026-11-12 sinh lại hình sau khi sửa schema theo sáu quyết định nghiệp vụ của nhóm (đăng nhập Microsoft, duyệt câu hỏi, phạm vi duyệt đề, thi bù, lớp đã đóng chỉ đọc; chi tiết ở [Lược đồ quan hệ](relational-schema.md)). ERD 1 thêm thuộc tính `must_change_password` cho User và ràng buộc 6 trong hộp ghi chú; ERD 2, 3, 4 chỉ đổi chữ trong hộp ghi chú (ERD 3 cao thêm 22 px, hộp ghi chú ERD 4 dời lên 22 px). ERD 0, 5, 6 không đổi. Script báo 0 lỗi cho cả 14 hình; đã mở PNG của ERD 1, 2, 3, 4 để xem: chữ đọc được, không có hình đè nhau. File `.drawio` mới chưa mở lại trong draw.io

- Ngày 2026-11-24 sinh lại hình sau thay đổi schema SCR-1 (dạng câu nhiều đáp án): ERD 4 thêm quan hệ `ticks` và mục ghi chú 7; ERD 2 sửa mục ghi chú 3; ERD tổng quan thêm `ticks` (mô hình giờ có ba cặp đường phải cắt nhau). ERD 1, 3, 5, 6 giống hệt bản cũ; script báo 0 lỗi cho cả 14 hình
- Ngày 2026-11-26 sinh lại hình theo góp ý review PR #27: PublicationVersion thành thực thể thường, khóa `id`. ERD 2 thêm thuộc tính `id` (gạch chân), `changed_at` thôi gạch chân, mục ghi chú 5 ghi rõ dòng mới nhất xét `changed_at` rồi `id`. Dòng chú giải về gạch chân đổi ở cả 6 ERD (bỏ "history entities", nêu `version_no`, `position`, `answer_text`), nên ERD 1, 3, 4, 5, 6 chỉ đổi đúng dòng chữ đó. ERD 0 và cả 7 lược đồ quan hệ giống hệt bản cũ (bảng không đổi); script báo 0 lỗi cho cả 14 hình. Đã mở PNG ERD 2 và ERD 0: chữ đọc được, không có hình đè nhau. File `.drawio` mới chưa mở lại trong draw.io
