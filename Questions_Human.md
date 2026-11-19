# Câu hỏi cần Văn và Long trả lời

> **Trạng thái ngày 14/11/2026:** Văn và Long đã trả lời hết phần A đến E. Các câu chọn khác phương án giả định: A1, A4 (24 giờ thay cho 12 giờ), A6, B5, B7, B14, C3 (thêm dạng câu hỏi nhiều đáp án), C7, C9, C12, C14, C18, D8, D17, E8. E1 chọn phương án đề xuất A. Spec, plan và tài liệu liên quan đã được sửa theo; riêng dạng câu hỏi nhiều đáp án còn chờ sửa schema database.

Các câu hỏi này gom từ spec và plan của 12 feature (`specs/001` đến `specs/012`). Trả lời xong thì spec mới được duyệt và nhóm mới bắt đầu code phần đó.

## Cách trả lời

- Mỗi câu chỉ cần tick một ô (bấm vào ô vuông trước phương án).
- Phương án có dấu ★ là phương án spec **đang giả định**. Nếu đồng ý với ★ thì có thể bỏ trống câu đó: không tick nghĩa là giữ ★.
- Muốn trả lời khác các phương án, ghi vào dòng "Ghi chú" ngay dưới câu.
- Dòng "Nếu chọn khác" cho biết phải sửa gì khi không chọn ★.
- Số trong ngoặc là feature liên quan, ví dụ (003) là `specs/003-classes-enrollment`.
- Phần A đến D: Văn (Product Owner) và Long (Scrum Master, BA) cùng trả lời. Phần E: chỉ Văn (Tech Lead), có thể hỏi thêm Minh Hoàng về database.
- Thứ tự cần trả lời: phần A và B trước khi code Sprint 1; phần C trước 23/11; phần D trước 07/12.

## A. Câu quan trọng nhất

**A1. Thứ tự ưu tiên của story "ghi khung thi" (US-3.5) và "duyệt đề" (US-3.7).** Backlog đang xếp US-3.5 là Could, US-3.7 là Should. Nhưng database không cho công bố đề giữa kỳ hoặc cuối kỳ khi chưa có khung thi và chưa được duyệt. Nếu bỏ một trong hai, Sprint 2 chỉ công bố được quiz.

- [x] A. Nâng cả hai lên Must (đề xuất)
- [ ] B. Xếp cả hai là Should; chấp nhận rủi ro chỉ có quiz nếu Sprint 2 trễ
- [ ] C. Giữ nguyên như backlog

Ghi chú:

**A2. Story "sinh viên xem danh sách đề và luật làm bài" (US-4.1) đang là Should.** Đây lại là đường duy nhất để sinh viên bấm Start hoặc Resume.

- [x] A ★ Nâng lên Must (spec 007 đã dựng bản đầu của màn này trong story 1)
- [ ] B. Giữ Should

Ghi chú:

**A3. Chấm điểm ngay lúc nộp hay tách riêng? (007, 008)** Kiến trúc cấm module làm bài gọi module chấm điểm. Spec cho nộp bài chỉ chốt lượt làm; một job riêng chấm sau đó, chậm nhất khoảng 30 giây. Lỗi chấm điểm vì thế không làm hỏng việc nộp bài.

- [x] A ★ Tách riêng, có điểm trong vòng 30 giây (hoặc tôi nghĩ là có điểm khi giáo viên muốn public)
- [ ] B. Phải chấm trong cùng thao tác nộp

Nếu chọn B: phải sửa luật phụ thuộc giữa các module trong tài liệu kiến trúc.

**A4. Phiên đăng nhập hết hạn khi nào? (002)** Văn đã nói không cần luật "hết phiên sau 8 giờ". Về kỹ thuật, phiên vẫn cần một mốc hết hạn; spec đang đặt 12 giờ không thao tác.

- [x] A ★ Hết hạn sau 24 giờ không thao tác
- [ ] B. Hết hạn sau 7 ngày không thao tác
- [ ] C. Chỉ hết khi bấm Sign out

Ghi chú:

**A5. Lớp đã đóng (closed) thì chặn những gì? (003, 004, 009, 010)**

- [x] A ★ Chặn mọi thứ "mới": nhập danh sách, công bố hoặc đổi phiên bản học liệu, công bố đề, công bố điểm, mở đáp án. Vẫn cho sinh viên yêu cầu xem xét kết quả trong 7 ngày, giảng viên sửa điểm và chấm lại
- [ ] B. Chặn tất cả, kể cả yêu cầu xem xét và sửa điểm
- [ ] C. Chỉ chặn công bố học liệu và đề mới; các việc khác vẫn cho làm

Nếu chọn B: sinh viên mất quyền phúc khảo khi hết học kỳ. Nếu chọn C: bỏ vài phép kiểm tra trong 003, 004, 009.

**A6. Ai được cấp quyền trên ngân hàng câu hỏi? (005)** Quyết định ngày 12/11 nói Admin; mô tả chức năng F3.1 lại cho cả giảng viên có quyền manage.

- [ ] A ★ Chỉ Admin
- [x] B. Admin và giảng viên có quyền manage của ngân hàng đó

Nếu chọn B: thêm hộp thoại cấp quyền vào trang ngân hàng của giảng viên.

## B. Sprint 1 (feature 002 đến 004)

**B1. Mật khẩu tạm của tài khoản Admin (002).**

- [x] A ★ Admin gõ mật khẩu tạm khi tạo hoặc đặt lại tài khoản
- [ ] B. Hệ thống tự sinh và chỉ hiện một lần

**B2. Tài khoản test được đánh dấu thế nào? (002)**

- [x] A ★ Bằng cấu hình `ALLOW_TEST_ACCOUNTS`: chỉ máy dev và máy test mới cho tài khoản không phải Admin có mật khẩu riêng
- [ ] B. Đánh dấu từng tài khoản trong database

Nếu chọn B: phải thêm cột, tức là đổi schema.

**B3. Admin có được tự khóa tài khoản của mình hoặc tự bỏ vai trò Admin của mình không? (002)**

- [x] A ★ Không, hệ thống từ chối (tránh mất Admin duy nhất)
- [ ] B. Được

**B4. Bộ môn là bắt buộc (002, 003).** Schema bắt giảng viên và học phần phải thuộc một bộ môn, nhưng SRS chưa nói.

- [x] A ★ Đồng ý: form tạo giảng viên và tạo học phần hỏi bộ môn; bổ sung câu này vào SRS
- [ ] B. Không bắt buộc

Nếu chọn B: đổi schema.

**B5. Lớp ở trạng thái draft có hiện trong "My classes" không? (003)**

- [ ] A ★ Có, kèm nhãn Draft
- [x] B. Không; chỉ hiện lớp active và closed (Chỉ admin nhìn được thôi)

**B6. Enrollment được đổi giữa những trạng thái nào? (003)**

- [x] A ★ Từ trạng thái nào sang trạng thái nào cũng được, miễn có lý do
- [ ] B. Chỉ theo các chiều trong State diagram 2: active sang suspended, withdrawn, completed; suspended và withdrawn về active

**B7. File danh sách có mã sinh viên đã tồn tại nhưng email khác (003).**

- [ ] A ★ Vẫn ghi danh theo mã sinh viên, giữ email cũ
- [ ] B. Ghi danh và báo cảnh báo trong bảng tổng kết
- [x] C. Từ chối dòng đó

**B8. Sinh viên đã withdrawn lại xuất hiện trong file danh sách (003).**

- [x] A ★ Chỉ báo trong bảng tổng kết, không tự kích hoạt lại
- [ ] B. Tự chuyển về active

**B9. Có cần ghi danh tay từng sinh viên, không qua Excel? (003)**

- [x] A ★ Không làm trong MVP
- [ ] B. Có, thêm một use case

**B10. Enrollment thành "completed" khi nào? (003)**

- [x] A ★ Admin hoặc giảng viên được ủy quyền đổi tay
- [ ] B. Tự động khi lớp đóng

**B11. Admin có được mở học liệu của một lớp không? (004)**

- [x] A ★ Không; Admin chỉ vào các trang quản trị
- [ ] B. Có

**B12. Giảng viên của lớp có xem được học liệu đang ẩn hoặc chưa tới giờ mở không? (004)**

- [x] A ★ Có
- [ ] B. Không, chỉ giảng viên phụ trách

**B13. Ai được sắp xếp học liệu theo chương hoặc tuần? (004)**

- [x] A ★ Mọi giảng viên của lớp sắp xếp bản nháp; chỉ giảng viên phụ trách công bố
- [ ] B. Chỉ giảng viên phụ trách

**B14. Đặt "chỉ xem, không cho tải" cho file mà trình duyệt không hiển thị được, ví dụ Word hoặc zip (004).**

- [ ] A ★ Cho công bố kèm cảnh báo; sinh viên sẽ không mở được file đó
- [ ] B. Từ chối công bố
- [x] Đối với các loại file không phải PDF/Image, hệ thống sẽ ẩn hoặc vô hiệu hóa tùy chọn "Chỉ xem", mặc định bắt buộc phải cho phép tải về (allow_download \= true).

**B15. Kiểm tra file tải lên (004).**

- [x] A ★ Chỉ kiểm tra đuôi file và dung lượng
- [ ] B. Kiểm tra cả nội dung file

Nếu chọn B: phải chọn thêm một thư viện.

## C. Sprint 2 (feature 005 đến 008)

**C1. Ba mức quyền ngân hàng câu hỏi có cộng dồn không? (005)**

- [x] A ★ Có: manage làm được việc của author, author làm được việc của use
- [ ] B. Ba mức độc lập

Nếu chọn B: đổi schema.

**C2. Sửa câu hỏi (005).**

- [x] A ★ Mỗi lần lưu tạo một phiên bản mới; bản nháp không sửa tại chỗ, không xóa
- [ ] B. Bản nháp được sửa tại chỗ cho tới khi duyệt

**C3. Dạng câu hỏi (một đáp án, đúng sai, điền khuyết) có đổi được ở phiên bản sau không? (005)** Ghi thêm của người trả lời: bổ sung dạng câu hỏi nhiều đáp án.

- [x] A ★ Không, cố định từ lúc tạo câu hỏi, muốn sửa thì tạo câu mới, xóa câu cũ
- [ ] B. Đổi được

**C4. Khi duyệt câu hỏi, người duyệt có "từ chối kèm ghi chú" được không? (005)**

- [x] A ★ Không; chỉ có duyệt, hoặc để nguyên bản nháp
- [ ] B. Có

Nếu chọn B: schema chưa có chỗ lưu ghi chú, phải đổi schema.

**C5. Giảng viên chỉ có quyền use có thấy đáp án của câu đã duyệt không? (005)**

- [x] A ★ Có
- [ ] B. Chỉ thấy đề bài

**C6. Xung đột lợi ích: giảng viên có quyền ngân hàng đồng thời là sinh viên của học phần đó (005, 007).**

- [x] A ★ Từ chối cấp quyền nếu người đó đang học học phần; từ chối cho làm bài nếu người đó đang có quyền
- [ ] B. Như A, và tự thu hồi quyền khi người đó được ghi danh

**C7. Số lượt làm của đề tính điểm (006).**

- [ ] A ★ Cố định 1 lượt; muốn thêm phải có ngoại lệ
- [ ] B. Mặc định 1, giảng viên sửa được
- [x] Tùy đề: đề giữa kỳ hoặc cuối kỳ thì 1 lượt; đề ôn tập thì giảng viên đặt số lượt và lấy lượt có điểm cao nhất (câu trả lời viết thêm; ô này chưa được tick trong bản online)

**C8. Khi công bố đề thay thế, đề gốc thế nào? (006)**

- [x] A ★ Tự hủy trong cùng bước
- [ ] B. Vẫn mở cho tới khi giảng viên hủy tay

**C9. Hủy đề khi đang có sinh viên làm bài (006).**

- [ ] A ★ Lượt đang làm chạy tới hết giờ rồi được nộp
- [ ] B. Không cho hủy khi còn lượt đang làm
- [x] C. Hủy luôn các lượt đang làm

**C10. Giảng viên hỗ trợ được làm gì với đề? (006)**

- [x] A ★ Soạn nháp, trình duyệt, đưa đề đã duyệt về nháp; chỉ giảng viên phụ trách được công bố, thay thế, hủy
- [ ] B. Chỉ giảng viên phụ trách được làm mọi việc với đề

**C11. Sau khi công bố đề, có sửa được tiêu đề hoặc giờ mở, giờ đóng không? (006)**

- [x] A ★ Không sửa gì; muốn đổi thì công bố đề thay thế
- [ ] B. Cho dời lịch, có ghi lại và thông báo

**C12. Giảng viên có rút lại được đề đang chờ duyệt không? (006)**

- [ ] A ★ Không; trưởng nhóm chuyên môn từ chối thì đề về nháp
- [x] B. Có

**C13. Trưởng nhóm chuyên môn có được duyệt đề do chính mình soạn không? (006)**

- [x] A ★ Được
- [ ] B. Không, cần người thứ hai

Nếu chọn B: chưa có quy định ai là người thứ hai.

**C14. Có cần chức năng sắp xếp lại thứ tự câu trong đề không? (006)**

- [ ] A ★ Không; thứ tự là thứ tự thêm vào
- [x] B. Có

**C15. Ghi nhận việc enrollment đổi khi sinh viên đang thi (BR23) (007).**

- [x] A ★ Ghi audit và gửi thông báo cho giảng viên phụ trách khi lượt làm được chốt
- [ ] B. Ghi và thông báo ngay lúc enrollment đổi
- [ ] C. Chỉ ghi audit, không thông báo

**C16. Có ân hạn vài giây sau deadline không? (007)**

- [x] A ★ Không
- [ ] B. Có

Nếu chọn B: phải sửa luật trong database.

**C17. Câu trả lời chưa kịp lưu khi tải lại trang (007).**

- [x] A ★ Mất; trang cảnh báo trước khi rời
- [ ] B. Giữ bản nháp trong trình duyệt

**C18. Trình bày đề (007).**

- [ ] A ★ Mọi câu trên một trang, cùng thứ tự cho mọi sinh viên
- [x] B. Xáo thứ tự câu hoặc phương án

**C19. Sau khi nộp, sinh viên thấy gì? (007)**

- [x] A ★ Chỉ thấy xác nhận đã nộp, cho tới khi điểm được công bố
- [ ] B. Thấy lại bài làm của mình ngay

**C20. Cách cho điểm từng câu (008).**

- [x] A ★ Đúng thì trọn điểm, sai thì 0
- [ ] B. Có điểm một phần hoặc điểm trừ

**C21. So khớp câu điền khuyết (008).**

- [x] A ★ Khi bật "bỏ khoảng trắng thừa": cắt đầu cuối và gộp khoảng trắng ở giữa. Chữ có dấu gõ bằng bộ gõ khác nhau vẫn khớp
- [ ] B. Luôn cắt khoảng trắng đầu cuối, kể cả khi tắt tùy chọn

**C22. Trình diễn chấm điểm ở buổi review Sprint 2 (008).** Feature 008 không có màn hình.

- [x] A ★ Xem bằng truy vấn database trong quickstart
- [ ] B. Kéo danh sách kết quả của feature 009 lên Sprint 2

## D. Sprint 3 (feature 009 đến 012)

**D1. Khi mới công bố điểm (chưa mở đáp án), sinh viên thấy gì? (009)**

- [x] A ★ Chỉ tổng điểm; điểm từng câu hiện khi mở đáp án
- [ ] B. Thấy điểm từng câu

Nếu chọn B: với câu đúng sai, sinh viên đoán được đáp án.

**D2. Quiz luyện tập có cần giảng viên công bố điểm không? (009)**

- [x] A ★ Có, như mọi đề khác
- [ ] B. Hiện điểm ngay sau khi chấm

**D3. File Excel xuất kết quả chứa gì? (009)**

- [x] A ★ Chỉ điểm đã công bố
- [ ] B. Điểm hiện tại, kể cả chưa công bố

**D4. "Rà soát kết quả" trước khi công bố là gì? (009)**

- [x] A ★ Giảng viên đọc; không cần bấm xác nhận
- [ ] B. Phải bấm đánh dấu đã rà soát rồi mới công bố được

**D5. Sinh viên có được thông báo khi mở bài làm hoặc mở đáp án không? (009)**

- [x] A ★ Không
- [ ] B. Có

**D6. Giảng viên của lớp xem được đáp án của đề trong lớp mà không cần quyền ngân hàng? (009, 010)**

- [x] A ★ Được
- [ ] B. Chỉ khi có quyền ngân hàng

Nếu chọn B: một số giảng viên không rà soát và chấm lại được.

**D7. "7 ngày" để yêu cầu xem xét kết quả tính thế nào? (010)**

- [x] A ★ Đúng 7 × 24 giờ từ lúc công bố
- [ ] B. Tới hết ngày thứ 7

**D8. Sau khi điểm được sửa, 7 ngày có tính lại không? (010)**

- [ ] A ★ Có, tính từ phiên bản điểm sinh viên đang thấy
- [x] B. Không, chỉ tính từ lần công bố đầu

**D9. Giảng viên phụ trách có được thông báo khi sinh viên gửi yêu cầu xem xét không? (010)**

- [x] A ★ Không; xem trong danh sách là đủ
- [ ] B. Có

Nếu chọn B: phải thêm một loại sự kiện vào database (đổi schema).

**D10. Sinh viên có rút lại được yêu cầu xem xét không? (010)**

- [x] A ★ Không
- [ ] B. Có

**D11. Giảng viên có được sửa điểm khi không có yêu cầu xem xét và không có chấm lại? (010)**

- [x] A ★ Không
- [ ] B. Có

**D12. Sau khi chấm lại vì sửa đáp án (010).**

- [x] A ★ Mọi lượt đã chấm có phiên bản kết quả mới; chỉ báo cho sinh viên có tổng điểm thay đổi
- [ ] B. Chỉ tạo phiên bản mới cho lượt có điểm thay đổi

**D13. Điểm đã sửa hiện cho sinh viên khi nào? (010)**

- [x] A ★ Ngay, nếu điểm cũ đã được công bố
- [ ] B. Chỉ sau khi giảng viên bấm công bố lần nữa

**D14. Cấp thêm lượt làm khi đề đã đóng (010).**

- [x] A ★ Bắt buộc kèm khung giờ riêng, không có thì từ chối
- [ ] B. Không bắt buộc

Nếu chọn B: lượt đó không bao giờ bắt đầu được.

**D15. Giảng viên có nhận thông báo nào khác ngoài ghi nhận BR23 không? (011)**

- [x] A ★ Không
- [ ] B. Có nhận thông báo từ announcement của đồng nghiệp

**D16. Học liệu công bố với giờ mở trong tương lai: thông báo lúc nào? (011)**

- [x] A ★ Không thông báo
- [ ] B. Thông báo đúng giờ mở

Nếu chọn B: cần thêm một job hẹn giờ.

**D17. Có cần nhắc hạn (deadline reminder) không? (011)**

- [ ] A ★ Không làm trong MVP
- [x] B. Có

**D18. Announcement (011).**

- [x] A ★ Mọi giảng viên của lớp được đăng; đăng rồi không sửa, không xóa
- [ ] B. Chỉ giảng viên phụ trách được đăng
- [ ] C. Cho sửa sau khi đăng

**D19. Trang tiến độ của sinh viên (011).** "Missing" nghĩa là đề đã đóng mà chưa nộp; trang chỉ hiện các lớp đang ghi danh active.

- [x] A ★ Đúng
- [ ] B. Định nghĩa khác (ghi ở dưới)

Ghi chú:

**D20. Admin có thấy điểm cũ và điểm mới trong audit log không? (012)**

- [x] A ★ Không; audit chỉ ghi mã và số phiên bản
- [ ] B. Có

**D21. Danh sách thay đổi được ghi audit (012).** Spec liệt kê ở story 2 của `specs/012-audit-backup/spec.md`; chưa gồm announcement và đổi trạng thái lớp.

- [x] A ★ Danh sách đó là đủ
- [ ] B. Thêm mục (ghi ở dưới)

Ghi chú:

**D22. Khôi phục dữ liệu từ bản sao lưu (012).**

- [x] A ★ Là một quy trình viết sẵn, chạy script trên máy chủ
- [ ] B. Phải là một nút trong ứng dụng

Nếu chọn B: cần thêm một thành phần mới để dừng và chạy lại API.

**D23. Giữ bản sao lưu (012).**

- [x] A ★ Giữ tới khi có người xóa tay; chép ra máy khác bằng tay
- [ ] B. Tự chép hoặc tự dọn

## E. Câu hỏi kỹ thuật (Tech Lead)

**E1. Trạng thái `cancelled` của kết quả khi lượt làm bị hủy (008, 010).** Plan 008 chờ 010 đặt trạng thái này; plan 010 không đặt vì module làm bài không được ghi bảng kết quả. Chưa có phương án mặc định.

- [x] A. Module kết quả tự suy ra khi đọc: lượt đã hủy thì kết quả không tính (đề xuất)
- [ ] B. Một job trong module kết quả đặt trạng thái
- [ ] C. Cho module làm bài gọi module kết quả, sửa luật phụ thuộc

**E2. Tên lớp trong Sequence 4, 5, 6 sẽ sửa theo tên đã chốt trong plan** (ví dụ `AutoSubmitJob`, `GradingJob`, `ReviewRequestsService`).

- [x] A ★ Đồng ý, sửa khi làm tài liệu Sprint 2 và 3
- [ ] B. Giữ hình, sửa plan theo hình

**E3. Mã lỗi khi một luật nghiệp vụ từ chối yêu cầu.**

- [x] A ★ 409 kèm mã luật, theo `specs/README.md`
- [ ] B. 422 như bảng dưới các sequence

**E4. Prisma migration.** `CONTRIBUTING.md` và tài liệu thiết kế CSDL còn nhắc migration do Prisma sinh; constitution nói file SQL là nguồn duy nhất.

- [x] A ★ Theo constitution; sửa hai tài liệu kia
- [ ] B. Dùng migration của Prisma, sửa constitution

**E5. File quyền database mới `database/setup/app_role.sql` (001).**

- [x] A ★ Giữ là file riêng
- [ ] B. Gộp vào các script gốc

**E6. Tên model Prisma cho bảng `classes` (001).**

- [x] A ★ Giữ tên introspect `classes`, không sửa tay `schema.prisma`
- [ ] B. Đặt `CourseClass` như tài liệu thiết kế CSDL

**E7. Lỗi validate theo từng ô nhập (001).**

- [x] A ★ Gộp vào một `message`; form tự validate thêm ở trình duyệt
- [ ] B. Mở rộng khuôn phản hồi để trả lỗi theo từng ô

**E8. Unit test cho web client (001).**

- [ ] A ★ Không; chỉ có Playwright
- [x] B. Có, thêm công cụ test vào constitution

**E9. Phiên bản Node.js (001).**

- [x] A ★ Node.js 24 LTS
- [ ] B. Phiên bản khác (ghi ở dưới)

Ghi chú:

**E10. Vị trí `UsersService` (002).** Plan đặt trong module `auth`; class diagram ghi trong `admin`.

- [x] A ★ Trong `auth`; sửa class diagram
- [ ] B. Trong `admin`

**E11. Hai ngoại lệ so với kiến trúc (012).** Mọi module đều ghi bảng `audit_logs`; module `admin` đọc thư mục file học liệu để sao lưu.

- [x] A ★ Chấp nhận, ghi thành ngoại lệ trong tài liệu kiến trúc
- [ ] B. Không chấp nhận; cần thiết kế lại

**E12. Feature 009 thêm hai file vào module `assessments`** (mở bài làm, mở đáp án) vì các cột đó nằm ở bảng `assessments`.

- [x] A ★ Đồng ý
- [ ] B. Đặt trong module `results`