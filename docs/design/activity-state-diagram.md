# Activity và State Diagram

Vẽ ngày 2026-11-12 cho phạm vi Sprint 1: hai activity diagram có swimlane và ba state machine diagram. Luật lấy từ SRS v1 (US-1.2, US-1.4, US-1.5, US-2.1 tới US-2.3); tên trạng thái lấy đúng theo ba kiểu enum `class_status`, `enrollment_status`, `publication_status` của `database/01_schema.sql`; điều kiện chuyển trạng thái lấy từ các trigger trong `database/02_business_rules.sql`. Nhóm chưa duyệt.

Bản để sửa bằng draw.io, mỗi sơ đồ một trang: [activity-va-state.drawio](drawio/activity-va-state.drawio). Mỗi sơ đồ có bản PNG cùng tên. Chữ trên hình viết bằng tiếng Anh. Use case tương ứng nằm ở [Use Case](use-case.md), luồng gọi giữa Browser, API và Database nằm ở [Sequence Diagram](sequence-diagram.md).

## Cách đọc

- Activity diagram: mỗi cột (swimlane) là một bên tham gia; hình chữ nhật bo tròn là một hành động, hình thoi là điểm rẽ nhánh hoặc gộp nhánh, điều kiện rẽ nhánh ghi trong ngoặc vuông cạnh mũi tên. Chấm đen là điểm bắt đầu, chấm đen có vòng tròn là điểm kết thúc
- Hành động màu xanh lá là nhánh từ chối hoặc nhánh phụ; màu tím là luồng chính
- State machine diagram: mỗi hình bo tròn là một trạng thái của một đối tượng; nhãn trên mũi tên là sự kiện gây chuyển trạng thái, điều kiện đi kèm ghi trong ngoặc vuông
- Ghi chú (hình tờ giấy gấp góc) ghi luật áp dụng cho trạng thái hoặc bước đó, kèm mã BR và mã F

## Năm sơ đồ

| Sơ đồ | Chức năng | Luật chính |
|---|---|---|
| Activity 1 Nhập danh sách lớp | F1.4 (US-1.4) | BR2: kiểm từng dòng; chưa có tài khoản thì tạo tài khoản role Student; dòng lỗi bị từ chối kèm lý do, dòng đã ghi danh thì bỏ qua; dòng hợp lệ vẫn được nhập khi dòng khác lỗi; cuối cùng hiện bảng tổng kết |
| Activity 2 Công bố và xem học liệu | F2.1, F2.3, F2.4 (US-2.1 tới US-2.3) | BR3, BR16: chỉ nhận PDF, Office, ảnh, zip tối đa 50 MB hoặc link; chỉ giảng viên phụ trách công bố; mọi lượt mở học liệu đều qua kiểm tra quyền, kể cả link trực tiếp |
| State 1 Lớp học | F1.2 (US-1.2) | BR16: draft, active, closed; kích hoạt cần đúng một giảng viên phụ trách; lớp đã đóng chỉ xem |
| State 2 Ghi danh | F1.4, F1.5 (US-1.5) | BR2: active, suspended, withdrawn, completed; mỗi lần đổi do Admin hoặc giảng viên phụ trách được ủy quyền thực hiện, có lý do và thêm một dòng lịch sử |
| State 3 Công bố học liệu | F2.2, F2.3 (US-2.2, US-2.3) | BR3: draft, published, hidden; khung thời gian mở (release time, end time) chỉ có nghĩa khi đang published |

## Activity 1 Nhập danh sách lớp

![Activity 1 Nhập danh sách lớp](images/activity-1-nhap-danh-sach-lop.svg)

Hai swimlane Admin và System. Giảng viên phụ trách cũng nhập được khi được ủy quyền quản lý danh sách lớp (F1.6). Mỗi dòng đi qua ba điểm rẽ nhánh: dòng có hợp lệ không, đã có tài khoản chưa, đã ghi danh chưa. Dòng không hợp lệ khi thiếu hoặc sai định dạng mã sinh viên hay email, email thuộc về mã sinh viên khác, hoặc người đó đang dạy lớp.

## Activity 2 Công bố và xem học liệu

![Activity 2 Công bố và xem học liệu](images/activity-2-cong-bo-va-xem-hoc-lieu.svg)

Bốn swimlane: Lecturer tải phiên bản lên, Responsible Lecturer chọn phiên bản, chương hoặc tuần, khung thời gian mở rồi công bố, Student mở học liệu. System có ba lần kiểm tra: loại và dung lượng file, điều kiện công bố (học liệu cùng học phần với lớp, lớp chưa đóng), và quyền truy cập của sinh viên (enrollment đang hoạt động, học liệu đang published và trong khung thời gian mở).

## State 1 Lớp học

![State 1 Lớp học](images/state-1-lop-hoc.svg)

Lớp mới tạo ở trạng thái Draft. Admin kích hoạt khi lớp có đúng một giảng viên phụ trách và đóng lớp khi hết học kỳ. Lớp đã đóng chỉ xem: sinh viên vẫn mở được học liệu đã công bố và kết quả của mình, không công bố thêm và không mở lượt làm bài mới.

## State 2 Ghi danh

![State 2 Ghi danh](images/state-2-ghi-danh.svg)

Ghi danh được tạo ở trạng thái Active khi nhập danh sách lớp hoặc ghi danh tay. Từ Active có thể chuyển sang Suspended, Withdrawn hoặc Completed; Suspended và Withdrawn quay lại Active được bằng thao tác tay (nhập lại danh sách lớp không tự kích hoạt lại, đây là giả định số 1 của SRS v1, chưa được nhóm chốt). Sinh viên Suspended hoặc Withdrawn mất quyền xem nội dung của lớp nhưng vẫn xem được kết quả đã công bố của mình. Không chuyển được về Active khi người đó đang dạy lớp.

## State 3 Công bố học liệu

![State 3 Công bố học liệu](images/state-3-cong-bo-hoc-lieu.svg)

Mỗi cặp lớp và học liệu có một publication. Nó bắt đầu ở Draft khi học liệu được xếp vào chương hoặc tuần, chuyển sang Published khi giảng viên phụ trách công bố, và có thể Hidden rồi hiện lại. Đổi phiên bản đang công bố giữ nguyên trạng thái Published và thêm một dòng lịch sử. Publication không bao giờ bị xóa.

## Chỗ cần nhóm xác nhận

- CSDL chỉ giới hạn tập trạng thái (enum) và các điều kiện ghi trên hình; nó không cấm chuyển ngược, ví dụ từ closed về active. Sơ đồ chỉ vẽ các chuyển trạng thái mà SRS v1 mô tả
- SRS v1 chưa nói khi nào ghi danh chuyển sang Completed; trên hình sự kiện này chỉ ghi là "complete"
- Ai tạo publication ở trạng thái Draft (giảng viên bất kỳ của lớp hay chỉ giảng viên phụ trách) chưa được chốt; sơ đồ use case 1 đang để use case "Organize content by chapter or week" cho Lecturer
