# Use Case

Vẽ ngày 2026-11-11 từ mục 6 Business Rules và mục 7 System Functions của Doc Business Description. Nhóm chưa duyệt. Đây là bước đầu của thứ tự thiết kế use case, class diagram, sequence diagram rồi ERD (Quyết định).

Bản để sửa bằng draw.io, mỗi sơ đồ một trang: [use-case.drawio](drawio/use-case.drawio). Mỗi sơ đồ có bản PNG cùng tên. Chữ trên hình viết bằng tiếng Anh.

## Cách đọc

- Actor: Student, Lecturer, Admin. Responsible Lecturer là Lecturer có thêm quyền trong một lớp (mũi tên tổng quát hóa tới Lecturer), không phải role thứ tư
- User (chữ nghiêng) là actor trừu tượng mà Student, Lecturer và Admin kế thừa; nó giữ các use case chung như đăng nhập và nhận thông báo để các đường nối không cắt nhau
- Scheduler là actor phụ: job tự nộp bài khi hết giờ
- Mã F trong ngoặc trỏ tới chức năng ở mục 7 của Doc
- Nét đứt có nhãn «unconfirmed»: phần theo BR21 (trưởng bộ môn duyệt đề), nhóm chưa chốt
- Nét đứt có nhãn «proposed»: đổi mật khẩu (F7.2), đề xuất thêm vì Business Description chưa nói tới
- Elip xanh lá: use case được «include» hoặc «extend», không có actor gọi trực tiếp

## Chia 3 sơ đồ

| Sơ đồ | Nghiệp vụ | Nội dung |
|---|---|---|
| 1 Quản trị, lớp học và học liệu | BP7, BP1, BP2 | Đăng nhập, tài khoản và vai trò, học phần, lớp, phân công, roster, học liệu |
| 2 Soạn đề và làm bài | BP3, BP4 | Ngân hàng câu hỏi, soạn và công bố đề, khung thi, làm bài, tự nộp, ngoại lệ |
| 3 Kết quả và thông báo | BP5, BP6 | Rà kết quả, công bố điểm, mở đáp án, xuất điểm, phúc khảo, chấm lại, tiến độ, thông báo |

## 1 Quản trị, lớp học và học liệu

![Use Case 1 Quản trị, lớp học và học liệu](images/use-case-1-quan-tri-lop-hoc-va-hoc-lieu.svg)

## 2 Soạn đề và làm bài

![Use Case 2 Soạn đề và làm bài](images/use-case-2-soan-de-va-lam-bai.svg)

## 3 Kết quả và thông báo

![Use Case 3 Kết quả và thông báo](images/use-case-3-ket-qua-va-thong-bao.svg)
