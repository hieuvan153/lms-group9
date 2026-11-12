# Sequence Diagram

Vẽ ngày 2026-11-11 cho sáu luồng chính. Thành phần tham gia: người dùng, Browser (React), API (NestJS), Database (PostgreSQL), thêm File storage, Scheduler hoặc Microsoft (identity platform) ở luồng cần. Đường dẫn HTTP chỉ để minh họa, chưa phải thiết kế API. Nhóm chưa duyệt.

Bản để sửa bằng draw.io, mỗi sơ đồ một trang: [sequence.drawio](drawio/sequence.drawio). Mỗi sơ đồ có bản PNG cùng tên. Chữ trên hình viết bằng tiếng Anh. Sơ đồ cũ ngày 01/11 của luồng làm bài vẫn nằm ở [Luồng hoạt động](flows.md).

Sơ đồ 1, 4 và 5 được vẽ lại ngày 2026-11-12 theo Quyết định; sơ đồ 2, 3 và 6 giữ nguyên.

## Thay đổi ngày 2026-11-12

- **1 Đăng nhập (BR22):** vẽ lại thành luồng đăng nhập Microsoft (OpenID Connect, authorization-code flow) của sinh viên và giảng viên: chọn "Sign in with Microsoft", Browser gọi API, API chuyển hướng sang Microsoft, người dùng xác thực ở trang của Microsoft, Microsoft chuyển hướng về kèm authorization code, API đổi code lấy ID token rồi tìm email (đã chuyển thành chữ thường) trong Database. Có tài khoản đang hoạt động thì tạo session, đặt cookie và mở trang lớp của tôi; không có tài khoản hoặc tài khoản bị khóa thì trả một thông báo trung tính, không tạo session. Hai ghi chú cuối hình: Admin và tài khoản test đăng nhập bằng email với mật khẩu riêng; mật khẩu tạm phải đổi trước khi mở trang khác
- **4 Soạn và công bố đề (BR21):** bước kiểm tra duyệt của trưởng nhóm chuyên môn nằm trong khung `opt [midterm or final exam]`, nét liền; quiz tuần và quiz luyện tập bỏ qua khung này
- **5 Làm bài và nộp bài (BR23):** enrollment đang hoạt động chỉ kiểm tra khi mở lượt mới, nên lượt đang làm vẫn tiếp tục được tới hết giờ sau khi enrollment đổi, còn lượt mới thì không mở được

## Sáu luồng

| Sơ đồ | Chức năng | Luật chính |
|---|---|---|
| 1 Đăng nhập | F7.1, F1.7 | BR22: sinh viên và giảng viên đăng nhập bằng Microsoft, chỉ nhận email đã có tài khoản LMS đang hoạt động; session lưu ở server; không có tài khoản và tài khoản bị khóa trả cùng một thông báo |
| 2 Nhập danh sách lớp | F1.4 | BR1, BR2: người đang dạy lớp đó thì không ghi danh; mỗi lần ghi danh có dòng lịch sử |
| 3 Công bố và tải học liệu | F2.3, F2.4 | BR3: mọi lượt tải qua kiểm tra quyền, kể cả link trực tiếp |
| 4 Soạn và công bố đề | F3.4, F3.6 | BR4, BR17, BR21: kiểm đủ cấu hình trước khi công bố; đề giữa kỳ và cuối kỳ phải được trưởng nhóm chuyên môn duyệt; công bố thì bộ câu cố định |
| 5 Làm bài và nộp bài | F4.2–F4.4, F5.1 | BR5–BR8, BR23: deadline do server giữ, lưu có xác nhận, chốt bài một lần, job tự nộp; đổi enrollment không cắt lượt đang làm |
| 6 Công bố điểm và phúc khảo | F5.3, F5.6–F5.8 | BR10, BR11, BR13: sửa điểm tạo phiên bản kết quả mới |

## 1 Đăng nhập

![Sequence 1 Đăng nhập](images/sequence-1-dang-nhap.svg)

## 2 Nhập danh sách lớp

![Sequence 2 Nhập danh sách lớp](images/sequence-2-nhap-danh-sach-lop.svg)

## 3 Công bố và tải học liệu

![Sequence 3 Công bố và tải học liệu](images/sequence-3-cong-bo-va-tai-hoc-lieu.svg)

## 4 Soạn và công bố đề

![Sequence 4 Soạn và công bố đề](images/sequence-4-soan-va-cong-bo-de.svg)

## 5 Làm bài và nộp bài

![Sequence 5 Làm bài và nộp bài](images/sequence-5-lam-bai-va-nop-bai.svg)

## 6 Công bố điểm và phúc khảo

![Sequence 6 Công bố điểm và phúc khảo](images/sequence-6-cong-bo-diem-va-phuc-khao.svg)
