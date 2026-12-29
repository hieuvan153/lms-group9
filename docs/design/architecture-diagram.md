# Architecture Diagram

Vẽ ngày 2026-11-12 theo slide bài 12 và 13 (System architecture) của môn học. Ba sơ đồ UML mô tả kiến trúc hệ thống: thành phần, triển khai và gói. Nội dung khớp với tài liệu kiến trúc trong repo, `docs/architecture/architecture.md`; mỗi sơ đồ ở đó đi kèm phần đặc tả (specification) bằng bảng. Nhóm chưa duyệt. Các lựa chọn công nghệ ở Tech stack.

Bản để sửa bằng draw.io, mỗi sơ đồ một trang: [architecture.drawio](drawio/architecture.drawio). Mỗi sơ đồ có bản PNG cùng tên. Chữ trên hình viết bằng tiếng Anh.

## Cách đọc

- Hình chữ nhật có biểu tượng nhỏ ở góc trên phải: component, một phần thay thế được của hệ thống
- Hình tròn: interface. Nét liền nối interface với component cung cấp nó; mũi tên nét đứt đi từ component sử dụng nó
- Hộp 3 chiều: node, tức một máy hoặc một môi trường chạy. Component vẽ bên trong node nghĩa là chạy trên node đó
- Hình chữ nhật có tab: package. Mũi tên nét đứt từ A sang B nghĩa là A được phép dùng B
- Hình trụ: Docker volume, nơi giữ dữ liệu khi container khởi động lại
- Màu tím: module kiểm soát truy cập (`auth`, `policy`). Màu xanh: hạ tầng dùng chung. Màu xám: hệ thống bên ngoài, nhóm không xây

## Ba sơ đồ

| Sơ đồ | Loại UML | Trả lời câu hỏi |
|---|---|---|
| 1 Thành phần | Component diagram | Hệ thống gồm những phần nào, nối với nhau qua interface nào |
| 2 Triển khai | Deployment diagram | Mỗi phần chạy trên máy nào, nói chuyện bằng giao thức gì |
| 3 Gói | Package diagram | Code chia module ra sao, module nào được phụ thuộc module nào |

Hệ thống là client–server với ba layer logic (presentation, application, data). Các thành phần phía server chạy chung trên một node nên đây là ba layer chứ chưa phải ba tier; khi tách cơ sở dữ liệu và file sang hạ tầng riêng thì mới thành ba tier.

## 1 Thành phần

![Architecture 1 Thành phần](images/architecture-1-thanh-phan.svg)

Web client (React) gọi Reverse proxy (Caddy) qua HTTPS; proxy chuyển các request `/api` tới API (NestJS) qua interface REST/JSON API. API dùng interface SQL của Database (PostgreSQL), File I/O của File storage và OpenID Connect của Microsoft identity platform để đăng nhập. Bên trong API là chín module theo nghiệp vụ, Scheduler chạy ba job theo giờ (tự nộp bài của `attempts`, chấm bài của `results`, nhắc hạn của `notifications`) và `prisma` là lớp truy cập cơ sở dữ liệu.

## 2 Triển khai

![Architecture 2 Triển khai](images/architecture-2-trien-khai.svg)

Có ba node: máy người dùng chạy trình duyệt, một máy server (laptop của nhóm) chạy Docker, và Microsoft Entra ID ở bên ngoài. Trong Docker có ba container `proxy`, `api`, `db`, một job chạy một lần để nạp các script cơ sở dữ liệu, và hai volume giữ dữ liệu của database và file học liệu. Trên mỗi đường nối ghi giao thức: HTTPS từ trình duyệt, HTTP nội bộ từ proxy tới api, SQL qua TCP 5432 tới db, và HTTPS tới Microsoft khi đăng nhập.

## 3 Gói

![Architecture 3 Gói](images/architecture-3-goi.svg)

Bên phải là API: các module nghiệp vụ (feature modules) không import lẫn nhau, trừ `materials`, `assessments`, `attempts` và `results` cùng gọi `notifications`. Khi cần dữ liệu của module khác, module đọc qua `prisma`. Mọi module nghiệp vụ được dùng `auth`, `policy` và `prisma`; `auth` và `policy` chỉ dùng `prisma`, nên không có vòng phụ thuộc. Bên trái là thư mục của Web client, chia theo đúng tên module của API: `app` dùng `features`, `features` dùng `shared/ui` và `shared/api`, và chỉ `shared/api` gọi REST/JSON API.
