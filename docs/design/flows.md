# Luồng hoạt động

Vẽ ngày 2026-11-01 từ tab Business Description của [Software Engineering project topics and team workflow](https://docs.google.com/document/d/1B7PRwIuvMDcXS7KUjx2_4qzS8JSPVmEHFA9gDSk4F_I/edit?usp=sharing). Tài liệu ghi tab này thay thế bản draft. Phần lấy từ tab draft hoặc do đề xuất được ghi rõ bên dưới.

## Luồng tổng thể

![Luồng tổng thể](images/luong-tong-the.svg)

Màu tím là việc chỉ responsible lecturer được làm; đây là designation trong teaching assignment của lớp, không phải role thứ tư. Admin không được soạn câu hỏi, xem đáp án, xem bài làm, chấm hay sửa điểm.

Sơ đồ lược bớt vài nhánh phụ:

- Roster change do responsible lecturer xử lý khi được ủy quyền (BP1)
- Assessment thay thế khi phải đổi đề đã publish (ER7)
- Regrade khi đáp án sai (BP5, ER7)
- Mở đáp án tách khỏi công bố điểm (BP5)

## Trình tự một lượt làm bài

![Trình tự làm bài](images/trinh-tu-lam-bai.svg)

Đồng hồ trên màn hình chỉ để hiển thị. Server lưu sẵn deadline của từng attempt, là mốc sớm hơn giữa giờ bắt đầu + thời lượng và giờ đóng đề, cộng exception nếu có. Mọi lần lưu sau deadline đều bị từ chối, nên mất mạng, sửa giờ máy hay job chạy trễ đều không giúp nộp muộn được.

| Điểm trong sơ đồ | Nguồn |
|---|---|
| Mỗi cặp enrollment và assessment chỉ có một attempt active | ER8 |
| Deadline là mốc sớm hơn giữa thời lượng và giờ đóng đề | BR5, tab draft |
| Giờ vẫn chạy khi mất mạng; hết giờ thì nộp các đáp án đã lưu | BR7, tab draft |
| Exception thêm giờ, thêm lượt, hủy | ER11 |
| Đổi lịch sau publish không âm thầm đổi deadline của attempt đang có | Business Description, mục 4 |
| Lưu mỗi lần đổi đáp án | Plan, task 2.9 (ghi là fallback) |
| Endpoint, `seq`, job 30 giây | đề xuất |
