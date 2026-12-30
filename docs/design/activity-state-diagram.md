# Activity và State Diagram

Vẽ ngày 2026-11-12 cho phạm vi Sprint 1: hai activity diagram có swimlane và ba state machine diagram. Luật lấy từ SRS v1 (US-1.2, US-1.4, US-1.5, US-2.1 tới US-2.3); tên trạng thái lấy đúng theo ba kiểu enum `class_status`, `enrollment_status`, `publication_status` của `database/01_schema.sql`; điều kiện chuyển trạng thái lấy từ các trigger trong `database/02_business_rules.sql`. Nhóm chưa duyệt.

Bản để sửa bằng draw.io, mỗi sơ đồ một trang: [activity-va-state.drawio](drawio/activity-va-state.drawio). Mỗi sơ đồ có bản PNG cùng tên. Chữ trên hình viết bằng tiếng Anh. Use case tương ứng nằm ở [Use Case](use-case.md), luồng gọi giữa Browser, API và Database nằm ở [Sequence Diagram](sequence-diagram.md).

Thêm ngày 2026-11-24 cho phạm vi Sprint 2: bốn state machine diagram (State 4 tới State 7) cho phiên bản câu hỏi, đề kiểm tra, yêu cầu duyệt đề và lượt làm bài. Luật lấy từ SRS v2 mục 5 (UC-28 tới UC-44); tên trạng thái lấy đúng theo bốn kiểu enum `question_version_status`, `assessment_status`, `approval_status`, `attempt_status`; các chuyển trạng thái được phép lấy từ các trigger R4, R5, R6 và R7 của `database/02_business_rules.sql`.

Thêm ngày 2026-11-29 cho phạm vi Sprint 2: ba activity diagram có swimlane (Activity 3 tới Activity 5) cho soạn và duyệt câu hỏi, soạn, duyệt và công bố đề, làm bài và chấm điểm, để Sprint 2 có đủ loại sơ đồ như Sprint 1. Sequence 4 và Sequence 5 cho thấy thứ tự lời gọi giữa các lớp; activity diagram cho thấy ai làm bước nào, các điểm rẽ nhánh và các nhánh từ chối. Ba sơ đồ vẽ theo code đã làm (nhánh `feat/bp5-auto-grading`, có code của feature 005 tới 008): luật lấy từ `backend/src/assessments/`, `backend/src/attempts/`, `backend/src/results/`, `backend/src/policy/` và các trigger R4 tới R8, R12 của `database/02_business_rules.sql`; chữ người dùng thấy lấy từ client và từ `spec.md`, `quickstart.md` của feature 005 tới 008. Client của feature 007 vào `main` qua pull request #32.

Thêm ngày 2026-12-01 cho phạm vi Sprint 3: bốn state machine diagram mới (State 8 tới State 11) cho yêu cầu phúc khảo, phiên bản kết quả, thông báo và bản sao lưu, và vẽ lại State 7 với việc hủy một lượt làm bằng ngoại lệ (UC-46). Lý do: bản nháp SRS v3 (soạn ngày 2026-12-01) có bảng trạng thái của các đối tượng này ở mục 5 nhưng chưa có hình (mục 9, "Still open", điểm 9). Lúc đó code Sprint 3 chưa viết, nên các hình này vẽ theo kế hoạch ("as planned"), không phải theo code: luật lấy từ SRS v3 mục 5 và từ `spec.md`, `plan.md`, `data-model.md` của feature 009 tới 012, là các bản kế hoạch đã được đối chiếu với code Sprint 2 ngày 2026-12-01; tên trạng thái và các chuyển trạng thái đã có sẵn trong CSDL lấy từ `review_status`, `attempt_status`, `result_status` của `database/01_schema.sql` và các trigger R7, R9, R11, R12 của `database/02_business_rules.sql`. Ngày 2026-12-15, khi code của feature 009 và 010 đã nằm trên `main` (pull request #50 và #53), State 7, State 8 và State 9 được vẽ lại theo code ("as built", `main` 718bccc): xem ba mục State 7 tới State 9 và mục "Thay đổi ngày 2026-12-15". State 10 và State 11 vẫn là bản "as planned" ngày 2026-12-01 và 2026-12-05, vì feature 011 mới làm một phần (backend chỉ có `NotificationsService` và phần đọc hộp thư, client chạy trên backend giả) và feature 012 chưa làm.

## Cách đọc

- Activity diagram: mỗi cột (swimlane) là một bên tham gia; hình chữ nhật bo tròn là một hành động, hình thoi là điểm rẽ nhánh hoặc gộp nhánh, điều kiện rẽ nhánh ghi trong ngoặc vuông cạnh mũi tên. Chấm đen là điểm bắt đầu, chấm đen có vòng tròn là điểm kết thúc
- Hành động màu xanh lá là nhánh từ chối hoặc nhánh phụ; màu tím là luồng chính
- State machine diagram: mỗi hình bo tròn là một trạng thái của một đối tượng; nhãn trên mũi tên là sự kiện gây chuyển trạng thái, điều kiện đi kèm ghi trong ngoặc vuông
- Ghi chú (hình tờ giấy gấp góc) ghi luật áp dụng cho trạng thái hoặc bước đó, kèm mã BR và mã F
- Từ Activity 3, ghi chú cạnh một nhánh từ chối liệt kê mã luật (rule id) mà API trả trong câu trả lời 409. Phần lớn là tên trigger hoặc ràng buộc của CSDL; vài mã do service tự kiểm, ví dụ `attempt_conflict_of_interest`, `exam_window_locked`
- Mỗi activity diagram chỉ có một swimlane System cho cả client, API và CSDL. Ở Activity 5, hai job chạy định kỳ cũng nằm trong System vì chúng chạy trong tiến trình API (từ 2026-12-29; trước đó có swimlane Timer jobs riêng)
- Từ State 7 (bản ngày 2026-12-01), nhãn trên mũi tên ghi thêm mã use case của SRS v3 trong ngoặc tròn, và người thực hiện ghi trong ngoặc vuông cùng với điều kiện

## Mười sáu sơ đồ

| Sơ đồ | Chức năng | Luật chính |
|---|---|---|
| Activity 1 Nhập danh sách lớp | F1.4 (US-1.4) | BR2: kiểm từng dòng; chưa có tài khoản thì tạo tài khoản role Student; dòng lỗi bị từ chối kèm lý do, dòng đã ghi danh thì bỏ qua; dòng hợp lệ vẫn được nhập khi dòng khác lỗi; cuối cùng hiện bảng tổng kết |
| Activity 2 Công bố và xem học liệu | F2.1, F2.3, F2.4 (US-2.1 tới US-2.3) | BR3, BR16: chỉ nhận PDF, Office, ảnh, zip tối đa 50 MB hoặc link; chỉ giảng viên phụ trách công bố; mọi lượt mở học liệu đều qua kiểm tra quyền, kể cả link trực tiếp |
| Activity 3 Soạn và duyệt câu hỏi | F3.1 tới F3.3 (US-3.1 tới US-3.3) | BR17: chỉ giảng viên có quyền author hoặc manage trên ngân hàng mới lưu; mỗi lần lưu sinh một phiên bản draft mới; đáp án phải hợp với dạng câu; người duyệt có quyền manage và không phải tác giả; phiên bản đã duyệt bị khóa nội dung và đáp án, chỉ nó mới chọn được vào đề |
| Activity 4 Soạn, duyệt và công bố đề | F3.4 tới F3.6, F3.8 (US-3.4 tới US-3.7) | BR4, BR16, BR21: đề giữa kỳ và cuối kỳ phải được trưởng bộ môn duyệt (từ chối phải có lý do) và có khung thi do Admin ghi; client chỉ bật Publish khi danh sách "Before publishing" đủ, CSDL vẫn từ chối kèm mã luật; chỉ giảng viên phụ trách công bố và hủy |
| Activity 5 Làm bài và chấm điểm | F4.2 tới F4.4, F5.1 (US-4.2 tới US-4.4, US-5.1) | BR5 tới BR8, BR23: máy chủ giữ deadline; câu trả lời chỉ được lưu khi lượt còn mở và trước deadline; lượt được chốt đúng một lần (nộp hoặc tự nộp); đề bị hủy thì lượt đang làm bị hủy, không có kết quả; `GradingJob` chấm lượt đã chốt thành Result v1, chưa công bố |
| State 1 Lớp học | F1.2 (US-1.2) | BR16: draft, active, closed; kích hoạt cần đúng một giảng viên phụ trách; lớp đã đóng chỉ xem |
| State 2 Ghi danh | F1.4, F1.5 (US-1.5) | BR2: active, suspended, withdrawn, completed; mỗi lần đổi do Admin hoặc giảng viên phụ trách được ủy quyền thực hiện, có lý do và thêm một dòng lịch sử |
| State 3 Công bố học liệu | F2.2, F2.3 (US-2.2, US-2.3) | BR3: draft, published, hidden; khung thời gian mở (release time, end time) chỉ có nghĩa khi đang published |
| State 4 Phiên bản câu hỏi | F3.2, F3.3 (US-3.2, US-3.3) | BR17: draft, approved, retired; người duyệt có quyền manage và không phải tác giả; phiên bản đã duyệt không sửa được nội dung |
| State 5 Đề kiểm tra | F3.4, F3.6, F3.8 (US-3.4, US-3.6, US-3.7) | BR4, BR16, BR21: draft, pending_approval, approved, published, cancelled; chỉ sửa khi draft; đề giữa kỳ và cuối kỳ phải được trưởng bộ môn duyệt; công bố thì đóng băng bộ câu hỏi; cancelled là trạng thái cuối |
| State 6 Yêu cầu duyệt đề | F3.8 (US-3.7) | BR21: pending, approved, rejected; từ chối phải có lý do; quyết định rồi thì không đổi; "đã rút" không phải là một trạng thái |
| State 7 Lượt làm bài | F4.2 tới F4.5 (US-4.2 tới US-4.5) | BR5 tới BR7, BR18: in_progress, submitted, auto_submitted, cancelled; lượt chỉ được chốt một lần; hủy đề thì hủy các lượt đang làm; giảng viên phụ trách hủy được một lượt bằng ngoại lệ, kể cả lượt đã chốt (Sprint 3) |
| State 8 Yêu cầu phúc khảo | F5.7, F5.8 (US-5.7, US-5.8) | BR13: open, accepted, rejected; sinh viên gửi trong 7 × 24 giờ kể từ lần công bố đầu tiên, mỗi mục tiêu tối đa một yêu cầu đang mở; giảng viên phụ trách quyết định kèm ghi chú; quyết định rồi thì không đổi; `withdrawn` có trong enum nhưng không thao tác nào ghi |
| State 9 Phiên bản kết quả | F5.1, F5.3, F5.8, F5.9 (US-5.1, US-5.3, US-5.8, US-5.9) | BR10, BR11: graded chưa công bố, graded đã công bố; giảng viên phụ trách công bố, một lần, không gỡ; sửa điểm là thêm phiên bản mới, không sửa phiên bản cũ; "cancelled" đọc từ lượt làm, không lưu ở kết quả |
| State 10 Thông báo | F6.4 (US-6.4) | BR20: unread, read; trạng thái lưu theo từng người nhận; đã đọc thì không quay lại chưa đọc; thông báo không bị xóa |
| State 11 Bản sao lưu | F7.6 (US-7.6) | Đang tạo, hoàn tất; Admin bắt đầu, mỗi lúc chỉ một bản đang tạo; bản lỗi bị gỡ và không được liệt kê; hệ thống không tự xóa bản đã hoàn tất; trạng thái nằm ở thư mục trên máy chủ, không ở CSDL |

## Activity 1 Nhập danh sách lớp

![Activity 1 Nhập danh sách lớp](images/activity-1-nhap-danh-sach-lop.svg)

Hai swimlane Admin và System. Giảng viên phụ trách cũng nhập được khi được ủy quyền quản lý danh sách lớp (F1.6). Mỗi dòng đi qua ba điểm rẽ nhánh: dòng có hợp lệ không, đã có tài khoản chưa, đã ghi danh chưa. Dòng không hợp lệ khi thiếu hoặc sai định dạng mã sinh viên hay email, email thuộc về mã sinh viên khác, hoặc người đó đang dạy lớp.

## Activity 2 Công bố và xem học liệu

![Activity 2 Công bố và xem học liệu](images/activity-2-cong-bo-va-xem-hoc-lieu.svg)

Bốn swimlane: Lecturer tải phiên bản lên, Responsible Lecturer chọn phiên bản, chương hoặc tuần, khung thời gian mở rồi công bố, Student mở học liệu. System có ba lần kiểm tra: loại và dung lượng file, điều kiện công bố (học liệu cùng học phần với lớp, lớp chưa đóng), và quyền truy cập của sinh viên (enrollment đang hoạt động, học liệu đang published và trong khung thời gian mở).

## Activity 3 Soạn và duyệt câu hỏi

![Activity 3 Soạn và duyệt câu hỏi](images/activity-3-soan-va-duyet-cau-hoi.svg)

Ba swimlane: Author là giảng viên có quyền author hoặc manage trên ngân hàng, Reviewer là giảng viên có quyền manage và không phải tác giả của phiên bản, System. Tác giả chọn "New question" hoặc "Edit (saves a new version)", viết đề bài và đáp án rồi bấm Save. Khi lưu, System có hai điểm rẽ nhánh: người lưu có quyền author hoặc manage trên ngân hàng không (không thì trả "Not allowed", như với ngân hàng không tồn tại), và đáp án có hợp với dạng câu không (không thì từ chối, liệt kê mọi lý do, không lưu gì). Lưu được thì có một phiên bản draft mang số kế tiếp; các phiên bản cũ giữ nguyên. Khi người duyệt bấm Approve, System kiểm ba điều theo thứ tự của `QuestionsService.approve`: quyền manage, phiên bản còn là draft, người duyệt không phải tác giả.

Ghi chú ở Author nhắc bốn dạng câu và việc dạng câu không đổi được. Ghi chú ở Reviewer ghi rằng client chỉ hiện nút Approve cho người có quyền manage và không phải tác giả; tác giả thấy dòng "Written by you: another lecturer with the manage permission must approve it." Ghi chú ở System nói hai lần lưu cùng lúc thì một lần được lưu, lần kia được báo tải lại; liệt kê mã luật của câu trả lời 409 (CSDL kiểm lại đáp án khi duyệt, `question_versions_answer_key`); và nói phiên bản đã duyệt bị khóa, chỉ phiên bản đã duyệt mới chọn được vào đề. Retire phiên bản và lưu trữ (archive) câu hỏi đã chuyển sang Sprint 3 ngày 2026-11-22 nên không có trên hình.

## Activity 4 Soạn, duyệt và công bố đề

![Activity 4 Soạn, duyệt và công bố đề](images/activity-4-soan-duyet-va-cong-bo-de.svg)

Bốn swimlane: Responsible Lecturer; System; Lead Lecturer, tức trưởng bộ môn của nhóm chuyên môn quản lý học phần, chỉ tham gia với đề giữa kỳ và cuối kỳ; Admin, người ghi khung thi. Giảng viên tạo đề nháp và thêm câu hỏi đã duyệt kèm điểm. Giảng viên khác của lớp cũng làm được các bước này, cùng trình duyệt, rút và sửa đề; chỉ giảng viên phụ trách công bố và hủy (BR16).

Điểm rẽ nhánh đầu là mục đích của đề: đề không phải đề thi đi thẳng tới Publish, đề giữa kỳ và cuối kỳ phải trình duyệt. Khi trình duyệt, System kiểm trạng thái, mục đích, giờ mở, giờ đóng, thời lượng và có câu hỏi chưa, rồi mở yêu cầu duyệt (hoặc dùng lại yêu cầu của lần trình trước khi đề đã bị rút) và chuyển đề sang pending approval. Từ đây có hai nhánh: giảng viên rút đề về draft (yêu cầu vẫn pending và hiển thị là "withdrawn", xem State 6), hoặc trưởng bộ môn đọc đề kèm đáp án rồi quyết định; từ chối phải có lý do và đưa đề về draft. Hai nhánh về draft gộp ở "Correct the draft" rồi quay lại trình duyệt. Đề đã duyệt cũng đưa về draft được ("Return to draft") và phải duyệt lại; nhánh này chỉ ghi trong ghi chú.

Sau khi duyệt, Admin ghi khung thi. Hình theo thứ tự của quickstart 006; thực ra Admin ghi được bất cứ lúc nào trước khi đề được công bố, sau đó khung thi bị khóa (`exam_window_locked`). System từ chối khung không chứa giờ mở và giờ đóng (`ck_assessments_in_window`). Trước khi công bố, client chỉ bật nút Publish khi danh sách "Before publishing" đủ; CSDL vẫn kiểm lại khi công bố và từ chối kèm mã luật:

| Mục của "Before publishing" | Mã luật khi CSDL từ chối |
|---|---|
| Opening and closing time, Duration | `ck_assessments_publish_ready` |
| At least one question | `assessments_have_items` |
| Exam window (chỉ đề thi) | `ck_assessments_exam_window` |
| Approved by the lead lecturer (chỉ đề thi) | `assessments_need_approval` |
| Không có trong danh sách: lớp đã đóng; đề không ở draft hoặc approved | `assessments_class_closed`; `assessments_status_transition` |

Công bố đóng băng bộ câu hỏi và ghi thông báo cho sinh viên đang học của lớp. Sau đó giảng viên phụ trách có thể hủy đề kèm lý do (1 tới 500 ký tự); hủy được đề ở draft, approved hoặc published, đề đang chờ duyệt phải rút về trước. Lượt đang làm của đề bị hủy được hủy theo Activity 5. Thay đề đã công bố (US-3.8) đã chuyển sang Sprint 3 nên không có trên hình.

## Activity 5 Làm bài và chấm điểm

![Activity 5 Làm bài và chấm điểm](images/activity-5-lam-bai-va-cham-diem.svg)

Hai swimlane: Student và System. Bên phải của System là hai job chạy định kỳ trong tiến trình API (`AutoSubmitJob` mỗi 30 giây, `GradingJob` mỗi 10 giây, theo `AUTO_SUBMIT_INTERVAL_MS` và `GRADING_INTERVAL_MS`). Các bước của Student là các trang `MyAssessmentsPage`, `AssessmentRulesDialog`, `AttemptPage`, `SaveStatus`, `SubmitDialog`, `AttemptConfirmation`.

Khi sinh viên bấm Start, System trả lại lượt đang làm nếu có (cùng lượt, cùng deadline). Nếu không có, CSDL kiểm các luật bắt đầu (trong giờ mở, còn lượt, ghi danh và lớp còn hoạt động, đề còn công bố, đáp án chưa mở; service kiểm thêm xung đột quyền ngân hàng câu hỏi của BR17), rồi tạo lượt mới; giờ bắt đầu và deadline do CSDL đặt theo giờ máy chủ. Nút Resume mở thẳng trang của lượt đang làm, cũng ra cùng lượt đó.

Mỗi câu trả lời qua hai điểm rẽ nhánh. Đề đã bị hủy thì System hủy lượt và trả "This assessment was cancelled". Lượt đã chốt hoặc đã quá deadline thì bị từ chối (`responses_attempt_open`) và trang hiện "Not saved". Còn lại câu trả lời được lưu nếu revision cao hơn bản đã lưu; một request cũ hoặc gửi lặp không thay đổi gì. Lượt được chốt đúng một lần, theo một trong ba đường: sinh viên bấm Submit, trang tự nộp khi hết giờ, hoặc `AutoSubmitJob` chốt lượt quá hạn khi trang đã đóng. Cùng một câu lệnh quyết định submitted hay auto_submitted theo giờ máy chủ. Mỗi lần chạy, `AutoSubmitJob` hủy trước các lượt đang làm của đề đã hủy.

Sau khi chốt, System ghi thông báo cho sinh viên; khi ghi danh không còn active, System ghi thêm một dòng audit và thông báo cho giảng viên phụ trách (BR23). `GradingJob` chấm các lượt đã chốt chưa có kết quả theo đáp án của phiên bản đã đóng băng trong đề, mỗi câu đủ điểm hoặc 0, và ghi Result v1 ở trạng thái graded, chưa công bố (công bố là feature 009). Lượt bị hủy không được chấm. Lần chấm lỗi để lượt ở trạng thái chưa chấm và được lấy lại ở lần chạy sau.

## State 1 Lớp học

![State 1 Lớp học](images/state-1-lop-hoc.svg)

Lớp mới tạo ở trạng thái Draft. Admin kích hoạt khi lớp có đúng một giảng viên phụ trách và đóng lớp khi hết học kỳ. Lớp đã đóng chỉ xem: sinh viên vẫn mở được học liệu đã công bố và kết quả của mình, không công bố thêm và không mở lượt làm bài mới.

## State 2 Ghi danh

![State 2 Ghi danh](images/state-2-ghi-danh.svg)

Ghi danh được tạo ở trạng thái Active khi nhập danh sách lớp hoặc ghi danh tay. Theo BR2, ghi danh đổi được từ trạng thái bất kỳ sang trạng thái bất kỳ khác, luôn kèm lý do, nên không có trạng thái cuối; hình chỉ vẽ các chuyển đổi thường gặp. Suspended, Withdrawn và Completed quay lại Active được bằng thao tác tay (nhập lại danh sách lớp không tự kích hoạt lại, đây là giả định số 1 của SRS v1, chưa được nhóm chốt). Sinh viên Suspended hoặc Withdrawn mất quyền xem nội dung của lớp nhưng vẫn xem được kết quả đã công bố của mình. Không chuyển được về Active khi người đó đang dạy lớp.

## State 3 Công bố học liệu

![State 3 Công bố học liệu](images/state-3-cong-bo-hoc-lieu.svg)

Mỗi cặp lớp và học liệu có một publication. Nó bắt đầu ở Draft khi học liệu được xếp vào chương hoặc tuần, chuyển sang Published khi giảng viên phụ trách công bố, và có thể Hidden rồi hiện lại. Đổi phiên bản đang công bố giữ nguyên trạng thái Published và thêm một dòng lịch sử. Publication không bao giờ bị xóa.

## State 4 Phiên bản câu hỏi

![State 4 Phiên bản câu hỏi](images/state-4-phien-ban-cau-hoi.svg)

Mỗi lần lưu câu hỏi (tạo mới hoặc sửa) sinh một phiên bản Draft mới; bản nháp không bị xóa và không dùng được trong đề. Giảng viên có quyền manage trên ngân hàng, không phải tác giả của phiên bản, duyệt nó sang Approved; từ đó nội dung và đáp án bị khóa, và chỉ phiên bản Approved mới chọn được vào đề. Retire (Sprint 3) đưa phiên bản ra khỏi danh sách chọn cho đề mới; đề và kết quả đang dùng nó vẫn giữ nguyên. Không có chuyển ngược. Lưu trữ (archive) là thao tác trên câu hỏi, không phải trên phiên bản, nên không nằm trên hình.

## State 5 Đề kiểm tra

![State 5 Đề kiểm tra](images/state-5-de-kiem-tra.svg)

Đề mới ở trạng thái Draft, và chỉ ở Draft mới sửa được cấu hình và câu hỏi. Đề không phải đề thi được giảng viên phụ trách công bố thẳng từ Draft. Đề giữa kỳ và cuối kỳ đi qua Pending approval: trưởng bộ môn duyệt thì sang Approved, từ chối thì về Draft; giảng viên của lớp cũng rút được đề đang chờ duyệt về Draft, và đưa được đề Approved về Draft để sửa (khi đó phải duyệt lại). Đề Approved được công bố khi Admin đã ghi khung thi. Giảng viên phụ trách hủy được đề ở Draft, Approved hoặc Published, kèm lý do; đề Pending approval phải rút về trước. Hủy đề đã công bố thì hủy luôn các lượt đang làm. Cancelled là trạng thái cuối.

## State 6 Yêu cầu duyệt đề

![State 6 Yêu cầu duyệt đề](images/state-6-yeu-cau-duyet-de.svg)

Trình duyệt một đề thi tạo một yêu cầu ở trạng thái Pending. Trưởng bộ môn quản lý học phần chuyển nó sang Approved hoặc Rejected (từ chối phải ghi lý do); yêu cầu đã quyết định thì không đổi nữa. Khi giảng viên rút đề, yêu cầu vẫn là Pending trong CSDL và được hiển thị là "đã rút"; nó không quyết định được, và lần trình duyệt sau dùng lại chính yêu cầu đó (giới hạn của CSDL hiện tại: lịch sử chỉ có một yêu cầu cho chuỗi trình, rút, trình lại).

## State 7 Lượt làm bài

![State 7 Lượt làm bài](images/state-7-luot-lam-bai.svg)

Lượt làm bài bắt đầu ở In progress khi sinh viên bấm Start trong thời gian mở hoặc trong khung thi bù của một ngoại lệ thêm lượt, và còn lượt (`max_attempts` cộng số ngoại lệ `extra_attempt` của sinh viên; luật `attempts_limit`, `attempts_window`). Mỗi sinh viên chỉ có một lượt đang làm cho một đề; tải lại trang thì quay lại đúng lượt đó, và máy chủ giữ deadline. Lưu câu trả lời chỉ được nhận trước deadline. Lượt được chốt đúng một lần: Submitted khi sinh viên nộp trước deadline, Submitted automatically khi hết giờ (job `AutoSubmitJob` chạy định kỳ, hoặc bản nộp tới sau deadline). Giờ chốt do trigger ghi.

Vẽ lại ngày 2026-12-15 theo code của feature 007 và 010 (`backend/src/attempts/`). Tập trạng thái và các mũi tên không đổi so với bản ngày 2026-12-01; hình sửa nhãn của mũi tên start và của mũi tên "deadline passed", và thêm ba ghi chú (đồng hồ của màn hình làm bài, các lần từ chối của ngoại lệ hủy, cách lượt bị hủy cùng đề).

Hủy cùng đề: khi đề bị hủy (UC-43) hoặc khi đề thay thế của nó được công bố (UC-34), CSDL không đổi lượt nào, vì không có luật nào gắn lượt đang làm với trạng thái của đề (plan 007 D11). Lượt In progress được hủy ở hai chỗ: `AutoSubmitJob` mỗi lần chạy hủy các lượt của đề đã hủy trước rồi mới tự nộp các lượt quá hạn (`cancelAttemptsOfCancelledAssessments`), và yêu cầu kế tiếp của sinh viên (xem lượt, lưu câu trả lời, nộp) tự hủy lượt đó (`findOwnAttempt`, `saveResponse`). Không có thông báo và không có dòng audit; câu trả lời được giữ, không có kết quả nào được tạo. Lượt quá hạn của một đề đã hủy bị hủy chứ không bị tự nộp. Lượt đã chốt của đề bị hủy không đổi trạng thái và vẫn giữ kết quả.

Ngoại lệ (UC-46): `ExceptionsService.record` chỉ ghi dòng `assessment_exceptions` và liên kết `exception_attempts`; trạng thái và deadline đổi bằng trigger `exception_attempts_apply`, không bằng code của service. Ngoại lệ hủy cần giảng viên phụ trách, kèm lý do, đề đang `published` (`assessment_not_published`), lượt chưa Cancelled (`exception_attempts_state`); áp được cho lượt In progress, Submitted và Submitted automatically, kể cả trong lớp đã đóng (G11). Lượt In progress bị hủy bằng ngoại lệ được ghi giờ chốt, lượt đã chốt giữ giờ chốt cũ. Lượt đã hủy không hủy lại được và không có chuyển trạng thái nào ra khỏi Cancelled. Lượt bị hủy vẫn tính là một lượt đã dùng (nó giữ số thứ tự); các phiên bản kết quả của nó được giữ nguyên nhưng không còn tính điểm (xem State 9).

Gia hạn thời gian cộng `extraMinutes` vào deadline của lượt đang làm của sinh viên (dòng lượt bị khóa `FOR UPDATE`, nên một lần nộp đang chạy được chờ); trạng thái không đổi. Nếu lúc đó sinh viên không có lượt đang làm, ngoại lệ vẫn được ghi, không gắn lượt nào, và trigger `attempts_apply_extensions` gắn nó vào lượt kế tiếp sinh viên bắt đầu. Cho thêm lượt không đổi trạng thái của lượt nào: nếu có `attemptId` thì lượt bị thay thế phải đang Submitted hoặc Submitted automatically (`exception_attempts_state`), giữ nguyên trạng thái và thôi được tính điểm. Trong lớp đã đóng, gia hạn và thêm lượt bị từ chối (`class_closed`), còn ngoại lệ hủy vẫn ghi được.

Đồng hồ của màn hình làm bài: khi đếm về 0 màn hình gửi lệnh nộp kèm `automatic: true`. Nếu một gia hạn vừa dời deadline ra sau mà màn hình chưa đọc, máy chủ để lượt ở In progress và trả 409 `deadline_extended`; màn hình đọc lại deadline mới và làm tiếp, tới deadline mới thì gửi lại. Nút Submit không gửi cờ này và vẫn chốt lượt ngay.

Đặc tả: SRS v3 mục 5, hai bảng "Attempt"; UC-46 (luồng 3d, ngoại lệ 5b); `specs/010-review-regrade-exceptions/plan.md` D8 và `data-model.md` mục 5, 6; `specs/007-exam-taking/plan.md` D5, D6, D11.

## State 8 Yêu cầu phúc khảo

![State 8 Yêu cầu phúc khảo](images/state-8-yeu-cau-phuc-khao.svg)

Vẽ lại ngày 2026-12-15 theo code của feature 010 (`ReviewRequestsService`, `ResultCorrectionService`) và trigger R11. Các trạng thái và ba chuyển trạng thái đúng như bản kế hoạch; hình chỉ thêm hai ghi chú liệt kê mã từ chối và hai ý còn thiếu ở ghi chú "Decided".

Sinh viên gửi yêu cầu phúc khảo cho một lượt làm của chính mình đã có kết quả công bố, cho cả bài hoặc cho một câu, kèm lý do; yêu cầu sinh ra ở trạng thái Open, ghi giảng viên phụ trách hiện tại vào `assigned_to`. `requestReview` kiểm theo thứ tự: lượt là của chính mình và có phiên bản đã công bố, nếu không 403 `not_allowed` (cùng một câu trả lời cho lượt lạ, lượt không có và lượt chưa công bố); đề phải `published`, nếu không 409 `assessment_not_published` (đề đã bị hủy, câu G4); còn trong hạn, 409 `review_window_closed` khi giờ máy chủ tới hoặc quá lần công bố đầu tiên cộng 7 × 24 giờ (điểm được sửa sau này không tính lại hạn). Rồi CSDL kiểm: lượt ở submitted hoặc auto_submitted và có kết quả đã công bố (`review_requests_published_result`; lượt Cancelled bị từ chối ở đây, không phải ở service), câu được nêu thuộc đề (`review_requests_item_in_assessment`), tối đa một yêu cầu đang mở cho mỗi mục tiêu (`uq_review_requests_open`).

Giảng viên phụ trách chuyển yêu cầu sang Accepted hoặc Rejected, luôn kèm ghi chú (`decideReview`); giảng viên hỗ trợ chỉ xem danh sách. Rejected giữ nguyên kết quả và không kiểm gì thêm. Accepted cần các điểm đổi (`itemMarks`) và `baseVersionNo`, là phiên bản giảng viên đã xem (khác phiên bản hiện hành thì 409 `result_changed`), lượt chưa bị hủy (409 `attempt_cancelled`, đọc lại dưới khóa kết quả của đề) và ít nhất một điểm thật sự đổi (409 `review_no_change`); nó tạo một phiên bản kết quả mới (UC-54, xem State 9) trong cùng giao dịch với việc đóng yêu cầu, thông báo `review_decision` cho sinh viên và dòng audit. Yêu cầu đã quyết định thì không đổi nữa: việc đóng là một câu `UPDATE … WHERE status = 'open'`, nên hai quyết định cùng lúc thì một bên nhận 409 `review_requests_final` (trigger cũng khóa dòng đã đóng). Hạn 7 ngày chỉ giới hạn sinh viên: yêu cầu gửi đúng hạn vẫn được quyết định sau khi hết hạn, và vẫn được quyết định khi đề đã bị hủy hoặc lớp đã đóng sau khi yêu cầu được gửi (plan D4, G4); khi đó một yêu cầu Accepted vẫn tạo phiên bản mới.

Enum `review_status` còn giá trị `withdrawn`, và trigger của CSDL cho phép open → withdrawn, nhưng không thao tác nào của hệ thống ghi giá trị này: sinh viên không rút được yêu cầu (quyết định D10 ngày 2026-11-14). Vì vậy `withdrawn` chỉ là một ghi chú trên hình, không phải một trạng thái hay một mũi tên.

Đặc tả: SRS v3 mục 5, bảng "Review request"; UC-52, UC-53; `specs/010-review-regrade-exceptions/data-model.md` mục 2 và `plan.md` D3, D4.

## State 9 Phiên bản kết quả

![State 9 Phiên bản kết quả](images/state-9-ket-qua.svg)

Vẽ lại ngày 2026-12-15 theo code của feature 008, 009 và 010 (`backend/src/results/`). Hai trạng thái và ba mũi tên đúng như bản kế hoạch; hình thêm điều kiện của các ghi chú (ai ghi phiên bản 1, chấm lại thêm phiên bản cho mọi lượt, sinh viên thấy bản nào, lượt bị hủy, đề bị hủy).

Đối tượng trên hình là một phiên bản kết quả, tức một dòng của bảng `results`. Nó có hai trạng thái lưu được: Graded, not published (`published_at` còn trống) và Graded, published. Phiên bản 1 do `GradingJob` chấm cho lượt Submitted hoặc Submitted automatically (UC-42), chưa công bố; nếu một quyết định chấm lại đã có từ trước, câu đó được chấm bằng phiên bản sửa. Giảng viên phụ trách công bố kết quả của một đề (UC-48, `ResultsService.publish`): đề phải `published` (409 `assessment_not_published`, cũng cho đề đã bị hủy, câu G4) và lớp chưa đóng (409 `class_closed`); mỗi lượt Submitted hoặc Submitted automatically được công bố phiên bản hiện hành của nó nếu chưa công bố, lượt đã bị hủy bị bỏ qua; người công bố và giờ máy chủ được ghi một lần, không gỡ và không sửa (`results_published_once`). Kết quả đã công bố trước khi đề bị hủy vẫn để sinh viên xem. Sinh viên luôn thấy phiên bản đã công bố mới nhất, không bao giờ thấy phiên bản mới hơn mà chưa công bố (view `v_published_results`).

Sửa điểm (UC-54, `ResultCorrectionService.correct`, nơi duy nhất ghi phiên bản sau phiên bản 1) không đổi phiên bản nào: nó thêm phiên bản n + 1 kèm lý do, do một yêu cầu phúc khảo được chấp nhận (UC-53) hoặc một quyết định chấm lại (UC-55). Phiên bản mới được công bố ngay trong cùng bước khi phiên bản nó thay đã công bố, nên trên hình có một mũi tên từ điểm bắt đầu vào thẳng Graded, published; ngược lại nó chờ lần công bố kết quả tiếp theo. Chấm lại (`RegradeService.regrade`) thêm một phiên bản cho mọi lượt đã chốt có kết quả của đề, kể cả khi tổng điểm không đổi; thông báo chỉ gửi cho sinh viên có tổng điểm đã công bố thay đổi. Lần công bố đầu tiên của một lượt là mốc bắt đầu hạn phúc khảo 7 ngày (State 8).

"Cancelled" không phải trạng thái của kết quả. Enum `result_status` có giá trị `cancelled` nhưng không feature nào ghi nó (quyết định E1 ngày 2026-11-14): mọi dòng đều là `graded`. Kết quả không còn tính khi lượt làm của nó ở Cancelled (State 7); khi đó nó hiện là "Cancelled", không được công bố, chấm lại bỏ qua nó và chấp nhận một yêu cầu phúc khảo của nó bị từ chối (`attempt_cancelled`), còn các phiên bản đã lưu vẫn giữ nguyên. Luật CSDL `results_attempt_finalized` chỉ từ chối lượt In progress, nên các từ chối này là của service. Kết quả của lượt bị một ngoại lệ thêm lượt thay thế vẫn được công bố như thường nhưng không tính điểm (view `v_assessment_scores`).

Đề bị hủy (câu G4): không công bố và không chấm lại gì nữa; một yêu cầu phúc khảo gửi từ trước khi đề bị hủy vẫn được quyết định, và nếu Accepted thì phiên bản mới được công bố ngay khi phiên bản bị thay đã công bố.

Mục 5 của SRS v3 còn một bảng thứ hai về kết quả: mức sinh viên được xem của một kết quả đã công bố (chỉ điểm, thêm bài làm, thêm đáp án; UC-49, UC-51). Mức này thuộc về đề, không thuộc về từng kết quả: đó là hai lần mở độc lập của giảng viên phụ trách, lưu ở `assessments.responses_released_at` và `assessments.answers_released_at` (`AssessmentReleaseService`), mỗi lần chỉ làm một lần và không đổi trạng thái của đề hay của kết quả. Nó không có máy trạng thái riêng nên không vẽ; đặc tả ở SRS v3 mục 5, bảng "Visibility of a published result for its student", và `specs/009-result-publishing/data-model.md` mục 5.

Đặc tả: SRS v3 mục 5, bảng "Result" và "Result version"; UC-42, UC-48, UC-54; `specs/009-result-publishing/data-model.md` mục 5, 6 và `plan.md` D4, D11; `specs/010-review-regrade-exceptions/data-model.md` mục 3.

## State 10 Thông báo

![State 10 Thông báo](images/state-10-thong-bao.svg)

Vẽ theo kế hoạch Sprint 3 và giữ nguyên ("as planned", không vẽ lại ngày 2026-12-15, vì feature 011 mới làm một phần); việc ghi thông báo đã có từ Sprint 2 (feature 006 và 007), còn danh sách và "mark as read" thuộc feature 011. Mỗi thông báo là một dòng `notifications` cho đúng một người nhận. Hệ thống tạo nó ở Unread khi một use case có thay đổi ảnh hưởng tới người đó (UC-61). Người nhận chuyển nó sang Read bằng "Mark as read" hoặc bằng cách chọn thông báo (UC-60); `read_at` được ghi một lần theo giờ máy chủ. Đánh dấu lại một thông báo đã đọc không đổi gì. Thông báo không quay lại Unread và không bị xóa. Trạng thái lưu theo người nhận: thông báo của người khác về cùng sự kiện hoặc cùng thông báo lớp không đổi.

Hai đối tượng khác của BP6 trong mục 5 của SRS v3 không có hình: thông báo lớp (announcement) chỉ có một trạng thái "posted", và nhắc hạn (deadline reminder) chỉ được suy ra từ việc đã có sự kiện `deadline_reminder` của đề hay chưa, không lưu thành trạng thái.

Đặc tả: SRS v3 mục 5, bảng "Notification"; UC-59 tới UC-61; `specs/011-notifications-progress/data-model.md` mục 2, 5 và `plan.md` D5.

## State 11 Bản sao lưu

![State 11 Bản sao lưu](images/state-11-ban-sao-luu.svg)

Vẽ theo kế hoạch Sprint 3 và giữ nguyên ("as planned", không vẽ lại ngày 2026-12-15, vì feature 012 chưa làm). Bản sao lưu không có dòng nào và không có trạng thái nào trong CSDL; trạng thái của nó nằm ở thư mục trên máy chủ. Admin bắt đầu một bản sao lưu (UC-24) khi không có bản nào khác đang tạo. Trong lúc Being made, thư mục có tên kết thúc bằng `.partial` và không được liệt kê. Khi bản sao CSDL rồi bản sao file học liệu đều đã ghi xong, hệ thống ghi `manifest.json`, đổi tên thư mục và ghi dòng audit `backup.create`: bản sao lưu ở Complete và hiện trong trang "Backups". Nếu bản sao lưu không hoàn tất được, ví dụ một bản sao lỗi hoặc không ghi được thư mục, hệ thống gỡ thư mục dở, báo lỗi và không ghi dòng audit nào; vì vậy không có trạng thái "failed" được lưu, và trên hình nhánh này đi thẳng tới điểm kết thúc. Bản Complete chỉ mất khi người vận hành máy chủ xóa bằng tay; hệ thống không tự xóa và không đổi gì ở nó. Khôi phục (UC-25) đọc một bản Complete.

Dòng audit (audit entry) trong cùng bảng của SRS v3 chỉ có một trạng thái, đã ghi, nên không có hình.

Đặc tả: SRS v3 mục 5, bảng "Audit entry and backup"; UC-24 (ngoại lệ 2a, 2b), UC-25; `specs/012-audit-backup/data-model.md` mục 3, 5 và `plan.md` D5.

## Chỗ cần nhóm xác nhận

- CSDL chỉ giới hạn tập trạng thái (enum) và các điều kiện ghi trên hình; nó không cấm chuyển ngược, ví dụ từ closed về active. Sơ đồ chỉ vẽ các chuyển trạng thái mà SRS v1 mô tả
- SRS v1 chưa nói khi nào ghi danh chuyển sang Completed; trên hình sự kiện này chỉ ghi là "complete"
- Ai tạo publication ở trạng thái Draft (giảng viên bất kỳ của lớp hay chỉ giảng viên phụ trách) chưa được chốt; sơ đồ use case 1 đang để use case "Organize content by chapter or week" cho Lecturer
- State 10 và State 11 vẽ theo kế hoạch ngày 2026-12-01 và giữ nguyên ngày 2026-12-15 (feature 011 mới làm một phần, feature 012 chưa làm); khi hai feature đó xong thì đối chiếu lại với code. State 7 tới State 9 đã được đối chiếu với code ngày 2026-12-15. Bốn câu hỏi của phần G trong `Questions_Human.md` liên quan tới các hình này đã được trả lời ngày 2026-12-05 và code đã làm đúng như vậy: G4 = B (đề đã bị hủy thì không công bố, không chấm lại và không nhận yêu cầu phúc khảo mới; yêu cầu gửi từ trước vẫn được quyết định), G10 = A (mỗi lượt làm có hạn phúc khảo riêng), G11 = C (trong lớp đã đóng chỉ ghi được ngoại lệ hủy lượt) và G36 = A (Admin bắt đầu sao lưu trên trang, như State 11 đang vẽ)
- CSDL cho phép yêu cầu phúc khảo đi từ open sang `withdrawn` (chú thích của luật R11), nhưng theo quyết định D10 không thao tác nào ghi giá trị này. State 8 vẽ theo quyết định; giá trị enum vẫn nằm trong schema
- Hủy lượt cùng đề không có luật CSDL: giữa hai lần chạy của `AutoSubmitJob` (và khi tiến trình API đang tắt), lượt In progress của một đề đã hủy vẫn ở trạng thái đó cho tới khi sinh viên gửi yêu cầu kế tiếp. Đây là quyết định của plan 007 D11; nhóm chỉ cần biết nếu muốn thêm trigger sau này
- Luật CSDL `results_attempt_finalized` cho phép ghi phiên bản kết quả cho lượt đã Cancelled; việc "kết quả của lượt bị hủy không công bố, không chấm lại, không sửa" do service giữ (State 9). Chưa có luật CSDL nào chặn một câu SQL ghi tay
- Điểm đã có câu trả lời: việc hủy một lượt đã chốt bằng ngoại lệ, để ngỏ ở State 7 từ ngày 2026-11-24, đã vẽ theo UC-46 ngày 2026-12-01 và nay đã có code (`ExceptionsService`)
- State 11: bảng trạng thái của SRS v3 và plan của feature 012 chỉ nói hệ thống gỡ thư mục `.partial` khi bản sao lưu lỗi. Chưa nơi nào nói điều gì xảy ra với thư mục `.partial` còn lại khi tiến trình API dừng giữa chừng (cờ "đang sao lưu" chỉ nằm trong bộ nhớ của tiến trình): theo plan nó không được liệt kê và không ai gỡ

## Thay đổi ngày 2026-12-15

State 7, State 8 và State 9 được vẽ lại theo code ("as built", `main` 718bccc, sau pull request #50 và #53); SVG và ba trang tương ứng của `drawio/activity-va-state.drawio` được ghi đè tại chỗ. Nguồn theo thứ tự: code của feature 007, 009, 010 (`backend/src/attempts/`, `backend/src/results/`), trigger R7 tới R12 của `database/02_business_rules.sql` và view của `database/03_views.sql`, rồi `specs/009` và `specs/010`. Code khớp với plan của feature 010 ở mọi điểm dưới đây; chỗ khác là chỗ hình ngày 2026-12-01 và 2026-12-05 chưa nói tới. State 10 (Thông báo) và State 11 (Bản sao lưu) giữ nguyên bản "as planned", không đụng tới, vì feature 011 mới làm một phần (backend chỉ có `NotificationsService` và phần đọc hộp thư, client chạy trên backend giả) và feature 012 chưa làm. Không vẽ activity diagram nào cho Sprint 3 trong đợt này.

State 7 (Lượt làm bài): tập trạng thái và các mũi tên không đổi; khác với hình cũ:

- Hình cũ ghi "assessment cancelled" như một sự kiện của đề và "the system cancels the attempts in progress". Code: CSDL không đổi lượt nào khi đề bị hủy; `AutoSubmitJob` hủy các lượt In progress trước khi tự nộp lượt quá hạn, và yêu cầu kế tiếp của sinh viên tự hủy lượt; không thông báo, không dòng audit; lượt quá hạn của đề đã hủy bị hủy chứ không bị tự nộp; lượt đã chốt không đổi (`backend/src/attempts/auto-submit.job.ts:50-55`, `attempt-statements.ts:134-172`, `attempts.service.ts:114-117`, `:133`, `:153`, `:284-292`).
- Hình cũ chỉ nói gia hạn "dời deadline, không đổi trạng thái". Code: chỉ gắn vào lượt đang làm (khóa `FOR UPDATE`); không có lượt đang làm thì ghi không gắn và trigger gắn vào lượt kế tiếp (`backend/src/attempts/exceptions.service.ts:247-260`, `database/02_business_rules.sql:840-856`).
- Hình cũ không nói tới `deadline_extended`. Code: lệnh nộp tự động của đồng hồ màn hình (`automatic: true`) không chốt lượt khi deadline trong CSDL còn ở phía trước, trả 409 `deadline_extended` và để lượt In progress (`attempts.service.ts:179-191`, `attempt-statements.ts:103-122`; ghi chú "Exam screen timer" trên hình).
- Hình cũ ghi điều kiện của ngoại lệ hủy là "[responsible lecturer; with a reason]". Code: thêm đề phải `published` (`assessment_not_published`), lượt chưa Cancelled (`exception_attempts_state`), và trong lớp đã đóng vẫn ghi được (`exceptions.service.ts:186-192`, `database/02_business_rules.sql:991-1014`); ghi chú "A cancellation exception is refused" và nhãn của mũi tên từ Submitted automatically đã sửa.
- Mũi tên start ghi "[window open, attempts left]". Code: cũng được bắt đầu trong khung thi bù của ngoại lệ `extra_attempt`, và số lượt là `max_attempts` cộng số ngoại lệ đó (`database/02_business_rules.sql:810-833`); nhãn thành "[window open or make-up window; attempts left]".
- Thêm lượt: hình cũ ghi "không đổi trạng thái". Code xác nhận, và bổ sung lượt bị thay thế phải Submitted hoặc Submitted automatically, thôi được tính điểm (`database/02_business_rules.sql:1004-1008`, `03_views.sql:40-60`); thêm một câu trong ghi chú "Finalized once".

State 8 (Yêu cầu phúc khảo): code khớp với hình cũ về trạng thái, mũi tên, người quyết định, hạn 7 × 24 giờ và đề đã hủy; hình chỉ được bổ sung:

- Mã từ chối (hai ghi chú mới): `not_allowed`, `assessment_not_published`, `review_window_closed`, `review_requests_published_result`, `uq_review_requests_open`, `review_requests_item_in_assessment`, `review_requests_final`, `attempt_cancelled`, `review_no_change`, `result_changed` (`backend/src/results/review-requests.service.ts:66-78`, `:199-211`, `result-correction.service.ts:60-67`, `database/02_business_rules.sql:1099-1108`).
- Phiên bản mà giảng viên đã xem (`baseVersionNo`, mã `result_changed`) chưa có trên hình cũ (`review-requests.service.ts:213-225`, `result-correction.service.ts:60-62`).
- Hình cũ ghi quyết định vẫn xử lý được sau khi hết hạn. Code cũng xử lý sau khi đề bị hủy hoặc lớp đóng (không kiểm trạng thái đề ở `decideReview`); riêng việc chấp nhận một yêu cầu của lượt đã Cancelled bị từ chối (`attempt_cancelled`), còn từ chối thì không kiểm gì (`review-requests.service.ts:166-201`).

State 9 (Phiên bản kết quả): code khớp với hình cũ về hai trạng thái, ba mũi tên và điều kiện công bố; hình chỉ được bổ sung:

- Phiên bản 1 do `GradingJob` ghi, dùng phiên bản sửa của quyết định chấm lại nếu đã có (`backend/src/results/grading.service.ts:29-72`, `grading-input.ts`, `marking-basis.ts:20-41`).
- Chấm lại thêm một phiên bản cho mọi lượt đã chốt có kết quả, kể cả khi tổng điểm không đổi; thông báo chỉ gửi khi tổng điểm đã công bố đổi (`regrade.service.ts:240-289`).
- Sinh viên thấy phiên bản đã công bố mới nhất, không thấy bản sửa chưa công bố (`database/03_views.sql:21-27`, `backend/src/results/results.service.ts:229-260`).
- Hình cũ ghi kết quả của lượt Cancelled "không công bố, không sửa, không chấm lại". Code: luật CSDL `results_attempt_finalized` chỉ từ chối lượt In progress (`database/02_business_rules.sql:1123-1130`); việc từ chối là của service: công bố bỏ qua lượt đã hủy (`results.service.ts:303-307`), chấm lại bỏ qua (`regrade.service.ts:244`), chấp nhận phúc khảo từ chối bằng `attempt_cancelled` (`review-requests.service.ts:197-201`).
- Kết quả của lượt bị ngoại lệ thêm lượt thay thế vẫn được công bố nhưng không tính điểm (`results.service.ts:167-198`, `database/03_views.sql:40-60`); hình cũ không nói tới.
- Đề bị hủy: công bố và chấm lại bị từ chối bằng `assessment_not_published` (`results.service.ts:291-296`, `regrade.service.ts:217-219`); chấp nhận một yêu cầu phúc khảo gửi từ trước vẫn tạo phiên bản mới, công bố ngay nếu phiên bản bị thay đã công bố (`review-requests.service.ts:166-178`, `result-correction.service.ts:70`, `:83`). Hình cũ chỉ nói về công bố.
