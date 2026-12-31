# BP2 — Học liệu (Learning content / Materials)

> Tài liệu để Quân hiểu trọn vẹn **BP2 – màn học liệu**: nghiệp vụ, dữ liệu, từng màn hình, luồng chạy, code ở đâu và các phần **sửa giao diện**. Đọc kèm `docs/design/erd.md` (ERD 2), `DESIGN.md`, `docs/design/ui-sketch.md` (UI 3, UI 5).

## 1. BP2 là gì

| Thuộc tính | Giá trị |
|---|---|
| Nhóm nghiệp vụ | **BP2 Learning content** — mã chức năng `F2.1–F2.4` |
| Module backend | `materials` (`backend/src/materials`) |
| Thư mục frontend | `frontend/src/features/materials` |
| Vai trò | Lecturer (tạo học liệu, tải phiên bản) · **Responsible Lecturer** (công bố / đổi phiên bản công bố / ẩn-hiện) · Student (xem & tải học liệu đã phát hành) |
| User story | **US-2.1, US-2.2, US-2.3** (đều là *Must*, Sprint 1) |
| Mục tiêu | Phân phối học liệu **có kiểm soát phiên bản** (không mất bản cũ), có **khung thời gian mở**, và **chặn tuyệt đối truy cập trái phép** (kể cả dán link trực tiếp) |

## 2. Luật nghiệp vụ chi phối

| Luật | Nội dung (tóm tắt) |
|---|---|
| **BR3** | Chỉ nhận PDF, Office, ảnh, zip (**tối đa 50 MB**) hoặc link ngoài. Tùy chọn "không cho tải xuống" **chỉ bật được với PDF và ảnh** |
| **BR12** | Admin **không** đọc nội dung học liệu/đề thi (màn Materials ẩn với Admin) |
| **BR16** | Lớp đã `closed` là **chỉ đọc**: không công bố học liệu mới, nhưng học liệu đã công bố vẫn xem/tải được |
| **BR20** | Khi công bố, hệ thống **gửi thông báo** cho sinh viên đang học |

## 3. Mô hình dữ liệu (ERD 2 — "Học liệu và ngân hàng câu hỏi")

| Thực thể | Vai trò | Ghi chú |
|---|---|---|
| **Material** | Học liệu gắn với một học phần (course) | Có `latestVersion`, `versionCount` |
| **MaterialVersion** | **Thực thể yếu**, khóa riêng phần `version_no` | Mỗi lần upload = **một phiên bản mới**; bản cũ **không ghi đè, không xóa** |
| **MaterialPublication** | Nối **phiên bản** với **lớp** | Danh tính là cặp `(class, material)` → mỗi học liệu chỉ công bố **một lần** trong một lớp |
| **PublicationVersion** | Lịch sử **đổi phiên bản đang công bố** | Mỗi lần đổi version công bố thêm 1 dòng; dòng mới nhất = version đang công bố |

Enum (từ `frontend/src/features/materials/api.ts`):

- `MaterialKind`: `file` · `link`
- `MaterialCategory`: `lecture` · `syllabus` · `reading` · `exercise` · `other`
- `UnitType`: `chapter` · `week`
- `PublicationStatus`: `draft` · `published` · `hidden`
- `PublicationVisibility`: `draft` · `hidden` · `scheduled` · `shown` · `expired`

## 4. Màn hình của BP2

| Màn hình | Route | Vai trò thấy | File frontend | Ghi chú |
|---|---|---|---|---|
| Tab **Materials** của lớp | `/classes/:classId/materials` | Lecturer + Student (Admin → *Not allowed*) | `ClassMaterialsTab.tsx` | **Rẽ nhánh theo vai trò trong lớp**: `student` → `ClassMaterialsPage` (UI 3), `responsible/supporting` → `PublishMaterialPage` (UI 5) |
| **Học liệu đã phát hành** (sinh viên) | (trong tab trên) | Student | `ClassMaterialsPage.tsx` | Nhóm theo **chương/tuần**; nút `Open` (PDF/ảnh mở trong trình duyệt) và `Download` (loại khác); nhãn **`View only`** khi giảng viên tắt tải |
| **Công bố học liệu** (giảng viên) | (trong tab trên) | Lecturer | `PublishMaterialPage.tsx` | Bảng học liệu của học phần + phiên bản đang công bố; nút `Publish` / `Hide` / `Show`; giảng viên hỗ trợ **không** thấy nút công bố |
| **Một mục học liệu** (link trực tiếp) | `/classes/:classId/materials/:publicationId` | Theo quyền | `MaterialLinkPage.tsx` | Dán link trực tiếp vẫn bị server chặn nếu chưa phát hành/hết hạn/sai lớp |
| **Syllabus** (Admin) | `/admin/courses/:courseId/syllabus` | Admin | `SyllabusPage.tsx` | Quản lý học liệu cấp **học phần**; nút `Upload syllabus` |
| Hộp thoại | — | — | `UploadDialog.tsx`, `PublishDialog.tsx`, `PlaceDialog.tsx`, `HistoryDialog.tsx` | Upload phiên bản · Công bố (chương/tuần, giờ phát hành, giờ kết thúc, allow download) · Đặt học liệu vào chương/tuần · Xem lịch sử phiên bản |

Các nhãn người dùng thấy (đã kiểm trong code/test): `Publish`, `Hide`, `Show`, `Upload version`, `Place`, `Move`, `Release settings`, `View only`, `Download`, empty state `No materials have been released yet`.

## 5. Luồng end-to-end

1. **Tạo học liệu + tải phiên bản** (Lecturer): `UploadDialog` → `useCreateMaterial`/`useUploadVersion` → `POST /api/courses/:courseId/materials` hoặc `POST /api/materials/:id/versions`. Mỗi lần tải lên tạo `MaterialVersion` mới.
2. **Công bố vào lớp** (Responsible Lecturer): `PublishDialog` → `usePublishMaterial` → `POST /api/classes/:classId/publications` → `MaterialsService.publish` kiểm `ClassPolicy.isResponsibleLecturer`, học liệu phải **cùng học phần** với lớp (`material_publications_same_course`), lớp chưa `closed`; ghi `material_publications` + lịch sử + **thông báo** (BR20).
3. **Đổi phiên bản công bố**: `useSwitchVersion` → `PUT /api/publications/:id/version` (hành động tường minh, giữ lịch sử qua `PublicationVersion`).
4. **Ẩn/Hiện**: `useHidePublication` / `useShowPublication` → `POST /api/publications/:id/hide|show`.
5. **Học liệu đã phát hành** (Student): `ClassMaterialsPage` → `useReleasedMaterials` → `GET /api/classes/:classId/publications` (server trả `ReleasedMaterial[]` cho sinh viên, `Publication[]` cho giảng viên).
6. **Xem/tải file**: `publicationFileUrl()` → `GET /api/publications/:id/file` → `MaterialsService.openFile` **kiểm quyền rồi mới** đọc file từ `LocalVolumeStorage`. Thư mục file **không public** ra ngoài mạng.

> Điểm "ăn tiền": học liệu **không có link trực tiếp tới file**; mọi download đều đi qua API và **cùng một lượt kiểm quyền**.

## 6. Code backend (module `materials`)

| File | Vai trò |
|---|---|
| `backend/src/materials/materials.controller.ts` | Endpoint: `publish` (~`:92`), `file` (~`:147`), ... |
| `backend/src/materials/materials.service.ts` | Nghiệp vụ: `publish` (~`:323`), `openFile` (~`:614`), đổi version, ẩn/hiện |
| `backend/src/materials/materials-access.ts` | Kiểm quyền truy cập (dùng cho cả file) |
| `backend/src/materials/materials.guard.ts` | Guard cho route file |
| `backend/src/materials/local-volume-storage.ts` | Adapter đọc/ghi file trên docker volume |
| `backend/src/materials/file-types.ts` | Danh sách loại file & giới hạn (BR3) |
| `backend/src/materials/publication-view.ts` | Hình dạng dữ liệu trả về (Publication vs ReleasedMaterial) |

## 7. Sửa giao diện BP2 (đã làm)

| Việc | Nội dung | Bằng chứng |
|---|---|---|
| **Tách file khổng lồ theo code review** | `ClassMaterialsTab.tsx` (1395 dòng) được tách thành các đơn vị nhỏ: `ClassMaterialsPage`, `UploadDialog`, `PublishDialog`, `PublishMaterialPage`, `HistoryDialog`, `PlaceDialog`, và gom hook vào `api.ts`. Đồng thời tách mock sang `shared/api/mock-materials.ts`. | commit `3e2eb02 fix(frontend): address code review feedback for BP2 and BP7` |
| **Rẽ nhánh theo vai trò rõ ràng** | Tab Materials chọn đúng trang theo `classDetail.myRole`; Admin bị trả về `NotAllowedPage` (BR12) | `ClassMaterialsTab.tsx` |
| **Bám convention Sprint 1** | Head card hồng (`bg-[#FAEDEF] border-[#F4D9DF]`), card trắng cho danh sách, hộp thoại qua `shared/ui/Dialog` + `DialogActions` (Cancel bên trái) | `DESIGN.md` mục "Sprint 1 conventions" |

> Lưu ý: các **khoảng trống giao diện chung** (nút 32–36 px < 44 px, icon search che placeholder do padding global, sidebar 230 px làm 375px phải cuộn ngang) được ghi ở `DESIGN.md` mục **"Known gaps of the whole client"** — đây là hạn chế toàn client, không riêng BP2.

## 8. Hiểu nhanh — điểm dễ bị hỏi

- **Sửa học liệu = tạo version mới**, không ghi đè bản đã phát hành; đề/kết quả cũ vẫn trỏ về đúng version cũ.
- **Công bố là hành động của Responsible Lecturer**, không phải giảng viên thường.
- **"View only" chỉ có với PDF & ảnh** (BR3).
- Link trực tiếp `.../materials/:publicationId` **không vượt được** kiểm quyền ở server.
- Lớp `closed` → không công bố thêm, nhưng **vẫn xem/tải học liệu cũ** (BR16).
