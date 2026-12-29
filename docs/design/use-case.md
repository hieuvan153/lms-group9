# Use Case

Vẽ ngày 2026-11-11 từ mục 6 Business Rules và mục 7 System Functions của Doc Business Description. Nhóm chưa duyệt. Đây là bước đầu của thứ tự thiết kế use case, class diagram, sequence diagram rồi ERD (Quyết định).

Bản để sửa bằng draw.io, mỗi sơ đồ một trang: [use-case.drawio](drawio/use-case.drawio). Mỗi sơ đồ có bản SVG trong `images/`. Chữ trên hình viết bằng tiếng Anh.

Sơ đồ 1 và 2 được vẽ lại ngày 2026-11-12 theo Quyết định. Cùng ngày, cả ba sơ đồ được chỉnh lần nữa cho đúng quy tắc trong slide bài 10 của môn học (Requirement modeling with scenarios and use cases): xem #Chỉnh theo slide ngày 2026-11-12.

## Cách đọc

- Actor: Student, Lecturer, Admin. Responsible Lecturer (giảng viên phụ trách một lớp) và Lead Lecturer (trưởng nhóm chuyên môn) là Lecturer có thêm quyền trong một phạm vi, nên có mũi tên tổng quát hóa tới Lecturer; đây không phải role thứ tư hay thứ năm
- User (chữ nghiêng) là actor trừu tượng mà Student, Lecturer và Admin kế thừa; nó giữ các use case chung (Sign in, Sign out, xem thông báo) để các đường nối không cắt nhau
- Microsoft identity platform là actor phụ của use case Sign in: sinh viên và giảng viên xác thực ở đó bằng tài khoản Microsoft của trường (OpenID Connect)
- Scheduler là actor chính không phải người: nó là mốc thời gian từ bên ngoài, khởi động job tự nộp bài khi hết giờ và job chấm bài (sơ đồ 2), job nhắc hạn nộp (sơ đồ 3, từ 2026-12-01). Theo slide bài 10 trang 30 và 32, actor khởi động use case là actor chính. Phần việc của các job nằm trong hệ thống, nên Activity 5 vẽ chúng ở swimlane System
- Khi hai actor cùng nối vào một use case thì mỗi actor tự khởi động được use case đó. Chỗ nào cả ba role dùng chung thì vẽ qua User (slide trang 33). Các cặp còn lại (ví dụ Admin và Lecturer ở Grant bank permission) nối thẳng, vì thêm một actor trừu tượng cho mỗi cặp sẽ làm hình rối hơn. Riêng Sign in có Microsoft identity platform là actor phụ, do hệ thống gọi tới
- Tên use case là một động từ kèm một cụm danh từ; mã F ghi dưới tên trỏ tới chức năng ở mục 7 của Doc. Một chức năng F gồm nhiều thao tác thì tách thành nhiều use case mang cùng mã F
- Elip tím: use case có actor gọi trực tiếp. Elip xanh lá: use case dùng chung, được «include» hoặc «extend» từ ít nhất hai use case khác (Correct score, Notify affected users)
- Ghi chú (hình tờ giấy gấp góc) ghi điều kiện và bước xử lý bên trong của hệ thống: kiểm tra quyền truy cập, kiểm tra cấu hình đề, điều kiện duyệt đề. Các bước này không vẽ thành use case; chi tiết nằm ở đặc tả use case trong SRS v1
- Mã UC chỉ ghi trên sơ đồ 0; ba sơ đồ chi tiết không ghi. Bảng đối chiếu tên use case với mã UC nằm ở mục 3.1 của từng bản SRS: UC-1 tới UC-25 trong SRS v1, UC-26 tới UC-45 trong SRS v2, UC-46 tới UC-63 trong SRS v3

## Thay đổi ngày 2026-11-12

- **Đăng nhập (BR22, F7.1):** "Log in / Log out" đổi thành "Sign in / Sign out". Sinh viên và giảng viên đăng nhập bằng tài khoản Microsoft của trường; Admin và tài khoản test dùng email với mật khẩu riêng. Chỉ nhận email đã có tài khoản LMS đang hoạt động, không có tự đăng ký
- **Mật khẩu (F7.2):** "Change own password" đổi thành "Change own local password", chuyển từ User sang Admin (và tài khoản test). Mật khẩu tạm phải đổi ở lần đăng nhập đầu; Admin đặt lại được
- **Duyệt đề (BR21, F3.8):** "Approve assessed exam" đổi thành "Approve midterm or final exam", nét liền. Chỉ đề giữa kỳ và cuối kỳ cần trưởng nhóm chuyên môn duyệt trước khi công bố; quiz tuần và quiz luyện tập công bố không cần duyệt. Mũi tên «extend» tới "Publish assessment" có điều kiện `[midterm or final exam]` (mũi tên này đã bỏ ở lượt chỉnh theo slide, xem mục dưới)
- **Duyệt câu hỏi (BR17):** ghi chú ở "Review question version": phiên bản câu hỏi do một giảng viên không phải tác giả duyệt

## Chỉnh theo slide ngày 2026-11-12

Đối chiếu với slide bài 10 (đặt tên trang 25–26, actor trang 18–22 và 33–36, «extend» và «include» trang 39–50, lời giải sai trang 57).

- **Tên use case:** mỗi tên là một động từ và một cụm danh từ. Tên ghép hai việc được tách thành hai use case hoặc đổi tên; mã F giữ nguyên
- **Bước xử lý bên trong:** các elip "Check…", "Validate…" chỉ là bước của hệ thống trong một use case, không phải use case. Chúng được chuyển thành ghi chú và đưa vào đặc tả. «include» chỉ còn ở hành vi mà từ hai use case trở lên dùng chung
- **Sơ đồ 1:** không còn «include». Điều kiện xem học liệu (enrollment đang hoạt động, trong khung thời gian mở, kể cả khi dùng link trực tiếp) và việc thông báo khi công bố học liệu nằm trong ghi chú
- **Sơ đồ 2, ngân hàng câu hỏi (F3.1):** Admin tạo ngân hàng; Admin và giảng viên có quyền manage cấp quyền (quyết định ngày 2026-11-13); giảng viên có quyền trên ngân hàng soạn, sửa và duyệt câu hỏi (quyền author để soạn, manage để duyệt và cấp quyền)
- **Sơ đồ 2, duyệt đề (BR21, F3.8):** Lead Lecturer là actor riêng, chuyên biệt hóa Lecturer, và là người thực hiện "Approve midterm or final exam". Bỏ mũi tên «extend» giữa duyệt đề và "Publish assessment"; việc đề giữa kỳ và cuối kỳ phải được duyệt trước là điều kiện của công bố, ghi trong ghi chú cạnh "Publish assessment" cùng với kiểm tra cấu hình (BR4) và thông báo (BR20)
- **Sơ đồ 3:** "Correct score" và "Notify affected users" vẫn là use case dùng chung vì có nhiều use case cùng gọi

### Tên cũ và tên mới

| Sơ đồ | Tên cũ | Tên mới |
|---|---|---|
| 1 | Sign in / Sign out (F7.1) | Sign in; Sign out |
| 1 | Browse and download released materials (F2.4) | View released materials |
| 1 | Create material / upload version (F2.1) | Create material; Upload material version |
| 1 | Publish, update or hide material (F2.3) | Publish material; Switch published version; Hide published material |
| 1 | Create class and change its status (F1.2) | Create class; Change class status |
| 1 | Manage courses and terms (F1.1) | Manage courses; Manage terms |
| 1 | Change own local password (F7.2) | Change local password |
| 1 | Assign and revoke roles (F7.4) | Change user roles |
| 1 | Back up and restore data (F7.6) | Back up data; Restore data |
| 1 | Check enrollment and release conditions («include») | bỏ, thành ghi chú ở View released materials |
| 1 | Notify affected users (BR20) («include») | bỏ, thành ghi chú ở Publish material |
| 2 | Manage question bank and grants (F3.1) | Create question bank (Admin); Grant bank permission (Admin, Lecturer có quyền manage) |
| 2 | Create or edit question (F3.2) | Create question; Edit question |
| 2 | View assessment rules and calendar (F4.1) | View upcoming assessments |
| 2 | Start or resume attempt (F4.2) | Start attempt; Resume attempt |
| 2 | Answer with autosave (F4.3) | Answer questions |
| 2 | Auto-submit overdue attempt (F4.4) | Submit overdue attempt |
| 2 | Validate assessment configuration (BR4) («include») | bỏ, thành ghi chú ở Publish assessment |
| 2 | Notify affected users (BR20) («include») | bỏ, thành ghi chú ở Publish assessment |
| 2 | Check eligibility («include») | bỏ, thành ghi chú ở Start attempt |
| 3 | Receive notifications / mark as read (F6.4) | View notifications; Mark notification as read |
| 3 | View own progress and deadlines (F6.1) | View own progress |
| 3 | Review responses and class results (F5.2) | Review class results |
| 3 | Correct score (new result version) | Correct score |

Các use case không có trong bảng giữ nguyên tên. Sơ đồ 1 có 25 use case, sơ đồ 2 có 21 (18 trước ngày 2026-11-23), sơ đồ 3 có 17 (15 trước ngày 2026-12-01).

## Thay đổi ngày 2026-12-01

Chỉnh theo bản nháp SRS v3 (`docs/requirements/srs-v3.md`), sau khi rà spec và plan của Sprint 3 với code của Sprint 2. Ngày 2026-12-05 Product Owner nhận hai use case mới và hai hình đã sửa (câu G20 trong `Questions_Human.md`, phương án A).

- **Sơ đồ 3, Send deadline reminder (F6.4, UC-62):** use case mới, actor là Scheduler. Mỗi đề đã công bố có một lần nhắc khi còn 24 giờ hoặc ít hơn, gửi cho sinh viên đang ghi danh và chưa nộp (D17). Nó «include» Notify affected users. Trước đây việc nhắc hạn chỉ là một dòng trong "Done when" của US-6.4, không có use case
- **Sơ đồ 3, View class announcements (F6.3, UC-63):** use case mới, actor là Student và Lecturer. Đây là phần đọc của Post announcement: actor khác (sinh viên chỉ đọc) và chỗ từ chối khác (lớp đã đóng vẫn đọc được, nhưng không đăng mới được)
- **Sơ đồ 3, Release correct answers (UC-49):** ngày 2026-12-01 tên giữ nguyên; ngày 2026-12-05 đổi tên (xem mục dưới)
- **Sơ đồ 3, Notify affected users (UC-61):** hình vẽ năm mũi tên «include» (Post announcement, Publish results, Decide review request, Correct score, Send deadline reminder). Theo plan của 010, kết quả được sửa qua phúc khảo chỉ sinh thông báo "review decision" của Decide review request; thông báo "Your result was corrected" chỉ sinh khi chấm lại. Mũi tên từ Correct score vì thế ứng với đường Regrade after answer-key correction «include» Correct score. Các use case ở sơ đồ 1 và 2 gọi thông báo (công bố học liệu, công bố và hủy đề, tự nộp, chấm tự động, ngoại lệ) ghi việc này trong ghi chú hoặc trong đặc tả, không vẽ mũi tên sang sơ đồ 3
- **Sơ đồ 1, Restore data (UC-25):** thêm ghi chú. Theo quyết định D22, khôi phục là quy trình viết sẵn, chạy bằng script trên máy chủ; ứng dụng không có trang khôi phục. Back up data (UC-24) vẫn là thao tác của Admin trên trang "Backups" (câu G36, trả lời ngày 2026-12-05: giữ, image api cài `postgresql-client-18`)
- **Sơ đồ 2:** hình không đổi. Record assessment exception có mã UC-46

## Thay đổi ngày 2026-12-05

Theo câu trả lời phần G của `Questions_Human.md` (ngày 2026-12-05).

- **Sơ đồ 3, Release responses and answers (UC-49):** đổi tên từ "Release correct answers" (câu G8, phương án C), cho đúng tên chức năng F5.4 trong backlog. Vẫn là một use case gồm cả hai lần mở của BR10: mở bài làm của sinh viên (luồng thay thế 1a) và mở đáp án đúng. Chỉ đổi chữ trên hình; vị trí và các mũi tên giữ nguyên

## Thay đổi ngày 2026-12-29

Soát lại theo slide bài 10 của môn học và góp ý nhóm nhận được trước buổi thuyết trình. Mã UC trong SRS giữ nguyên; bảng đặc tả chỉ đổi actor của UC-42 thành Scheduler, cho khớp với hình và code.

- **Sơ đồ 0 (mới):** hình tổng quan 34 use case, gộp các thao tác tạo, sửa, xóa, xem của cùng một đối tượng. Chỉ gộp những mã UC có cùng actor theo bảng ở mục 3.1 của SRS, để hình không cho actor nào quyền họ không có. Bảng đối chiếu với mã UC ở mục "0 Tổng quan"
- **Sơ đồ 1:** nội dung không đổi, chỉ dời một nhãn {when delegated} lại gần Responsible Lecturer. Sign in, Sign out và Change local password vẫn là use case riêng: slide trang 26 xếp Login, Logout là use case, và đổi mật khẩu là một mục tiêu của người dùng. Hình không vẽ mũi tên «include» từ mọi use case tới Sign in; việc phải đăng nhập (BR22) ghi ở ghi chú của sơ đồ 0
- **Sơ đồ 2:** Start attempt, Resume attempt, Answer questions và Submit attempt (UC-37 tới UC-40) gộp thành **Take assessment**. Slide trang 57 nêu cách tách một mục tiêu thành từng bước là lời giải sai. Bốn mã UC cũ là các bước của use case này và giữ đặc tả riêng trong SRS v2
- **Sơ đồ 2:** Grade attempt automatically (UC-42) nối với Scheduler, bỏ hai mũi tên «include» từ việc nộp bài. Trong code, `GradingJob` chấm riêng, mỗi 10 giây một lần; việc nộp bài không gọi chấm
- **Sơ đồ 3:** mũi tên «include» tới Notify affected users dời từ Correct score (UC-54) sang Regrade after answer-key correction (UC-55), khớp với danh sách ở đặc tả UC-61 trong SRS v3 và với code. «include» không có điều kiện, mà khi điểm được sửa qua phúc khảo thì thông báo do Decide review request gửi, không phải do Correct score

## Chia 4 sơ đồ

| Sơ đồ | Nghiệp vụ | Nội dung |
|---|---|---|
| 0 Tổng quan | BP1 tới BP7 | 34 use case ở mức mục tiêu của từng actor |
| 1 Quản trị, lớp học và học liệu | BP7, BP1, BP2 | Đăng nhập và đăng xuất (Microsoft hoặc mật khẩu riêng), đổi mật khẩu riêng, tài khoản và vai trò, học phần, học kỳ, lớp, phân công, roster, học liệu, audit log, sao lưu và khôi phục |
| 2 Soạn đề và làm bài | BP3, BP4 | Tạo ngân hàng câu hỏi và cấp quyền, soạn và duyệt câu hỏi, soạn và công bố đề, duyệt đề giữa kỳ và cuối kỳ, khung thi, làm bài, tự nộp, chấm tự động, ngoại lệ |
| 3 Kết quả và thông báo | BP5, BP6 | Rà kết quả, công bố điểm, mở đáp án, xuất điểm, phúc khảo, chấm lại, tiến độ, thông báo |

## 0 Tổng quan

![Use Case 0 Tổng quan](images/use-case-0-tong-quan.svg)

Hình này dùng khi trình bày; ba sơ đồ sau là bản chi tiết. Dòng nhỏ dưới mỗi tên ghi nghiệp vụ và các mã UC được gộp.

| Nghiệp vụ | Use case trên sơ đồ 0 (mã UC được gộp) |
|---|---|
| BP1 | Manage classes (13–16); Manage class roster (11, 12); Manage courses and terms (17–19, gồm đề cương học phần của BP2); View classes and announcements (4, và 63 của BP6) |
| BP2 | Manage materials (5–7); Publish materials (8–10); View released materials (3) |
| BP3 | Create question bank (26); Grant bank permission (27); Manage questions (28, 29, 45); Review question versions (30, 44); Prepare assessment (31); Record exam window (32); Approve exam (35); Publish assessment (33, 34, 43) |
| BP4 | Take assessment (36–40); Submit overdue attempt (41); Record exception (46) |
| BP5 | Grade attempt (42); View class performance (47, 57); Publish class results (48–50); View own results (51); Request result review (52); Decide review request (53, 54); Regrade assessment (54, 55) |
| BP6 | View own progress (56); Post announcement (58); View notifications (59, 60); Send deadline reminder (62) |
| BP7 | Sign in and out (1, 2); Change local password (20); Manage accounts and roles (21, 22); View audit log (23); Manage backups (24, 25) |
| Không vẽ | Notify affected users (61): không có actor nào gọi trực tiếp |

Ba chỗ hình tổng quan khác hình chi tiết:

- **Take assessment** gộp cả View upcoming assessments (UC-36), vì sinh viên mở danh sách đề để vào làm bài. Sơ đồ 2 vẽ UC-36 riêng vì sinh viên cũng xem được lịch thi mà không làm bài
- **Correct score (UC-54)** nằm trong cả Decide review request và Regrade assessment, đúng với hai mũi tên ở sơ đồ 3: «extend» UC-53 khi yêu cầu được chấp nhận, và được UC-55 «include»
- **Notify affected users (UC-61)** chỉ vẽ ở sơ đồ 3, nơi năm use case dùng chung nó. Sơ đồ 1 và 2 ghi việc thông báo trong ghi chú (BR20), để không phải nối mũi tên giữa hai sơ đồ

## 1 Quản trị, lớp học và học liệu

![Use Case 1 Quản trị, lớp học và học liệu](images/use-case-1-quan-tri-lop-hoc-va-hoc-lieu.svg)

Đây là phạm vi của Sprint 1. Mỗi use case của sơ đồ này có mã UC-1 tới UC-25 và một bảng đặc tả (mục tiêu, actor, trigger, tiền điều kiện, hậu điều kiện, luồng chính, luồng thay thế, ngoại lệ) trong SRS v1 ở thư mục code, `docs/requirements/srs-v1.md`. Ba use case làm ở Sprint 3 (View audit log UC-23, Back up data UC-24, Restore data UC-25) có đặc tả đầy đủ trong bản nháp SRS v3. Luồng hoạt động và trạng thái của các đối tượng chính: [Activity và State Diagram](activity-state-diagram.md).

## 2 Soạn đề và làm bài

![Use Case 2 Soạn đề và làm bài](images/use-case-2-soan-de-va-lam-bai.svg)

Từ 2026-12-29 sơ đồ 2 có 18 use case (21 trước đó). Ngày 2026-11-23 có ba use case được thêm theo các quyết định ngày 14/11 và 22/11: Cancel assessment, Retire question version, Archive question. Các use case của sơ đồ này có mã UC-26 tới UC-45 và bảng đặc tả trong SRS v2, `docs/requirements/srs-v2.md`; Replace published assessment (UC-34), Retire question version (UC-44) và Archive question (UC-45) làm ở Sprint 3 nên SRS v2 mới có đặc tả tóm tắt; đặc tả đầy đủ nằm trong bản nháp SRS v3, `docs/requirements/srs-v3.md`. Record assessment exception (F4.5) thuộc Sprint 3, có mã UC-46 trong SRS v3.

## 3 Kết quả và thông báo

![Use Case 3 Kết quả và thông báo](images/use-case-3-ket-qua-va-thong-bao.svg)

Từ 2026-12-01 sơ đồ 3 có 17 use case, mã UC-47 tới UC-63, với bảng đặc tả trong SRS v3, `docs/requirements/srs-v3.md` (soạn ngày 01/12/2026, sửa theo câu trả lời phần G và được Product Owner chấp nhận ngày 05/12/2026). Đây là phạm vi của Sprint 3 cùng với UC-23 tới UC-25 (sơ đồ 1) và UC-34, UC-44, UC-45, UC-46 (sơ đồ 2).

| Mã | Use case trên hình | Mã F |
|---|---|---|
| UC-47 | Review class results | F5.2 |
| UC-48 | Publish results | F5.3 |
| UC-49 | Release responses and answers | F5.4 |
| UC-50 | Export class results | F5.5 |
| UC-51 | View own published results | F5.6 |
| UC-52 | Request result review | F5.7 |
| UC-53 | Decide review request | F5.8 |
| UC-54 | Correct score | F5.8, F5.9 |
| UC-55 | Regrade after answer-key correction | F5.9 |
| UC-56 | View own progress | F6.1 |
| UC-57 | View class statistics | F6.2 |
| UC-58 | Post announcement | F6.3 |
| UC-59 | View notifications | F6.4 |
| UC-60 | Mark notification as read | F6.4 |
| UC-61 | Notify affected users | không có mã F (BR20) |
| UC-62 | Send deadline reminder | F6.4 |
| UC-63 | View class announcements | F6.3 |
