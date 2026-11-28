# Thiết kế giao diện

Skill `evon:ui-ux` đọc file này ở gốc repository (`./DESIGN.md`) trước khi dựng. Sửa tay được; file trái với code thì code thắng.

## Sản phẩm
- Sản phẩm: LMS của Group 9, học liệu và bài kiểm tra online của một trường đại học (BP1–BP7)
- Người dùng: sinh viên, giảng viên, Admin; màn thi chỉ cho sinh viên
- Việc chính của màn thi: xem luật rồi bắt đầu hoặc làm tiếp; trả lời trong giờ, luôn biết còn bao lâu và đã lưu chưa; nộp và nhận xác nhận
- Nền tảng: laptop, Chrome, Edge, Firefox (NFR8); 375px không được vỡ
- Điểm khác biệt: "Saved" chỉ hiện khi server xác nhận, đồng hồ theo giờ server, mất mạng không mất bài

## Giao diện & Bảng màu thống nhất
Một giá trị duy nhất cho mỗi vai màu, giữ nguyên nền tảng Sprint 1 (`frontend/src/index.css`, `frontend/src/app/AppLayout.tsx`) và chuẩn hoá nhóm badge đạt tương phản WCAG AA (>= 4.5:1):

- **Font:** `Inter`, không có nền tối, mọi nhãn >= 12px
- **Nền chấm bi:** `#F8F7F5`, chấm `#dfdbd7` (`1.25px`), lưới `18px × 18px` (`--canvas-bg`, `.bg-canvas-dots` trong `frontend/src/index.css`)
- **Màu chính & sidebar (giữ nguyên Sprint 1):**
  - Primary / Sidebar: `#79152E` (`--maroon`)
  - Primary hover: `#621024` (`--maroon-dark`)
  - Sidebar active: `#912240` (`--maroon-active`)
  - Primary soft: `#FAEDEF` (`--maroon-soft`), softest `#FDF6F7`, border `#F4D9DF` (`--maroon-border`)
- **Chữ & viền (giữ nguyên Sprint 1):**
  - Chữ chính: `#1F2937` (`--ink`), chữ phụ `#4B5563`, chữ mờ `#6B7280` (`--muted`)
  - Viền card: `#EBE8E3` (`--card-border`), viền điều khiển/ô nhập `#D4CFCB`
  - Focus ring: `#79152E` (`2px solid`, `outline-offset: 2px`, tương phản > 8:1 trên nền trắng)
- **Badge & trạng thái (Task 2.9 cập nhật các token này vào `frontend/src/index.css`):**
  - Active / Open / Saved: chữ `#1F6B3B` trên nền `#E3F3E8` (thay `#009D57` cũ chưa đủ 4.5:1)
  - Warning / Closing soon / Not answered / Not saved: chữ `#8A4B0B` trên nền `#FCEBD3` (nền nhẹ `#FFF8EA`, viền `#D9A441`)
  - Upcoming / Info: chữ `#1F4B7A` trên nền `#E3ECF7`
  - Closed: chữ `#4B5563` trên nền `#F1F3F6` (thay `#6B7280` cũ)
  - Error / Cancelled: chữ `#BE123C` trên nền `#FFE4E8`

## Nguyên tố dùng chung (D1)
- **Nút:** `min-h-11` (44px, nút chính trên header/modal 48px), bo `10px`; primary nền `#79152E` chữ trắng (một nút chính mỗi khu); outline nền trắng chữ `#79152E` viền `#D4A4B1` (hoặc `#79152E` cho nút phụ trong hộp thoại); mọi điều khiển bấm được đạt tối thiểu 44px chiều cao (kể cả `Clear selection`)
- **Ô nhập:** cao `48px` (`h-12`), bo `12px`, viền `1.5px` `#D4CFCB`, focus viền `#79152E`
- **Card:** bo `16px`, viền `1px` `#EBE8E3` (`1.5px` `#E7C27A` cho câu chưa trả lời / chưa lưu), `p-5 sm:px-7 sm:py-6`, không bóng
- **Hộp thoại:** `max-w-[540px]` (hộp luật) / `max-w-[520px]` (hộp nộp bài), bo `20px`, `max-height: calc(100dvh - 32px)`, thân cuộn độc lập, chân nút cố định ở đáy; nút huỷ dùng outline `#79152E` bên trái nhận tiêu điểm đầu tiên; có focus trap, trả tiêu điểm khi đóng, Esc và bấm nền mờ đều đóng (trừ lúc đang `Submitting…`)
- **Rỗng:** một dòng chữ mờ trong card trắng bo `16px`, không nút
- **Lựa chọn đáp án:** card chọn `min-h-14`, bo `12px`, dùng native radio/checkbox với `accent-color: #79152E`; trạng thái đang chọn viền `#79152E`, nền `#FDF6F7`, vòng `#F4D9DF`; câu chọn một đáp án và đúng/sai có nút `Clear selection` (FR-017)

## Màn đã dựng
- Danh sách bài kiểm tra `/my-assessments`: phương án B, nhóm In Progress, Open Now (sắp xếp theo giờ đóng gần nhất), Upcoming, Closed — tái sử dụng `AppLayout.tsx` (prototype, task 2.4)
- Làm bài `/attempts/:attemptId`: phương án A, một trang, bảng số câu dính bên phải (kèm `Go to first unanswered`), không sidebar, hiển thị điểm từng câu (`maxMark`) và tổng điểm (prototype, task 2.4)
- Đã nộp (cùng route, lượt đã kết thúc): phương án A, biên nhận giữa màn, nút `Back to assessments` (prototype, task 2.4)
- Bản mẫu và kịch bản thử: `docs/design/prototype/`

## Luồng
Làm bài: Danh sách → Start → Hộp luật → Start attempt → Làm bài → Submit → Hộp nộp bài (có tối đa 10 chip `Jump to unanswered` + `and N more`) → Submit attempt → Đã nộp. 3 màn, 2 hộp thoại, 0 ô nhập trước khi thi.
Bảng 14 dòng (nút nào dẫn tới đâu, nhánh Lỗi, Quay lại, Lần sau): `docs/design/prototype/README.md`, mục "Sơ đồ luồng màn".
