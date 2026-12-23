# Câu hỏi cần Văn và Long trả lời

> **Trạng thái ngày 14/11/2026:** Văn và Long đã trả lời hết phần A đến E. Các câu chọn khác phương án giả định: A1, A4 (24 giờ thay cho 12 giờ), A6, B5, B7, B14, C3 (thêm dạng câu hỏi nhiều đáp án), C7, C9, C12, C14, C18, D8, D17, E8. E1 chọn phương án đề xuất A. Spec, plan và tài liệu liên quan đã được sửa theo; riêng dạng câu hỏi nhiều đáp án còn chờ sửa schema database.

> **Trạng thái ngày 22/11/2026:** Sprint 1 đã xong. Khi đối chiếu spec Sprint 2 (005 đến 008) với code Sprint 1 và với database, có thêm 15 câu ở **phần F** cuối file. Cả 15 câu đã được trả lời ngày 22/11 trong buổi họp nhóm. Các câu chọn khác phương án giả định: F2 (cắt ba story sang Sprint 3), F4 (câu nhiều đáp án có 2 đến 5 phương án), F10 (chưa code feature nào trước khi SRS v2 có số UC). Spec, plan, tasks, backlog và business rules đã được sửa theo. Phần A đến E không đổi.

> **Trạng thái ngày 01/12/2026:** Sprint 2 đã xong. Khi đối chiếu spec Sprint 3 (009 đến 012 và ba story dời từ Sprint 2) với code Sprint 2 và với database, có thêm 38 câu ở **phần G** cuối file, **chưa câu nào được trả lời**. G1 đến G3 cần trước buổi sprint planning của Sprint 3; G4 đến G20 cho Product Owner; G21 đến G38 cho Tech Lead. Spec, plan, tasks và bản nháp SRS v3 đang ghi phương án ★ của từng câu. Phần A đến F không đổi.

Các câu hỏi này gom từ spec và plan của 12 feature (`specs/001` đến `specs/012`). Trả lời xong thì spec mới được duyệt và nhóm mới bắt đầu code phần đó.

## Cách trả lời

- Mỗi câu chỉ cần tick một ô (bấm vào ô vuông trước phương án).
- Phương án có dấu ★ là phương án spec **đang giả định**. Nếu đồng ý với ★ thì có thể bỏ trống câu đó: không tick nghĩa là giữ ★.
- Muốn trả lời khác các phương án, ghi vào dòng "Ghi chú" ngay dưới câu.
- Dòng "Nếu chọn khác" cho biết phải sửa gì khi không chọn ★.
- Số trong ngoặc là feature liên quan, ví dụ (003) là `specs/003-classes-enrollment`.
- Phần A đến D: Long (Product Owner, Scrum Master, BA) và Văn (Tech Lead) cùng trả lời. Phần E: chỉ Văn (Tech Lead), có thể hỏi thêm Minh Hoàng về database.
- Thứ tự cần trả lời: phần A và B trước khi code Sprint 1; phần C trước 23/11; phần D trước 07/12; phần F trước task ghi ở từng câu (F1 và F2 trước buổi sprint planning của Sprint 2); phần G trước task ghi ở từng câu (G1 đến G3 trước buổi sprint planning của Sprint 3, G8 và G20 trước khi chấp nhận SRS v3).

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

## F. Sau Sprint 1: câu hỏi cho Sprint 2 (thêm ngày 22/11/2026)

Các câu này sinh ra khi rà spec, plan và tasks của 005 đến 008 sau khi Sprint 1 đã có code. F1 đến F9, F14 và F15 cho Product Owner; F10 đến F13 cho Tech Lead. Phương án ★ là điều spec hoặc plan **đang ghi**. Trước 22/11 phần lớn các điểm này nằm trong mục "Assumptions" của từng spec với chữ "to confirm" nhưng chưa có trong file này.

**F1. Dạng câu hỏi nhiều đáp án và thay đổi schema SCR-1 (005, 007, 008).** US-3.2 (Must) và BR8 đã gồm dạng này từ 14/11, nhưng `database/` chưa có giá trị `multiple_choice` và bảng `response_options`. SCR-1 mới là một mục trong `specs/005-question-bank/plan.md`, chưa có người nhận và ngày xong. 18 task (005 T061–T067, 007 T065–T069, 008 T022–T027) và 11 tiêu chí chấp nhận đang chờ. Cần trả lời trước sprint planning.

- [x] A ★ Làm trong Sprint 2: Minh Hoàng nhận SCR-1 thành một card và một pull request riêng, xong trước 27/11; trễ hơn thì 18 task này tự chuyển sang Sprint 3 (đúng như tasks.md đang ghi)
- [ ] B. Chuyển hẳn sang Sprint 3: Sprint 2 nghiệm thu với ba dạng câu hỏi; ghi rõ trong backlog rằng US-3.2 xong một phần

Ghi chú: trả lời ngày 22/11/2026.

**F2. Phạm vi Sprint 2 (005 đến 008).** Bốn feature có 240 task, trong đó 222 task không chờ SCR-1; tasks.md ghi mỗi task tối đa nửa ngày. Sáu người làm 10 ngày là 60 ngày công, nên chỉ vừa khi trung bình một task tốn khoảng 0,27 ngày. Thứ tự cắt đã ghi sẵn trong tasks.md: 005 US4 (retire, 4 task), 006 US5 (thay đề đã công bố, US-3.8 Could, 6 task), các phần chờ SCR-1. Bên trong các story Must chưa có vạch cắt. Cần trả lời trước sprint planning.

- [ ] A ★ Giữ nguyên phạm vi; quyết định cắt ở buổi backlog refinement giữa sprint theo thứ tự đã ghi
- [x] B. Cắt ngay từ đầu sprint: 005 US4 (retire), 005 US5 (lưu trữ câu hỏi), 006 US5 (thay đề) chuyển sang Sprint 3; còn khoảng 206 task
- [ ] C. Khác (ghi vào Ghi chú)

Ghi chú: trả lời ngày 22/11/2026.

**F3. "Xóa câu hỏi cũ" làm bằng lưu trữ (005).** Câu trả lời C3 nói "xóa câu cũ"; spec làm thành lưu trữ (ẩn, không xóa) vì câu đã dùng trong đề phải giữ cho lịch sử chấm (BR15). Cần trả lời trước 005 T055.

- [x] A ★ Đồng ý cả ba điểm: (1) lưu trữ thay cho xóa; (2) quyền author là đủ để lưu trữ, kể cả câu đã có phiên bản được duyệt; (3) không có nút khôi phục, lưu trữ nhầm thì tạo câu mới
- [ ] B. Đồng ý (1) và (3), nhưng câu đã có phiên bản được duyệt thì cần quyền manage mới lưu trữ được
- [ ] C. Khác (ghi vào Ghi chú)

Ghi chú: trả lời ngày 22/11/2026.

**F4. Câu nhiều đáp án: số phương án (005).** Chỉ áp dụng khi F1 chọn A.

- [ ] A ★ 2 đến 10 phương án, ít nhất một phương án đúng, được phép tất cả đều đúng; không chọn gì thì 0 điểm
- [x] B. Khác (ghi vào Ghi chú)

Ghi chú: trả lời ngày 22/11/2026. 2 đến 5 phương án; ít nhất một phương án đúng, được phép tất cả đều đúng; không chọn gì thì 0 điểm; chấm đúng hết mới có điểm.

**F5. Số lượt làm và cách lấy điểm của hoạt động tính điểm không phải đề thi (006).** Câu trả lời C7 chỉ nói về đề giữa kỳ, cuối kỳ và đề luyện tập. Cần trả lời trước 006 T011.

- [x] A ★ Weekly quiz tính điểm và hoạt động "other" tính điểm cũng chỉ có đúng 1 lượt; cách lấy điểm (cao nhất hoặc mới nhất, mặc định cao nhất) do giảng viên chọn và chỉ có tác dụng khi có lượt bổ sung theo ngoại lệ
- [ ] B. Weekly quiz tính điểm được nhiều lượt như đề luyện tập
- [ ] C. Khác (ghi vào Ghi chú)

Ghi chú: trả lời ngày 22/11/2026. Trả lời nguyên văn: "1 lượt thi thật, nhiều lần thi thử". Đã xác nhận lại: đề tính điểm chỉ 1 lượt; muốn thi thử thì giảng viên tạo một đề luyện tập riêng.

**F6. Trưởng bộ môn đọc đáp án của đề được trình duyệt (006).** FR-023 cho trưởng bộ môn đọc toàn bộ đề gồm đáp án, kể cả khi không dạy lớp đó và không có quyền trên ngân hàng câu hỏi. BR1 và BR17 giới hạn giảng viên trong lớp được phân công và ngân hàng được cấp quyền; chưa có dòng nào ghi ngoại lệ này. Cần trả lời trước 006 T037.

- [x] A ★ Đồng ý: duyệt đề thì phải đọc được đáp án; ghi ngoại lệ vào BR21 và thêm một tiêu chí chấp nhận
- [ ] B. Trưởng bộ môn chỉ đọc câu hỏi, không đọc đáp án

Ghi chú: trả lời ngày 22/11/2026.

**F7. Ba điểm nhỏ của đề kiểm tra (006).** Cần trả lời trước 006 T028 (công bố).

- [x] A ★ Giữ như spec: (1) đề nháp có câu hỏi mà phiên bản đã bị retire sau khi thêm vào đề vẫn trình duyệt và công bố được; (2) đề thay thế vẫn chép cả câu hỏi đã bị lưu trữ; (3) trưởng bộ môn không nhận thông báo khi giảng viên rút đề
- [ ] B. Đổi điểm (1): khi công bố, hệ thống từ chối đề có phiên bản đã retire
- [ ] C. Khác (ghi vào Ghi chú)

Ghi chú: trả lời ngày 22/11/2026.

**F8. Trộn thứ tự và hủy lượt làm (007).** Chi tiết của C18 và C9. Cần trả lời trước 007 T055 (thứ tự trộn) và trước các task hủy lượt làm của plan D11.

- [x] A ★ Giữ như spec: (1) trộn cả câu hỏi lẫn phương án; (2) áp dụng cho mọi đề, giảng viên không tắt được; (3) câu đúng/sai giữ nguyên thứ tự hai phương án; (4) lượt vừa hết giờ nhưng chưa kịp tự nộp (tối đa 30 giây) cũng bị hủy cùng đề; (5) sinh viên không nhận thông báo riêng cho lượt bị hủy, chỉ có thông báo hủy đề
- [ ] B. Khác (ghi vào Ghi chú)

Ghi chú: trả lời ngày 22/11/2026.

**F9. Chấm tự động: thời hạn có kết quả và ghi chú của câu A3 (008).** SC-001 ghi "có kết quả trong 30 giây khi hoạt động bình thường", SC-006 ghi "30 lượt, mỗi lượt 20 câu, chấm xong trong 60 giây"; 30 sinh viên cùng nộp chính là tải bình thường của hệ thống. Ghi chú tay ở câu A3 ("có điểm khi giáo viên muốn public") chưa được ghi vào feature nào. Cần trả lời trước 008 T007.

- [x] A ★ Một mức duy nhất: mọi lượt đã nộp có kết quả trong 60 giây với tải tới 30 lượt cùng lúc (sửa SC-001 theo SC-006). Ghi chú A3 hiểu là: chấm ngay khi nộp, sinh viên chỉ thấy điểm khi giảng viên công bố (feature 009), 008 không đổi
- [ ] B. Giữ 30 giây cho mọi trường hợp (sửa SC-006)
- [ ] C. Khác (ghi vào Ghi chú)

Ghi chú: trả lời ngày 22/11/2026.

**F10. SRS cho Sprint 2 (005 đến 008).** Cả bốn spec ghi "các use case của Sprint 2 chưa có số UC (chưa viết SRS version 2)". Constitution yêu cầu spec nêu số UC và lấy SRS làm gốc. Tech Lead và Product Owner cùng trả lời.

- [ ] A ★ Viết phần mở rộng SRS (F3.1 đến F5.1) trong tuần đầu Sprint 2 như kế hoạch; khi SRS v2 được duyệt thì thêm số UC vào bốn spec. Code được bắt đầu trước đó vì tiêu chí chấp nhận đã lấy từ backlog và business rules
- [x] B. Chưa code feature nào trước khi SRS v2 có số UC

Ghi chú: trả lời ngày 22/11/2026.

**F11. Tìm giảng viên trong hộp thoại cấp quyền ngân hàng (005).** Plan cũ dùng `GET /api/users?role=LECTURER`, nhưng Sprint 1 đã làm endpoint này chỉ cho Admin, nên giảng viên có quyền manage (câu A6) sẽ bị 403. Plan đã sửa ngày 22/11 theo phương án A. Cần trả lời trước 005 T068.

- [x] A ★ Thêm một endpoint hẹp của 005: `GET /api/question-banks/:bankId/grant-candidates?search=`, cho Admin và người có quyền manage trên ngân hàng đó, chỉ trả tên, mã, email của giảng viên đang hoạt động
- [ ] B. Mở `GET /api/users?role=LECTURER` của feature 002 cho mọi giảng viên

Ghi chú: trả lời ngày 22/11/2026.

**F12. Trang duyệt đề của trưởng bộ môn (006).** Plan cũ dùng địa chỉ theo mã yêu cầu duyệt nhưng không có endpoint đọc một yêu cầu; tải lại trang sau khi đề bị rút thì không hiện được thông báo (AC-006-US3-12). Plan đã sửa ngày 22/11 theo phương án A. Cần trả lời trước 006 T041.

- [x] A ★ Địa chỉ theo mã đề (`/exam-approvals/:assessmentId`), dùng endpoint đọc đề đã có; không thêm endpoint
- [ ] B. Giữ địa chỉ theo mã yêu cầu và thêm `GET /api/assessment-approvals/:approvalId`

Ghi chú: trả lời ngày 22/11/2026.

**F13. Bốn luật dữ liệu chỉ do ứng dụng giữ (005 đến 008).** Constitution II ghi luật về dữ liệu nằm ở database. Bốn chỗ hiện chỉ có ứng dụng chặn: không tạo kết quả cho lượt đã hủy (008), đề đã công bố không sửa tiêu đề và giờ (006), câu hỏi đã lưu trữ không được chọn vào đề (005, 006), không lưu câu trả lời khi đề đã hủy (007). Bảng "Complexity Tracking" của bốn plan đang ghi "không có gì cần giải trình". Thêm một điểm cùng loại: đáp án điền khuyết chỉ gồm khoảng trắng hiện được chấp nhận (005) và sẽ khớp với câu trả lời để trống khi chấm (008).

- [x] A ★ Chấp nhận cho MVP: ghi bốn chỗ này thành ngoại lệ trong Complexity Tracking của từng plan; riêng đáp án toàn khoảng trắng thì 005 từ chối khi lưu (`validateAnswerKey`)
- [ ] B. Đưa vào database cùng đợt với SCR-1 (Minh Hoàng)

Ghi chú: trả lời ngày 22/11/2026.

**F14. "Lớp đã đóng thì chỉ đọc" chưa có trong business rules (003, 004, 006, 009, 011).** Quyết định A5 ngày 13/11 nói: trong lớp đã đóng không công bố hay phát hành thêm gì. 11 tiêu chí chấp nhận ở 5 feature kiểm điều này (AC-003-US2-05, -10, AC-003-US4-11, AC-004-US2-12, AC-004-US3-12, AC-006-US1-10, AC-009-US1-09, AC-009-US2-09, AC-009-US3-07, AC-011-US3-07, AC-011-US6-06), nhưng `docs/requirements/business-rules.md` không có rule nào nói về lớp đã đóng. Trước 22/11, 10 trong 11 tiêu chí ghi `Rules: none`, nên nếu khách hàng đổi quyết định này thì `specs/traceability.md` không dẫn tới chúng. (AC-003-US2-06 nói về việc đổi trạng thái lớp, không thuộc quyết định này.)

- [x] A. Ghi quyết định 13/11 thành một dòng "Decisions" dưới BR16 (giảng viên phụ trách là người công bố), rồi cho 11 tiêu chí trích BR16
- [ ] B. Thêm một rule mới BR24 "Trạng thái lớp học" (nháp, đang hoạt động, đã đóng và việc được làm ở mỗi trạng thái), rồi cho 11 tiêu chí trích BR24
- [ ] C. Giữ nguyên: coi đây là chi tiết của từng feature, không phải business rule

Ghi chú: Văn chọn A ngày 22/11/2026; đã ghi vào business-rules.md và các tiêu chí đã trích rule.

**F15. "Kết quả của lượt làm bị hủy không được tính" chưa có trong business rules (008, 009, 010).** Quyết định E1 ngày 14/11 (trạng thái hủy đọc từ lượt làm, kết quả cũ giữ nguyên nhưng không tính, không chấm lại, không phúc khảo). BR6 chỉ nói lượt bị hủy vẫn tính là một lượt đã dùng; BR8 chỉ nói "điểm 0 khác với chưa chấm hoặc đã hủy". Bốn tiêu chí kiểm quyết định này đang ghi `Rules: none` (AC-008-US3-09, AC-009-US3-08, AC-010-US2-10, AC-010-US3-05); AC-010-US4-09 trích BR8.

- [x] A. Ghi quyết định 14/11 thành một dòng "Decisions" dưới BR8, rồi cho bốn tiêu chí trên trích BR8
- [ ] B. Ghi dưới BR10 (công bố kết quả) thay cho BR8
- [ ] C. Giữ nguyên

Ghi chú: Văn chọn A ngày 22/11/2026; đã ghi vào business-rules.md và các tiêu chí đã trích rule.

## G. Sau Sprint 2: câu hỏi cho Sprint 3 (thêm ngày 01/12/2026)

Các câu này sinh ra khi rà spec, plan và tasks của 009 đến 012 và ba story dời từ Sprint 2 (005 story 4 và 5, 006 story 5) sau khi Sprint 2 đã có code. G1 đến G3 cần trả lời ở buổi sprint planning của Sprint 3. G4 đến G20 cho Product Owner (Long, Văn cùng trả lời). G21 đến G38 cho Tech Lead (Văn; G28, G29, G31 và G36 có thể hỏi thêm Minh Hoàng và Kiên). Phương án ★ là điều spec, plan hoặc bản nháp SRS v3 (`docs/requirements/srs-v3.md`) **đang ghi**; không tick nghĩa là giữ ★. Số task ghi ở cuối mỗi câu là task đầu tiên phụ thuộc vào câu trả lời.

**Đã trả lời ngày 05/12/2026** (trong Doc câu trả lời, phương án được chọn đánh dấu bằng gạch ngang; G21 đến G23 không đánh dấu nên giữ ★). Tám câu đổi khỏi ★: G4 B, G8 C, G11 C, G14 B, G15 B, G18 B, G19 B, và G13 giữ A nhưng cho phép cắt phần nhắc hạn nếu Sprint 3 trễ. Spec, plan, tasks của 005, 006, 009 đến 012, SRS v3 và sơ đồ đã sửa theo các câu trả lời này trên nhánh `docs/sprint-3-decisions`.

### Trước buổi sprint planning

**G1. Điều kiện bắt đầu code của Sprint 3 (009 đến 012).** F10 ngày 22/11 quyết định cho Sprint 2: chưa code feature nào trước khi SRS có số UC. tasks.md của 009 đến 012 đang lặp lại điều này với SRS v3 (task 3.3, 7 và 8/12), trong khi 3.6 và 3.7 bắt đầu ngày 9/12.

- [x] A ★ Giữ luật cũ: chưa code 009 đến 012 trước khi SRS v3 được Product Owner chấp nhận
- [ ] B. Cho code từ 7/12 với số UC của bản nháp SRS v3

Nếu chọn khác: sửa dòng "Format" trong bốn tasks.md và mục "Still open" của SRS v3.

Ghi chú: Long đề xuất A. Trả lời ngày 05/12/2026.

**G2. Thứ tự cắt trong task 3.7 (010).** Sheet kế hoạch ghi phương án dự phòng của 3.7 là "exceptions become Should-have". Backlog xếp US-4.5 (ngoại lệ: thêm giờ, thêm lượt, hủy lượt) là Could và ba story phúc khảo là Should; tasks.md cắt story ngoại lệ trước, rồi tới chấm lại. Câu trong Sheet đọc như nâng ngoại lệ lên chứ không phải cắt.

- [x] A ★ Nếu trễ: cắt ngoại lệ (US-4.5) trước, rồi chấm lại (US-5.9); gửi và quyết định phúc khảo đi cùng nhau
- [ ] B. Giữ ngoại lệ, cắt chấm lại trước (vì thi bù là tình huống gặp nhiều hơn)

Nếu chọn khác: đổi thứ tự phase 5 và 6 trong tasks.md của 010; T065 đi cùng story ngoại lệ. Dù chọn gì cũng nên sửa câu dự phòng của 3.7 trong Sheet cho rõ.

Ghi chú: Long đề xuất A. Trả lời ngày 05/12/2026.

**G3. Ai làm hai trang và phần test của 012.** Sheet chỉ ghi một người cho task 3.9 (Kiên, backend; Kiên còn làm 3.6 tới 10/12). tasks.md của 012 có 9 task frontend, 1 task thiết kế và 9 task của tester.

- [x] A ★ Một bạn frontend và tester nhận phần của mình (bảng "Suggested split" đang giả định vậy)
- [ ] B. Kiên làm cả trang: khi đó áp dụng vạch cắt của 012 ngay từ đầu (bỏ các ca test trùng, bỏ nút "Copy command", rồi tới nút "Start backup")

Ghi chú: Long đề xuất A. Trả lời ngày 05/12/2026.

### Product Owner

**G4. Kết quả của đề bị hủy sau khi sinh viên đã nộp (009, 010).** Đề đã công bố có thể bị hủy; từ Sprint 3 nó còn tự bị hủy khi đề thay thế được công bố (US-3.8). Sinh viên đã nộp vẫn giữ lượt làm và điểm ở đề cũ. Cần trả lời trước 009 T011, T021, T037, T044 và 010 T010, T033.

- [ ] A ★ Vẫn công bố được điểm và sinh viên vẫn gửi phúc khảo được; không mở bài làm, không mở đáp án, không có cột trong file Excel, không chấm lại và không ghi ngoại lệ cho đề đó
- [x] B. Không công bố gì của đề đã hủy; kết quả chỉ giảng viên xem
- [ ] C. Đề đã hủy vẫn như đề đang công bố ở mọi chỗ (công bố, mở đáp án, cột Excel, chấm lại)

Nếu chọn khác: B thêm một chỗ từ chối ở "Publish results" và ở yêu cầu phúc khảo, thêm một tiêu chí. C bỏ kiểm tra "đề đang công bố" ở phần mở đáp án, chấm lại, ngoại lệ và thêm cột Excel.

Ghi chú: B — sạch nghiệp vụ, nhất quán với Excel/regrade/release, tránh lộ câu hỏi sang đề thay thế và chi phí thêm chỉ là 2 dòng kiểm tra trạng thái. Trả lời ngày 05/12/2026.

**G5. Giảng viên có còn đọc được lượt làm đã bị hủy không? (009)** Lượt bị hủy thì kết quả không tính và sinh viên thấy không có điểm. Cần trả lời trước 009 T008.

- [x] A ★ Giảng viên của lớp vẫn thấy bài làm và các phiên bản kết quả như một bản ghi, kèm dòng "This attempt was cancelled. Its result does not count."
- [ ] B. Giảng viên chỉ thấy dòng thông báo

Nếu chọn khác: `getAttemptResult` không trả câu nào cho lượt đã hủy; T008 và T016 đổi.

Ghi chú: Trả lời ngày 05/12/2026.

**G6. Luật tính điểm của lượt thi bù trong quiz luyện tập (009).** BR6 nói ngoại lệ "thêm lượt" ghi rõ luật tính điểm; quiz luyện tập thì lấy điểm cao nhất. Cần trả lời trước 009 T005.

- [x] A ★ Luật ghi trong ngoại lệ thắng cho riêng sinh viên đó ("latest" có thể thay "highest"); các view của database đang làm vậy
- [ ] B. Quiz luyện tập luôn lấy điểm cao nhất

Nếu chọn khác: gửi yêu cầu đổi hai view cho người giữ database.

Ghi chú: khớp sẵn database. Trả lời ngày 05/12/2026.

**G7. Hai lượt làm cùng điểm cao nhất (009).** Cần trả lời trước 009 T005.

- [x] A ★ Lượt làm sau được đánh dấu "Counts" (điểm như nhau); database đang làm vậy
- [ ] B. Lượt làm trước

Nếu chọn khác: cùng yêu cầu đổi view như G6.

Ghi chú: khớp sẵn database. Trả lời ngày 05/12/2026.

**G8. Một hay hai use case cho việc mở bài làm và mở đáp án (009).** Sơ đồ có một use case UC-49 "Release correct answers". BR10 và US-5.4 có hai hành động riêng: mở bài làm của sinh viên, và mở đáp án đúng. Cần trả lời trước khi chấp nhận SRS v3.

- [ ] A ★ UC-49 gồm cả hai; mở bài làm là luồng thay thế 1a (bản nháp SRS v3 đang viết vậy)
- [ ] B. Thêm use case "Release student responses" bên cạnh UC-49
- [x] C. Đổi tên UC-49 thành "Release responses and answers"

Nếu chọn khác: chỉ sửa tài liệu (SRS v3, Use Case Diagram 3, đầu spec 009); không đổi code.

Ghi chú: sửa rất nhẹ nhưng giúp sơ đồ Use Case & SRS v3 nhất quán, sạch sẽ khi nộp báo cáo/bảo vệ đồ án. Trả lời ngày 05/12/2026.

**G9. Hai điểm xác nhận nhỏ của trang xem lại bài (009).** (a) Trang xem lại đánh số câu theo thứ tự của giảng viên, cả với sinh viên, dù lúc làm bài sinh viên thấy thứ tự xáo trộn. (b) Câu nhiều đáp án theo đúng ba mức như các dạng khác: ô đã tick hiện khi mở bài làm; đáp án đúng và điểm từng câu hiện khi mở đáp án. Cần trả lời trước 009 T008 và T061.

- [x] A ★ Đúng cả hai
- [ ] B. Sinh viên thấy thứ tự như lúc làm bài (ghi vào Ghi chú nếu đổi điểm b)

Nếu chọn khác: module `results` phải đọc khóa thứ tự của module `attempts`.

Ghi chú: Trả lời ngày 05/12/2026.

**G10. Hạn 7 ngày phúc khảo tính theo từng lượt làm (010).** Một sinh viên có thể có nhiều lượt làm của một đề (quiz luyện tập, hoặc đề thi có lượt thi bù), mỗi lượt có kết quả riêng. Cần trả lời trước 010 T010.

- [x] A ★ Tính riêng cho từng lượt, từ lần công bố đầu tiên của kết quả lượt đó (BR13 nói "kết quả đã công bố của chính mình")
- [ ] B. Tính một lần cho cả đề, từ lần công bố đầu tiên của bất kỳ kết quả nào của sinh viên

Nếu chọn khác: phép kiểm hạn đọc lần công bố sớm nhất trên mọi lượt của sinh viên; AC-010-US1-04, -09, -10, -11 đổi lời.

Ghi chú: bảo vệ quyền phúc khảo cho các lượt thi bù, khớp cấu trúc dữ liệu và 0 tốn công sửa. Trả lời ngày 05/12/2026.

**G11. Ngoại lệ trong lớp đã đóng (010).** Quyết định 13/11 nói lớp đã đóng không công bố gì mới, nhưng phúc khảo, sửa điểm và chấm lại vẫn làm được. Quyết định không nhắc tới ngoại lệ. Cần trả lời trước 010 T044.

- [ ] A ★ Không từ chối ngoại lệ trong lớp đã đóng: lượt thêm đằng nào cũng không bắt đầu được ở đó, thêm giờ chỉ có nghĩa với lượt đang chạy, còn hủy lượt là sửa bản ghi
- [ ] B. Từ chối mọi ngoại lệ trong lớp đã đóng
- [x] C. Chỉ cho hủy lượt

Nếu chọn khác: thêm một phép kiểm và một câu từ chối trong service ngoại lệ, một hoặc hai tiêu chí mới ở story 4.

Ghi chú: cân bằng hoàn hảo giữa kỷ luật "lớp đóng chỉ đọc với cái mới" (chặn tạo ngoại lệ vô dụng) và nhu cầu hậu kiểm kết quả (vẫn cho hủy lượt), chi phí code gần như bằng 0. Trả lời ngày 05/12/2026.

**G12. Ba giả định nhỏ từ 14/11 chưa được xác nhận (010).** (a) Khi chấp nhận phúc khảo, giảng viên được sửa điểm của bất kỳ câu nào trong lượt làm, kể cả khi yêu cầu chỉ nêu một câu. (b) Lượt nộp sau khi đã chấm lại được chấm bằng đáp án đã sửa ngay từ đầu. (c) Ngoại lệ chỉ ghi cho đề đang công bố. Cần trả lời trước 010 T019 (a), T031 (b), T044 (c).

- [x] A ★ Cả ba như đang viết
- [ ] B. Đổi một điểm (ghi rõ điểm nào vào Ghi chú)

Nếu chọn khác: đổi (a) thì hộp thoại quyết định chỉ có một ô điểm khi yêu cầu nêu một câu, AC-010-US2-02 đổi.

Ghi chú: Trả lời ngày 05/12/2026.

**G13. Chi tiết của nhắc hạn (011).** D17 chỉ trả lời "có, cần nhắc hạn". Spec chọn cách hiểu đơn giản nhất. Cần trả lời trước 011 T057.

- [x] A ★ Mỗi đề một lần nhắc, tạo khi còn 24 giờ hoặc ít hơn, cho mọi đề đã công bố (luyện tập và có tính điểm), gửi cho sinh viên đang ghi danh active và chưa nộp; hệ thống kiểm 5 phút một lần; không nhắc cho khung giờ riêng (thêm giờ, thi bù)
- [ ] B. Như A nhưng chỉ cho đề có tính điểm
- [ ] C. Thêm lần nhắc thứ hai gần giờ đóng (ví dụ còn 1 giờ)

Nếu chọn khác: B đổi một điều kiện và AC-011-US6-01. C thêm sự kiện thứ hai cho mỗi đề và phá "đúng một lần" (AC-011-US6-04). Cần nói thêm: nếu trễ, có được cắt phần nhắc hạn mà US-6.4 vẫn tính là xong không? "Done when" của US-6.4 đang nêu nhắc hạn, nên cắt thì phải sửa dòng đó.

Ghi chú: Nếu Sprint 3 trễ, cho phép cắt phần nhắc hạn và bỏ mệnh đề nhắc hạn khỏi Done-when của US-6.4. Trả lời ngày 05/12/2026.

**G14. Nhãn "Upcoming" trên trang "My progress" (011).** Trên trang "Assessments" (007, đã làm) "Upcoming" nghĩa là chưa mở. Trên "My progress" nó nghĩa là chưa nộp và chưa đóng, tức gồm cả đề đang mở. Cần trả lời trước 011 T055 và T038.

- [ ] A ★ Giữ đúng chữ của US-6.1: Submitted, Missing, Upcoming, thêm In progress
- [x] B. Đề đã mở thì ghi "Open"; "Upcoming" chỉ dùng trước giờ mở

Nếu chọn khác: AC-011-US4-04 đổi lời; `MyProgressPage` và unit test đổi; backend không đổi.

Ghi chú: tránh lỗi UX rất dễ bị bắt bẻ khi demo, chi phí sửa gần như bằng 0 và không đụng backend. Trả lời ngày 05/12/2026.

**G15. Thông báo về đề mở ra trang nào cho sinh viên? (011)** "New assessment", "Assessment cancelled" và "Deadline reminder" đang mở trang lớp. Trang lớp của sinh viên chỉ có học liệu và (từ 011) announcement, không có danh sách đề. Cần trả lời trước 011 T052 và T013.

- [ ] A ★ Trang lớp (AC-011-US1-10, AC-011-US6-09)
- [x] B. Trang "Assessments" (`/my-assessments`), nơi sinh viên bấm Start được

Nếu chọn khác: sửa mệnh đề cuối của hai tiêu chí trên, ba dòng trong data-model.md mục 3 và `notification-text.ts`. Nhỏ.

Ghi chú: Cải thiện User Experience, chi phí thay đổi không nhiều. Trả lời ngày 05/12/2026.

**G16. Hai trang của sinh viên cho cùng các đề (011, 007).** "Assessments" (US-4.1) và "My progress" (US-6.1) cùng liệt kê các đề đã công bố. Cần trả lời trước 011 T034.

- [x] A ★ Hai trang, hai việc. "Assessments": tôi có làm được không (Upcoming, Open, Closed; số lượt; Start, Resume). "My progress": tôi đã làm chưa (Submitted, In progress, Missing, Upcoming; điểm đã công bố; "x of y submitted" theo lớp), không có số lượt và không có nút Start
- [ ] B. Gộp một trang: "Assessments" thêm trạng thái tiến độ và điểm, bỏ "My progress"

Nếu chọn khác: US-6.1 được làm bằng cách sửa một màn hình Must đã làm và đã test của 007; story 4 của 011 chỉ còn một thay đổi backend trong module `attempts`.

Ghi chú: tách bạch rõ ràng hai luồng nghiệp vụ. Trả lời ngày 05/12/2026.

**G17. Admin có được đọc lý do của mọi dòng audit không? (012, 006, 009, 010)** Mỗi dòng audit có thể mang lý do: câu giảng viên gõ khi hủy đề, từ chối đề thi, sửa điểm, quyết định phúc khảo hoặc chấm lại. Một lý do như "đáp án câu 3 sai, B mới đúng" cho Admin biết về câu hỏi và đáp án, trong khi BR12 nói vai trò Admin không được xem đáp án, bài làm hay việc chấm. D20 mới quyết định là điểm không nằm trong audit. Cần trả lời trước 012 T011 và các task audit của 009, 010.

- [x] A ★ Lý do được lưu và hiện đúng như đã gõ (spec, plan và code 006 đang làm vậy)
- [ ] B. Các dòng audit về duyệt đề, sửa điểm, quyết định phúc khảo và chấm lại không mang lý do; lý do nằm ở nơi giảng viên đọc (lịch sử duyệt, lịch sử kết quả)
- [ ] C. Lý do vẫn lưu nhưng trang audit ẩn nó với các loại dòng đó

Nếu chọn khác: B thì 010 bỏ `reason` khỏi ba hành động audit, 006 sửa code ở `assessment-approvals.service.ts`, AC-012-US1-09 đổi lời. C thì `AuditLogService` che theo hành động, thêm một tiêu chí.

Ghi chú: Trả lời ngày 05/12/2026.

**G18. Ô lọc "Kind of change" của trang audit có gì? (012)** UC-23 cho Admin lọc theo loại thay đổi. Tài liệu đang đưa 13 loại bản ghi. Danh sách Product Owner xác nhận (D21) lại chia thành 7 nhóm, và hai cách không khớp: "công bố kết quả", "mở bài làm", "mở đáp án" được lưu là dòng về đề, nên Admin chọn "Results" sẽ không thấy việc công bố kết quả. Cần trả lời trước 012 T005 và T042.

- [ ] A ★ 13 loại bản ghi, đúng như đang lưu
- [x] B. 7 nhóm của bảng ở story 2 (Accounts and roles; Enrollment and teaching; Publication of materials; Question banks; Assessments; Results; Operations)

Nếu chọn khác: client giữ danh sách hành động theo nhóm và `GET /api/audit-logs` nhận một danh sách hành động (đổi contract, DTO, T005, T006, T009, T011).

Ghi chú: 012 chưa code nên đổi lúc này rất rẻ, giúp giao diện Admin gọn (7 nhóm thay vì 13 tên bảng kỹ thuật) và tránh lỗi logic hiển thị "lọc Results nhưng mất dòng Publish results". Trả lời ngày 05/12/2026.

**G19. Việc ngưng dùng (retire) một phiên bản câu hỏi có được ghi lại người làm và thời điểm không? (005)** Theo plan hiện tại, retire không ghi gì: bảng `question_versions` không có cột người retire hay thời điểm, và không có dòng audit. Cũng plan đó ghi audit cho việc lưu trữ câu hỏi. BR15 yêu cầu ghi lại thay đổi quan trọng kèm người làm và thời điểm. Cần trả lời trước 005 T041.

- [ ] A ★ Không ghi lại việc retire (plan hiện tại)
- [x] B. Một dòng audit `question_version.retire` với mã ngân hàng và mã câu hỏi, không có nội dung câu hỏi (không đổi schema; thêm khoảng một giờ ở T041 và một ca ở T040). Đây là phương án được đề xuất: với A, sau này không ai nói được ai đã ngưng dùng một phiên bản.

Ghi chú: Chi phí tương đối nhỏ, giải quyết vấn đề truy vết. Trả lời ngày 05/12/2026.

**G20. Hai use case mới và sơ đồ use case (011, 012).** Bản nháp SRS v3 thêm UC-62 "Send deadline reminder" (Scheduler khởi động, giống UC-41) và UC-63 "View class announcements" (phần đọc của UC-58, có actor và chỗ từ chối khác). Ngày 01/12 hai use case này đã được vẽ thêm vào Use Case Diagram 3, và UC-25 "Restore data" ở Use Case Diagram 1 có ghi chú rằng khôi phục là quy trình chạy script trên máy chủ (D22). Cần trả lời trước khi chấp nhận SRS v3.

- [x] A ★ Nhận cả hai số và hai hình đã sửa
- [ ] B. Chỉ nhận UC-62; việc đọc announcement gộp vào UC-58 như một luồng thay thế và bỏ elip "View class announcements"

Nếu chọn khác: sửa bảng 3.1, 3.2 và một bảng use case trong SRS v3, đầu spec 011 và Use Case Diagram 3.

Ghi chú: Trả lời ngày 05/12/2026.

### Tech Lead

**G21. Tạo đề thay thế trong lớp đã đóng (006).** Plan D8 trước đây không nói gì. Bản sửa 01/12 đã ghi từ chối 409 `assessments_class_closed` vào D8, contract, T047 và T048, vì FR-009 từ chối mọi đề mới trong lớp đã đóng và đề thay thế ở đó không bao giờ công bố được. Cần trả lời trước 006 T047.

- [x] A ★ Từ chối, giống `createDraft`
- [ ] B. Cho tạo bản nháp; việc công bố đằng nào cũng bị database từ chối

Nếu chọn khác: bỏ ca lớp đã đóng khỏi T047 và T048, bỏ câu trong D8 và dòng từ chối trong contract.

Ghi chú: Không tick nên giữ ★. Trả lời ngày 05/12/2026.

**G22. Tiêu đề trong hai dòng "Replaces: …" và "Replaced by: …" (006).** API chỉ trả mã. Cần trả lời trước 006 T050.

- [x] A ★ Client đọc đề được liên kết bằng `GET /api/assessments/:assessmentId` sẵn có (không đổi contract; thêm một request cho mỗi dòng)
- [ ] B. `AssessmentSummary` thêm `replaces: { id, title } | null` và `replacedBy: { id, title } | null` (đổi contract)

Ghi chú: Không tick nên giữ ★. Trả lời ngày 05/12/2026.

**G23. Thay thế lần thứ hai trên màn hình (006, AC-006-US5-03).** Cần trả lời trước 006 T071.

- [x] A ★ Không hiện "Replace" khi đề đã có đề thay thế; dòng "Replaced by: …" mở đề thay thế. Server vẫn trả 409 `uq_assessments_replaces`
- [ ] B. Vẫn hiện "Replace"; khi nhận 409 thì client mở đề thay thế đang có

Ghi chú: Không tick nên giữ ★. Trả lời ngày 05/12/2026.

**G24. Hai câu thông báo lỗi mới (005, 006).** Plan có mã `question_archived` và `assessment_not_published` nhưng chưa có câu chữ. Bản sửa 01/12 ghi: "This question is archived. It takes no new version and no approval." và "Only a published assessment can be replaced." Cần trả lời trước 005 T057 và 006 T048.

- [x] A ★ Dùng hai câu này
- [ ] B. Câu khác (ghi vào Ghi chú)

Ghi chú: Trả lời ngày 05/12/2026.

**G25. Một thông báo khi công bố đề thay thế (006, 011).** Cần trả lời trước 006 T049.

- [x] A ★ Một thông báo "đã công bố" (mang `replacesAssessmentId`); 011 viết câu chữ là đề thay thế. Không có thông báo riêng cho đề gốc bị hủy
- [ ] B. Thêm một thông báo "đã hủy" cho đề gốc

Nếu chọn khác: T047 chờ hai sự kiện, T049 gọi `notify` hai lần, 011 phải biết nó nhận cái nào.

Ghi chú: Trả lời ngày 05/12/2026.

**G26. Mã lỗi cho lớp đã đóng (009, 011).** Hiện có ba mã: `class_closed` (nhập danh sách lớp, học liệu), `material_publications_class_closed`, và mã của database `assessments_class_closed` (module `assessments`). Contract của 009 ghi `class_closed` cho việc công bố kết quả và hai lần mở; 011 ghi `class_closed` cho announcement. Cần trả lời trước 009 T018, T042 và 011 T027.

- [x] A ★ `class_closed` cho tất cả, câu "The class is closed. It is read-only."
- [ ] B. `class_closed` trong `results` và `notifications`; `assessments_class_closed` cho hai lần mở (mỗi module một mã)

Ghi chú: Trả lời ngày 05/12/2026.

**G27. Thêm bốn luật chỉ do ứng dụng giữ (009, 011).** "Mở một lần", "chỉ mở cho đề đang công bố", "lớp đã đóng từ chối công bố kết quả và mở đáp án" (009) và "lớp đã đóng từ chối announcement" (011) không có luật ở database. F13 đã chấp nhận loại khoảng trống này cho Sprint 2. Cần trả lời trước 009 T021, T044 và 011 T027.

- [x] A ★ Chấp nhận cho MVP; đã ghi trong Complexity Tracking của hai plan; ứng dụng đọc dòng lớp `FOR SHARE` trong transaction
- [ ] B. Nhờ người giữ database thêm chốt (trigger trên bốn cột release, trên `results`, và trên `announcements`)

Nếu chọn khác: có thay đổi schema trước các task trên; mã 409 thành tên luật của trigger.

Ghi chú: Trả lời ngày 05/12/2026.

**G28. Thêm dữ liệu vào lớp seed `SE101-A` (009, 011).** 009 T003 thêm AS3 "Week 2 test" (đã công bố, đã đóng, hai lượt đã nộp có kết quả). 011 T002 thêm AS4 (đã công bố, đã đóng), announcement AN1 và hai thông báo. S1 và S2 có thêm thẻ trên "My assessments", L1 thêm dòng trong tab đề. Các journey của Sprint 2 chọn theo tiêu đề; chưa thấy journey nào đếm số đề của lớp. Cần trả lời trước 009 T003 và 011 T002.

- [x] A ★ Thêm vào `SE101-A`; hai task đó chạy lại API test và journey của Sprint 1 và 2. 009 T003 merge trước và merge riêng, vì 010 và 011 dựa trên AS3
- [ ] B. Một lớp seed riêng cho dữ liệu của Sprint 3

Ghi chú: Trả lời ngày 05/12/2026.

**G29. Phiên bản thứ hai đã duyệt của câu Q3 trong seed (010).** Quickstart và journey `regrade.spec.ts` cần một phiên bản đã duyệt, đã sửa đáp án của câu seed Q3. Cần trả lời trước 010 T003.

- [x] A ★ T003 thêm vào seed (file seed có thêm danh sách phiên bản tùy chọn) và chạy lại journey của 005, 006, vì Q3 khi đó có hai phiên bản đã duyệt
- [ ] B. Giữ nguyên seed; journey tự tạo và duyệt phiên bản 2 qua các trang của 005 (L2 lưu, L1 duyệt), qua đó cũng cho thấy cả đường sửa đáp án

Nếu chọn khác: T003 gần như không còn gì; T037 và quickstart phần C thêm ba bước.

Ghi chú: Trả lời ngày 05/12/2026.

**G30. `ListPager` và `formatMarks` (009).** Cả hai nằm trong `features/assessments`; `features/attempts` có `formatMarks` riêng. Một thư mục feature không được import thư mục feature khác. Cần trả lời trước 009 T006.

- [x] A ★ 009 giữ bản sao nhỏ của riêng mình
- [ ] B. Thêm một task chuyển chúng sang `shared/ui` trước (đụng tới 006 và 007)

Ghi chú: Trả lời ngày 05/12/2026.

**G31. Chấm lần đầu và chấm lại xảy ra cùng lúc (010, 008).** Job chấm điểm chấm các lượt đã nộp 10 giây một lần, trong transaction riêng. Nếu nó đọc các quyết định chấm lại khi một lần chấm lại đang mở, nó ghi phiên bản 1 bằng đáp án cũ sau khi lần chấm lại đã tìm xong kết quả; lượt đó giữ đáp án sai và không gì sửa lại, vì không chọn được cùng một phiên bản hai lần. Đây là đề xuất của bản sửa 01/12, chưa phải điều đã duyệt. Cần trả lời trước 010 T031 (task này sửa một file của 008).

- [x] A ★ (đã ghi vào plan D7 bước 2 như một đề xuất) Lần chấm lại khóa dòng item `FOR UPDATE`; `loadGradingInput` đọc các item `FOR SHARE` trước khi đọc quyết định
- [ ] B. Không khóa; trang chấm lại hiện số lượt chưa mang quyết định, và có thao tác sửa lại

Nếu chọn khác: bỏ D7 bước 2 và ca "cùng lúc" của T029, thêm thao tác sửa.

Ghi chú: Trả lời ngày 05/12/2026.

**G32. Câu nhiều đáp án so theo vị trí khi chấm lại (010).** Phiên bản đã sửa có các dòng phương án riêng, nên ô đã tick được so theo vị trí trong danh sách, và phiên bản sửa có số phương án khác thì bị từ chối. Điều này đã đúng với câu một đáp án và đúng/sai (FR-016). Cần trả lời trước 010 T064.

- [x] A ★ Câu nhiều đáp án cũng vậy
- [ ] B. So theo nội dung phương án

Nếu chọn khác: `translateAnswer` và câu từ chối đổi; sửa một lỗi chính tả trong phương án sẽ làm lệch phép so.

Ghi chú: Trả lời ngày 05/12/2026.

**G33. Thêm `makeupUntil` vào contract của 007 (010 T065).** Danh sách đề của sinh viên (007) chỉ hiện "Start" khi chính đề đang mở, nên sinh viên có khung thi bù sau giờ đóng không có cách nào bắt đầu. Cần trả lời trước 010 T065; thiếu nó thì journey T051 không qua được.

- [x] A ★ `StudentAssessment` thêm `makeupUntil` và `state` là `open` trong khung đó; hai hàm của module `attempts` và một trang đổi
- [ ] B. Một mục riêng trên danh sách ("Make-up attempts") với endpoint riêng

Nếu chọn khác: thêm một endpoint và một khối trên trang. Người giữ 007 cần đồng ý thay đổi.

Ghi chú: Trả lời ngày 05/12/2026.

**G34. Giới hạn thời gian của transaction chấm lại (010, 001).** `PrismaService.transaction` không truyền tùy chọn, nên Prisma kết thúc transaction tương tác sau 5 giây. Chấm lại 30 lượt khoảng 250 câu lệnh, có lẽ vừa; lớp 150 đến 200 (mục tiêu mở rộng) có thể không. Con số 250 là ước lượng từ plan, chưa đo. Cần trả lời trước 010 T033.

- [x] A ★ Giữ mặc định; T054 đo với 30 lượt
- [ ] B. Cho `PrismaService.transaction` một tham số timeout tùy chọn và dùng 30 giây cho chấm lại

Ghi chú: Trả lời ngày 05/12/2026.

**G35. Một hay hai class cho thông báo (011).** Phần đọc thông báo và job nhắc hạn cần `PrismaService` và `DbClock`. `NotificationsService` hiện không có constructor và được tạo bằng `new NotificationsService()` trong bốn file unit test của 006 và 007. Cần trả lời trước 011 T009.

- [x] A ★ Thêm constructor `(prisma, clock)`; sửa một dòng trong mỗi file test đó (và mọi test của 009, 010 tự tạo class này). T009 nên merge trong mấy ngày đầu, trước khi 009 và 010 bắt đầu gọi `notify`
- [ ] B. Giữ nguyên class; đưa phần đọc và nhắc hạn vào class thứ hai (ví dụ `NotificationInboxService`)

Ghi chú: Trả lời ngày 05/12/2026.

**G36. `pg_dump` chạy ở đâu? (012; liên quan UC-24)** Kiến trúc 6.1 ghi "từ container db". Trang Admin gọi API, mà API không chạy được chương trình trong container khác. Image `node:24.22.3-bookworm-slim` không có PostgreSQL client, và Debian 12 chỉ có bản 15, bản này từ chối server 18. Ngoài ra `DATABASE_URL` của service `api` không có tài khoản, và thư mục `./backups` chưa ghi được bởi user `node`. Kết quả của T022 chưa ai thấy; nên làm ngay ngày đầu của 3.9 hoặc trả lời câu này trước.

- [x] A ★ Cài `postgresql-client-18` vào image api từ `apt.postgresql.org` (T022). Cái giá: image lớn hơn, bản build cần kho đó trên mạng (cả ở CI), thêm một thứ phải giữ đúng bản chính của server
- [ ] B. Không đổi image: sao lưu là script thứ hai trên máy chủ (`scripts/backup.sh`), trang "Backups" chỉ liệt kê. Cách này đổi UC-24 ("Admin bắt đầu sao lưu trên trang") nên cần Product Owner đồng ý
- [ ] C. Một service phụ dùng image `postgres:18` để API gọi (thành phần mới; Constitution III không cho)

Nếu chọn khác: B bỏ T022, T023, T026; T027 chỉ còn `list`; `POST /api/backups` và AC-012-US3-01 đến -04 đổi lời; UC-24 thành quy trình như UC-25.

Ghi chú: Trả lời ngày 05/12/2026.

**G37. Một file test bao phủ audit, hay dùng các test đã có? (012)** Story 2 muốn một test thực hiện mọi thay đổi trong danh sách. Khoảng 25 dòng của danh sách đã được test của 002 đến 007 kiểm. Cần trả lời trước 012 T014.

- [x] A ★ Viết lại mọi ca trong `audit-coverage.api-spec.ts` (T014, T015, T019): một chỗ, cùng phép kiểm; khoảng hai ngày viết test mà chứng minh được ít điều mới
- [ ] B. File đó chỉ giữ: phép quét khóa bị cấm trên mọi dòng, các ca thay đổi bị từ chối, phép kiểm địa chỉ mạng, và các dòng chưa test nào kiểm; bảng test ghi tên test đã có cho các dòng còn lại

Nếu chọn khác: T014, T015 và T019 còn khoảng một phần ba.

Ghi chú: Trả lời ngày 05/12/2026.

**G38. 17 task của Sprint 2 còn mở và không thuộc ba story dời (005 đến 008).** Đối chiếu với `main` ngày 01/12: 4 task có vẻ đã xong (005 T047, 006 T060, 007 T053, 007 T070; ba task sơ đồ chưa ghi ai đã review), 7 task xong một phần (005 T045, T070; 006 T057, T058, T073; 007 T034; 008 T020), 6 task chưa làm (007 T012, T023, T046, T051, T069; 008 T027). Bốn file journey của 007 (`attempt-start`, `exam-autosave`, `exam-submit`, `my-assessments`) không tồn tại; journey hệ thống `system-sprint-2.spec.ts` phủ một phần. 007 T069 và 008 T027 không còn bị SCR-1 chặn. Chưa task nào được tick thay. Cần trả lời trước task 3.10 (9 và 10/12).

- [x] A ★ Từng task một: tick các task đã xong sau khi người phụ trách xác nhận; đóng 007 T034 và phần đếm của T046 theo journey hệ thống; viết các ca chưa file nào có trong task 3.10 (T023 và T069 trước); hai task wireframe (005 T070, 006 T073) đóng là "không cần" hoặc làm cùng task 3.4
- [ ] B. Viết đủ bốn file journey của 007 như tasks.md ghi
- [ ] C. Đóng hết theo báo cáo test của Sprint 2

Ghi chú: Trả lời ngày 05/12/2026.
