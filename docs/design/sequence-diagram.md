# Sequence Diagram

Vẽ ngày 2026-11-11 cho sáu luồng chính. Lifeline là các đối tượng: người dùng, trang React (đối tượng biên), controller, service, `:PrismaService` (PostgreSQL), thêm `:MicrosoftOidcClient` và `:MicrosoftEntraID`, `:FileStorage` hoặc `:Scheduler` ở luồng cần. Message là thao tác của lớp nhận. Nhóm chưa duyệt.

Bản để sửa bằng draw.io, mỗi sơ đồ một trang: [sequence.drawio](drawio/sequence.drawio). Mỗi sơ đồ có bản PNG cùng tên. Chữ trên hình viết bằng tiếng Anh. Sơ đồ cũ ngày 01/11 của luồng làm bài vẫn nằm ở [Luồng hoạt động](flows.md).

Sơ đồ 1, 4 và 5 được vẽ lại ngày 2026-11-12 theo Quyết định. Cùng ngày, lần 2: cả sáu sơ đồ được vẽ lại theo ký hiệu của slide bài 14 (Models for Program Design).

## Cách đọc

- Đầu mỗi lifeline là một đối tượng viết `:TênLớp`, có gạch chân. Tên lớp ở sơ đồ 1 đến 3 là lớp thiết kế của [Class Diagram](class-diagram.md) 4a và 4b
- Mũi tên liền đầu đặc: gọi một thao tác của lớp nhận, kèm tham số, ví dụ `handleCallback(code, state)`
- Mũi tên đứt: trả về, chữ trên mũi tên là giá trị trả về
- Mũi tên vòng về chính lifeline: đối tượng gọi thao tác của chính nó, ví dụ `verifyState(state)`
- Thanh dọc màu xám: đối tượng đang thực hiện thao tác
- Khung `alt`: các nhánh thay thế, mỗi nhánh một điều kiện trong ngoặc vuông. Khung `opt`: chỉ chạy khi điều kiện đúng. Khung `loop`: lặp lại. Khung `par`: hai phần có thể chạy cùng lúc. Dòng thứ hai của chú giải trên hình nhắc lại nghĩa của các khung có trong sơ đồ đó
- Dải ghi chú màu tím chạy ngang hình nêu phần của luồng hoặc thông tin không vẽ thành message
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

## Sáu luồng

| Sơ đồ | Chức năng | Luật chính |
|---|---|---|
| 1 Đăng nhập | F7.1, F1.7 | BR22: sinh viên và giảng viên đăng nhập bằng Microsoft, chỉ nhận email đã có tài khoản LMS đang hoạt động; session lưu ở server; không có tài khoản và tài khoản bị khóa trả cùng một thông báo |
| 2 Nhập danh sách lớp | F1.4 | BR1, BR2: người đang dạy lớp đó thì không ghi danh; mỗi lần ghi danh có dòng lịch sử; dòng hợp lệ vẫn được nhập khi dòng khác lỗi |
| 3 Công bố và tải học liệu | F2.3, F2.4 | BR3: mọi lượt tải qua kiểm tra quyền, kể cả link trực tiếp |
| 4 Soạn và công bố đề | F3.4, F3.6 | BR4, BR17, BR21: kiểm đủ cấu hình trước khi công bố; đề giữa kỳ và cuối kỳ phải được trưởng nhóm chuyên môn duyệt; công bố thì bộ câu cố định |
| 5 Làm bài và nộp bài | F4.2–F4.4, F5.1 | BR5–BR8, BR23: deadline do server giữ, lưu có xác nhận, chốt bài một lần, job tự nộp; đổi enrollment không cắt lượt đang làm |
| 6 Công bố điểm và phúc khảo | F5.3, F5.6–F5.8 | BR10, BR11, BR13: sửa điểm tạo phiên bản kết quả mới |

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

Luồng của Sprint 2; tên lớp và thao tác lấy theo `specs/006-assessment-setup/plan.md`.

![Sequence 4 Soạn và công bố đề](images/sequence-4-soan-va-cong-bo-de.svg)

| Thao tác | Endpoint minh họa | Kết quả minh họa |
|---|---|---|
| `AssessmentsController.create(classId, dto)` | `POST /classes/{id}/assessments` | 201 đề nháp |
| `AssessmentsController.addItem(assessmentId, dto)` | `POST /assessments/{id}/items` | 201 câu trong đề |
| `AssessmentsController.publish(assessmentId)` | `POST /assessments/{id}/publish` | 200 đã công bố; 409 kèm mã luật không đạt |

Ghi chú (plan.md D1): công bố bị từ chối trả 409 kèm mã luật, không phải 422. Không có `checkItem()` và `validateForPublication()`: CSDL từ chối câu không hợp lệ (`assessment_items_version`, `uq_assessment_items_question`) và lần công bố không đạt bằng mã luật của nó; `addItem` nhận thêm người gọi để `BankPolicy` kiểm tra quyền trên ngân hàng. Thông báo cho sinh viên được ghi bằng `NotificationsService.notify` trong cùng giao dịch công bố; trưởng bộ môn được xác định bằng `AssessmentPolicy`. Ngoài luồng này còn có `AssessmentsService.reorderItems` (đổi thứ tự câu của đề nháp) và `AssessmentApprovalsService.withdraw` (rút đề đang chờ duyệt).

## 5 Làm bài và nộp bài

Luồng của Sprint 2. Tên controller, service và thao tác là tên trong `specs/007-exam-taking/plan.md` (D1); hình chưa được vẽ lại theo các điểm dưới bảng.

![Sequence 5 Làm bài và nộp bài](images/sequence-5-lam-bai-va-nop-bai.svg)

| Thao tác | Endpoint minh họa | Kết quả minh họa |
|---|---|---|
| `AttemptsController.startOrResume(assessmentId)` | `POST /assessments/{id}/attempts` | 201 lượt mới, 200 mở lại lượt đang làm, kèm câu hỏi theo thứ tự của lượt, câu trả lời đã lưu, deadline, giờ server; 403 khi sinh viên không được biết đề; 409 kèm mã luật khi CSDL từ chối |
| `AttemptsController.get(attemptId)` | `GET /attempts/{id}` | lượt đang làm: câu hỏi và câu trả lời đã lưu; lượt đã chốt hoặc đã hủy: chỉ xác nhận |
| `AttemptsController.saveResponse(attemptId, itemId, answer, revision)` | `PUT /attempts/{id}/responses/{item}` | 200 với `applied` true (đã lưu) hoặc false (revision cũ, trả câu trả lời đang lưu); 409 kèm mã luật, không lưu |
| `AttemptsController.submit(attemptId)` | `POST /attempts/{id}/submit` | 200 xác nhận, gọi lại cho cùng kết quả |
| `AttemptsController.listMyAssessments(query)`, `getMyAssessment(assessmentId)` | `GET /me/assessments`, `GET /me/assessments/{id}` | danh sách đề kèm luật, số lượt và trạng thái |
| `AttemptsService.cancelAttemptsOfCancelledAssessments()`, rồi `finalizeOverdueAttempts()` | không có endpoint, `AutoSubmitJob` (lifeline `:Scheduler`) gọi mỗi 30 giây và một lần khi API khởi động | lượt đang làm của đề đã hủy thành `cancelled`; các lượt quá hạn được chốt `auto_submitted` |
| `GradingService.gradePending()` | không có endpoint, `GradingJob` (lifeline `:Scheduler`) gọi một lần khi API khởi động rồi mỗi 10 giây (`GRADING_INTERVAL_MS`) | mỗi lượt `submitted` hoặc `auto_submitted` chưa có kết quả được chấm bằng `GradingService.grade(attemptId)`: Result v1, chưa công bố |

Khác với hình (plan D1, D8, D10, D11; ghi ngày 2026-11-28):

- `checkEligibility()` không phải là thao tác: cửa sổ giờ, số lượt, ghi danh, lớp và "đã mở đáp án" do trigger `attempts_guard` quyết định khi thêm lượt; lượt bị từ chối trả 409 với mã luật (ví dụ `attempts_window`), không phải 403 kèm lý do
- `:AttemptsService` không gọi `:GradingService` (xem thay đổi ngày 2026-11-23); `:Scheduler` được hiện thực bằng hai job: `AutoSubmitJob` (nộp tự động, feature 007) và `GradingJob` (chấm, feature 008)
- Có thêm `get(attemptId)`: tải lại trang mở lượt theo id, không gọi lại "bắt đầu hoặc tiếp tục"
- Đề bị hủy khi có lượt đang làm: lượt đó thành `cancelled` ở yêu cầu kế tiếp của sinh viên hoặc ở lần chạy kế tiếp của job; lưu câu trả lời bị từ chối (409 `attempt_assessment_cancelled`), nộp bài không nộp gì, không có thông báo nộp bài
- Câu hỏi và phương án được trộn theo từng lượt (tính từ id, không lưu); lượt nào cũng giữ đúng thứ tự của mình sau khi tải lại

Chấm (feature 008, plan D4 và D7): chấm nằm ngoài việc nộp bài, nên lỗi khi chấm không làm hỏng việc nộp bài; lượt đã chốt mà chưa có kết quả được chấm ở lần chạy sau của `GradingJob`. Lượt đã hủy không được chấm, và không chỗ nào ghi kết quả ở trạng thái `cancelled`; kết quả của một lượt bị hủy sau khi chấm giữ nguyên nhưng không được tính.

## 6 Công bố điểm và phúc khảo

Luồng của Sprint 3; tên controller và service là tên tạm.

![Sequence 6 Công bố điểm và phúc khảo](images/sequence-6-cong-bo-diem-va-phuc-khao.svg)

| Thao tác | Endpoint minh họa | Kết quả minh họa |
|---|---|---|
| `ResultsController.listForAssessment(assessmentId)` | `GET /assessments/{id}/results` | 200 kết quả của lớp |
| `ResultsController.publish(assessmentId)` | `POST /assessments/{id}/results/publish` | 200 đã công bố |
| `ResultsController.getOwnResult(attemptId)` | `GET /me/results/{attempt}` | 200, chỉ kết quả đã công bố của chính mình |
| `ResultsController.requestReview(attemptId, dto)` | `POST /attempts/{id}/review-requests` | 201 đã ghi yêu cầu; 409 kèm lý do |
| `ResultsController.decide(requestId, dto)` | `POST /review-requests/{id}/decision` | 200 đã ghi quyết định |
