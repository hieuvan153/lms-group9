# Use Case

Vẽ ngày 2026-11-11 từ mục 6 Business Rules và mục 7 System Functions của Doc Business Description. Nhóm chưa duyệt. Đây là bước đầu của thứ tự thiết kế use case, class diagram, sequence diagram rồi ERD (Quyết định).

Bản để sửa bằng draw.io, mỗi sơ đồ một trang: [use-case.drawio](drawio/use-case.drawio). Mỗi sơ đồ có bản PNG cùng tên. Chữ trên hình viết bằng tiếng Anh.

Sơ đồ 1 và 2 được vẽ lại ngày 2026-11-12 theo Quyết định; sơ đồ 3 giữ nguyên.

## Cách đọc

- Actor: Student, Lecturer, Admin. Responsible Lecturer là Lecturer có thêm quyền trong một lớp (mũi tên tổng quát hóa tới Lecturer), không phải role thứ tư
- User (chữ nghiêng) là actor trừu tượng mà Student, Lecturer và Admin kế thừa; nó giữ các use case chung như đăng nhập và nhận thông báo để các đường nối không cắt nhau
- Microsoft identity platform là actor phụ của use case đăng nhập: sinh viên và giảng viên xác thực ở đó bằng tài khoản Microsoft của trường (OpenID Connect)
- Scheduler là actor phụ: job tự nộp bài khi hết giờ
- Mã F trong ngoặc trỏ tới chức năng ở mục 7 của Doc
- Không còn nét đứt «unconfirmed» hay «proposed»: duyệt đề (BR21, F3.8) và mật khẩu (F7.2) đã được chốt ngày 2026-11-12
- Elip xanh lá: use case được «include» hoặc «extend», không có actor gọi trực tiếp

## Thay đổi ngày 2026-11-12

- **Đăng nhập (BR22, F7.1):** "Log in / Log out" đổi thành "Sign in / Sign out". Sinh viên và giảng viên đăng nhập bằng tài khoản Microsoft của trường; Admin và tài khoản test dùng email với mật khẩu riêng. Chỉ nhận email đã có tài khoản LMS đang hoạt động, không có tự đăng ký
- **Mật khẩu (F7.2):** "Change own password" đổi thành "Change own local password", chuyển từ User sang Admin (và tài khoản test). Mật khẩu tạm phải đổi ở lần đăng nhập đầu; Admin đặt lại được
- **Duyệt đề (BR21, F3.8):** "Approve assessed exam" đổi thành "Approve midterm or final exam", nét liền. Chỉ đề giữa kỳ và cuối kỳ cần trưởng nhóm chuyên môn duyệt trước khi công bố; quiz tuần và quiz luyện tập công bố không cần duyệt. Mũi tên «extend» tới "Publish assessment" có điều kiện `[midterm or final exam]`
- **Duyệt câu hỏi (BR17):** ghi chú ở "Review question version": phiên bản câu hỏi do một giảng viên không phải tác giả duyệt

## Chia 3 sơ đồ

| Sơ đồ | Nghiệp vụ | Nội dung |
|---|---|---|
| 1 Quản trị, lớp học và học liệu | BP7, BP1, BP2 | Đăng nhập (Microsoft hoặc mật khẩu riêng), đổi mật khẩu riêng, tài khoản và vai trò, học phần, lớp, phân công, roster, học liệu |
| 2 Soạn đề và làm bài | BP3, BP4 | Ngân hàng câu hỏi, soạn và công bố đề, duyệt đề giữa kỳ và cuối kỳ, khung thi, làm bài, tự nộp, ngoại lệ |
| 3 Kết quả và thông báo | BP5, BP6 | Rà kết quả, công bố điểm, mở đáp án, xuất điểm, phúc khảo, chấm lại, tiến độ, thông báo |

## 1 Quản trị, lớp học và học liệu

![Use Case 1 Quản trị, lớp học và học liệu](images/use-case-1-quan-tri-lop-hoc-va-hoc-lieu.svg)

## 2 Soạn đề và làm bài

![Use Case 2 Soạn đề và làm bài](images/use-case-2-soan-de-va-lam-bai.svg)

## 3 Kết quả và thông báo

![Use Case 3 Kết quả và thông báo](images/use-case-3-ket-qua-va-thong-bao.svg)
