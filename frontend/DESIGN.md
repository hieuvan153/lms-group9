# Thiết kế giao diện

Skill evon:ui-ux đọc file này trước khi dựng. Sửa tay được; file trái với code thì code thắng.

## Sản phẩm
- Sản phẩm: LMS của Group 9, học liệu và bài kiểm tra online của một trường đại học (BP1–BP7)
- Người dùng: sinh viên, giảng viên, Admin; màn thi chỉ cho sinh viên
- Việc chính của màn thi: xem luật rồi bắt đầu hoặc làm tiếp; trả lời trong giờ, luôn biết còn bao lâu và đã lưu chưa; nộp và nhận xác nhận
- Nền tảng: laptop, Chrome, Edge, Firefox (NFR8); 375px không được vỡ
- Điểm khác biệt: "Saved" chỉ hiện khi server xác nhận, đồng hồ theo giờ server, mất mạng không mất bài

## Giao diện
- Phong cách riêng của dự án, không theo bộ mặt của skill: sidebar đỏ đô, nền chấm bi, Inter
- Màu nhấn: đỏ đô `#79152E` (`--maroon` ở `src/index.css`, `maroon` ở `tailwind.config.js`)
- Vai màu: nút chính nền đỏ đô chữ trắng; mục sidebar đang chọn `#912240`; link chữ đỏ đô; badge nền nhạt chữ đậm theo trạng thái
- Badge: Open `#007A44` trên `#DBF5E7`; Closed, Upcoming `#4B5563` trên `#F1F3F6` (đậm hơn token cũ cho đủ 4.5:1)
- Nền tối: không có

## Nguyên tố dùng chung (D1)
- Nút: primary một nút mỗi khu, outline mặc định, secondary cho nút huỷ trong hộp thoại; cao 40px, bo 8px
- Ô nhập: cao 44px (40px từ `md`), viền `#D4CFCB`, focus viền đỏ đô + ring 12%
- Card: bo 12px, viền `#EBE8E3`, `p-4 sm:p-5`, không bóng
- Dòng danh sách: `p-4 sm:p-5`, kẻ chia `#EBE8E3`, không nền rê khi cả dòng không bấm được
- Hộp thoại: `max-w-md`/`lg`, nút xác nhận bên phải, nút huỷ nền xám nhận tiêu điểm; Esc và bấm ra ngoài thì đóng
- Rỗng: một dòng chữ mờ trong card, không nút
- Lựa chọn đáp án: card chọn (radio, checkbox `appearance-none`), đang chọn viền đỏ đô + ring

## Màn đã dựng
- Danh sách bài kiểm tra `/my-assessments`: phương án B, nhóm In progress, Open now, Upcoming, Closed (prototype, task 2.4)
- Làm bài `/attempts/:attemptId`: phương án A, một trang, bảng số câu bên phải, không sidebar (prototype, task 2.4)
- Đã nộp (cùng route, lượt đã kết thúc): phương án A, biên nhận giữa màn (prototype, task 2.4)
- Bản mẫu và kịch bản thử: `docs/design/prototype/`

## Luồng
Làm bài: Danh sách → Start → Hộp luật → Start attempt → Làm bài → Submit → Hộp nộp bài → Submit attempt → Đã nộp. 3 màn, 2 hộp thoại, 0 ô.
Bảng 13 dòng (nút nào dẫn tới đâu, nhánh Lỗi, Quay lại, Lần sau): `docs/design/prototype/README.md`, mục "Sơ đồ luồng màn".
