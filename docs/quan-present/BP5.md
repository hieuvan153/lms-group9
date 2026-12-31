# BP5 — Kết quả (Grading and results / Results & review)

> Tài liệu để Quân hiểu trọn vẹn **BP5 – màn kết quả**: nghiệp vụ, dữ liệu, từng màn hình, luồng chạy, code ở đâu và các phần **sửa giao diện**. Đọc kèm `docs/design/erd.md` (ERD 5), `DESIGN.md` (Feature 009 & 010).

## 1. BP5 là gì

| Thuộc tính | Giá trị |
|---|---|
| Nhóm nghiệp vụ | **BP5 Grading and results** — mã chức năng `F5.1–F5.9` |
| Module backend | `results` (`backend/src/results`) |
| Thư mục frontend | `frontend/src/features/results` |
| Vai trò | **Responsible Lecturer** (công bố điểm, mở bài làm/đáp án, xuất Excel, quyết định phúc khảo, chấm lại cả đề) · **Supporting Lecturer** (chỉ xem danh sách kết quả & yêu cầu phúc khảo) · **Student** (xem kết quả đã công bố của chính mình, gửi yêu cầu phúc khảo) |
| User story | **US-5.1** (Sprint 2) + **US-5.2..5.9** (Sprint 3); đều *Must* |
| Mục tiêu | Công bố điểm **có kiểm soát 3 nấc**, phúc khảo đúng hạn, **sửa điểm = tạo version mới** (không mất lịch sử), chấm lại hàng loạt khi đáp án gốc sai |

## 2. Luật nghiệp vụ chi phối

| Luật | Nội dung (tóm tắt) |
|---|---|
| **BR10** | **3 nấc công bố độc lập**: (1) *Publish results* — SV thấy tổng điểm, `published_at` chỉ ghi **một lần** (`results_published_once`, không gỡ được); (2) *Release responses* — SV xem câu hỏi + bài làm; (3) *Release answers* — SV xem đáp án đúng + điểm từng câu + giải thích, **chỉ mở sau khi toàn bộ ca thi (kể cả gia hạn/thi bù) đã kết thúc**. Không công bố được nếu lớp `closed` hoặc đề đã `cancelled` |
| **BR11** | **Sửa điểm = tạo `result` version `n + 1`** (giữ nguyên bản cũ); công bố ngay nếu version `n` đã công bố |
| **BR12** | Admin **không** đọc điểm/nội dung bài làm (các endpoint xem chặn role `ADMIN`) |
| **BR13** | Hạn phúc khảo **đúng 7 × 24 giờ kể từ lần công bố đầu tiên** (`firstPublishedAt`); sửa điểm sau này **không reset** hạn |
| **BR15** | Dữ liệu học thuật **append-only / không xóa cứng** (kể cả `audit_logs`) |
| **BR19** | **Regrade**: khi đáp án gốc sai, chấm lại toàn bộ lượt đã nộp của đề → tạo version kết quả mới, chỉ thông báo cho SV có tổng điểm đổi |

## 3. Mô hình dữ liệu (ERD 5 — "Kết quả và phúc khảo")

| Thực thể | Vai trò | Ghi chú |
|---|---|---|
| **Result** | **Thực thể yếu**, khóa riêng phần `version_no` | Mỗi lần sửa/chấm lại = version mới; `basis` ∈ `auto`/`manual`/`regrade`/`review` |
| **ResultItemMark** | Điểm từng câu trong một version kết quả | |
| **RegradeDecision** | Vết chấm lại (chọn version câu hỏi nào, lý do) | |
| **ReviewRequest** | Yêu cầu phúc khảo | Trạng thái `open → accepted/rejected`; không có thao tác rút lại |

Enum (từ `frontend/src/features/results/api.ts`):

- `ResultBasis`: `auto` · `manual` · `regrade` · `review`
- `ResultLevel`: `marks` · `responses` · `answers` (3 nấc hiển thị)
- `ReviewStatus`: `open` · `accepted` · `rejected` · `withdrawn`
- `AttemptStatus`: `in_progress` · `submitted` · `auto_submitted` · `cancelled`
- `ResultAssessmentStatus`: `published` · `cancelled`
- `QuestionType` (phía results): `single_choice` · `multiple_choice` · `true_false` · `fill_blank`

## 4. Màn hình của BP5

| Màn hình | Route | Vai trò thấy | File frontend |
|---|---|---|---|
| Tab **Results** của lớp | `/classes/:classId/results` | Responsible + Supporting | `ClassResultsTab.tsx` |
| Tab **Review requests** của lớp | `/classes/:classId/review-requests` | Responsible + Supporting | `ReviewRequestsTab.tsx` |
| Kết quả 1 đề | `/classes/:classId/results/:assessmentId` | Theo quyền (route ẩn) | `ClassResultsPage.tsx` |
| Chấm lại 1 câu | `/classes/:classId/results/:assessmentId/regrade` | Responsible (route ẩn) | `RegradePage.tsx` |
| Kết quả 1 lượt (GV) | `/classes/:classId/attempts/:attemptId/result` | Theo quyền (route ẩn) | `AttemptResultPage.tsx` |
| **My results** (SV) | `/my-results` | Student (`RequireRole role="STUDENT"`) | `MyResultsPage.tsx` |
| **My result** (SV) | `/my-results/:attemptId` | Student | `MyResultPage.tsx` |
| Hộp thoại / panel | — | — | `PublishResultsDialog`, `ReleaseDialog`, `RequestReviewDialog`, `DecideReviewDialog`, `ReviewPanel` |

Thành phần dùng chung: `ResultItemList.tsx` (hiển thị đáp án/điểm theo `ResultLevel`), `result-parts.tsx`, `ResultsPager.tsx`.

## 5. Luồng end-to-end

### 5a. Chấm tự động & sinh viên xem điểm (BR8, BR10)

1. **Chấm tự động (nền, tách rời nộp bài)**: `GradingJob` ([grading.job.ts:11](file:///Users/nguyenthithuy/Desktop/SE_PROJECT/lms-group9/backend/src/results/grading.job.ts#L11), chu kỳ 10 giây) → `GradingService.gradePending()` → `grading.rules.ts` chấm theo đáp án `question_version` đã đóng băng → sinh **Result v1** trạng thái `graded` nhưng `published_at = NULL` (chưa công bố).
2. **SV xem điểm**: `MyResultPage` → `ResultsService.getOwnResult` ([results.service.ts:229](file:///Users/nguyenthithuy/Desktop/SE_PROJECT/lms-group9/backend/src/results/results.service.ts#L229)) đọc qua SQL View `v_published_results`. Xem người khác / chưa công bố / không tồn tại → `403 not_allowed`.

### 5b. Công bố điểm (UC-47..50 — BR10, BR16)

1. **Publish results**: `ClassResultsPage` → `ResultsService.publish` ([results.service.ts:267](file:///Users/nguyenthithuy/Desktop/SE_PROJECT/lms-group9/backend/src/results/results.service.ts#L267)) chạy transaction theo **thứ tự khóa chống deadlock** ([result-locks.ts](file:///Users/nguyenthithuy/Desktop/SE_PROJECT/lms-group9/backend/src/results/result-locks.ts)): khóa lớp `FOR SHARE` → kiểm lại quyền Responsible → khóa đề `FOR SHARE` → advisory lock theo `assessmentId` → khóa các lượt `submitted/auto_submitted` `FOR SHARE` → 1 lệnh `UPDATE` ghi `published_by` (trigger đặt `published_at`) → thông báo `result_published` + Audit Log.
2. **Release responses / Release answers**: `ReleaseDialog` → `useReleaseResponses` / `useReleaseAnswers`. `Release answers` chỉ bật sau khi mọi ca thi kết thúc.
3. **Xuất Excel**: link `<a href="/api/classes/:classId/results/export">` (chỉ Responsible) → `ResultsExportService` ([results-export.service.ts:24](file:///Users/nguyenthithuy/Desktop/SE_PROJECT/lms-group9/backend/src/results/results-export.service.ts#L24)), tải `results-<class code>-<YYYYMMDD>.xlsx`.

### 5c. Phúc khảo & sửa điểm (UC-51..55 — BR11, BR13, BR19)

1. **SV gửi phúc khảo**: `RequestReviewDialog` → `ReviewRequestsService.requestReview` ([review-requests.service.ts:56](file:///Users/nguyenthithuy/Desktop/SE_PROJECT/lms-group9/backend/src/results/review-requests.service.ts#L56)) — kiểm quyền qua `v_published_results`, đề chưa hủy, hạn 7 ngày bằng `DbClock.now(tx)`. Mỗi mục tiêu tối đa **1 yêu cầu `open`** (`uq_review_requests_open`).
2. **GV quyết định phúc khảo**: `DecideReviewDialog` → `ReviewRequestsService.decideReview` ([review-requests.service.ts:166](file:///Users/nguyenthithuy/Desktop/SE_PROJECT/lms-group9/backend/src/results/review-requests.service.ts#L166)) — khóa theo đúng lock order, `UPDATE ... WHERE status = 'open'` chống 2 lần bấm song song (`409 review_requests_final`). **Reject** → giữ điểm + thông báo. **Accept** (phải đổi ≥ 1 câu, `review_no_change`) → gọi `ResultCorrectionService.correct` ([result-correction.service.ts:51](file:///Users/nguyenthithuy/Desktop/SE_PROJECT/lms-group9/backend/src/results/result-correction.service.ts#L51)) kiểm `baseVersionNo` → ghi **version `n + 1`** (`basis = 'review'`) + Audit Log + thông báo, cùng 1 transaction.
3. **Chống ghi đè (Optimistic Concurrency)**: dialog gửi `baseVersionNo` (bản GV đang xem). Nếu có đợt Regrade tạo bản mới hơn → `409 result_changed`, buộc tải lại.
4. **Regrade hàng loạt**: `RegradePage` → `RegradeService.regrade` ([regrade.service.ts:180](file:///Users/nguyenthithuy/Desktop/SE_PROJECT/lms-group9/backend/src/results/regrade.service.ts#L180)) tạo version mới cho **toàn bộ lượt đã nộp** của đề, chỉ thông báo `result_corrected` cho SV có tổng điểm đã công bố thay đổi.

> Điểm "ăn tiền": **3 nấc công bố độc lập** (BR10); **sửa điểm luôn tạo version mới** (BR11), bản cũ giữ làm lịch sử; **hạn 7 ngày tính từ `firstPublishedAt`**, không reset khi sửa điểm (BR13).

## 6. Code backend (module `results`)

| File | Vai trò |
|---|---|
| [results.service.ts](file:///Users/nguyenthithuy/Desktop/SE_PROJECT/lms-group9/backend/src/results/results.service.ts) | `getOwnResult` (:229), `publish` (:267) |
| [grading.job.ts](file:///Users/nguyenthithuy/Desktop/SE_PROJECT/lms-group9/backend/src/results/grading.job.ts) | Job chấm tự động (chu kỳ 10s) |
| [grading.service.ts](file:///Users/nguyenthithuy/Desktop/SE_PROJECT/lms-group9/backend/src/results/grading.service.ts) / [grading.rules.ts](file:///Users/nguyenthithuy/Desktop/SE_PROJECT/lms-group9/backend/src/results/grading.rules.ts) | Nghiệp vụ chấm theo dạng câu |
| [review-requests.service.ts](file:///Users/nguyenthithuy/Desktop/SE_PROJECT/lms-group9/backend/src/results/review-requests.service.ts) | `requestReview` (:56), `decideReview` (:166) |
| [result-correction.service.ts](file:///Users/nguyenthithuy/Desktop/SE_PROJECT/lms-group9/backend/src/results/result-correction.service.ts) | `correct` (:51) — tạo version `n + 1` |
| [regrade.service.ts](file:///Users/nguyenthithuy/Desktop/SE_PROJECT/lms-group9/backend/src/results/regrade.service.ts) | `regrade` (:180) — chấm lại hàng loạt |
| [results-export.service.ts](file:///Users/nguyenthithuy/Desktop/SE_PROJECT/lms-group9/backend/src/results/results-export.service.ts) | Xuất Excel |
| [result-locks.ts](file:///Users/nguyenthithuy/Desktop/SE_PROJECT/lms-group9/backend/src/results/result-locks.ts) | Thứ tự khóa chống deadlock |
| [review-window.ts](file:///Users/nguyenthithuy/Desktop/SE_PROJECT/lms-group9/backend/src/results/review-window.ts) | Tính hạn 7 × 24h từ `firstPublishedAt` |
| [result-views.ts](file:///Users/nguyenthithuy/Desktop/SE_PROJECT/lms-group9/backend/src/results/result-views.ts) / [review-request-views.ts](file:///Users/nguyenthithuy/Desktop/SE_PROJECT/lms-group9/backend/src/results/review-request-views.ts) | Hình dạng dữ liệu trả về |
| Controller | [results.controller.ts](file:///Users/nguyenthithuy/Desktop/SE_PROJECT/lms-group9/backend/src/results/results.controller.ts), [review-requests.controller.ts](file:///Users/nguyenthithuy/Desktop/SE_PROJECT/lms-group9/backend/src/results/review-requests.controller.ts), [regrades.controller.ts](file:///Users/nguyenthithuy/Desktop/SE_PROJECT/lms-group9/backend/src/results/regrades.controller.ts) |

## 7. Sửa giao diện BP5 (đã làm)

| Việc | Nội dung | Nguồn |
|---|---|---|
| **Feature 009 — Result publishing & export** | **5 màn + 2 dialog xác nhận**. Tab Results (link **Export to Excel** chỉ Responsible, không có nút export lẻ theo đề); `ClassResultsPage` (figures Counted/Average/Highest/Lowest; nút `Publish results`/`Release responses`/`Release answers` — sau khi mở thì thành **timestamp không bấm được**); 2 dialog dùng câu xác nhận cố định *"… This cannot be undone."*; `AttemptResultPage` (GV) có bảng versions + `ResultItemList` chế độ GV; `MyResultsPage`/`MyResultPage` (SV) theo đúng plan D6 với 3 nấc | `DESIGN.md` §"Feature 009 Result publishing and export" |
| **Nấc hiển thị SV (D6)** | (1) *Marks only*: `Question n · max m` — **không** prompt/response/điểm-câu; (2) *Responses released*: có prompt + bài làm, **vẫn không** điểm/đỏ-xanh/key; (3) *Answers released*: thêm `awardedMark`, key, giải thích | `DESIGN.md` dòng 132 |
| **Trạng thái hủy** | Đề `cancelled` (G4): ẩn các nút hành động, hiện *"This assessment was cancelled. Nothing more of it is published."*; lượt `cancelled`: *"This attempt was cancelled. Its result does not count."*, `totalMarks: null`, items rỗng | `DESIGN.md` dòng 128/130/132 |
| **Feature 010 — Review, regrade & exceptions** | `ReviewPanel` (5 trạng thái rõ ràng: kỳ mở / kỳ hết hạn / lượt hủy / đề hủy / đã quyết định); `RequestReviewDialog` (target = "The whole result" hoặc câu số); tab Review requests (lọc theo trạng thái, mặc định `Open`); `DecideReviewDialog` (hiện từng câu + điểm hiện tại, `Accept` khóa tới khi đổi ≥ 1 điểm, gửi `baseVersionNo`, hiện `409 result_changed` trong dialog); `RegradePage` (câu xác nhận cố định về tạo version mới + thông báo); `ExceptionsPage` (chỉ Responsible ghi, Supporting chỉ đọc) | `DESIGN.md` §"Feature 010 Review requests, regrading and exceptions" |
| **Chuẩn màu / AA của Sprint 3** | Mọi màn 009–012 dùng `#4B5563` cho header bảng & footer (7.6:1), success notice `#1F6B3B` trên `#E3F3E8`; pager của Sprint 3 **không** tái dùng màu `text-gray-400` của `features/assessments/ListPager.tsx` | `DESIGN.md` dòng 111/119 |

## 8. Hiểu nhanh — điểm dễ bị hỏi

- **Công bố điểm 1 lần, không gỡ được** (`results_published_once`); mở bài làm và mở đáp án là **2 nấc riêng** (BR10).
- **Mở đáp án chỉ khi mọi ca thi đã kết thúc** (kể cả gia hạn/thi bù).
- **Sửa điểm = version `n + 1`**, bản cũ giữ nguyên (BR11); hạn phúc khảo **7×24h từ `firstPublishedAt`**, không reset (BR13).
- **Nộp bài và chấm điểm tách rời**: `GradingJob` chấm nền mỗi 10s nên nộp bài không bao giờ bị treo vì chấm (BR8).
- **Chống ghi đè điểm**: `baseVersionNo` + lock order → `409 result_changed` / `409 review_requests_final`.
- **Admin không đọc điểm** (BR12) và **Audit Log của kết quả không lưu số điểm**.
