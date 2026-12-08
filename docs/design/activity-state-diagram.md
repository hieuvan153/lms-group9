# Activity và State Diagram

Vẽ ngày 2026-11-12 cho phạm vi Sprint 1: hai activity diagram có swimlane và ba state machine diagram. Luật lấy từ SRS v1 (US-1.2, US-1.4, US-1.5, US-2.1 tới US-2.3); tên trạng thái lấy đúng theo ba kiểu enum `class_status`, `enrollment_status`, `publication_status` của `database/01_schema.sql`; điều kiện chuyển trạng thái lấy từ các trigger trong `database/02_business_rules.sql`. Nhóm chưa duyệt.

Bản để sửa bằng draw.io, mỗi sơ đồ một trang: [activity-va-state.drawio](drawio/activity-va-state.drawio). Mỗi sơ đồ có bản PNG cùng tên. Chữ trên hình viết bằng tiếng Anh. Use case tương ứng nằm ở [Use Case](use-case.md), luồng gọi giữa Browser, API và Database nằm ở [Sequence Diagram](sequence-diagram.md).

Thêm ngày 2026-11-24 cho phạm vi Sprint 2: bốn state machine diagram (State 4 tới State 7) cho phiên bản câu hỏi, đề kiểm tra, yêu cầu duyệt đề và lượt làm bài. Luật lấy từ SRS v2 mục 5 (UC-28 tới UC-44); tên trạng thái lấy đúng theo bốn kiểu enum `question_version_status`, `assessment_status`, `approval_status`, `attempt_status`; các chuyển trạng thái được phép lấy từ các trigger R4, R5, R6 và R7 của `database/02_business_rules.sql`.

Thêm ngày 2026-11-29 cho phạm vi Sprint 2: ba activity diagram có swimlane (Activity 3 tới Activity 5) cho soạn và duyệt câu hỏi, soạn, duyệt và công bố đề, làm bài và chấm điểm, để Sprint 2 có đủ loại sơ đồ như Sprint 1. Sequence 4 và Sequence 5 cho thấy thứ tự lời gọi giữa các lớp; activity diagram cho thấy ai làm bước nào, các điểm rẽ nhánh và các nhánh từ chối. Ba sơ đồ vẽ theo code đã làm (nhánh `feat/bp5-auto-grading`, có code của feature 005 tới 008): luật lấy từ `backend/src/assessments/`, `backend/src/attempts/`, `backend/src/results/`, `backend/src/policy/` và các trigger R4 tới R8, R12 của `database/02_business_rules.sql`; chữ người dùng thấy lấy từ client và từ `spec.md`, `quickstart.md` của feature 005 tới 008. Client của feature 007 là pull request #32, đang review.

Thêm ngày 2026-12-01 cho phạm vi Sprint 3: bốn state machine diagram mới (State 8 tới State 11) cho yêu cầu phúc khảo, phiên bản kết quả, thông báo và bản sao lưu, và vẽ lại State 7 với việc hủy một lượt làm bằng ngoại lệ (UC-46). Lý do: bản nháp SRS v3 (soạn ngày 2026-12-01) có bảng trạng thái của các đối tượng này ở mục 5 nhưng chưa có hình (mục 9, "Still open", điểm 9). Code Sprint 3 chưa viết, nên các hình này vẽ theo kế hoạch ("as planned"), không phải theo code: luật lấy từ SRS v3 mục 5 và từ `spec.md`, `plan.md`, `data-model.md` của feature 009 tới 012, là các bản kế hoạch đã được đối chiếu với code Sprint 2 ngày 2026-12-01; tên trạng thái và các chuyển trạng thái đã có sẵn trong CSDL lấy từ `review_status`, `attempt_status`, `result_status` của `database/01_schema.sql` và các trigger R7, R9, R11, R12 của `database/02_business_rules.sql`. Khi code Sprint 3 xong thì đối chiếu lại các hình này với code.

## Cách đọc

- Activity diagram: mỗi cột (swimlane) là một bên tham gia; hình chữ nhật bo tròn là một hành động, hình thoi là điểm rẽ nhánh hoặc gộp nhánh, điều kiện rẽ nhánh ghi trong ngoặc vuông cạnh mũi tên. Chấm đen là điểm bắt đầu, chấm đen có vòng tròn là điểm kết thúc
- Hành động màu xanh lá là nhánh từ chối hoặc nhánh phụ; màu tím là luồng chính
- State machine diagram: mỗi hình bo tròn là một trạng thái của một đối tượng; nhãn trên mũi tên là sự kiện gây chuyển trạng thái, điều kiện đi kèm ghi trong ngoặc vuông
- Ghi chú (hình tờ giấy gấp góc) ghi luật áp dụng cho trạng thái hoặc bước đó, kèm mã BR và mã F
- Từ Activity 3, ghi chú cạnh một nhánh từ chối liệt kê mã luật (rule id) mà API trả trong câu trả lời 409. Phần lớn là tên trigger hoặc ràng buộc của CSDL; vài mã do service tự kiểm, ví dụ `attempt_conflict_of_interest`, `exam_window_locked`
- Activity 5 có swimlane Timer jobs: hai job chạy định kỳ trong tiến trình API, không phải người dùng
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

Ba swimlane: Student; System, gồm API và CSDL; Timer jobs, hai job chạy định kỳ trong tiến trình API (`AutoSubmitJob` mỗi 30 giây, `GradingJob` mỗi 10 giây, theo `AUTO_SUBMIT_INTERVAL_MS` và `GRADING_INTERVAL_MS`). Các bước của Student là các trang của pull request #32 (`MyAssessmentsPage`, `AssessmentRulesDialog`, `AttemptPage`, `SaveStatus`, `SubmitDialog`, `AttemptConfirmation`), đang review và chưa có trên nhánh này.

Khi sinh viên bấm Start, System trả lại lượt đang làm nếu có (cùng lượt, cùng deadline). Nếu không có, CSDL kiểm các luật bắt đầu (trong giờ mở, còn lượt, ghi danh và lớp còn hoạt động, đề còn công bố, đáp án chưa mở; service kiểm thêm xung đột quyền ngân hàng câu hỏi của BR17), rồi tạo lượt mới; giờ bắt đầu và deadline do CSDL đặt theo giờ máy chủ. Nút Resume của PR #32 mở thẳng trang của lượt đang làm, cũng ra cùng lượt đó.

Mỗi câu trả lời qua hai điểm rẽ nhánh. Đề đã bị hủy thì System hủy lượt và trả "This assessment was cancelled". Lượt đã chốt hoặc đã quá deadline thì bị từ chối (`responses_attempt_open`) và trang hiện "Not saved". Còn lại câu trả lời được lưu nếu revision cao hơn bản đã lưu; một request cũ hoặc gửi lặp không thay đổi gì. Lượt được chốt đúng một lần, theo một trong ba đường: sinh viên bấm Submit, trang tự nộp khi hết giờ, hoặc `AutoSubmitJob` chốt lượt quá hạn khi trang đã đóng. Cùng một câu lệnh quyết định submitted hay auto_submitted theo giờ máy chủ. Mỗi lần chạy, `AutoSubmitJob` hủy trước các lượt đang làm của đề đã hủy.

Sau khi chốt, System ghi thông báo cho sinh viên; khi ghi danh không còn active, System ghi thêm một dòng audit và thông báo cho giảng viên phụ trách (BR23). `GradingJob` chấm các lượt đã chốt chưa có kết quả theo đáp án của phiên bản đã đóng băng trong đề, mỗi câu đủ điểm hoặc 0, và ghi Result v1 ở trạng thái graded, chưa công bố (công bố là feature 009). Lượt bị hủy không được chấm. Lần chấm lỗi để lượt ở trạng thái chưa chấm và được lấy lại ở lần chạy sau.

## State 1 Lớp học

![State 1 Lớp học](images/state-1-lop-hoc.svg)

Lớp mới tạo ở trạng thái Draft. Admin kích hoạt khi lớp có đúng một giảng viên phụ trách và đóng lớp khi hết học kỳ. Lớp đã đóng chỉ xem: sinh viên vẫn mở được học liệu đã công bố và kết quả của mình, không công bố thêm và không mở lượt làm bài mới.

## State 2 Ghi danh

![State 2 Ghi danh](images/state-2-ghi-danh.svg)

Ghi danh được tạo ở trạng thái Active khi nhập danh sách lớp hoặc ghi danh tay. Từ Active có thể chuyển sang Suspended, Withdrawn hoặc Completed; Suspended và Withdrawn quay lại Active được bằng thao tác tay (nhập lại danh sách lớp không tự kích hoạt lại, đây là giả định số 1 của SRS v1, chưa được nhóm chốt). Sinh viên Suspended hoặc Withdrawn mất quyền xem nội dung của lớp nhưng vẫn xem được kết quả đã công bố của mình. Không chuyển được về Active khi người đó đang dạy lớp.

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

Lượt làm bài bắt đầu ở In progress khi sinh viên bấm Start trong thời gian mở và còn lượt. Mỗi sinh viên chỉ có một lượt đang làm cho một đề; tải lại trang thì quay lại đúng lượt đó, và máy chủ giữ deadline. Lưu câu trả lời chỉ được nhận trước deadline. Lượt được chốt đúng một lần: Submitted khi sinh viên nộp trước deadline, Submitted automatically khi hết giờ (job chạy định kỳ, hoặc bản nộp tới muộn). Khi đề bị hủy, lượt đang làm chuyển sang Cancelled: câu trả lời đã lưu được giữ và không có kết quả nào được tạo. Đề bị hủy trực tiếp (UC-43) hoặc khi đề thay thế của nó được công bố (UC-34).

Vẽ lại ngày 2026-12-01 theo kế hoạch Sprint 3: giảng viên phụ trách hủy được một lượt bằng ngoại lệ hủy (cancellation exception, UC-46), kèm lý do, khi đề đang published. Ngoại lệ áp được cho lượt In progress, Submitted và Submitted automatically, nên hình có thêm hai mũi tên từ hai trạng thái đã chốt sang Cancelled; mũi tên từ In progress dùng chung cho cả hai cách hủy. Lượt đã bị hủy không hủy lại được, và không có chuyển trạng thái nào ra khỏi Cancelled. Lượt bị hủy vẫn tính là một lượt đã dùng; các phiên bản kết quả của nó được giữ nguyên nhưng không còn tính điểm (xem State 9). Gia hạn thời gian (cũng là UC-46) chỉ dời deadline của lượt đang làm, không đổi trạng thái; cho thêm lượt (extra attempt) không đổi trạng thái của lượt nào. Trong lớp đã đóng, hai ngoại lệ này bị từ chối, còn ngoại lệ hủy lượt vẫn ghi được (câu G11, 2026-12-05). Ba chuyển trạng thái sang Cancelled đã có sẵn trong CSDL (luật `attempts_status_transition`, trigger `exception_attempts_apply`); phần Sprint 3 thêm là `ExceptionsService` và màn hình.

Đặc tả: SRS v3 mục 5, hai bảng "Attempt"; UC-46 (luồng 3d, ngoại lệ 5b); `specs/010-review-regrade-exceptions/plan.md` D8 và `data-model.md` mục 5, 6.

## State 8 Yêu cầu phúc khảo

![State 8 Yêu cầu phúc khảo](images/state-8-yeu-cau-phuc-khao.svg)

Vẽ theo kế hoạch Sprint 3. Sinh viên gửi yêu cầu phúc khảo cho một lượt làm của chính mình đã có kết quả công bố, cho cả bài hoặc cho một câu, kèm lý do; yêu cầu sinh ra ở trạng thái Open. Ba điều kiện: lượt ở trạng thái submitted hoặc auto_submitted (lượt bị hủy bị từ chối, và từ 2026-12-05 lượt của một đề đã bị hủy cũng bị từ chối, câu G4); còn trong hạn phúc khảo, đúng 7 × 24 giờ kể từ lần công bố đầu tiên của một kết quả của lượt đó, điểm được sửa sau này không tính lại hạn; và chưa có yêu cầu nào đang mở cho cùng mục tiêu (cả bài, hoặc câu đó). CSDL kiểm lượt đã nộp/có kết quả đã công bố và tính duy nhất của yêu cầu đang mở (`review_requests_published_result`, `uq_review_requests_open`). Service kiểm hạn 7 ngày và trạng thái published của đề; trigger không từ chối đề đã hủy theo G4 (ngoại lệ đã chấp nhận tại G27, plan 010 Complexity Tracking).

Giảng viên phụ trách chuyển yêu cầu sang Accepted hoặc Rejected, luôn kèm ghi chú. Accepted cần ít nhất một câu đổi điểm và lượt chưa bị hủy, và tạo một phiên bản kết quả mới (UC-54, xem State 9). Rejected giữ nguyên kết quả. Yêu cầu đã quyết định thì không đổi nữa (`review_requests_final`); sinh viên được thông báo. Hạn 7 ngày chỉ giới hạn sinh viên: yêu cầu gửi đúng hạn vẫn được quyết định sau khi hết hạn. Giảng viên hỗ trợ chỉ xem danh sách.

Enum `review_status` còn giá trị `withdrawn`, và trigger của CSDL cho phép open → withdrawn, nhưng không thao tác nào của hệ thống ghi giá trị này: sinh viên không rút được yêu cầu (quyết định D10 ngày 2026-11-14). Vì vậy `withdrawn` chỉ là một ghi chú trên hình, không phải một trạng thái hay một mũi tên.

Đặc tả: SRS v3 mục 5, bảng "Review request"; UC-52, UC-53; `specs/010-review-regrade-exceptions/data-model.md` mục 2 và `plan.md` D3, D4.

## State 9 Phiên bản kết quả

![State 9 Phiên bản kết quả](images/state-9-ket-qua.svg)

Vẽ theo kế hoạch Sprint 3; riêng việc chấm tự động ra phiên bản 1 đã có từ Sprint 2 (feature 008). Đối tượng trên hình là một phiên bản kết quả, tức một dòng của bảng `results`. Nó có hai trạng thái lưu được: Graded, not published (`published_at` còn trống) và Graded, published. Phiên bản 1 do hệ thống chấm (UC-42) và chưa công bố. Giảng viên phụ trách công bố kết quả của một đề (UC-48): mỗi lượt đã nộp được công bố phiên bản hiện tại của nó, khi lớp chưa đóng và đề chưa bị hủy (câu G4, 2026-12-05: đề đã bị hủy, kể cả đề gốc bị hủy vì đề thay thế được công bố, không công bố gì nữa; kết quả đã công bố trước đó vẫn để sinh viên xem); người công bố và giờ máy chủ được ghi một lần, không gỡ và không sửa (`results_published_once`).

Sửa điểm (UC-54) không đổi phiên bản nào: nó thêm phiên bản n + 1, do một yêu cầu phúc khảo được chấp nhận (UC-53) hoặc một quyết định chấm lại (UC-55), kèm lý do. Phiên bản mới được công bố ngay trong cùng bước khi phiên bản nó thay đã công bố, nên trên hình có một mũi tên từ điểm bắt đầu vào thẳng Graded, published; ngược lại nó chờ lần công bố kết quả tiếp theo. Lần công bố đầu tiên của một lượt là mốc bắt đầu hạn phúc khảo 7 ngày (State 8).

"Cancelled" không phải trạng thái của kết quả. Enum `result_status` có giá trị `cancelled` nhưng không feature nào ghi nó (quyết định E1 ngày 2026-11-14): mọi dòng đều là `graded`. Kết quả không còn tính khi lượt làm của nó ở Cancelled (State 7); khi đó nó hiện là "Cancelled", không được công bố, sửa điểm hay chấm lại, và các phiên bản đã lưu vẫn giữ nguyên.

Mục 5 của SRS v3 còn một bảng thứ hai về kết quả: mức sinh viên được xem của một kết quả đã công bố (chỉ điểm, thêm bài làm, thêm đáp án; UC-49, UC-51). Mức này thuộc về đề, không thuộc về từng kết quả: đó là hai lần mở độc lập của giảng viên phụ trách, lưu ở `assessments.responses_released_at` và `assessments.answers_released_at`, mỗi lần chỉ làm một lần và không đổi trạng thái của đề hay của kết quả. Nó không có máy trạng thái riêng nên không vẽ; đặc tả ở SRS v3 mục 5, bảng "Visibility of a published result for its student", và `specs/009-result-publishing/data-model.md` mục 5.

Đặc tả: SRS v3 mục 5, bảng "Result" và "Result version"; UC-42, UC-48, UC-54; `specs/009-result-publishing/data-model.md` mục 5, 6 và `plan.md` D4, D11; `specs/010-review-regrade-exceptions/data-model.md` mục 3.

## State 10 Thông báo

![State 10 Thông báo](images/state-10-thong-bao.svg)

Vẽ theo kế hoạch Sprint 3; việc ghi thông báo đã có từ Sprint 2 (feature 006 và 007), còn danh sách và "mark as read" thuộc feature 011. Mỗi thông báo là một dòng `notifications` cho đúng một người nhận. Hệ thống tạo nó ở Unread khi một use case có thay đổi ảnh hưởng tới người đó (UC-61). Người nhận chuyển nó sang Read bằng "Mark as read" hoặc bằng cách chọn thông báo (UC-60); `read_at` được ghi một lần theo giờ máy chủ. Đánh dấu lại một thông báo đã đọc không đổi gì. Thông báo không quay lại Unread và không bị xóa. Trạng thái lưu theo người nhận: thông báo của người khác về cùng sự kiện hoặc cùng thông báo lớp không đổi.

Hai đối tượng khác của BP6 trong mục 5 của SRS v3 không có hình: thông báo lớp (announcement) chỉ có một trạng thái "posted", và nhắc hạn (deadline reminder) chỉ được suy ra từ việc đã có sự kiện `deadline_reminder` của đề hay chưa, không lưu thành trạng thái.

Đặc tả: SRS v3 mục 5, bảng "Notification"; UC-59 tới UC-61; `specs/011-notifications-progress/data-model.md` mục 2, 5 và `plan.md` D5.

## State 11 Bản sao lưu

![State 11 Bản sao lưu](images/state-11-ban-sao-luu.svg)

Vẽ theo kế hoạch Sprint 3. Bản sao lưu không có dòng nào và không có trạng thái nào trong CSDL; trạng thái của nó nằm ở thư mục trên máy chủ. Admin bắt đầu một bản sao lưu (UC-24) khi không có bản nào khác đang tạo. Trong lúc Being made, thư mục có tên kết thúc bằng `.partial` và không được liệt kê. Khi bản sao CSDL rồi bản sao file học liệu đều đã ghi xong, hệ thống ghi `manifest.json`, đổi tên thư mục và ghi dòng audit `backup.create`: bản sao lưu ở Complete và hiện trong trang "Backups". Nếu bản sao lưu không hoàn tất được, ví dụ một bản sao lỗi hoặc không ghi được thư mục, hệ thống gỡ thư mục dở, báo lỗi và không ghi dòng audit nào; vì vậy không có trạng thái "failed" được lưu, và trên hình nhánh này đi thẳng tới điểm kết thúc. Bản Complete chỉ mất khi người vận hành máy chủ xóa bằng tay; hệ thống không tự xóa và không đổi gì ở nó. Khôi phục (UC-25) đọc một bản Complete.

Dòng audit (audit entry) trong cùng bảng của SRS v3 chỉ có một trạng thái, đã ghi, nên không có hình.

Đặc tả: SRS v3 mục 5, bảng "Audit entry and backup"; UC-24 (ngoại lệ 2a, 2b), UC-25; `specs/012-audit-backup/data-model.md` mục 3, 5 và `plan.md` D5.

## Chỗ cần nhóm xác nhận

- CSDL chỉ giới hạn tập trạng thái (enum) và các điều kiện ghi trên hình; nó không cấm chuyển ngược, ví dụ từ closed về active. Sơ đồ chỉ vẽ các chuyển trạng thái mà SRS v1 mô tả
- SRS v1 chưa nói khi nào ghi danh chuyển sang Completed; trên hình sự kiện này chỉ ghi là "complete"
- Ai tạo publication ở trạng thái Draft (giảng viên bất kỳ của lớp hay chỉ giảng viên phụ trách) chưa được chốt; sơ đồ use case 1 đang để use case "Organize content by chapter or week" cho Lecturer
- State 7 tới State 11 (phần Sprint 3) vẽ theo kế hoạch ngày 2026-12-01; code chưa viết. Bốn câu hỏi của phần G trong `Questions_Human.md` liên quan tới các hình này đã được trả lời ngày 2026-12-05: G4 = B (đề đã bị hủy thì không công bố kết quả nữa và sinh viên không gửi được yêu cầu phúc khảo cho lượt làm của nó; State 8 và State 9 đã thêm điều kiện này), G10 = A (mỗi lượt làm có hạn phúc khảo riêng, như State 8 đang vẽ), G11 = C (trong lớp đã đóng chỉ ghi được ngoại lệ hủy lượt; thêm giờ và thêm lượt bị từ chối; State 7 không đổi vì hai ngoại lệ này không đổi trạng thái lượt làm) và G36 = A (Admin bắt đầu sao lưu trên trang, như State 11 đang vẽ)
- CSDL cho phép yêu cầu phúc khảo đi từ open sang `withdrawn` (chú thích của luật R11), nhưng theo quyết định D10 không thao tác nào ghi giá trị này. State 8 vẽ theo quyết định; giá trị enum vẫn nằm trong schema
- Điểm đã có câu trả lời: việc hủy một lượt đã chốt bằng ngoại lệ, để ngỏ ở State 7 từ ngày 2026-11-24, nay đã vẽ theo UC-46
- State 11: bảng trạng thái của SRS v3 và plan của feature 012 chỉ nói hệ thống gỡ thư mục `.partial` khi bản sao lưu lỗi. Chưa nơi nào nói điều gì xảy ra với thư mục `.partial` còn lại khi tiến trình API dừng giữa chừng (cờ "đang sao lưu" chỉ nằm trong bộ nhớ của tiến trình): theo plan nó không được liệt kê và không ai gỡ
