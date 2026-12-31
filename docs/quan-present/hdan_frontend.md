# QUY TRÌNH PHÁT TRIỂN SẢN PHẨM FRONTEND CHUYÊN NGHIỆP

> Góc nhìn thực tế của một Frontend Developer chuyên nghiệp.
> Tài liệu mô tả **từng giai đoạn** từ lúc nhận yêu cầu đến khi bàn giao sản phẩm: mục đích, việc cần làm, và **lý do** đằng sau mỗi quyết định kỹ thuật.
> Không đi sâu vào từng dòng code — tập trung vào **vai trò của các khối code, thành phần hệ thống và vì sao chúng tồn tại**.

---

## 0. TRIẾT LÝ & NGUYÊN TẮC XUYÊN SUỐT

Trước khi đi vào các giai đoạn, có vài nguyên tắc định hình toàn bộ quy trình. Đây là "hiến pháp" mà mọi bước sau phải tuân theo.

| Nguyên tắc | Nội dung | Vì sao |
|---|---|---|
| **Giao diện là sản phẩm, không phải trang trí** | Code frontend phục vụ bài toán người dùng, không phải để đẹp cho lập trình viên | Người dùng đánh giá sản phẩm bằng trải nghiệm, không bằng độ "ảo diệu" của code |
| **Đúng trước, nhanh sau** | Làm cho chạy đúng rồi mới tối ưu | Tối ưu sớm trên logic sai = vừa sai vừa khó sửa |
| **Nguồn sự thật duy nhất (SSoT)** | Một hằng số/kiểu dữ liệu/màu sắc chỉ định nghĩa một chỗ | Tránh tình trạng sửa chỗ này, vỡ chỗ kia |
| **Không suy đoán khi chưa rõ** | Yêu cầu mơ hồ → hỏi, không tự đoán | Đoán sai tốn chi phí gấp nhiều lần so với việc hỏi 1 câu |
| **Làm đúng phạm vi** | Chỉ làm việc được yêu cầu; không "tiện tay refactor" | Thay đổi ngoài phạm vi tạo rủi ro và khó review |
| **Chất lượng là cổng, không phải lời hứa** | Test/lint/type-check phải **chạy thật** trước khi tuyên bố "xong" | "Chạy được trên máy tôi" không phải bằng chứng |
| **Giải thích WHY, không phải WHAT** | Comment chỉ để lý giải quyết định khó hiểu, không diễn giải code hiển nhiên | Code tự nói "cái gì"; comment nói "vì sao" |

---

## 1. TIẾP NHẬN YÊU CẦU & LÀM RÕ (Discovery)

### Mục đích
Biến một yêu cầu thô ("làm cho tôi cái web quản lý...") thành một **định nghĩa vấn đề rõ ràng, đo lường được**. Đây là giai đoạn rẻ nhất để sửa sai — sai ở đây tốn vài phút, sai ở giai đoạn code tốn vài ngày.

### Việc cần làm
1. **Xác định người dùng là ai** (nhân viên nội bộ? khách hàng? admin?) và họ cần giải quyết việc gì.
2. **Viết User Story** theo mẫu: *"Là [vai trò], tôi muốn [hành động], để [giá trị]"*.
3. **Viết Acceptance Criteria (AC)** dạng Given/When/Then — đây chính là "hợp đồng nghiệm thu".
4. **Liệt kê edge case**: dữ liệu rỗng, mất mạng, quyền hạn, dữ liệu quá lớn, nhập sai định dạng.
5. **Xác định NFR (yêu cầu phi chức năng) với con số cụ thể**: tải trang < 2s, hỗ trợ 500 người đồng thời, responsive từ 320px, hỗ trợ trình duyệt nào.
6. **Hỏi tối đa 5 câu hỏi quan trọng nhất** — ưu tiên câu hỏi có lựa chọn (A/B) để người dùng dễ trả lời.

### Vì sao
- AC biến mong đợi mơ hồ thành tiêu chí kiểm tra được → hết tranh cãi "thế nào là xong".
- Hỏi theo lựa chọn giảm gánh nặng nhận thức cho người đặt yêu cầu (họ thường không biết diễn đạt kỹ thuật).
- Nêu edge case sớm giúp thiết kế đúng ngay từ đầu, không phải đập đi làm lại.

### Đầu ra
- Bản spec ngắn: User Story + AC + edge case + NFR có số + 3 rủi ro lớn nhất kèm cách giảm thiểu.

---

## 2. NGHIÊN CỨU & KHẢO SÁT (Research)

### Mục đích
Không phát minh lại bánh xe. Học từ sản phẩm đã có để chọn hướng đi nhanh và đúng.

### Việc cần làm
- **Khảo sát đối thủ/giải pháp tương tự**: họ giải quyết luồng này thế nào? Điểm mạnh/yếu?
- **Thu thập tham chiếu thị giác (visual reference)**: các màn hình, pattern UI phù hợp.
- **Xác định ràng buộc kỹ thuật**: API có sẵn chưa? Định dạng dữ liệu? Xác thực thế nào? Ai là người vận hành?
- **Danh sách công nghệ ứng viên** (nếu được tự chọn) kèm 1 phương án thay thế.

### Vì sao
- 80% vấn đề frontend đã có lời giải phổ biến; tái sử dụng pattern đã được kiểm chứng giảm rủi ro.
- Biết ràng buộc API sớm quyết định luôn kiến trúc state/data-fetching.
- Có phương án thay thế giúp so sánh khách quan thay vì chọn theo cảm tính.

---

## 3. LẬP KẾ HOẠCH: KIẾN TRÚC THÔNG TIN & LUỒNG (IA/UX)

### Mục đích
Vẽ "bản đồ" sản phẩm trước khi xây: có những màn hình nào, đi lại giữa chúng ra sao.

### Việc cần làm
1. **Kiến trúc thông tin (IA)**: cây màn hình / sitemap.
2. **User flow**: các bước để hoàn thành 1 tác vụ chính (kể cả bước lỗi).
3. **Wireframe độ trung thực thấp**: khối xám, chưa màu — chỉ để chốt bố cục và luồng.
4. **Chốt Vertical Slice đầu tiên**: một tính năng chạy được xuyên suốt DB → API → UI (mỏng nhưng đủ).

### Vì sao
- Sửa bố cục trên wireframe rẻ hơn sửa trên code hàng chục lần.
- Vertical slip đầu tiên giúp phát hiện sớm "khớp nối" giữa frontend và backend trước khi nhân rộng.
- Xác định luồng lỗi ngay từ wireframe tránh thiết kế thiếu trạng thái (loading/empty/error).

---

## 4. THIẾT KẾ UI/UX & DESIGN SYSTEM

### Mục đích
Tạo ra **ngôn ngữ thị giác thống nhất** để mọi màn hình về sau lắp ghép nhanh mà không lệch tông.

### Việc cần làm
1. **Design tokens** — định nghĩa một lần, dùng mọi nơi:
   - Màu (primary/neutral/success/warning/danger), typography (thang chữ), spacing (thang 4/8px), radius, shadow, breakpoint.
2. **Component library**: Button, Input, Modal, Table, Toast... mỗi component có các **trạng thái** rõ ràng: default / hover / focus / disabled / loading / error.
3. **Layout khung**: header, sidebar, vùng nội dung, breadcrumb.
4. **Tương tác & phản hồi**: khi nào hiện spinner, khi nào hiện skeleton, khi nào toast.
5. **Thiết kế theo 4 trạng thái bắt buộc** cho mọi vùng dữ liệu: **loading / empty / error / success**.

### Vì sao
- Design tokens là SSoT thị giác: đổi thương hiệu chỉ sửa 1 chỗ.
- Component có đủ trạng thái giúp lập trình viên không phải "chế" thêm, giảm lệch UI.
- Bốn trạng thái là chuẩn tối thiểu: người dùng luôn biết hệ thống đang làm gì, kể cả khi thất bại.

---

## 5. KHỞI TẠO DỰ ÁN & THIẾT LẬP CÔNG CỤ (Setup)

### Mục đích
Dựng bộ khung và "hàng rào an toàn" để code nhanh mà không tự bắn vào chân.

### Việc cần làm
| Hạng mục | Công cụ điển hình | Vì sao |
|---|---|---|
| Bundler/dev server | Vite | Khởi động và hot-reload nhanh, cấu hình gọn |
| Ngôn ngữ | TypeScript `strict` | Bắt lỗi kiểu ngay lúc code, giảm bug runtime |
| Styling | TailwindCSS | Ràng buộc theo design token, ít CSS rác |
| Lint/Format | ESLint + Prettier | Chuẩn hóa code, hết tranh cãi style trong review |
| Test | Vitest + Testing Library | Unit/component test nhanh, chạy chung hệ sinh thái Vite |
| Git hooks | Husky + commitlint | Chặn code lỗi/commit sai định dạng trước khi lên repo |
| Biến môi trường | `.env` + validate fail-fast | Không hardcode secret; thiếu biến thì dừng ngay khi khởi động |
| CI | Pipeline build + lint + type-check + test | Máy chủ xác nhận chất lượng thay vì tin lời dev |

### Vì sao
- `strict` + lint biến nhiều lỗi thành lỗi biên dịch → sửa ngay, không phải đợi QA.
- Validate env fail-fast giúp phát hiện cấu hình sai ở giây thứ 1 thay vì "crash lúc người dùng đang dùng".
- CI là "người gác cổng trung lập": ai cũng đi qua cùng một cổng chất lượng.

---

## 6. KIẾN TRÚC CODE FRONTEND

Đây là phần cốt lõi phân biệt code chuyên nghiệp với code "chạy được".

### 6.1 Tổ chức theo tính năng (feature-based), không theo loại file
```
src/
├── app/                 # khung ứng dụng: providers, router, layout
├── features/            # mỗi tính năng 1 thư mục tự chứa
│   ├── auth/
│   │   ├── api/         # gọi API của tính năng
│   │   ├── components/  # UI riêng tính năng
│   │   ├── hooks/       # logic/state của tính năng
│   │   └── types.ts
│   └── classes/
├── shared/              # dùng chung: UI kit, utils, api client, types chung
└── main.tsx
```
- **Vì sao**: code liên quan nằm gần nhau → tìm, sửa, xóa tính năng đều cục bộ. Tránh thư mục `components/` phình to chứa hàng trăm file không liên quan.
- **Luật cross-import**: tính năng A **không** import trực tiếp từ tính năng B; muốn chia sẻ thì đưa lên `shared/`. Vì sao: giữ tính năng tách rời, xóa/sửa không gây hiệu ứng domino.

### 6.2 Phân lớp trách nhiệm
| Lớp | Vai trò | Không nên làm |
|---|---|---|
| **Presentation (component)** | Hiển thị & nhận tương tác | Gọi API trực tiếp, chứa logic nghiệp vụ |
| **State/Logic (hook)** | Quản lý trạng thái, điều phối dữ liệu | Chứa JSX phức tạp |
| **Data access (api client)** | Giao tiếp server, chuẩn hóa lỗi | Chứa JSX |
| **Shared utils** | Hàm thuần túy dùng chung | Phụ thuộc vào tính năng cụ thể |

- **Vì sao**: tách lớp giúp test từng phần độc lập và thay thế (ví dụ đổi cách gọi API) mà không đụng UI.

### 6.3 Quản lý state — chọn đúng loại cho đúng việc
| Loại state | Công cụ | Vì sao |
|---|---|---|
| State server (dữ liệu từ API) | TanStack Query | Cache, retry, refetch, đồng bộ — không tự viết lại |
| State UI cục bộ | `useState`/`useReducer` | Đơn giản, gần nơi dùng |
| State toàn cục ít đổi (auth, theme) | Context / store nhẹ | Tránh "đập" mọi thứ vào global store |

- **Vì sao**: dữ liệu server và state UI có vòng đời khác nhau; dùng sai công cụ dẫn đến bug "dữ liệu cũ" hoặc cache phân mảnh.

### 6.4 Gọi API — luôn qua 1 lớp bọc có kiểu
- Mọi request đi qua **một API client duy nhất**: tự gắn header, xử lý 401/403, chuẩn hóa lỗi về một định dạng thống nhất, và khai báo **kiểu dữ liệu tường minh**.
- **Vì sao**: tránh mỗi nơi xử lý lỗi một kiểu; kiểu tường minh giúp IDE và biên dịch phát hiện sai khớp với backend.
- Ngoài biên giới dữ liệu bên ngoài phải coi là `unknown` rồi kiểm chứng (Zod/parse), không "tin" rồi ép kiểu.

### 6.5 Routing & bảo vệ trang
- Route theo vai trò; chưa đăng nhập → điều hướng bằng **router** (không dùng `window.location` để tránh reload mất state).
- **Vì sao**: kiểm tra quyền phải ở **server**; phía client chỉ là trải nghiệm, không phải hàng rào bảo mật.

---

## 7. PHÁT TRIỂN TÍNH NĂNG (Vertical Slice)

### Mục đích
Đưa **một tính năng hoàn chỉnh** xuyên suốt từ đầu tới cuối, chạy thật, test thật — rồi mới sang tính năng kế tiếp.

### Quy trình mỗi tính năng
1. **Cập nhật spec/AC** cho tính năng đó trước khi code.
2. **Viết test (đỏ)** cho logic cốt lõi (TDD) — mô tả hành vi mong muốn.
3. **Code tối thiểu để test xanh**, sau đó refactor.
4. **Áp dụng error contract**: mọi lỗi API cùng định dạng + mã lỗi ổn định.
5. **Đủ 4 trạng thái UI**: loading / empty / error / success, kèm keyboard và a11y cơ bản.
6. **Chạy test + lint + type-check thật**, dán kết quả.
7. **Commit riêng** theo Conventional Commits (`feat:`, `fix:`...), rồi báo cáo và chờ duyệt.

### Vì sao
- Vertical slice tạo "vòng phản hồi ngắn": phát hiện vấn đề tích hợp sớm.
- TDD buộc phải định nghĩa hành vi trước → code ít thừa, đúng yêu cầu.
- Commit nhỏ, tách biệt giúp review dễ và `git revert` an toàn khi cần.

---

## 8. KIỂM THỬ (Testing)

### Mục đích
Tạo lưới an toàn để dám sửa đổi về sau mà không sợ vỡ.

### Tháp test
| Tầng | Kiểm gì | Ví dụ |
|---|---|---|
| **Unit** | Hàm/logic thuần | format tiền tệ, validate form, reducer |
| **Component/Integration** | UI + tương tác + state | nhập form → hiện lỗi; bảng phân trang |
| **E2E** | Luồng người dùng thật trên trình duyệt | đăng nhập → vào lớp → nộp bài |
| **Visual/A11y** | Giao diện & khả năng truy cập | screenshot diff, kiểm tra tương phản, thứ tự tab |

### Nguyên tắc
- Test **hành vi người dùng thấy được** (nhập, click, hiển thị), không test chi tiết triển khai.
- Test thất bại → **sửa nguyên nhân gốc**, không xóa/giảm nhẹ assert để "cho xanh".
- Sai 3 lần liên tiếp cùng một chỗ → **dừng lại, phân tích**, không cố đoán mò.
- **Vì sao**: test giả (mock nặng, snapshot rỗng) tạo cảm giác an toàn giả; test hành vi mới thực sự bảo vệ.

---

## 9. TỐI ƯU HIỆU NĂNG

### Mục đích
Đạt ngân sách hiệu năng đã cam kết trong NFR — bằng số đo thật, không bằng cảm giác.

### Việc cần làm & Vì sao
| Kỹ thuật | Vì sao lại làm |
|---|---|
| Đo trước bằng Lighthouse/Core Web Vitals (LCP, CLS, INP) | Không đo thì không biết tối ưu cái gì; tránh tối ưu mù |
| Chia nhỏ bundle, lazy-load theo route | Người dùng chỉ tải code của màn hình họ vào |
| Tối ưu ảnh (kích thước đúng, lazy, định dạng hiện đại) | Ảnh thường là phần nặng nhất của trang |
| Tránh re-render thừa (memo hóa có chọn lọc) | Giảm công việc của trình duyệt |
| Debounce/throttle cho input & scroll | Tránh gọi API/tính toán liên tục |
| Giữ layout ổn định (đặt sẵn kích thước) | Giảm CLS — nhảy layout gây khó chịu |
| Cache & refetch hợp lý (TanStack Query) | Giảm số lần gọi mạng |

### Vì sao quan trọng
- Hiệu năng ảnh hưởng trực tiếp tới tỉ lệ chuyển đổi và cảm nhận "nhanh/chậm" của sản phẩm.
- Ngân sách hiệu năng (ví dụ bundle < 250KB gzip) biến tối ưu thành tiêu chí nghiệm thu, không phải sở thích.

---

## 10. ACCESSIBILITY & RESPONSIVE

### Mục đích
Sản phẩm dùng được bởi **mọi người**, trên **mọi kích thước màn hình**.

### Chuẩn tối thiểu
- HTML ngữ nghĩa (`button`, `label`, `nav`, tiêu đề theo bậc).
- Điều hướng được **hoàn toàn bằng bàn phím**; focus hiển thị rõ.
- Tương phản màu đạt WCAG AA.
- Ảnh có `alt`; form có nhãn; thông báo lỗi gắn với trường nhập.
- Responsive: mobile-first, kiểm tra tại các breakpoint chính (≈320 / 768 / 1024 / 1440px).
- Tôn trọng `prefers-reduced-motion`.

### Vì sao
- A11y là yêu cầu pháp lý ở nhiều thị trường và là chất lượng cơ bản.
- Responsive đúng ngay từ đầu rẻ hơn nhiều so với "làm riêng bản mobile" sau này.

---

## 11. BẢO MẬT PHÍA FRONTEND

| Vấn đề | Cách xử lý | Vì sao |
|---|---|---|
| Lưu token | HttpOnly cookie (không localStorage) | Chống XSS đánh cắp token |
| XSS | Không render HTML thô; escape/khử trùng nội dung người dùng | Chặn chèn script |
| Lộ thông tin | Không log token/PII; thông báo lỗi không lộ stack/đường dẫn | Giảm bề mặt tấn công |
| Phân quyền | Kiểm tra ở server; client chỉ ẩn/hiện cho đẹp | Client có thể bị vượt qua |
| Biến bí mật | Chỉ trong env, không commit, không log | Tránh rò rỉ khóa |

---

## 12. CODE REVIEW & QUY TRÌNH CỘNG TÁC

### Quy trình
1. Nhánh riêng → commit nhỏ, message chuẩn.
2. Mở Pull Request kèm mô tả: làm gì, vì sao, cách kiểm thử, ảnh chụp màn hình nếu là UI.
3. Review tập trung vào: đúng yêu cầu chưa, ranh giới module, xử lý lỗi, a11y, tên & cấu trúc, code chết.
4. CI phải xanh (lint + type-check + test) trước khi merge.
5. Không tự ý merge PR của người khác khi chưa được yêu cầu.

### Vì sao
- Review là lớp bắt lỗi cuối trước khi tới người dùng, đồng thời là kênh chia sẻ kiến thức trong nhóm.
- CI xanh + review đủ điều kiện = "định nghĩa xong" khách quan.

---

## 13. BUILD, CI/CD & TRIỂN KHAI

### Việc cần làm
- **Build production**: biên dịch TS, minify, tách asset, gắn hash tên file (cache an toàn).
- **Cấu hình theo môi trường**: dev/staging/production tách biệt; biến env nạp lúc build/runtime phù hợp.
- **Pipeline**: `install → lint → type-check → test → build` tự động.
- **Triển khai**: staging trước production; có cách rollback cụ thể.
- **Cache & CDN**: asset tĩnh cache dài hạn, HTML không cache.

### Vì sao
- Hash tên file + cache dài hạn cho phép tải nhanh mà không sợ "bản cũ".
- Staging bắt lỗi cấu hình trước khi ảnh hưởng người dùng thật.

---

## 14. GIÁM SÁT, VẬN HÀNH & BẢO TRÌ

| Hoạt động | Công cụ điển hình | Vì sao |
|---|---|---|
| Bắt lỗi runtime | Sentry | Biết lỗi xảy ra ở người dùng thật, có stack |
| Theo dõi hiệu năng thực | Web Vitals / RUM | Số liệu thật khác số liệu phòng lab |
| Phân tích hành vi | Analytics | Hiểu luồng người dùng để cải tiến |
| Feature flag | Cấu hình động | Bật/tắt tính năng rủi ro không cần deploy lại |

### Vì sao
- Không giám sát = mù trước sự cố; phát hiện sớm qua telemetry rẻ hơn nhiều so với chờ phản hồi người dùng.

---

## 15. BÀN GIAO & TÀI LIỆU

### Cần có
- **README**: cài đặt, chạy dev, build, biến môi trường, cách test.
- **Tài liệu kiến trúc**: sơ đồ thư mục, luồng dữ liệu, ranh giới module.
- **Tài liệu tính năng**: từng tính năng dùng thế nào, lỗi thường gặp.
- **Runbook/rollback** (với hệ thống nghiêm ngặt): cách xử lý sự cố và quay lui.

### Vì sao
- Tài liệu biến kiến thức cá nhân thành tài sản của nhóm; người kế nhiệm không phải "đọc code mò".

---

## 16. TIÊU CHUẨN CHẤT LƯỢNG — DEFINITION OF DONE (DoD)

### Cho mỗi tính năng
- [ ] Đạt toàn bộ Acceptance Criteria.
- [ ] Test logic cốt lõi (hệ thống nghiêm ngặt: thêm integration + 1 e2e luồng chính).
- [ ] Xử lý đủ edge case; UI có loading/empty/error/success.
- [ ] Test + lint + type-check **chạy thật và xanh**.
- [ ] Không dùng `any`/`ts-ignore`/tắt kiểm tra kiểu; không code chết.
- [ ] Áp dụng error contract thống nhất.
- [ ] Commit riêng, message đúng chuẩn; đã review.

### Cho toàn sản phẩm
- [ ] Spec + luồng + wireframe đã được duyệt.
- [ ] Cấu trúc thư mục & ranh giới module được duyệt, không vi phạm cross-import.
- [ ] CI xanh; không có lỗ hổng thư viện nghiêm trọng.
- [ ] Đạt ngân sách hiệu năng (số đo thật).
- [ ] A11y cơ bản + responsive đạt yêu cầu.
- [ ] Không lộ secret/PII trong code hay log.
- [ ] README đủ để người mới chạy được dự án.
- [ ] Có cách rollback rõ ràng.

---

## PHỤ LỤC — ÁP DỤNG VÀO DỰ ÁN LMS (STACK THỰC TẾ)

Ví dụ ánh xạ quy trình trên vào một dự án frontend có thật (React 19 + Vite + TypeScript + Tailwind + TanStack Query + React Router + Vitest).

| Giai đoạn | Công cụ/khối code trong dự án | Vai trò |
|---|---|---|
| Setup | `vite.config.ts`, `tsconfig.json`, `eslint.config.js`, `postcss.config.js` | Khung build, kiểm kiểu, chuẩn code, pipeline CSS |
| Design system | `tailwind.config.js` + `src/index.css` | Nơi định nghĩa design token (màu, spacing, breakpoint) |
| Khởi động app | `src/main.tsx`, `src/App` (router) | Gắn providers, dựng cây route, layout khung |
| Tính năng | `src/features/<tên>/` (api, components, hooks, types) | Đơn vị phát triển độc lập, tự chứa |
| Dùng chung | `src/shared/` (UI kit, api client, utils) | Tránh trùng lặp, chặn phụ thuộc chéo |
| Data fetching | TanStack Query | Cache/refetch dữ liệu server |
| Gọi API | API client có kiểu dữ liệu | Chuẩn hóa lỗi, xử lý 401/403 một chỗ |
| Kiểm thử | Vitest + Testing Library (`tsconfig.test.json`) | Test logic & tương tác UI |
| Build/Deploy | `Dockerfile`, `Caddyfile` | Đóng gói, phục vụ tĩnh, proxy tới API |

### Vì sao chọn stack này
- **Vite**: vòng lặp phát triển nhanh, phù hợp dự án vừa & nhỏ, cấu hình ít.
- **TypeScript strict**: hợp đồng kiểu rõ ràng giữa FE và API (đối chiếu với tài liệu OpenAPI).
- **Tailwind + design token**: buộc giao diện bám token, giảm CSS tùy tiện.
- **TanStack Query**: tách "dữ liệu server" khỏi "state UI" — đúng bản chất hai loại state khác nhau.
- **React Router**: điều hướng theo vai trò, điều hướng mềm khi 401/403.

---

## TÓM TẮT MỘT DÒNG CHO MỖI GIAI ĐOẠN

1. **Làm rõ** — biến yêu cầu mơ hồ thành AC kiểm tra được.
2. **Nghiên cứu** — học từ giải pháp có sẵn, biết ràng buộc.
3. **Lập kế hoạch** — vẽ bản đồ màn hình & luồng trước khi xây.
4. **Thiết kế** — tạo ngôn ngữ thị giác thống nhất (tokens + components).
5. **Setup** — dựng khung + hàng rào chất lượng (lint/type/test/CI).
6. **Kiến trúc** — tổ chức feature-based, tách lớp, chọn đúng state.
7. **Phát triển** — vertical slice, TDD, đủ 4 trạng thái, error contract.
8. **Kiểm thử** — lưới an toàn nhiều tầng, test hành vi.
9. **Tối ưu** — đo rồi mới tối ưu, theo ngân sách hiệu năng.
10. **A11y & responsive** — dùng được với mọi người, mọi màn hình.
11. **Bảo mật** — token cookie, chống XSS, không lộ PII/secret.
12. **Review** — cổng chất lượng trước khi vào nhánh chính.
13. **CI/CD** — tự động hóa kiểm tra, staging trước production.
14. **Giám sát** — telemetry thật để cải tiến liên tục.
15. **Bàn giao** — tài liệu đủ để người khác tiếp nhận.
16. **DoD** — checklist khách quan xác nhận "đã xong".
