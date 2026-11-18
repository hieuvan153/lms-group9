# UI Sketch

Sáu bản phác thảo giao diện (wireframe) cho các màn hình của Sprint 1, vẽ ngày 2026-11-12 từ SRS v1 (`docs/requirements/srs-v1.md`, mục 4.1 đến 4.3). Nhóm chưa duyệt. Slide bài 11 (trang 6) yêu cầu các yêu cầu về giao diện phải được thể hiện bằng bản phác thảo, vì không thể đặc tả giao diện đồ họa chỉ bằng văn bản.

Đây là bản phác thảo độ trung thực thấp (low-fidelity): chỉ có khung, nhãn và luồng thao tác, chưa có màu, font hay icon. Thành viên phụ trách UI/UX sẽ tinh chỉnh chúng thành prototype bấm được ở task 1.4 của kế hoạch.

Mỗi bản có file SVG và PNG cùng tên trong `Attachments`. Chữ trên hình viết bằng tiếng Anh.

## Cách đọc

- Mỗi hình là một khung trình duyệt desktop 1280×800, chỉ dùng thang xám
- Vòng tròn đen có số là chú thích (callout), giải thích ở danh sách dưới mỗi hình
- Chữ nghiêng màu xám là ghi chú của bản phác thảo, không phải chữ trên giao diện
- Thanh xám là chỗ giữ chỗ cho nội dung chưa thiết kế; ô có dấu chéo là chỗ đặt logo hoặc ảnh
- Khung nét đứt là một biến thể hoặc trạng thái khác của cùng màn hình
- Nút nền đen là hành động chính của màn hình; nút viền là hành động phụ
- Mục menu mờ có chữ "later" thuộc các sprint sau, chỉ vẽ để thấy vị trí

## Sáu màn hình

| Hình | Màn hình | Vai trò | User story |
|---|---|---|---|
| UI 1 | Đăng nhập | Student, Lecturer, Admin | US-7.1, US-7.2 |
| UI 2 | Lớp của tôi | Student, Lecturer | US-1.2, US-7.1, US-7.3 |
| UI 3 | Học liệu của lớp | Student | US-2.3, US-1.2, US-7.3 |
| UI 4 | Danh sách lớp và nhập Excel | Admin (hoặc giảng viên phụ trách được ủy quyền) | US-1.4, US-1.5 |
| UI 5 | Công bố học liệu | Giảng viên phụ trách | US-2.1, US-2.2 |
| UI 6 | Quản lý tài khoản | Admin | US-7.4, US-7.2 |

## UI 1 Đăng nhập

![UI 1 Đăng nhập](images/ui-1-dang-nhap.svg)

Phục vụ: US-7.1 (đăng nhập bằng Microsoft), US-7.2 (đăng nhập bằng mật khẩu riêng, buộc đổi mật khẩu tạm).

1. "Sign in with Microsoft" là hành động chính, dành cho sinh viên và giảng viên; chỉ nhận tài khoản thuộc tên miền của trường
2. Thông báo lỗi trung lập: cùng một câu cho mọi nguyên nhân (email chưa có tài khoản LMS, tài khoản bị khóa, sai mật khẩu), không tạo phiên
3. Form "Admin sign-in" là hành động phụ, gồm e-mail và mật khẩu, chỉ cho Admin và tài khoản test
4. Không có tự đăng ký: tài khoản do Admin tạo hoặc sinh ra khi nhập danh sách lớp
5. Trạng thái B: tài khoản đang dùng mật khẩu tạm phải đặt mật khẩu mới trước khi mở bất kỳ trang nào; không có menu, chỉ có form và "Sign out"
6. Gợi ý quy tắc ngay dưới ô nhập: ít nhất 10 ký tự và khác mật khẩu tạm; lỗi hiện ngay cạnh ô nhập

## UI 2 Lớp của tôi

![UI 2 Lớp của tôi](images/ui-2-lop-cua-toi.svg)

Phục vụ: US-1.2 (sinh viên và giảng viên xem danh sách lớp của mình với học phần, học kỳ, trạng thái), US-7.1 (người có nhiều vai trò chọn giao diện theo vai trò), US-7.3 (chỉ thấy lớp mình có quyền).

1. Menu điều hướng bên trái, giống nhau ở mọi trang sau đăng nhập; mục đang mở được tô nền và in đậm
2. Bộ chuyển vai trò "View as" chỉ hiện với người có từ hai vai trò; đổi vai trò thì menu và trang chủ đổi theo
3. Tên người dùng và "Sign out" luôn nằm ở góc trên phải
4. Bộ lọc theo học kỳ, trạng thái và ô tìm theo mã lớp hoặc mã học phần
5. Bảng lớp: mã lớp, học phần, học kỳ, trạng thái (Draft, Active, Closed) và vai trò của mình trong lớp
6. "Open" vào trang của lớp; lớp đã đóng ghi rõ "Open (read-only)"
7. Biến thể cho sinh viên: cùng bố cục, chỉ gồm lớp đang ghi danh và lớp đã đóng ở chế độ chỉ đọc, không có bộ chuyển vai trò

## UI 3 Học liệu của lớp

![UI 3 Học liệu của lớp](images/ui-3-hoc-lieu-cua-lop.svg)

Phục vụ: US-2.3 (sinh viên xem và tải học liệu đã phát hành), US-1.2 (lớp đã đóng vẫn mở được học liệu), US-7.3 (từ chối truy cập không tiết lộ tài nguyên có tồn tại hay không).

1. Breadcrumb cho biết đang ở lớp nào; tiêu đề lớp kèm nhãn trạng thái
2. Học liệu đã công bố được nhóm theo chương hoặc tuần, theo thứ tự giảng viên đặt
3. "Open": file PDF và ảnh mở ngay trong trình duyệt
4. "Download": các loại file khác thì tải về
5. Nhãn "View only": khi giảng viên không cho tải, chỉ còn nút mở xem trong trình duyệt
6. Học liệu chưa đến giờ phát hành không xuất hiện trong danh sách của sinh viên (ô nét đứt chỉ để minh họa); học liệu bị ẩn hoặc hết hạn cũng vậy, và link trực tiếp trả về "Not allowed"
7. Biến thể lớp đã đóng: có băng thông báo chỉ đọc, sinh viên vẫn mở và tải được học liệu đã công bố, không có gì mới được công bố

## UI 4 Danh sách lớp và nhập Excel

![UI 4 Danh sách lớp và nhập Excel](images/ui-4-danh-sach-lop-va-nhap-excel.svg)

Phục vụ: US-1.4 (nhập danh sách lớp từ file .xlsx), US-1.5 (đổi trạng thái ghi danh, ủy quyền quản lý danh sách).

1. Các tab của trang lớp; "Roster" là danh sách ghi danh
2. "Import from Excel" là hành động chính: tải lên file .xlsx có dòng tiêu đề và ba cột mã sinh viên, họ tên, email
3. Ô chọn ủy quyền: Admin cho phép hoặc thu lại quyền quản lý danh sách của giảng viên phụ trách
4. Bảng ghi danh: mã sinh viên, họ tên, email, trạng thái (Active, Suspended, Withdrawn, Completed) và ngày bắt đầu trạng thái
5. "Change status" trên từng dòng mở hộp thoại đổi trạng thái
6. Hộp thoại đổi trạng thái: chọn trạng thái mới và bắt buộc nhập lý do; thay đổi được ghi vào lịch sử kèm người và thời điểm; "Cancel" để bỏ thao tác
7. Kết quả nhập: bốn con số enrolled, accounts created, skipped, rejected
8. Bảng chi tiết: số dòng trong file và lý do của từng dòng bị từ chối hoặc bỏ qua; các dòng hợp lệ vẫn được nhập dù có dòng lỗi

## UI 5 Công bố học liệu

![UI 5 Công bố học liệu](images/ui-5-cong-bo-hoc-lieu.svg)

Phục vụ: US-2.1 (tạo học liệu, tải lên phiên bản), US-2.2 (công bố vào lớp, đổi phiên bản, ẩn, hiện).

1. Bảng học liệu của học phần: phiên bản mới nhất, phiên bản đang công bố trong lớp (tuần, thứ tự, giờ phát hành) và trạng thái hiển thị (Shown, Scheduled, Hidden, chưa công bố)
2. "Upload version" tải lên phiên bản mới của học liệu
3. Nút giữa đổi theo trạng thái: "Publish" khi chưa công bố, "Hide" khi đang hiện, "Show" khi đang ẩn; giảng viên hỗ trợ không thấy các nút này
4. "History" mở lịch sử phiên bản
5. Bảng tải lên: chọn file (PDF, Word, PowerPoint, Excel, ảnh, zip, tối đa 50 MB) hoặc link ngoài, kèm ghi chú thay đổi; file sai loại hoặc quá lớn bị từ chối với thông báo ngay tại chỗ
6. Hộp thoại công bố: phiên bản, chương hoặc tuần, thứ tự, giờ phát hành và giờ kết thúc (không bắt buộc); mỗi học liệu chỉ công bố một lần trong một lớp
7. Ô "Allow download": bỏ chọn thì sinh viên chỉ xem được trong trình duyệt (nhãn "View only" ở UI 3)
8. Lịch sử phiên bản: các phiên bản cũ được giữ và không sửa được; mỗi lần đổi phiên bản đang công bố đều được ghi lại

## UI 6 Quản lý tài khoản

![UI 6 Quản lý tài khoản](images/ui-6-quan-ly-tai-khoan.svg)

Phục vụ: US-7.4 (tạo tài khoản, khóa và mở lại, đặt lại mật khẩu tạm, gán và thu vai trò), US-7.2 (mật khẩu tạm phải đổi ở lần đăng nhập kế tiếp).

1. Ô tìm theo tên, email hoặc mã; lọc theo vai trò và trạng thái
2. "Create account" là hành động chính của trang
3. Bảng người dùng: họ tên, email, vai trò, mã sinh viên hoặc mã cán bộ, cách đăng nhập (Microsoft hoặc Local) và trạng thái
4. Ba hành động trên từng dòng: "Roles", "Reset password", và "Suspend" hoặc "Reactivate" tùy trạng thái
5. Form tạo tài khoản: email, họ tên, một hoặc nhiều vai trò; vai trò Student cần mã sinh viên, vai trò Lecturer cần mã cán bộ; email và các mã không được trùng, lỗi hiện ngay trong form
6. Hộp thoại vai trò: đánh dấu để gán, bỏ dấu để thu; có hiệu lực ở yêu cầu kế tiếp của người dùng và được ghi lại kèm người và thời điểm
7. Đặt lại mật khẩu tạm cho tài khoản đăng nhập bằng mật khẩu riêng; người dùng buộc phải đổi ở lần đăng nhập kế tiếp (trạng thái B của UI 1); Admin không xem được mật khẩu hiện có
8. Hộp thoại xác nhận khóa tài khoản: nói rõ hậu quả (không đăng nhập được, các phiên đang mở kết thúc) và việc có thể mở lại sau

## Nguyên tắc từ slide bài 11

Số trang là số ghi ở góc slide "11 - User Experience".

- **Phác thảo trước, prototype sau (trang 6, 7, 8, 9):** yêu cầu giao diện được thể hiện bằng bản phác thảo; wireframe thể hiện cấu trúc điều khiển và tương tác, làm nhanh, rẻ và sẵn sàng bỏ đi để vẽ lại. Sáu hình này dừng ở mức wireframe
- **Chưa phải mock-up (trang 7, 10):** màu sắc, font và icon thuộc về mock-up; prototype có điều khiển để thử tương tác và điều hướng là bước của task 1.4
- **Khớp với mental model của người dùng (trang 11, 12, 14):** màn hình dùng đúng từ của người dùng (lớp, tuần, học liệu, danh sách lớp), không lộ cấu trúc dữ liệu. Ví dụ sinh viên thấy học liệu xếp theo tuần như trên lớp, không thấy khái niệm "lần công bố" hay những học liệu chưa phát hành
- **Điều hướng (trang 20, 23):** menu luôn hiện nên dễ quan sát và dùng; menu phân cấp hai tầng (menu trái theo vai trò, tab trong trang lớp) để mỗi tầng chỉ có vài lựa chọn; breadcrumb cho biết đang ở đâu
- **Nhất quán (trang 22):** cùng một khung ứng dụng cho mọi vai trò; nhãn trạng thái cùng kiểu ở mọi bảng; nút chính luôn nền đen, hộp thoại nhập liệu luôn có "Cancel" bên trái nút chính
- **Phản hồi (trang 22):** sau mỗi thao tác có kết quả nhìn thấy được, như bảng kết quả nhập Excel với bốn con số, nhãn trạng thái đổi ngay trên dòng, lịch sử phiên bản
- **Đảo ngược hoặc dừng thao tác (trang 22):** mọi hộp thoại nhập liệu có "Cancel"; Hide đi với Show, Suspend đi với Reactivate; thao tác có hậu quả lớn (khóa tài khoản) phải xác nhận
- **Quản lý lỗi dễ hiểu và đơn giản (trang 22):** lỗi viết bằng câu thường, đặt ngay cạnh chỗ gây lỗi; kết quả nhập nêu số dòng và lý do; lỗi đăng nhập dùng một câu trung lập
- **Đơn giản là tốt (trang 24):** mỗi màn hình một việc chính và một nút chính; không có phần trang trí
- **Trình bày thông tin (trang 26):** dùng chữ cho nội dung cần chính xác, không nhập nhằng (trạng thái, lý do, số dòng); phần đồ họa đơn giản, cùng một kiểu nhãn với các biến thể đặc, viền, nét đứt cho các trạng thái khác nhau
- **Thử với người dùng thật (trang 6):** giao diện cần được thử nghiệm với người dùng thật và thay đổi theo phản hồi của họ; việc này chưa làm, sẽ làm trên prototype của task 1.4

## Điểm cần nhóm xem lại

Đã chốt ngày 2026-11-13 (SRS v1, mục 9):

- UI 6: Admin tự gõ mật khẩu tạm (hiện dấu chấm)
- UI 2: lớp ở trạng thái Draft không hiện trong danh sách của sinh viên và giảng viên, chỉ Admin thấy. Hình UI 2 còn vẽ một lớp Draft trong danh sách của giảng viên, cần vẽ lại

Các chi tiết dưới đây do bản phác thảo tự chọn, SRS v1 chưa nói rõ:

- UI 5: nhãn "Scheduled" cho học liệu đã công bố nhưng chưa đến giờ phát hành
- UI 4: nút "Import again" trong bảng kết quả, và việc nút "Save" bị khóa khi chưa nhập lý do
- Tên người, mã lớp, email và địa chỉ trang trên hình chỉ là dữ liệu minh họa
