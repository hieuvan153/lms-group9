# Luồng hoạt động của Frontend — Dự án LMS (lms-group9)

> Tài liệu giải trình chi tiết cách frontend hoạt động: từ lúc người dùng tương tác, quản lý trạng thái, gọi API, điều hướng, xử lý lỗi, xác thực/phân quyền, render component đến xử lý sự kiện.
> Mã nguồn tham chiếu: `lms-group9/frontend/src/`

---

## 0. Tổng quan kiến trúc

| Thành phần | Công nghệ / Vai trò | File gốc |
|---|---|---|
| Build & dev server | Vite + React 19 + TypeScript strict | `frontend/` |
| Định tuyến | `react-router-dom` (data router) | `src/app/router.tsx` |
| Server-state | `@tanstack/react-query` | `src/shared/api/query-client.ts` |
| HTTP client | wrapper `fetch` tự viết | `src/shared/api/http.ts` |
| UI | Tailwind + component dùng chung | `src/shared/ui/` |

Kiến trúc theo **feature-based**: mỗi nghiệp vụ (`auth`, `classes`, `materials`, `assessments`, `attempts`, `results`, `notifications`, `admin`) tự đóng gói Page + hook API + `routes.tsx` riêng. Chỉ thư mục `shared/` được import xuyên feature.

---

## 1. Luồng khởi động & render component

**Bước 1 — Bootstrap.** `src/main.tsx` mount vào `#root`, bọc theo thứ tự:

```
React.StrictMode
  └─ QueryClientProvider (client = queryClient)
       └─ <App/>
```

- `QueryClientProvider` cài đặt **cache server-state toàn cục**.
- `StrictMode` (chỉ ở dev) mount/cleanup mỗi effect **2 lần** — đây là lý do `SaveQueue` có cơ chế `start()/stop()` idempotent (xem mục 8).

**Bước 2 — App.** `src/app/App.tsx` chỉ trả `<RouterProvider router={router} />` — toàn bộ UI nằm trong router.

**Bước 3 — Render theo cây route.** React Router khớp URL hiện tại rồi render **từ ngoài vào trong** các layout route, mỗi layout kết thúc bằng `<Outlet/>` để render con:

```
NavigationBridge (pathless)        → Outlet
  └─ RequireAuth                    → Outlet (chặn nếu chưa đăng nhập)
       └─ AppLayout                 → sidebar + header + Outlet
            └─ ClassLayout (tabs)   → banner + tab bar + Outlet
                 └─ <Page/>          (component lá)
```

---

## 2. Điều hướng (routing)

`src/app/router.tsx` dựng cây bằng `createBrowserRouter`. Cấu trúc 3 tầng guard:

| Tầng | Component | Nhiệm vụ |
|---|---|---|
| 1 (ngoài) | `NavigationBridge` | Đăng ký hàm `navigate` của router vào module ngoài React |
| 2 | `RequireAuth` | Chặn nếu chưa có session |
| 3 | `RequireRole` | Chặn theo vai trò |

Các nhánh đáng chú ý:

- `/sign-in` → nằm **ngoài** `RequireAuth` (phải truy cập được khi chưa đăng nhập).
- `/change-password` và `attemptStandaloneRoutes` (`/attempts/:attemptId`) nằm **trong** `RequireAuth` nhưng **ngoài** `AppLayout` → khi làm bài thi, ẩn hoàn toàn sidebar/header.
- `/` redirect về `/classes`.
- Route con trong `AppLayout`: `classes`, `classes/:classId` (dùng `ClassLayout` với `classRoutes` gộp từ nhiều feature), `accounts`, nhóm `admin/*`, `my-assessments`, `my-results`, `my-progress`, `notifications`.
- Nhóm `admin/*` (courses, terms, classes, syllabus, audit-log, backups, users) đều bọc `RequireRole role="ADMIN"`.
- Catch-all `{ path: '*' → Navigate to /classes }` — URL lạ không rơi vào màn trắng.
- `/classes/:classId` index dùng `ClassIndexRedirect`: chọn tab đầu tiên **được phép** (Roster nếu Admin/giảng viên có quyền, ngược lại Materials) để không bao giờ đẩy user vào tab bị từ chối.

**Thanh tab trong lớp** do `ClassLayout` render: gộp tất cả `classRoutes` từ các feature, lọc qua `visible(classDetail, user)`, rồi ẩn thêm `roster` (nếu không có quyền) và `materials` (nếu là Admin, theo BR12).

---

## 3. Xác thực (Authentication)

Trung tâm là hook `useSession` — một `useQuery` khoá `['session']` gọi `GET /api/auth/me`:

- Thành công → lưu `CurrentUser` (id, email, roles, `mustChangePassword`, `hasLocalPassword`, `csrfToken`) và gọi `setCsrfToken`.
- Lỗi → trả `null` (coi như chưa đăng nhập), `staleTime: 60s`.

**Hai đường đăng nhập** tại `src/features/auth/SignInPage.tsx`:

| Đường | Cơ chế |
|---|---|
| Microsoft (sinh viên/giảng viên) | Nút gọi `window.location.assign('/api/auth/microsoft')` → backend trả 302 sang Microsoft OIDC → callback tạo session server-side |
| Admin (local password) | `signInLocal()`: `POST /api/auth/login` bằng `http.post`, nhận `CurrentUser` + `csrfToken`, ghi vào React Query `['session']`, rồi điều hướng |

Sau đăng nhập, SignInPage ưu tiên quay lại **trang user định vào** (`location.state.from` do `RequireAuth` truyền sang), nếu không thì Admin về `/accounts`, còn lại về `/classes`.

**Đăng xuất** — `signOut()`: gọi `POST /auth/sign-out`, xoá CSRF token, đặt `['session'] = null`, và `queryClient.clear()` (xoá toàn bộ cache để không rò dữ liệu sang phiên sau).

---

## 4. Phân quyền (Authorization)

Phân quyền có **3 lớp**, cả client lẫn server:

1. **Route guard** — `RequireAuth` (có session?) và `RequireRole` (đúng role?). Nếu sai, `RequireRole` render `NotAllowedPage`.
2. **"View as" (roleView)** — vì một user có thể giữ nhiều role, `src/app/role-view.ts` lưu role đang xem vào `localStorage` (`lms.roleView`), ưu tiên ADMIN > LECTURER > STUDENT. Thay đổi role view phát sự kiện `lms-role-view-change`; `AppLayout` lắng nghe để cập nhật sidebar, và tự điều hướng khỏi trang không hợp lệ (`handleRoleChange`).
3. **Ẩn UI theo quyền dữ liệu** — tab, nút… lọc theo `classDetail.canManageRoster`, `readOnly`, v.v.

Điểm mấu chốt: đây **chỉ là UX**. Bình luận trong `features/attempts/routes.tsx` ghi rõ "the API refuses every other role as well" — backend là nơi quyết định quyền thật.

---

## 5. Luồng gọi API & xử lý dữ liệu trả về

Tất cả request đi qua một hàm duy nhất `request<T>()` trong `src/shared/api/http.ts`. Trình tự:

1. **Chọn mock hay thật** — nếu `import.meta.env.DEV && MODE === 'mock'` thì nạp động `mock-backend` (chỉ tồn tại ở `npm run dev:mock`; bản production loại bỏ nhánh này khi build).
2. **Chuẩn hoá URL** — thêm tiền tố `/api` nếu thiếu.
3. **Header** — `Content-Type: application/json` khi có body (trừ FormData); thêm `X-CSRF-Token` cho mọi method không phải GET/HEAD/OPTIONS.
4. **Timeout** — nếu có `timeoutMs`, tạo `AbortController` gộp với `signal` bên ngoài.
5. **fetch** với `credentials: 'same-origin'` (gửi cookie session HttpOnly). Lỗi mạng → ném `ApiError(0, 'network_error')`.
6. **Parse envelope** — backend trả `{ success, data, error, meta }`. 204 → trả rỗng.
7. **Xử lý lỗi toàn cục** (interceptor):
   - `401 unauthenticated` → `setQueryData(['session'], null)` + `navigateTo('/sign-in')`.
   - `403 password_change_required` → `navigateTo('/change-password')`.
8. Trả `{ data, meta }`.

Việc `navigateTo` gọi được `navigate` của router là nhờ **cầu nối** `src/shared/api/navigation.ts`: `http.ts` chạy ngoài cây React nên không dùng được `useNavigate`; `NavigationBridge` đăng ký hàm `navigate` thật vào module này lúc mount, cho phép redirect không reload trang.

**Phía tiêu thụ** — mỗi feature có file `api.ts` (ví dụ `src/features/classes/api.ts`) định nghĩa hook:

- **Đọc** (`useQuery`): khoá cache theo tài nguyên (`['courses', filter]`, `['class', classId]`, `['me','assessments',filter]`), trả `{ data, meta }`.
- **Ghi** (`useMutation`): gọi POST/PATCH/PUT/DELETE, rồi `onSuccess` gọi `invalidateQueries` để làm mới cache liên quan.
- `attempts/api.ts` còn có **phân trang thủ công** (`fetchMyAssessments` gộp nhiều trang thành một danh sách).

---

## 6. Quản lý trạng thái (state)

| Loại state | Nơi lưu | Ví dụ |
|---|---|---|
| **Server-state** | React Query cache | danh sách lớp, lớp chi tiết, bài kiểm tra |
| **Session/CSRF** | React Query `['session']` + biến module `currentCsrfToken` | `session.ts`, `http.ts` |
| **UI cục bộ** | `useState` trong page | form email/password, filter, dialog |
| **Tùy chọn role** | `localStorage` + custom event | `app/role-view.ts` |
| **Trạng thái autosave bài thi** | Máy trạng thái tự viết `SaveQueue` | `features/attempts/autosave.ts` |

Đáng chú ý nhất là `SaveQueue` — **state phức tạp không dùng React Query** mà là class thuần (không phụ thuộc React/DOM) để test tất định. Nó theo dõi từng câu hỏi: `idle / saving / saved / not_saved`, kèm `revision` (chống ghi đè), `inFlight`, `dirty`. React chỉ nhận snapshot qua một `setVersion` để re-render.

---

## 7. Xử lý lỗi

| Tầng | Cơ chế |
|---|---|
| HTTP | `ApiError(status, code, message)` — một kiểu lỗi thống nhất (`shared/api/errors.ts`) |
| Query retry | `query-client.ts`: **không retry** lỗi 4xx; retry 1 lần cho lỗi khác (mạng/5xx) |
| Interceptor 401/403 | redirect toàn cục (mục 5) |
| Hiển thị | `getErrorMessage` trả thông điệp thân thiện, có fallback; SignInPage dùng thông báo trung tính để không lộ user có tồn tại hay không |
| Autosave | Backoff 1s→2s→4s→8s→15s; lỗi 409 "attempt closed" hoặc 401 dừng hẳn; sự kiện `online` kích hoạt `handleOnline()` retry lại |
| Trang | `ClassLayout` phân biệt 404 (hiện "Class Not Found") vs 403 (NotAllowedPage) |

---

## 8. Xử lý sự kiện người dùng

- **Click** — `onClick` trực tiếp: `signIn` (redirect Microsoft), `handleSignOut`, `handleRoleChange`.
- **Submit form** — `onSubmit` → `e.preventDefault()` → `signInLocal` (khoá nút qua `submitting`).
- **Nhập liệu có debounce** — `changeTextAnswer` trong `useAutosave` trì hoãn **800ms** rồi mới gửi; đồng thời `markPending` bật ngay "Saving…" để UI không báo nhầm "Saved" (FR-019). Khi `blur`, `flushTextAnswer` gửi ngay lập tức.
- **Sự kiện hệ thống** — `window.addEventListener('online')` để retry; `refetchOnWindowFocus` của React Query (tắt mặc định toàn cục, nhưng `useAttempt` bật lại) kích hoạt `reconcileFromServer` đồng bộ lại khi quay lại tab.
- **Điều hướng nội bộ** — `NavLink`/`Link` của router (không reload), tự đánh dấu `isActive` để tô sáng.

---

## 9. Luồng end-to-end minh hoạ (thao tác "trả lời câu hỏi thi")

1. Sinh viên bấm một đáp án → `changeAnswer(itemId, value)`.
2. `SaveQueue.change` tăng `revision`, đặt `status='saving'`, gọi `dispatch`.
3. `dispatch` dựng payload (`buildSavePayload`) rồi gọi `saveResponseRequest` → `http.put('/attempts/:id/responses/:itemId', …, timeoutMs=10s)`.
4. `http.ts` thêm CSRF header, gửi kèm cookie session; backend trả `{ data: SaveResult }`.
5. Thành công → `markConfirmed` (status `saved`); server trả `deadlineAt/serverNow` thì cập nhật đồng hồ đếm ngược (`onServerClock`).
6. Lỗi mạng → `status='not_saved'`, hẹn retry backoff; UI hiện "Not saved".
7. Đồng thời React Query (`useAttempt`) có thể refetch khi focus tab → `reconcileFromServer` ghi đè giá trị cục bộ nếu server có `revision` cao hơn.

---

## 10. Tóm lại

Luồng frontend đi theo mô hình **data-router + server-state cache + một HTTP client trung tâm**:

- Router lo hiển thị và phân quyền theo URL.
- `http.ts` là điểm nghẽn duy nhất cho mọi giao tiếp API (CSRF, timeout, interceptor 401/403).
- React Query giữ dữ liệu máy chủ (cache + invalidate).
- Các tương tác đặc thù (bài thi) dùng máy trạng thái riêng để đảm bảo không mất câu trả lời.

> Tất cả quyết định quyền và tính đúng đắn cuối cùng vẫn dựa vào server.
