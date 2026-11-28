# Prototype màn làm bài thi (Sprint 2, task 2.4)

Bản mẫu bấm được của các màn làm bài thi, phía sinh viên, cho feature 007 (`specs/007-exam-taking/`: US-4.1 đến US-4.4). Làm ngày 2026-11-25 theo quy trình của skill evon:ui-ux: brief, wireframe 2–3 phương án mỗi màn, chọn, rồi dựng. Đây là bản để thử với người dùng, sẽ bỏ đi. Code thật của màn thi là task 2.9.

File: [`exam-prototype.html`](exam-prototype.html). Mọi số liệu trong bản mẫu là giả.

## Cách mở

- Mở thẳng file `exam-prototype.html` bằng Chrome, Edge hoặc Firefox. Máy cần có mạng, vì Tailwind, icon và font Inter được tải từ CDN.
- Hoặc chạy từ gốc repo `python -m http.server 8766` rồi mở `http://127.0.0.1:8766/docs/design/prototype/exam-prototype.html`. Chạy theo cách này thì link "My classes" trên sidebar mở được prototype Sprint 1 (`preview.html`).
- Tải lại trang thì bản mẫu quay về trạng thái đầu: Week 3 quiz đang làm dở, 10/12 câu đã lưu, còn 18:24.

## Ba màn, phương án đã chọn

| Màn | Đường dẫn trong bản mẫu | Route trong app thật (plan 007, D9) | Phương án |
|---|---|---|---|
| Danh sách bài kiểm tra | `#/assessments` | `/my-assessments` | B · Nhóm theo việc cần làm: bài đang làm dở đứng đầu với nút Resume, rồi Open now, Upcoming, Closed |
| Làm bài | `#/attempt/<id>` | `/attempts/:attemptId` | A · Một trang, bảng câu bên phải: mọi câu trên một trang cuộn, bảng số câu dính bên phải, thanh trên luôn có trạng thái lưu, đồng hồ và Submit; không có menu app |
| Đã nộp | `#/done/<id>` | `/attempts/:attemptId` (lượt đã kết thúc thì trang hiện xác nhận) | A · Biên nhận giữa màn: trạng thái, giờ nộp theo server, số câu đã trả lời, lượt thứ mấy |

Hai hộp thoại: hộp luật trước khi bắt đầu (bấm Start ở danh sách) và hộp xác nhận nộp bài (bấm Submit).

Ảnh chụp ở khổ 1280 và 375: [danh sách](screenshots/1-assessments.png), [làm bài](screenshots/2-exam.png), [hộp xác nhận nộp bài](screenshots/5-submit-dialog.png), [đã nộp](screenshots/3-submitted.png), [làm bài trên điện thoại](screenshots/4-exam-mobile.png).

Mở thẳng một trạng thái để xem: thêm `?demo=submitted`, `?demo=auto` hoặc `?demo=cancelled` trước `#/done/w3`, hoặc `?demo=submit-dialog` trước `#/attempt/w3`.

## Các trạng thái có trong bản mẫu

| Màn | Trạng thái | Cách xem | Yêu cầu |
|---|---|---|---|
| Làm bài | Saving… rồi Saved (cả trên thanh trên và trên từng câu). Ô điền từ hiện Saving… ngay từ phím đầu, lưu 800 ms sau phím cuối hoặc khi rời ô | Chọn hoặc đổi một đáp án; gõ vào câu 5 hay 9 | FR-019, AC-007-US2-01 |
| Làm bài | Bỏ chọn đáp án đã chọn cho câu chọn một đáp án / đúng–sai (`Clear selection`): lưu lại trạng thái chưa trả lời | Bấm `Clear selection` ở câu đã chọn (ví dụ câu 1 hoặc 2) | FR-017, AC-007-US2-07 |
| Làm bài | Điểm từng câu (`maxMark`) trên từng thẻ câu hỏi và tổng điểm bài kiểm tra trên tiêu đề màn làm bài | Mở màn làm bài | Contract 007 (`AttemptView.items`) |
| Làm bài | Not saved · retrying, câu trả lời vẫn ở trên màn, tự lưu lại khi có mạng | Prototype → Connection lost, đổi một đáp án, rồi tắt Connection lost | AC-007-US2-03 |
| Làm bài | Còn dưới 5 phút: đồng hồ và thanh thông báo màu hổ phách | Prototype → Set 5:10 left | NFR8 |
| Làm bài | Hết giờ: khoá ô trả lời, "Time is up. Your saved answers are being submitted.", chờ các lần lưu gửi trước hạn xong, rồi tự sang biên nhận "Submitted automatically" | Prototype → Set 10 s left | AC-007-US3-03 |
| Làm bài | "This assessment was cancelled" ở lần lưu kế tiếp, khi quay lại cửa sổ hoặc khi hết giờ; đã hiện thì không đổi thành "Submitted automatically" | Prototype → Lecturer cancels this assessment, rồi đổi một đáp án | AC-007-US1-17, AC-007-US2-13 |
| Làm bài | Not allowed | Prototype → Open someone else's attempt | AC-007-US1-11 |
| Làm bài | Rời trang khi còn câu Saving hoặc Not saved: trình duyệt hỏi lại | Mất mạng, đổi đáp án, rồi đóng tab | AC-007-US2-11 |
| Hộp nộp bài | Số câu đã trả lời, các câu chưa trả lời, thời gian còn lại, cảnh báo câu chưa lưu, câu đang lưu; hộp tự cập nhật khi một câu lưu xong | Bấm Submit (thêm Connection lost để thấy cảnh báo; bật Prototype → Slow saves, đổi một đáp án rồi bấm Submit để thấy câu đang lưu) | AC-007-US3-01, AC-007-US3-07 |
| Hộp nộp bài | Submitting…: chờ tối đa 5 giây cho các lần lưu đang đi rồi mới nộp; trong lúc đó hộp không đóng được và nút Submit trên thanh trên khoá. Một câu lưu hỏng trong lúc chờ mà hộp chưa báo thì chưa nộp: hộp hiện lại với cảnh báo câu đó | Bật Slow saves, đổi một đáp án, bấm Submit rồi Submit attempt, rồi bật Connection lost trong 4 giây | plan D9 |
| Hộp luật | Thời lượng, giờ phải xong, số lượt đã dùng và còn lại, cách tính điểm, hướng dẫn, câu "The time starts when you press Start and does not stop." | Bấm Start ở một bài đang mở | AC-007-US4-01, plan D9 |
| Hộp luật | Bị từ chối, lý do hiện trong hộp | Prototype → Next Start is refused, rồi bấm Start attempt | AC-007-US1-03 |
| Danh sách | Đang tải (khung chờ), rỗng ("No assessment is available yet."), lỗi tải | Mỗi lần mở trang; Prototype → List: empty / List: load error | AC-007-US4-06 |
| Danh sách | Sau khi nộp: bài trở lại Open now với số lượt còn lại giảm đi; bài bị huỷ không còn trong danh sách | Nộp hoặc huỷ một bài rồi về danh sách | AC-007-US4-03, AC-007-US4-05 |
| Danh sách | Lượt đang nộp (hết giờ khi đang ở danh sách, hoặc bấm Back lúc đang nộp): ở In progress với "Submitting…" và nút View, không có Start; nộp xong thì danh sách tự vẽ lại | Set 10 s left, khi hiện "Time is up" thì bấm Back của trình duyệt | AC-007-US4-05 |

Nút **Prototype** ở góc dưới bên phải chỉ dành cho người điều phối buổi thử, không phải giao diện của sản phẩm. **Slow saves (4 s)** làm mỗi lần lưu mất 4 giây để thấy được các trạng thái "đang lưu" bằng tay.

## Sơ đồ luồng màn

Đường chính: Danh sách → Start → Hộp luật → Start attempt → Làm bài → Submit → Hộp nộp bài → Submit attempt → Đã nộp. 3 màn, 2 hộp thoại, không có ô nào phải điền trước khi làm bài.

| # | Từ màn | Người dùng làm gì | Tới | Loại |
|---|---|---|---|---|
| 1 | Sidebar | Bấm "Assessments" | Danh sách | Chính |
| 2 | Danh sách | Bấm "Start" ở một bài đang mở | Hộp luật | Chính |
| 3 | Hộp luật | Bấm "Start attempt" | Làm bài, lượt mới | Chính |
| 4 | Hộp luật | Bấm "Cancel", Esc hoặc bấm ra ngoài | Danh sách | Quay lại |
| 5 | Hộp luật | Server từ chối (bài đã đóng, hết lượt, ghi danh không còn hiệu lực) | Ở lại hộp, lý do hiện trong hộp | Lỗi |
| 6 | Danh sách | Bấm "Resume" | Làm bài, đúng lượt đang dở | Lần sau |
| 7 | Làm bài | Bấm "Submit" | Hộp nộp bài | Chính |
| 8 | Hộp nộp bài | Bấm "Submit attempt" | Chờ các lần lưu đang đi, rồi Đã nộp ("Attempt submitted") | Chính |
| 9 | Hộp nộp bài | Bấm "Back to questions", Esc hoặc bấm ra ngoài, khi chưa bấm "Submit attempt" | Làm bài | Quay lại |
| 10 | Làm bài | Đồng hồ về 0 | "Time is up…", rồi Đã nộp ("Submitted automatically") | Chính |
| 11 | Làm bài | Lưu bị từ chối vì bài đã huỷ | "This assessment was cancelled" | Lỗi |
| 12 | Làm bài | Mất mạng khi lưu | Ở lại, "Not saved · retrying", tự lưu lại khi có mạng | Lỗi |
| 13 | Đã nộp | Bấm "Back to assessments" | Danh sách | Chính |
| 14 | Hộp nộp bài | Một câu lưu hỏng trong lúc chờ nộp | Ở lại hộp, cảnh báo câu chưa lưu; bấm lại "Submit attempt" hoặc "Back to questions" | Lỗi |

## Cần nối khi dựng thật (task 2.9)

Bản mẫu chỉ giả lập; những bước dưới là logic của client thật, theo plan 007 mục D9:

- Dòng 3: gọi `POST /api/assessments/:id/attempts`, xong thì chuyển sang `/attempts/:attemptId`; lỗi thì hiện câu của mã lỗi trong hộp luật (dòng 5).
- Mỗi lần đổi đáp án: `SaveQueue` gửi `PUT /api/attempts/:attemptId/responses/:itemId`. Chỉ câu trả lời của server mới được đặt "Saved" (FR-019); bản mẫu đặt nó sau 0,5–0,9 giây.
- Ô điền từ: giá trị và trạng thái Saving đổi ngay ở mỗi phím, chỉ request lưu chờ 800 ms sau phím cuối hoặc đi ngay khi rời ô; tối đa 1.000 ký tự (đã làm giống trong bản mẫu).
- Đồng hồ tính theo `deadlineAt` và `serverNow` của server, không theo đồng hồ máy (FR-021); bản mẫu dùng đồng hồ máy.
- Dòng 8 và 10: gửi ngay ô điền từ đang chờ, chờ tối đa 5 giây cho các request lưu đang đi, rồi gọi submit; hết giờ thì thử lại mỗi 5 giây nếu lỗi. Bản mẫu thêm một bước so với D9 (dòng 14): sau khi chờ, câu vừa thành Not saved mà hộp chưa báo thì hỏi lại, chưa gọi submit.
- Một lượt chỉ kết thúc một lần: trạng thái submit trả về (`submitted`, `auto_submitted`, `cancelled`) là trạng thái cuối; hẹn giờ hay request cũ trả về sau đó không được đổi màn hay ghi đè nó.
- Quay lại cửa sổ: tải lại lượt làm (thời hạn mới, bài bị huỷ, câu đã đổi ở tab khác).
- Sắp xếp nhóm Open Now: `GET /api/me/assessments` trả về theo `openAt` (`contracts/api.md`); client sắp xếp nhóm đang mở theo `closeAt` tăng dần để bài sắp đóng nổi lên đầu.
- Bỏ chọn đáp án (`Clear selection` ở câu chọn một đáp án và đúng/sai): gửi `PUT` với `selectedOptionId: null` và `revision` tăng thêm (`FR-017`, `AC-007-US2-07`), không xoá bản ghi; giữ tiêu điểm bàn phím trong câu hỏi (không rơi về `<body>`).
- Thứ tự câu hỏi và đáp án: hiển thị đúng thứ tự mảng `items` và `options` server trả về (đã xáo trộn cố định theo lượt; riêng câu đúng/sai giữ nguyên thứ tự), không sắp xếp lại ở client (`FR-037`, `FR-038`).
- Điểm câu hỏi & thông tin phụ không có trong `AttemptView`/`AttemptConfirmation`: hiển thị `maxMark` từ `AttemptView.items` và tổng điểm trên màn làm bài (không hiển thị ở hộp luật vì `StudentAssessment` không trả về điểm/số câu). `AttemptView` và `AttemptConfirmation` không chứa `class`, `kind`, `allowed` ("Attempt 2 of 3"): client lấy từ cache danh sách nếu có, hoặc chỉ hiện `Attempt N` khi mở thẳng URL.
- Hộp thoại & khả năng truy cập: giới hạn chiều cao `calc(100dvh - 32px)`, thân cuộn, chân nút cố định, giới hạn tối đa 10 chip `Jump to` (`and N more`), có focus trap và trả tiêu điểm khi đóng.
- Giao diện chung Sprint 1: `/my-assessments` tái sử dụng trực tiếp `AppLayout.tsx` (sidebar `#79152E`, mục đang chọn `#912240`, nền chấm bi `#F8F7F5`/`#dfdbd7` 18px) và cập nhật các token trạng thái đạt tương phản 4.5:1 (`#1F6B3B`/`#E3F3E8`, `#8A4B0B`/`#FCEBD3`, `#1F4B7A`/`#E3ECF7`, `#4B5563`/`#F1F3F6`) vào `frontend/src/index.css` theo `DESIGN.md` ở gốc repo.
- Phạm vi dựng thật (Constitution III): các yếu tố trang trí không nằm trong Spec 007 (tranh minh hoạ bàn học trên banner, confetti trên biên nhận, chấm tròn số lượt, dòng chào "Welcome back") là **tuỳ chọn / ngoài phạm vi bắt buộc của task 2.9** — task 2.9 ưu tiên dựng đầy đủ các phần theo spec và contract trước.

## Kịch bản thử với 2 sinh viên

Tiêu chí của task 2.4 trong kế hoạch: "Exam-taking prototype tested with 2 students". Mỗi buổi khoảng 15 phút, mỗi lần một sinh viên chưa thấy bản mẫu. Người điều phối đọc từng việc, không chỉ chỗ bấm, ghi lại chỗ sinh viên dừng lại, hỏi hoặc bấm sai. Tải lại trang trước mỗi sinh viên.

| # | Việc đọc cho sinh viên | Người điều phối làm | Đạt khi |
|---|---|---|---|
| 1 | "Bạn đang làm dở bài Week 3 quiz. Hãy làm tiếp và trả lời các câu bạn chưa làm." | | Tự bấm Resume, tìm ra câu 5 và 11 (bằng bảng số câu hoặc cuộn) và trả lời |
| 2 | "Bạn còn bao nhiêu thời gian? Câu trả lời bạn vừa chọn đã được lưu chưa? Sao bạn biết?" | | Đọc đúng đồng hồ và chỉ ra chữ Saved |
| 3 | "Đổi câu 7 sang False. Câu trả lời đó bây giờ thế nào?" | Bật Connection lost trước khi sinh viên đổi; sau khi sinh viên trả lời thì tắt | Nhận ra câu 7 chưa lưu, không đóng trang, thấy nó tự thành Saved khi có mạng |
| 4 | "Nộp bài. Bài được nộp lúc mấy giờ, bạn trả lời được bao nhiêu câu?" | | Đọc hộp xác nhận, nộp, đọc đúng giờ và số câu trên biên nhận |
| 5 | "Bắt đầu bài Week 4 quiz. Trước khi bấm, cho biết bài làm trong bao lâu và bạn còn mấy lượt." Sau khi vào bài: "Cứ làm tiếp." | Khi sinh viên đang trả lời: bật Set 10 s left | Đọc đúng thời lượng và số lượt trong hộp luật; khi hết giờ hiểu là bài đã tự nộp |

Sau buổi thử hỏi ba câu: chỗ nào làm bạn lo bài bị mất? Có lúc nào bạn không biết phải bấm gì tiếp? Bạn có muốn đánh dấu câu để xem lại không?

### Kết quả

| Việc | Sinh viên 1 | Sinh viên 2 | Ghi chú |
|---|---|---|---|
| 1 | | | |
| 2 | | | |
| 3 | | | |
| 4 | | | |
| 5 | | | |

Ngày thử: … · Người điều phối: … · Sửa gì sau buổi thử: …

## Quyết định thiết kế

- **Màn thi không có sidebar:** sinh viên không bấm nhầm ra ngoài khi đồng hồ vẫn chạy (rời trang không dừng giờ). Danh sách bài và các màn khác vẫn dùng khung app có sidebar như Sprint 1.
- **Submit là nút đỏ đô của nút chính**, không tô đỏ cảnh báo: nộp bài là đích của cả luồng, hộp xác nhận đã nêu số câu chưa làm và thời gian còn lại.
- **Không có đánh dấu câu để xem lại**: spec 007 không có, và cần lưu lên server mới giữ được qua lần tải lại. Câu hỏi thứ ba sau buổi thử là để biết sinh viên có cần nó không.
- **"Saved" xanh đậm (`#1F6B3B`), "Not saved" hổ phách (`#8A4B0B` trên `#FCEBD3`)**: phân biệt rõ trạng thái đã lưu an toàn và trạng thái cần chú ý khi mất mạng hoặc chưa trả lời.
- **Điều hướng nhanh tới câu chưa làm**: nút `Go to first unanswered` ở bảng số câu và các chip `Jump to unanswered` (tối đa 10 chip + `and N more`) trong hộp xác nhận nộp bài giúp sinh viên quay lại đúng câu còn bỏ trống.
- **Đồng bộ với app hiện tại (Sprint 1):**
  - Dùng đúng bảng màu nền và khung của Sprint 1 (`frontend/src/index.css`, `AppLayout.tsx`): primary & sidebar `#79152E`, mục sidebar đang chọn `#912240`, nền `#F8F7F5` chấm `#dfdbd7` lưới `18px`, viền `#EBE8E3`, chữ `#1F2937` / `#6B7280`, font `Inter`, và hình toà nhà ở chân sidebar.
  - Chuẩn hoá các token trạng thái đạt tương phản WCAG AA 4.5:1: `Open`/`Saved` `#1F6B3B` trên `#E3F3E8`, `Upcoming`/thông báo `#1F4B7A` trên `#E3ECF7`, `Closed` `#4B5563` trên `#F1F3F6`, cảnh báo `#8A4B0B` trên `#FCEBD3`; vòng focus `#79152E` (> 8:1 trên nền trắng).
  - Toàn bộ quy ước chung được lưu tại `DESIGN.md` ở gốc repository; khi dựng thật ở task 2.9 chỉ cập nhật 4 nhóm token trạng thái nêu trên trong `frontend/src/index.css` và tái sử dụng nguyên `AppLayout.tsx`.
