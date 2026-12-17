# Sequence Diagram

Vẽ ngày 2026-11-11 cho sáu luồng chính; ngày 2026-11-29 thêm ba luồng của Sprint 2: soạn và duyệt câu hỏi (7), duyệt đề thi (8), tự nộp và chấm bài (9); ngày 2026-12-01 thêm một luồng của Sprint 3: phúc khảo và sửa điểm (10), tách từ sơ đồ 6; ngày 2026-12-15 sơ đồ 6 và 10 được vẽ lại theo code đã làm của feature 009 và 010. Lifeline là các đối tượng: người dùng, trang React (đối tượng biên), controller, service, `:PrismaService` (PostgreSQL), thêm `:MicrosoftOidcClient` và `:MicrosoftEntraID`, `:FileStorage`, các policy, `:NotificationsService` hay hai job `:AutoSubmitJob` và `:GradingJob` ở luồng cần. Message là thao tác của lớp nhận. Nhóm chưa duyệt.

Bản để sửa bằng draw.io, mỗi sơ đồ một trang: [sequence.drawio](drawio/sequence.drawio). Mỗi sơ đồ có bản PNG cùng tên. Chữ trên hình viết bằng tiếng Anh. Sơ đồ cũ ngày 01/11 của luồng làm bài vẫn nằm ở [Luồng hoạt động](flows.md).

Sơ đồ 1, 4 và 5 được vẽ lại ngày 2026-11-12 theo Quyết định. Cùng ngày, lần 2: cả sáu sơ đồ được vẽ lại theo ký hiệu của slide bài 14 (Models for Program Design). Ngày 2026-11-29, sơ đồ 4 và 5 được vẽ lại theo code đã làm của Sprint 2 và thêm sơ đồ 7, 8 và 9, cùng ký hiệu và cỡ hình gần với sơ đồ 1 đến 3. Ngày 2026-12-01, sơ đồ 6 được vẽ lại theo plan của feature 009 và thêm sơ đồ 10 theo plan của feature 010; lúc đó code của Sprint 3 chưa có, nên hai sơ đồ ghi "as planned". Ngày 2026-12-15, cả hai được vẽ lại theo code của feature 009 và 010 trên `main` (718bccc, sau PR #50 và #53) và ghi "as built". Feature 011 và 012 chưa làm xong, nên chưa có sơ đồ trình tự của hai feature này.

## Cách đọc

- Đầu mỗi lifeline là một đối tượng viết `:TênLớp`, có gạch chân. Tên lớp ở sơ đồ 1 đến 3 là lớp thiết kế của [Class Diagram](class-diagram.md) 4a và 4b; ở các sơ đồ của Sprint 2 là lớp thiết kế của 4c (sơ đồ 7), 4d (sơ đồ 4 và 8) và 4e (sơ đồ 5 và 9). Ở sơ đồ 6 và 10 (Sprint 3) là lớp thiết kế của 4f (sơ đồ 6, feature 009) và 4g1 (sơ đồ 10, feature 010); `:ClassPolicy` (4a), `:NotificationsService` (4d) và `:PrismaService` (4a) vẽ ở các sơ đồ trước. Tên quá dài được ngắt thành hai dòng
- Mũi tên liền đầu đặc: gọi một thao tác của lớp nhận, kèm tham số, ví dụ `handleCallback(code, state)`
- Ở sơ đồ 4, 5, 7 và 8, mũi tên từ người dùng tới trang React là hook của trang mà trang chạy khi người dùng bấm: hook React Query của `api.ts`, ví dụ `usePublishAssessment().mutateAsync(id)`, hay `useAutosave` ở sơ đồ 5; request của hook là mũi tên kế tiếp, tới thao tác của controller. Sơ đồ 6 và 10 theo cùng cách, với hook của `features/results/api.ts` mà trang hay hộp thoại gọi, ví dụ `usePublishResults(assessmentId)` ở `:ClassResultsPage` và `useDecideReview()` ở `:DecideReviewDialog`. Mũi tên tới `:PrismaService` ghi thao tác Prisma (`findUnique`, `updateMany`, `$queryRaw`) với tên lớp domain; các câu SQL của `attempt-statements.ts` mang số S1 đến S5 như trong plan 007
- Mũi tên đứt: trả về, chữ trên mũi tên là giá trị trả về
- Mũi tên vòng về chính lifeline: đối tượng gọi thao tác của chính nó, ví dụ `verifyState(state)`
- Thanh dọc màu xám: đối tượng đang thực hiện thao tác
- Khung `alt`: các nhánh thay thế, mỗi nhánh một điều kiện trong ngoặc vuông. Khung `opt`: chỉ chạy khi điều kiện đúng. Khung `loop`: lặp lại. Khung `par`: hai phần có thể chạy cùng lúc. Khung `ref`: phần đó được vẽ ở sơ đồ ghi trong khung, ví dụ `ref` "Sequence 8: Approve an exam" ở sơ đồ 4. Dòng thứ hai của chú giải trên hình nhắc lại nghĩa của các khung có trong sơ đồ đó
- Dải ghi chú màu tím chạy ngang hình nêu phần của luồng hoặc thông tin không vẽ thành message
- Khi CSDL có thể từ chối bằng nhiều luật, mũi tên trả về chỉ ghi "the rule that refuses"; dải tím cuối phần đó liệt kê mã luật
- Đường dẫn HTTP không còn trên hình; mỗi sơ đồ có một bảng thao tác và endpoint minh họa ở dưới. Endpoint chỉ để minh họa, chưa phải thiết kế API

## Thay đổi ngày 2026-11-12

- **1 Đăng nhập (BR22):** vẽ lại thành luồng đăng nhập Microsoft (OpenID Connect, authorization-code flow) của sinh viên và giảng viên. Có tài khoản đang hoạt động thì tạo session, đặt cookie và mở trang lớp của tôi; không có tài khoản hoặc tài khoản bị khóa thì trả một thông báo trung tính, không tạo session. Ghi chú cuối hình: Admin và tài khoản test đăng nhập bằng email với mật khẩu riêng; mật khẩu tạm phải đổi trước khi mở trang khác
- **4 Soạn và công bố đề (BR21):** bước kiểm tra duyệt của trưởng nhóm chuyên môn nằm trong khung `opt [midterm or final exam]`, nét liền; quiz tuần và quiz luyện tập bỏ qua khung này
- **5 Làm bài và nộp bài (BR23):** enrollment đang hoạt động chỉ kiểm tra khi mở lượt mới, nên lượt đang làm vẫn tiếp tục được tới hết giờ sau khi enrollment đổi, còn lượt mới thì không mở được

## Thay đổi ngày 2026-11-12 (lần 2)

- **Lifeline:** Browser, API, Database được thay bằng các đối tượng `:TênLớp` có gạch chân: trang React, controller, service, `:PrismaService`. Đầu lifeline là hình chữ nhật góc vuông
- **Message:** đường dẫn HTTP được thay bằng lời gọi thao tác có tham số; mũi tên trả về ghi giá trị trả về. Mỗi lượt đi qua ba tầng nên có ba mũi tên trả về thay vì hai
- **1 Đăng nhập:** thêm `:MicrosoftOidcClient` đứng giữa `:AuthService` và `:MicrosoftEntraID`. Luồng xem lớp của tôi (F1.7) chuyển thành một ghi chú cuối hình vì thêm ba lifeline nữa thì hình không đọc được
- **2 Nhập danh sách lớp:** làm theo US-1.4 của SRS v1: file không đọc được thì từ chối cả file; dòng sai định dạng bị loại nhưng các dòng còn lại vẫn nhập; `findOrCreateStudent` tạo tài khoản Student khi chưa có; `enroll` từ chối người đang dạy lớp đó và bỏ qua người đã ghi danh. Bản trước từ chối cả file khi có dòng lỗi
- **3 Công bố và tải học liệu:** kiểm tra quyền đi qua `:ClassPolicy`; file đọc qua `:FileStorage`
- **4, 5, 6:** cùng cách chia tầng, tên controller và service là tên tạm; lớp thiết kế của các luồng này được làm chi tiết ở Sprint 2 và Sprint 3, dòng phụ đề trên hình ghi rõ điều đó. Sơ đồ 5 có thêm `:GradingService` chấm bài sau khi nộp
- **Chú giải:** thêm mục đối tượng có gạch chân và một dòng giải thích các khung `alt`, `opt`, `loop`, `par`

## Thay đổi ngày 2026-11-23

- **5 Làm bài và nộp bài (F5.1):** nộp bài không còn gọi `:GradingService`. Chấm là một job riêng của `:Scheduler`, chạy 10 giây một lần (`gradePending()`), tạo Result v1 cho mỗi lượt đã chốt mà chưa có kết quả. Nhờ vậy chấm chậm hoặc lỗi không làm chậm hay hủy việc nộp bài, và lượt chưa chấm được lấy lại ở lần chạy sau (SRS v2, UC-42). `:Scheduler` giờ ghi "timer jobs" vì nó chạy cả job tự nộp (30 giây) lẫn job chấm

## Thay đổi ngày 2026-11-24

- **4 Soạn và công bố đề (F3.4, F3.6):** vẽ lại theo `specs/006-assessment-setup/plan.md` (D1, D3, D5). `checkItem()` và `validateForPublication()` không còn là thao tác của `:AssessmentsService`: phiên bản nào được dùng và đề đã đủ điều kiện công bố chưa là do CSDL quyết định khi ghi (các luật của trigger và ràng buộc), service chỉ kiểm ai được làm. Thêm hai lifeline: `:BankPolicy` (kiểm quyền use trên ngân hàng khi thêm câu) và `:NotificationsService` (ghi thông báo cho sinh viên đang hoạt động của lớp khi công bố). Công bố là một lệnh cập nhật có điều kiện; khi một luật không đạt, câu trả lời là 409 kèm mã luật. Tên controller, service và thao tác giờ là tên trong plan, không còn là tên tạm

## Thay đổi ngày 2026-11-29

Sprint 2 giờ có đủ sơ đồ trình tự như Sprint 1: sơ đồ 4, 5, 7, 8 và 9 vẽ theo code đã làm (nhánh `feat/bp5-auto-grading`, có code của feature 005 đến 008) và trang làm bài của PR #32. Lifeline và message là lớp và thao tác của Class Diagram 4c đến 4e. Để mỗi hình có tối đa 9 lifeline và rộng khoảng 1.600 px như sơ đồ 1 đến 3, phần duyệt đề tách khỏi sơ đồ 4 thành sơ đồ 8, phần hai job tách khỏi sơ đồ 5 thành sơ đồ 9; chỗ cũ của chúng là một khung `ref`.

- **4 Soạn và công bố đề (F3.4, F3.6):** vẽ lại theo code của feature 006. "Giảng viên của lớp" được kiểm bằng `ClassPolicy.classRoleOf(actor, classId)`, trực tiếp trong `createDraft` hoặc qua `lecturerAccess` và `responsibleAccess` của `:AssessmentsService`; không còn `isTeaching` và `isResponsibleLecturer`. Đề nháp được tạo ở `:ClassAssessmentsPage`, không ở trang soạn đề. Phần duyệt đề giữa kỳ và cuối kỳ là khung `opt [midterm or final exam]` chứa `ref` tới sơ đồ 8. Công bố chạy trong một giao dịch: `updateMany` có điều kiện, rồi `NotificationsService.notify` và dòng `AuditLog`; 0 dòng trả 409 `assessments_need_approval` hoặc `assessments_status_transition`, luật của CSDL trả 409 kèm mã luật
- **5 Làm bài và nộp bài (F4.2–F4.4, F5.1):** vẽ lại theo code của feature 007 và 008 và trang của PR #32 (đang review). Các điểm của danh sách "Khác với hình" (ghi ngày 2026-11-28) giờ nằm trên hình nên danh sách được bỏ: không còn `checkEligibility()`, trigger `attempts_guard` quyết định và lượt bị từ chối trả 409 kèm mã luật; `:AttemptsService` không gọi `:GradingService`; `:Scheduler` được thay bằng hai job thật, `:AutoSubmitJob` (30 giây) và `:GradingJob` (10 giây), mỗi job chạy một lần khi API khởi động; có `get(attemptId)` khi tải lại trang; đề bị hủy làm lượt đang làm thành `cancelled`; câu hỏi và phương án được trộn theo từng lượt. Thêm `:MyAssessmentsPage`, `:SaveQueue` (hàng đợi lưu tự động), `:BankPolicy` (xung đột lợi ích BR17) và `:NotificationsService` (thông báo nộp bài). Hai job ở cuối là khung `ref` tới sơ đồ 9
- **7 Soạn và duyệt câu hỏi (F3.2, F3.3):** sơ đồ mới cho feature 005
- **8 Duyệt đề thi (F3.8):** sơ đồ mới, tách từ sơ đồ 4: giảng viên của lớp gửi duyệt qua `:AssessmentApprovalsController` và `:AssessmentApprovalsService` (dùng `lecturerAccess` của `:AssessmentsService`); trưởng nhóm chuyên môn quyết định ở `:ExamReviewPage`, được xác định bằng `AssessmentPolicy.isLeadLecturerOfClass`
- **9 Tự nộp và chấm bài (F4.4, F5.1):** sơ đồ mới, tách từ sơ đồ 5: `:AutoSubmitJob` hủy lượt của đề đã hủy (S5) rồi chốt lượt quá hạn (S4); `:GradingJob` chấm lượt đã chốt chưa có kết quả; `:AttemptsService` không gọi `:GradingService`
- **Số sơ đồ:** 6 là luồng của Sprint 3; 7, 8 và 9 là luồng của Sprint 2, đánh số theo thứ tự được thêm
- **Cách đọc:** thêm cách đọc mũi tên tới trang (hook của trang), khung `ref` và dải tím liệt kê mã luật

## Thay đổi ngày 2026-12-01

Sơ đồ 6 vẽ từ ngày 11 và 12/11 với tên tạm. Ngày 2026-12-01, plan của feature 009 và 010 được soát lại với code của Sprint 2 và đặt tên lớp, thao tác, endpoint và mã lỗi; sơ đồ được vẽ lại theo hai plan đó, cùng bộ sinh hình và cùng ký hiệu với sơ đồ 4, 5, 7, 8 và 9. Code của Sprint 3 chưa có: phụ đề trên hình ghi "Sprint 3, as planned on 1 Dec 2026". Sơ đồ ứng với các use case của bản nháp SRS v3: UC-47 (xem kết quả của lớp), UC-48 (công bố điểm), UC-51 (xem điểm của mình) ở sơ đồ 6; UC-52 (yêu cầu phúc khảo), UC-53 (quyết định phúc khảo) và UC-54 (sửa điểm) ở sơ đồ 10. Để mỗi hình có tối đa 9 lifeline, phần phúc khảo tách khỏi sơ đồ 6 thành sơ đồ 10; chỗ cũ của nó là một khung `ref`, như đã làm với sơ đồ 8 và 9.

- **6 Công bố điểm và phúc khảo (F5.2, F5.3, F5.6):** vẽ lại theo plan 009 (D1 đến D4, D6). "Giảng viên của lớp" được kiểm bằng `ClassPolicy.classRoleOf(actor, classId)`, giảng viên phụ trách bằng `ClassPolicy.isResponsibleLecturer(actor, classId)`; không còn `isTeaching`, vì thao tác này nhận id người dùng và bỏ qua vai trò đã bị thu hồi. Công bố là một giao dịch: đọc dòng lớp với `FOR SHARE` (lớp đã đóng trả 409 `class_closed`, BR16), một lệnh `UPDATE` chỉ ghi `published_by`, còn `published_at` do trigger `results_release_once` đặt theo giờ của CSDL; có dòng được công bố thì ghi thông báo `result_published` qua `NotificationsService.notify` và một dòng `AuditLog`. Thêm lifeline `:NotificationsService`: module `results` không tự ghi `NotificationEvent`. Sinh viên đọc điểm qua view `v_published_results`; kết quả của người khác, không tồn tại hay chưa công bố đều trả 403. Phần phúc khảo là khung `ref` tới sơ đồ 10
- **10 Phúc khảo và sửa điểm (F5.7, F5.8):** sơ đồ mới, tách từ phần 2 và 3 của sơ đồ 6, theo plan 010 (D1 đến D5). Yêu cầu và quyết định không còn nằm ở `:ResultsController` và `:ResultsService` mà ở `:ReviewRequestsController` và `:ReviewRequestsService`; trang của giảng viên là `:ReviewRequestsTab`, không phải `:ClassResultsPage`. Không còn bước đọc trước "findMany(ReviewRequest, open, same target)": service ghi yêu cầu và CSDL từ chối yêu cầu trùng bằng chỉ mục `uq_review_requests_open`; service chỉ đọc thời điểm công bố đầu tiên để kiểm hạn 7 × 24 giờ (409 `review_window_closed`). Yêu cầu bị từ chối trả 409 kèm mã, không phải 422. Chấp nhận thì `:ReviewRequestsService` đóng yêu cầu trước rồi gọi `ResultCorrectionService.correct`, tạo phiên bản kết quả kế tiếp; phiên bản này được công bố ngay khi phiên bản cũ đã công bố. Sinh viên nhận thông báo `review_decision` ở cả hai nhánh; `result_corrected` chỉ do chấm lại (regrade) gửi
- **Quyết định D9 và D10 (ngày 14/11, `Questions_Human.md`):** giảng viên không nhận thông báo khi có yêu cầu mới, nên "NotificationEvent for the lecturer" của hình cũ bị bỏ; sinh viên không rút lại được yêu cầu, nên không có thao tác `withdraw`
- **Số sơ đồ:** luồng mới mang số 10, theo thứ tự được thêm; sơ đồ 6 giữ tên file và tên trang cũ
- **Cách đọc:** thêm nguồn của lifeline ở sơ đồ 6 và 10 (plan 009 và 010) và tên hook lấy từ `tasks.md`

## Thay đổi ngày 2026-12-15

Sơ đồ 6 và 10 được vẽ lại theo code đã làm của feature 009 và 010 trên `main` (718bccc; PR #50 gộp ngày 9/12, PR #53 ngày 12/12), cùng bộ sinh hình và cùng ký hiệu với sơ đồ 4, 5, 7, 8 và 9 (script `sequence_s3_built.py`, ngoài repo). Lifeline và thao tác là lớp của [Class Diagram](class-diagram.md) 4f (sơ đồ 6) và 4g1 (sơ đồ 10). Phụ đề trên hình ghi "Sprint 3, as built on 15 Dec 2026 (main 718bccc)". Feature 011 (thông báo, tiến độ) mới làm một phần và feature 012 chưa làm, nên sơ đồ của hai feature này chưa có. Cả hai sơ đồ vẫn có 9 lifeline; tên file và tên trang không đổi.

- **6, đọc danh sách (F5.2):** hình cũ ghi `AttemptResultRow[]`; code trả một trang `{ items, total, page, limit }`, đọc `attemptRows` và `selectedAttemptIds` cùng lúc (`results.service.ts:91-108`, `result-queries.ts`)
- **6, công bố, thứ tự khóa:** hình cũ chỉ có `SELECT Class FOR SHARE` rồi `UPDATE`. Code còn kiểm giảng viên phụ trách lần nữa trong giao dịch (lần kiểm này quyết định; lần trước giao dịch chỉ để trả 403 sớm), đọc dòng đề `FOR SHARE`, lấy khóa kết quả của đề (`lockAssessmentResults`, `result-locks.ts`) và khóa các lượt đã nộp `FOR SHARE` trước lệnh `UPDATE` (`results.service.ts:267-317`). Giao dịch có giới hạn 30 giây (`results.service.ts:41`)
- **6, đề đã hủy:** hình cũ chỉ có nhánh `class_closed`. Code thêm 409 `assessment_not_published` khi đề không còn ở trạng thái `published` (quyết định G4 ngày 5/12; `results.service.ts:291-296`); kiểm này nằm trước kiểm lớp đã đóng
- **6, lệnh `UPDATE`:** hình cũ ghi "the current, unpublished versions of submitted attempts". Code chỉ cập nhật phiên bản mới nhất chưa công bố của các lượt đã khóa (`NOT EXISTS` phiên bản cao hơn), nên lượt hủy giữa chừng không được công bố hay thông báo (`results.service.ts:303-316`)
- **6, thông báo:** `result_published` gửi cho sinh viên của các dòng vừa công bố, lấy bằng `findMany` của `Attempt` (`results.service.ts:319-333`); hình cũ không có bước đọc này
- **6, sinh viên xem điểm:** hình cũ có một lệnh đọc `ownPublishedOne`. Code đọc thêm các phiên bản đã công bố (`history`), rồi, nếu lượt chưa hủy, câu hỏi, câu trả lời và điểm từng câu của phiên bản đang hiện (`results.service.ts:229-260`)
- **6, trang:** hook `useAssessmentResults` và `usePublishResults` chạy ở `:ClassResultsPage` (hộp thoại `PublishResultsDialog` chỉ xin xác nhận, `runPublish` gọi hook), `useMyResult` ở `:MyResultPage`; giữ đúng như hình cũ. Lời nhắn sau khi công bố là "Published N results." hoặc "There was nothing new to publish." (`ClassResultsPage.tsx`)
- **10, gửi yêu cầu:** hình cũ không có bước kiểm đề. Code đọc dòng đề `FOR SHARE` và trả 409 `assessment_not_published` khi đề đã hủy (quyết định G4; `review-requests.service.ts:121-126`), đọc giảng viên phụ trách để ghi `assigned_to` (dòng 133-136), và chạy cả luồng trong `PrismaService.transaction` (dòng 110). Hạn phúc khảo kiểm bằng `DbClock.now(tx)` (dòng 129)
- **10, quyết định:** hình cũ không có khóa. Code lấy khóa dòng lớp `FOR SHARE` (kiểm giảng viên phụ trách lần nữa trong giao dịch) và, chỉ khi chấp nhận, khóa kết quả của đề rồi dòng lượt `FOR SHARE` để trả 409 `attempt_cancelled` (`review-requests.service.ts:233-255`). Giao dịch có giới hạn 30 giây (dòng 77).
- **10, `baseVersionNo` và `result_changed`:** plan có `baseVersionNo` nhưng hình cũ không vẽ. Code: `DecideReviewDto` đòi `itemMarks` và `baseVersionNo` khi chấp nhận và cấm khi từ chối (`dto/decide-review.dto.ts`); `DecideReviewDialog` gửi số phiên bản mới nhất của `useAttemptResult`; `ResultCorrectionService.correct` trả 409 `result_changed` khi số đó khác phiên bản hiện tại (`result-correction.service.ts:60-62`)
- **10, thứ tự lỗi khi chấp nhận:** `result_not_graded` (không có phiên bản), `result_changed`, `result_item_marks_valid` (câu không thuộc đề, kiểm trong `newMarks`, không phải trigger), `review_no_change`; hình cũ ghi `result_item_marks_valid` là luật của CSDL. CSDL vẫn kiểm lại bằng trigger `result_item_marks_guard`, và `uq_results_version` (`result-correction.service.ts:57-67`, `:125`)
- **10, lỗi đụng nhau:** thêm 409 `concurrent_change` (deadlock, lỗi tuần tự hóa, giao dịch quá giới hạn) ở `db-error.ts`; plan 010 ghi "safety net", hình cũ không có
- **10, trang:** hình cũ có `:MyResultPage` và `:ReviewRequestsTab`. Hook `useRequestReview` và `useDecideReview` được gọi trong `RequestReviewDialog` và `DecideReviewDialog` (mở từ `ReviewPanel` và `ReviewRequestsTab`), nên lifeline là hai hộp thoại đó; `DecideReviewDialog` còn đọc `useAttemptResult` trước khi quyết định

## Mười luồng

Sơ đồ 1 đến 3 là Sprint 1, sơ đồ 4, 5, 7, 8 và 9 là Sprint 2, sơ đồ 6 và 10 là Sprint 3. Số 6 đã dùng cho luồng của Sprint 3 và spec 009 đến 012 dẫn tới số đó, nên các luồng thêm cho Sprint 2 mang số 7, 8 và 9 theo thứ tự được thêm; phần phúc khảo tách từ sơ đồ 6 mang số 10.

| Sơ đồ | Chức năng | Luật chính |
|---|---|---|
| 1 Đăng nhập | F7.1, F1.7 | BR22: sinh viên và giảng viên đăng nhập bằng Microsoft, chỉ nhận email đã có tài khoản LMS đang hoạt động; session lưu ở server; không có tài khoản và tài khoản bị khóa trả cùng một thông báo |
| 2 Nhập danh sách lớp | F1.4 | BR1, BR2: người đang dạy lớp đó thì không ghi danh; mỗi lần ghi danh có dòng lịch sử; dòng hợp lệ vẫn được nhập khi dòng khác lỗi |
| 3 Công bố và tải học liệu | F2.3, F2.4 | BR3: mọi lượt tải qua kiểm tra quyền, kể cả link trực tiếp |
| 4 Soạn và công bố đề | F3.4, F3.6 | BR4, BR16, BR17, BR21: kiểm đủ cấu hình trước khi công bố; đề giữa kỳ và cuối kỳ phải được duyệt trước (sơ đồ 8); chỉ giảng viên phụ trách công bố; công bố thì bộ câu cố định |
| 5 Làm bài và nộp bài | F4.2–F4.4 | BR5–BR8, BR17, BR23: deadline do server giữ, lưu có xác nhận, chốt bài một lần; người có quyền trên ngân hàng của học phần không làm bài; đổi enrollment không cắt lượt đang làm; tự nộp và chấm ở sơ đồ 9 |
| 6 Công bố điểm và phúc khảo | F5.2, F5.3, F5.6 | BR10, BR12, BR16: sinh viên chỉ thấy kết quả đã công bố của chính mình; chỉ giảng viên phụ trách công bố, một lần, giờ công bố do CSDL đặt; lớp đã đóng hay đề đã hủy thì không công bố; phúc khảo ở sơ đồ 10 |
| 7 Soạn và duyệt câu hỏi | F3.2, F3.3 (quyền ngân hàng của F3.1) | BR17: mỗi lần lưu là một phiên bản nháp mới; người duyệt có quyền manage và không phải tác giả; phiên bản đã duyệt không sửa được |
| 8 Duyệt đề thi | F3.8 | BR21: đề giữa kỳ và cuối kỳ phải được trưởng nhóm chuyên môn duyệt trước khi công bố; từ chối phải có lý do; quyết định rồi thì không đổi |
| 9 Tự nộp và chấm bài | F4.4, F5.1 | BR5, BR7, BR8: lượt quá hạn được chốt `auto_submitted` theo giờ của CSDL; mỗi lượt đã chốt được chấm một lần, ngoài việc nộp bài |
| 10 Phúc khảo và sửa điểm | F5.7, F5.8 | BR11, BR13: yêu cầu trong 7 × 24 giờ từ lần công bố đầu tiên, mỗi đối tượng một yêu cầu đang mở; giảng viên phụ trách quyết định; chấp nhận tạo phiên bản kết quả mới, với `baseVersionNo` để phát hiện kết quả đã đổi (409 `result_changed`); từ chối giữ nguyên kết quả |

## 1 Đăng nhập

![Sequence 1 Đăng nhập](images/sequence-1-dang-nhap.svg)

| Thao tác | Endpoint minh họa | Kết quả minh họa |
|---|---|---|
| `AuthController.signIn()` | `GET /auth/microsoft` | 302 sang Microsoft (client id, state, nonce) |
| `MicrosoftEntraID.authorize(clientId, state, nonce)` | `GET /authorize` của Microsoft | 302 về `/auth/callback` kèm authorization code |
| `AuthController.handleCallback(code, state)` | `GET /auth/callback` | 302 về trang chủ, Set-Cookie session id (HttpOnly); hoặc 401 với một thông báo trung tính |
| `MicrosoftEntraID.token(code, clientSecret)` | `POST /token` của Microsoft | ID token |
| `ClassesController.listMyClasses()` | `GET /me/classes` | 200 danh sách lớp |
| `AuthController.login(email, password)` | `POST /auth/login` | Admin và tài khoản test; từ chối giống nhánh trên |

## 2 Nhập danh sách lớp

![Sequence 2 Nhập danh sách lớp](images/sequence-2-nhap-danh-sach-lop.svg)

| Thao tác | Endpoint minh họa | Kết quả minh họa |
|---|---|---|
| `ClassesController.importRoster(classId, file)` | `POST /classes/{id}/roster` | 200 kèm tóm tắt (đã ghi danh, tài khoản mới, bỏ qua, bị loại, số dòng); 403 khi không có quyền, 400 khi file không đọc được |

## 3 Công bố và tải học liệu

![Sequence 3 Công bố và tải học liệu](images/sequence-3-cong-bo-va-tai-hoc-lieu.svg)

| Thao tác | Endpoint minh họa | Kết quả minh họa |
|---|---|---|
| `MaterialsController.publish(classId, dto)` | `POST /classes/{id}/publications` | 201 Created |
| `MaterialsController.download(publicationId)` | `GET /publications/{id}/file` | 200 kèm file; 403 khi không được phép, kể cả link trực tiếp |

## 4 Soạn và công bố đề

Luồng của Sprint 2 (feature 006), vẽ theo code ngày 2026-11-29; lifeline và thao tác là lớp của [Class Diagram](class-diagram.md) 4d. Phần 1: giảng viên của lớp (phụ trách hoặc hỗ trợ) tạo đề nháp và thêm câu. Phần 2, chỉ với đề giữa kỳ và cuối kỳ: đề được duyệt theo sơ đồ 8 (khung `ref`). Phần 3: giảng viên phụ trách công bố.

![Sequence 4 Soạn và công bố đề](images/sequence-4-soan-va-cong-bo-de.svg)

| Thao tác | Endpoint minh họa | Kết quả minh họa |
|---|---|---|
| `AssessmentsController.create(classId, dto)` | `POST /classes/{id}/assessments` | 201 đề nháp (AssessmentDetail); 403 khi không dạy lớp; 409 `assessments_class_closed` |
| `AssessmentsController.addItem(assessmentId, dto)` | `POST /assessments/{id}/items` | 201 câu trong đề; 403 khi không có quyền use trên ngân hàng; 409 kèm mã luật |
| `AssessmentsController.publish(assessmentId)` | `POST /assessments/{id}/publish` | 200 đã công bố (AssessmentDetail); 403 khi không phải giảng viên phụ trách; 409 kèm mã luật |

Ghi chú: CSDL quyết định luật, service chỉ kiểm ai được làm (plan.md D1). Câu không hợp lệ bị từ chối khi thêm (`assessment_items_version`, `uq_assessment_items_question`, `assessment_items_locked`); riêng câu hỏi đã lưu trữ do service từ chối (`question_archived`) vì CSDL không biết trạng thái này. Lần công bố không đạt bị từ chối bằng mã luật của nó (`assessments_have_items`, `ck_assessments_publish_ready`, `ck_assessments_exam_window`, `assessments_class_closed`); khi lệnh cập nhật có điều kiện không đổi dòng nào, service trả 409 `assessments_need_approval` (đề đang chờ duyệt) hoặc `assessments_status_transition`. Thông báo cho sinh viên đang hoạt động của lớp và dòng `AuditLog` được ghi trong cùng giao dịch công bố. Câu được chọn trong `QuestionPickerDialog` của trang soạn đề. Ngoài luồng này: sửa đề nháp và câu (`updateDraft`, `updateItem`, `removeItem`, `reorderItems`), hủy đề (`cancel`) và khung thi do Admin ghi (`recordExamWindow`). Thay đề đã công bố (`replace`, plan D8) chưa có trong code.

## 5 Làm bài và nộp bài

Luồng của Sprint 2 (feature 007), phía sinh viên, vẽ theo code ngày 2026-11-29; lifeline và thao tác là lớp của [Class Diagram](class-diagram.md) 4e. Hai job chạy nền (tự nộp và chấm) là khung `ref` cuối hình, vẽ ở sơ đồ 9. `:MyAssessmentsPage`, `:AttemptPage` (với hook `useAutosave`) và `:SaveQueue` là trang của PR #32 (nhánh `feat/bp4-exam-frontend`), đang review, chưa gộp; khi PR đổi tên hay cách lưu thì phần trang của hình phải sửa theo.

![Sequence 5 Làm bài và nộp bài](images/sequence-5-lam-bai-va-nop-bai.svg)

| Thao tác | Endpoint minh họa | Kết quả minh họa |
|---|---|---|
| `AttemptsController.startOrResume(assessmentId)` | `POST /assessments/{id}/attempts` | 201 lượt mới, 200 mở lại lượt đang làm, kèm câu hỏi theo thứ tự của lượt, câu trả lời đã lưu, deadline, giờ server; 403 khi sinh viên không được biết đề; 409 kèm mã luật khi CSDL hay BR17 từ chối |
| `AttemptsController.get(attemptId)` | `GET /attempts/{id}` | lượt đang làm: câu hỏi và câu trả lời đã lưu (AttemptView); lượt đã chốt hoặc đã hủy: chỉ xác nhận (AttemptConfirmation) |
| `AttemptsController.saveResponse(attemptId, itemId, dto)` | `PUT /attempts/{id}/responses/{item}` | 200 với `applied` true (đã lưu) hoặc false (revision cũ, trả câu trả lời đang lưu); 409 kèm mã luật, không lưu |
| `AttemptsController.submit(attemptId)` | `POST /attempts/{id}/submit` | 200 xác nhận, gọi lại cho cùng kết quả |
| `AttemptsController.listMine(query)`, `getMine(assessmentId)` | `GET /me/assessments`, `GET /me/assessments/{id}` | danh sách đề kèm luật, số lượt và trạng thái; không vẽ trên hình |

Ghi chú:

- Bắt đầu: trigger `attempts_guard` quyết định cửa sổ giờ, số lượt, ghi danh và lớp đang hoạt động, đề đã công bố và "đã mở đáp án" khi thêm lượt (S1), và đặt `started_at`, `deadline_at` theo giờ của CSDL; lượt bị từ chối trả 409 kèm mã luật. Service chỉ kiểm sinh viên có được biết đề không (`visibleAssessment`, 403) và xung đột lợi ích BR17 (`BankPolicy.hasGrantInCourse`, 409 `attempt_conflict_of_interest`). Nút "Resume" của `MyAssessmentsPage` mở thẳng trang của lượt đang làm, không gọi lại API bắt đầu
- Tải lại trang, mở tab mới hay quay lại cửa sổ: `AttemptPage` đọc lượt bằng `get(attemptId)` (hook `useAttempt`), không gọi lại "bắt đầu hoặc tiếp tục". Câu hỏi và phương án được trộn theo từng lượt (`orderItems`, `orderOptions` của `attempt-order.ts`, tính từ id, không lưu), nên lượt nào cũng giữ đúng thứ tự của mình
- Lưu: `SaveQueue` gửi mỗi thay đổi với revision tăng dần; S2 chỉ ghi khi revision cao hơn, câu nhiều đáp án ghi thêm S6 (`replaceResponseOptions`) trong cùng giao dịch; trigger `responses_guard` từ chối sau deadline hoặc khi lượt đã chốt (409 `responses_attempt_open`). Lỗi mạng được thử lại sau 1, 2, 4, 8, 15 giây với cùng revision; 409 của lượt đã đóng dừng hàng đợi và tải lại lượt. Câu điền khuyết được gửi sau 800 ms không gõ hoặc khi rời ô
- Đề bị hủy khi có lượt đang làm: lượt đó thành `cancelled` (S5) ở yêu cầu kế tiếp của sinh viên, khi đó lưu bị từ chối (409 `attempt_assessment_cancelled`), nộp bài không chốt gì và không có thông báo nộp bài; hoặc ở lần chạy kế tiếp của `AutoSubmitJob` (sơ đồ 9)
- Nộp: `submit` chốt lượt một lần (S3: `submitted`, hoặc `auto_submitted` từ deadline trở đi) và ghi thông báo `submission_confirmed` trong cùng giao dịch; gọi lại trả cùng xác nhận. Ghi danh không còn hoạt động thì ghi thêm `AuditLog` và báo giảng viên phụ trách (BR23). Hết giờ, trang tự nộp theo cùng cách và thử lại mỗi 5 giây; lượt quá hạn còn lại được `AutoSubmitJob` chốt `auto_submitted` (S4, sơ đồ 9). Lượt đã chốt được chấm ở sơ đồ 9, không trong lúc nộp

## 6 Công bố điểm và phúc khảo

Luồng của Sprint 3 (feature 009), vẽ lại ngày 2026-12-15 theo code (`main` 718bccc); lifeline và thao tác là lớp của [Class Diagram](class-diagram.md) 4f. Phần 1: một giảng viên của lớp (phụ trách hoặc hỗ trợ) xem các lượt làm bài của một đề kèm kết quả; giảng viên phụ trách công bố kết quả, trong một giao dịch cùng thông báo. Phần 2: sinh viên xem kết quả đã công bố của chính mình. Phần 3, yêu cầu phúc khảo và quyết định của giảng viên phụ trách, là khung `ref` tới sơ đồ 10.

![Sequence 6 Công bố điểm và phúc khảo](images/sequence-6-cong-bo-diem-va-phuc-khao.svg)

| Thao tác | Endpoint minh họa | Kết quả minh họa |
|---|---|---|
| `ResultsController.listForAssessment(assessmentId, query, user)` | `GET /api/assessments/:assessmentId/results?page&limit` | 200 một trang `AttemptResultRow` (`items`, `total`, `page`, `limit`; trang của `ClassResultsPage` xin 100 dòng); 403 `not_allowed` khi không dạy lớp, hay khi đề không tồn tại hoặc id không phải UUID |
| `ResultsController.publish(assessmentId, user)` | `POST /api/assessments/:assessmentId/results/publish` | 200 `PublishOutcome` (`publishedCount`, `publishedAt`); `publishedCount` là 0 và `publishedAt` là null khi không còn gì để công bố; 403 `not_allowed` khi không phải giảng viên phụ trách; 409 `assessment_not_published` (đề đã hủy), 409 `class_closed`; 409 `concurrent_change` khi hai thay đổi đụng nhau (deadlock hay quá 30 giây) |
| `ResultsController.getOwnResult(attemptId, user)` | `GET /api/me/results/:attemptId` | 200 `MyResultDetail` theo mức đã mở (`marks`, `responses`, `answers`), kèm `history` các phiên bản đã công bố; 403 `not_allowed` cho kết quả của người khác, không tồn tại hoặc chưa công bố |

Ghi chú:

- Ai được làm: `RolesGuard` chặn người không có vai trò của endpoint (`LECTURER` cho hai endpoint đầu, `STUDENT` cho endpoint thứ ba), nên Admin không có vai trò giảng viên bị chặn ở đó. Lớp được lấy từ đề (`findUnique` của `Assessment`). "Giảng viên của lớp" là `ClassPolicy.classRoleOf(actor, classId)` bằng `responsible` hoặc `supporting`; công bố cần `ClassPolicy.isResponsibleLecturer(actor, classId)`
- Công bố (`ResultsService.publish`, plan D4) kiểm giảng viên phụ trách một lần trước giao dịch để trả 403 sớm, rồi chạy `publishIn` trong một `$transaction` giới hạn 30 giây (lệnh chờ khóa kết quả có thể đứng sau một lần chấm lại của feature 010). Thứ tự khóa là thứ tự của `specs/010-review-regrade-exceptions/plan.md` ("Lock order"): dòng lớp `SELECT … FOR SHARE`; kiểm giảng viên phụ trách lần nữa trong giao dịch, và lần kiểm này mới quyết định; dòng đề `FOR SHARE`; khóa kết quả của đề (`lockAssessmentResults`, `pg_advisory_xact_lock`); các lượt `submitted` và `auto_submitted` của đề `ORDER BY id FOR SHARE`. Đề không ở trạng thái `published` trả 409 `assessment_not_published`; lớp đã đóng trả 409 `class_closed` (BR16). CSDL không có luật cho hai trường hợp này, nên đây là luật do ứng dụng giữ (mục Complexity Tracking của plan 009)
- Một lệnh `UPDATE` chỉ ghi `published_by` cho phiên bản mới nhất, chưa công bố, của mỗi lượt đã khóa; trigger `results_release_once` đặt `published_at` theo giờ của CSDL. Kết quả của lượt đã hủy không bao giờ được công bố, vì lượt đó không nằm trong tập đã khóa. Hai giảng viên bấm cùng lúc: lần sau không thấy dòng nào
- Có dòng được công bố: `findMany` của `Attempt` lấy sinh viên của các dòng đó; `NotificationsService.notify(tx, event, recipientIds)` ghi một `NotificationEvent` `result_published` và một `Notification` cho mỗi sinh viên; một dòng `AuditLog` `result.publish` ghi số kết quả, không ghi điểm. Không có dòng nào: trả `publishedCount` 0, không thông báo, không `AuditLog`
- Sinh viên (plan D6): `getOwnResult` đọc view `v_published_results` qua `ownPublishedOne` của `result-queries.ts`, chỉ lấy lượt thuộc ghi danh của người gọi (trạng thái ghi danh không được kiểm, BR2); rồi đọc các phiên bản đã công bố (`history`). Lượt đã hủy chỉ trả điểm và `history`, không có câu hỏi. `toStudentDetail` của `result-views.ts` trả kết quả theo ba mức: điểm tổng luôn có; câu hỏi và câu trả lời của sinh viên khi `responses_released_at` đã đặt; đáp án, điểm từng câu và lời giải thích khi `answers_released_at` đã đặt. Điểm lấy từ phiên bản đã công bố mới nhất, không phải phiên bản chưa công bố
- Ngoài luồng này: tab kết quả của lớp (`listForClass`), xem một lượt làm bài (`getAttemptResult`), danh sách kết quả của sinh viên (`listOwnResults`), xuất Excel (`ResultsExportService.exportClassResults`) và hai lần mở của `AssessmentReleaseController`

## 7 Soạn và duyệt câu hỏi

Luồng của Sprint 2 (feature 005), thêm ngày 2026-11-29 và vẽ theo code; lifeline và thao tác là lớp của [Class Diagram](class-diagram.md) 4c. Mang số 7 vì số 6 là luồng công bố điểm và phúc khảo của Sprint 3. Giảng viên có quyền author hoặc manage trên ngân hàng soạn câu hỏi; mỗi lần lưu tạo một phiên bản nháp mới, phiên bản đã có không bị sửa. Một giảng viên khác có quyền manage và không phải tác giả duyệt phiên bản (BR17).

![Sequence 7 Soạn và duyệt câu hỏi](images/sequence-7-soan-va-duyet-cau-hoi.svg)

| Thao tác | Endpoint minh họa | Kết quả minh họa |
|---|---|---|
| `QuestionsController.create(bankId, dto)` | `POST /question-banks/{id}/questions` | 201 câu hỏi với phiên bản 1 ở trạng thái nháp; 403 khi không có quyền author; 400 khi đáp án không hợp dạng câu |
| `QuestionsController.addVersion(questionId, dto)` | `POST /questions/{id}/versions` | 201 phiên bản nháp mới; 403 khi không có quyền author; 409 `uq_question_versions_no` khi một lần lưu khác đến cùng lúc |
| `QuestionsController.approve(versionId)` | `POST /question-versions/{id}/approve` | 200 phiên bản đã duyệt; 403 khi không có quyền manage; 409 `question_versions_status_transition`, `ck_question_versions_reviewer_not_author` hoặc `question_versions_answer_key` |

Ghi chú: quyền trên ngân hàng (use < author < manage) do `BankPolicy.require` kiểm ở mọi request, không lưu đệm; ngân hàng, câu hỏi hay phiên bản không tồn tại cũng trả 403. Đáp án được kiểm theo dạng câu trước khi ghi (`validateAnswerKey` của `answer-key.ts`, 400 `validation_failed`); dạng câu là dạng của phiên bản 1. CSDL lặp lại luật người duyệt khác tác giả (`ck_question_versions_reviewer_not_author`), kiểm lại đáp án khi duyệt (`question_versions_answer_key`) và không cho sửa phiên bản đã duyệt (`question_versions_immutable`). `QuestionPage` không hiện nút duyệt cho tác giả của phiên bản, nhưng API vẫn tự kiểm. Lưu trữ câu hỏi (`archive`) và ngừng dùng phiên bản (`retire`) của plan 005 chưa có trong code.

## 8 Duyệt đề thi

Luồng của Sprint 2 (feature 006), thêm ngày 2026-11-29 và vẽ theo code; lifeline và thao tác là lớp của [Class Diagram](class-diagram.md) 4d. Đây là phần trong khung `opt [midterm or final exam]` của sơ đồ 4, tách ra để sơ đồ 4 giữ cỡ của sơ đồ 1 đến 3. Phần 1: giảng viên của lớp (phụ trách hoặc hỗ trợ) gửi đề giữa kỳ hay cuối kỳ đang nháp đi duyệt. Phần 2: trưởng nhóm chuyên môn của học phần duyệt hoặc từ chối; từ chối phải có lý do. Đề được duyệt thì giảng viên phụ trách công bố ở phần 3 của sơ đồ 4.

![Sequence 8 Duyệt đề thi](images/sequence-8-duyet-de-thi.svg)

| Thao tác | Endpoint minh họa | Kết quả minh họa |
|---|---|---|
| `AssessmentApprovalsController.submit(assessmentId)` | `POST /assessments/{id}/approval-requests` | 201 yêu cầu duyệt (ApprovalRequest); 403 khi không dạy lớp; 409 kèm mã luật |
| `AssessmentApprovalsController.decide(approvalId, dto)` | `POST /assessment-approvals/{id}/decision` | 200 yêu cầu đã có quyết định; 403 khi không phải trưởng nhóm chuyên môn của lớp; 409 kèm mã luật |

Ghi chú: mỗi lần đổi trạng thái là một lệnh có điều kiện trong một giao dịch, kèm dòng `AuditLog` (plan.md D6). Gửi duyệt khóa dòng của đề trước, để hai lần gửi cùng lúc chờ nhau thay vì deadlock; quyết định được ghi vào yêu cầu trước, rồi mới đổi trạng thái của đề, vì CSDL chỉ nhận quyết định khi đề đang chờ duyệt và chỉ nhận trạng thái `approved` khi yêu cầu mới nhất được duyệt. CSDL kiểm lại trưởng nhóm (`assessment_approvals_leader`). Gửi duyệt không tạo thông báo: trưởng nhóm thấy yêu cầu ở `ExamApprovalsPage` và mở đề ở `ExamReviewPage` (`AssessmentsController.get`). Ngoài luồng này: rút đề khỏi duyệt (`AssessmentApprovalsService.withdraw`; yêu cầu vẫn ở trạng thái chờ và được dùng lại ở lần gửi sau) và trả đề đã duyệt về nháp (`returnToDraft`).

## 9 Tự nộp và chấm bài

Luồng của Sprint 2 (feature 007 tự nộp, feature 008 chấm), thêm ngày 2026-11-29 và vẽ theo code; lifeline và thao tác là lớp của [Class Diagram](class-diagram.md) 4e. Đây là khung `ref` cuối sơ đồ 5, tách ra để sơ đồ 5 giữ cỡ của sơ đồ 1 đến 3. Hai job chạy trong tiến trình API, mỗi job một lần khi API khởi động (`onModuleInit`) rồi theo đồng hồ; khung `par` cho thấy hai job chạy độc lập với nhau.

![Sequence 9 Tự nộp và chấm bài](images/sequence-9-tu-nop-va-cham-bai.svg)

Sơ đồ này không có endpoint; mỗi job gọi thẳng service:

| Thao tác | Khi nào | Kết quả |
|---|---|---|
| `AutoSubmitJob.tick()` gọi `AttemptsService.cancelAttemptsOfCancelledAssessments()`, rồi `finalizeOverdueAttempts()` | một lần khi API khởi động, rồi mỗi 30 giây (`AUTO_SUBMIT_INTERVAL_MS`, 0 là tắt) | lượt đang làm của đề đã hủy thành `cancelled` (S5), không có thông báo; các lượt quá hạn được chốt `auto_submitted` (S4), mỗi lô 200 lượt cùng thông báo nộp bài trong một giao dịch |
| `GradingJob.tick()` gọi `GradingService.gradePending()` | một lần khi API khởi động, rồi mỗi 10 giây (`GRADING_INTERVAL_MS`, 0 là tắt) | mỗi lượt `submitted` hoặc `auto_submitted` chưa có kết quả được chấm bằng `GradingService.grade(attemptId)`: Result v1, chưa công bố |

Ghi chú: một lượt `tick()` không chạy khi lượt trước còn chạy; một bước lỗi được ghi log và lần chạy sau thử lại. S4 dùng `FOR UPDATE SKIP LOCKED`, nên lượt đang được lưu hay nộp đúng lúc đó để lại cho lần sau, và nhiều tiến trình API cùng chạy job cũng không chốt trùng. Chấm (feature 008, plan D4 và D7): `:AttemptsService` không gọi `:GradingService`; chấm nằm ngoài việc nộp bài, nên lỗi khi chấm không làm hỏng việc nộp bài; lượt đã chốt mà chưa có kết quả được chấm ở lần chạy sau của `GradingJob`. `grade` đọc đáp án của phiên bản câu hỏi đã cố định trong đề (`loadGradingInput`) và chấm từng câu (`gradeItem` của `grading.rules.ts`). Lượt đã hủy không được chấm, và không chỗ nào ghi kết quả ở trạng thái `cancelled`; kết quả của một lượt bị hủy sau khi chấm giữ nguyên nhưng không được tính.

## 10 Phúc khảo và sửa điểm

Luồng của Sprint 3 (feature 010), thêm ngày 2026-12-01 theo plan và vẽ lại ngày 2026-12-15 theo code (`main` 718bccc); lifeline và thao tác là lớp của [Class Diagram](class-diagram.md) 4g1. Đây là khung `ref` cuối sơ đồ 6, tách ra để sơ đồ 6 giữ cỡ của các sơ đồ khác. Phần 1: sinh viên yêu cầu phúc khảo kết quả đã công bố của mình, cho cả kết quả hoặc một câu, trong `:RequestReviewDialog` mà `ReviewPanel` của `MyResultPage` mở. Phần 2: giảng viên phụ trách chấp nhận hoặc từ chối trong `:DecideReviewDialog` mà `ReviewRequestsTab` mở; chấp nhận thì điểm được sửa bằng một phiên bản kết quả mới.

![Sequence 10 Phúc khảo và sửa điểm](images/sequence-10-phuc-khao-va-sua-diem.svg)

| Thao tác | Endpoint minh họa | Kết quả minh họa |
|---|---|---|
| `ReviewRequestsController.requestReview(attemptId, dto, user)` | `POST /api/attempts/:attemptId/review-requests` | 201 `ReviewRequest` ở trạng thái `open`; 400 `validation_failed` (lý do trống hoặc quá 2.000 ký tự); 403 `not_allowed` (lượt của người khác, không tồn tại hoặc chưa có kết quả công bố); 409 `assessment_not_published` (đề đã hủy), `review_window_closed`, `uq_review_requests_open`, `review_requests_published_result` (lượt đã hủy), `review_requests_item_in_assessment` |
| `ReviewRequestsController.decide(requestId, dto, user)` | `POST /api/review-requests/:requestId/decision` | 200 `ReviewRequest` đã có quyết định, kèm `resultingVersionNo` khi chấp nhận; 400 `validation_failed` (chấp nhận thiếu `itemMarks` hoặc `baseVersionNo`, từ chối mang theo chúng, thiếu ghi chú); 403 `not_allowed` khi không phải giảng viên phụ trách; 409 `review_requests_final`, `attempt_cancelled`, `result_not_graded`, `result_changed`, `review_no_change`, `result_item_marks_valid`, `uq_results_version`, `concurrent_change` |

Ghi chú:

- Hạn phúc khảo (plan D3): `reviewDeadline(firstPublishedAt)` của `review-window.ts` là thời điểm công bố đầu tiên cộng 7 × 24 giờ; `firstPublishedAt` là `published_at` sớm nhất trong các phiên bản kết quả của lượt, đọc bằng `aggregate`. `DbClock.now(tx)` từ hạn trở đi thì trả 409 `review_window_closed`. Phiên bản đã sửa được công bố sau không dời hạn. CSDL không kiểm hạn này
- Gửi yêu cầu chạy trong `PrismaService.transaction`. Thứ tự: đọc view `v_published_results` của lượt thuộc người gọi (lượt của người khác, không tồn tại hay chưa công bố đều 403); đọc dòng đề `FOR SHARE`, đề không còn `published` thì 409 `assessment_not_published`; kiểm hạn; đọc giảng viên phụ trách của lớp để ghi `assigned_to`; `create` yêu cầu. Service không đọc trước các yêu cầu đang mở: CSDL từ chối yêu cầu trùng bằng `uq_review_requests_open`, lượt đã hủy bằng `review_requests_published_result` và câu không thuộc đề bằng `review_requests_item_in_assessment`. Yêu cầu mới không tạo thông báo cho giảng viên và không có dòng `AuditLog` (quyết định D9); giảng viên của lớp thấy yêu cầu ở `ReviewRequestsTab`
- Trước khi quyết định, `DecideReviewDialog` đọc lượt làm bài bằng `useAttemptResult` (`ResultsController.getAttemptResult`, không vẽ trên hình) để hiện điểm từng câu; số phiên bản mới nhất trong đó được gửi lên là `baseVersionNo`, và chỉ có khi chấp nhận. Từ chối không gửi `itemMarks` và `baseVersionNo`
- Quyết định (`decideReview`, plan D4): đọc yêu cầu; kiểm `ClassPolicy.isResponsibleLecturer(actor, classId)` cho lớp của yêu cầu để trả 403 sớm; `:ClassPolicy` không có lifeline trên hình để hình giữ 9 lifeline, nên phép kiểm nằm ở dải tím. Rồi `decideIn` chạy trong `$transaction` giới hạn 30 giây: dòng lớp `FOR SHARE`, kiểm giảng viên phụ trách lần nữa (lần này quyết định); chỉ khi chấp nhận thì lấy khóa kết quả của đề (`lockAssessmentResults`) rồi đọc dòng lượt `FOR SHARE`, lượt đã hủy trả 409 `attempt_cancelled`; từ chối không lấy khóa nào và vẫn được với lượt đã hủy. `updateMany` có điều kiện `status = 'open'` là khóa chống hai quyết định cùng lúc: 0 dòng trả 409 `review_requests_final`; trigger đặt `closed_at`. Hạn phúc khảo không giới hạn quyết định
- Chấp nhận: `ResultCorrectionService.correct(tx, input)` (plan D5) đọc phiên bản hiện tại n cùng điểm từng câu (`findFirst`, `version_no` cao nhất). Không có phiên bản thì 409 `result_not_graded`. `baseVersionNo` khác n thì 409 `result_changed`: kết quả đã đổi sau khi giảng viên xem (ví dụ một lần chấm lại), phải tải lại trang. `newMarks` thay điểm của các câu được sửa; câu không thuộc đề thì 409 `result_item_marks_valid`; không câu nào đổi điểm thì 409 `review_no_change`. Rồi tạo phiên bản n+1 với `basis` là `review`, `review_request_id`, `change_reason` là ghi chú quyết định, và một dòng điểm cho mỗi câu của đề; phiên bản mới được công bố ngay khi n đã công bố (`published_by` được ghi, trigger đặt `published_at`). `uq_results_version` (CSDL) trả 409 nếu một phiên bản n+1 đã được ghi cùng lúc, và các trigger kiểm tổng điểm khi COMMIT. Ghi `AuditLog` `result.correct`
- Từ chối: yêu cầu được đóng kèm ghi chú quyết định, kết quả giữ nguyên
- Thông báo: cả hai nhánh ghi `review_decision` (kèm `decision`) cho sinh viên qua `NotificationsService.notify` và một dòng `AuditLog` `review_request.decide`, trong cùng giao dịch. Chấp nhận phúc khảo không gửi `result_corrected`; sự kiện đó chỉ do chấm lại (`RegradeService.regrade`) gửi
- Lỗi đụng nhau: deadlock (SQLSTATE 40P01), lỗi tuần tự hóa (40001) hay giao dịch quá giới hạn (Prisma P2028) đều được `ruleIdOf` của `db-error.ts` đổi thành 409 `concurrent_change`; không có lần thử lại tự động
- Ngoài luồng này: đọc trạng thái phúc khảo của một lượt (`listForAttempt`), danh sách yêu cầu của lớp (`listForClass`), chấm lại sau khi sửa đáp án (`RegradesController`, `RegradeService`) và ngoại lệ (`ExceptionsController`, `ExceptionsService`). Rút lại yêu cầu không được làm (quyết định D10); `withdrawn` còn trong kiểu `ReviewStatus` của trang nhưng không có thao tác nào đặt nó
