# Cập nhật và xuất hình ERD

Nguồn chỉnh sửa trong repo là [er-schema.drawio](drawio/er-schema.drawio) và [luoc-do-quan-he.drawio](drawio/luoc-do-quan-he.drawio), mỗi file có bảy trang. SVG và PNG trong `images/` là các bản xuất để đọc và chèn vào báo cáo. Tooling SQL-to-diagram đã tạo hình ban đầu không có trong repo; checkout này không cung cấp khả năng sinh lại bố cục từ SQL bằng `database/diagrams/gen_diagrams.py`.

## Xuất từ nguồn draw.io

1. Mở file `.drawio` bằng draw.io Desktop hoặc app.diagrams.net. Chọn trang cần sửa, đối chiếu với SQL và từ điển dữ liệu; giữ gạch chân khóa, bản số quan hệ và ghi chú về phần service kiểm tra.
2. Lưu lại file `.drawio`. Chọn **File → Export As → SVG**, xuất trang hiện tại, nền trắng, không grid/shadow, scale 100%. Giữ riêng từng trang thay vì gộp All Pages. Nếu cần nhãn SVG thuần cho trình xem không hỗ trợ HTML, dùng tùy chọn Convert Labels to SVG; kiểm tra để không mất gạch chân khóa.
3. Xuất cùng trang bằng **File → Export As → PNG**, scale 100%, nền trắng. Dùng cùng phạm vi trang và border với SVG; ghi đè cặp file có tên ở bảng dưới.
4. Mở SVG và PNG vừa xuất: kiểm tra chữ, gạch chân khóa, đường nối, ghi chú, số trang và phần chân hình. Xem diff của `.drawio` và SVG; chỉ commit các trang đã thay đổi và PNG tương ứng.

Các tùy chọn xuất được mô tả trong hướng dẫn chính thức của [draw.io về SVG](https://www.drawio.com/docs/manual/export/export-to-svg/) và [PNG](https://www.drawio.com/docs/manual/export/export-to-png/). Bản xuất bằng editor có thể khác byte với hình do tooling ban đầu tạo; cần đối chiếu nội dung và bố cục, không coi byte giống hệt là điều kiện đúng.

## Tên file từng trang

Mỗi tên trong hai cột cuối có cả đuôi `.svg` và `.png`, nằm trong `images/`.

| Trang | Nội dung | ERD | Lược đồ quan hệ |
|---|---|---|---|
| 0 | Tổng quan | `er-schema-0-tong-quan` | `luoc-do-quan-he-0-tong-quan` |
| 1 | Người dùng và lớp học | `er-schema-1-nguoi-dung-va-lop-hoc` | `luoc-do-quan-he-1-nguoi-dung-va-lop-hoc` |
| 2 | Học liệu và ngân hàng câu hỏi | `er-schema-2-hoc-lieu-va-ngan-hang-cau-hoi` | `luoc-do-quan-he-2-hoc-lieu-va-ngan-hang-cau-hoi` |
| 3 | Đề kiểm tra | `er-schema-3-de-kiem-tra` | `luoc-do-quan-he-3-de-kiem-tra` |
| 4 | Làm bài | `er-schema-4-lam-bai` | `luoc-do-quan-he-4-lam-bai` |
| 5 | Kết quả và phúc khảo | `er-schema-5-ket-qua-va-phuc-khao` | `luoc-do-quan-he-5-ket-qua-va-phuc-khao` |
| 6 | Thông báo và kiểm toán | `er-schema-6-thong-bao-va-kiem-toan` | `luoc-do-quan-he-6-thong-bao-va-kiem-toan` |

## Sau thay đổi SQL

Nạp ba file SQL vào một database PostgreSQL 18 riêng, sinh lại từ điển bằng `node scripts/data-dictionary.mjs` và chạy `--check` như CONTRIBUTING hướng dẫn. Sau đó sửa các trang draw.io bị ảnh hưởng và xuất lại theo các bước trên. Kiểm tra từ điển trong CI không tự sửa bố cục hoặc cập nhật hình vẽ.
