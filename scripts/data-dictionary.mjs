// Read-only catalog export. Load the three baseline SQL files in a scratch database first.
// Requires the existing backend dependency: npm ci --prefix backend.
import fs from 'node:fs/promises';
import { createRequire } from 'node:module';
import { parseArgs } from 'node:util';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';

const require = createRequire(new URL('../backend/package.json', import.meta.url));
const { Client } = require('pg');
const { values } = parseArgs({
  options: { check: { type: 'boolean' }, output: { type: 'string' } },
});
if (!process.env.DATABASE_URL) throw new Error('Set DATABASE_URL to the database to document.');
const client = new Client({ connectionString: process.env.DATABASE_URL });
const root = new URL('../', import.meta.url);
const output = values.output
  ? resolve(values.output)
  : new URL('docs/design/data-dictionary.md', root);
// Explicit classification: adding a technical table requires reviewing this list and its meaning.
const technicalTables = new Set(['session']);
const tableMeaning = {
  users: 'Tài khoản dùng chung; đăng nhập Microsoft hoặc mật khẩu cục bộ theo BR22.',
  roles: 'Danh mục ba vai trò STUDENT, LECTURER, ADMIN.',
  user_roles: 'Lịch sử cấp và thu hồi vai trò của tài khoản.',
  departments: 'Bộ môn và giảng viên trưởng bộ môn.',
  student_profiles: 'Hồ sơ sinh viên; khóa chính đồng thời tham chiếu tài khoản.',
  lecturer_profiles: 'Hồ sơ giảng viên và bộ môn; khóa chính đồng thời tham chiếu tài khoản.',
  academic_terms: 'Học kỳ và khoảng ngày của học kỳ.',
  courses: 'Học phần do bộ môn quản lý.',
  classes: 'Lớp mở của một học phần trong một học kỳ.',
  enrollments: 'Danh tính ghi danh duy nhất của sinh viên trong một lớp.',
  enrollment_status_history: 'Lịch sử thay đổi trạng thái ghi danh, chỉ ghi thêm.',
  teaching_assignments: 'Khoảng hiệu lực của phân công giảng dạy và quyền quản lý danh sách lớp.',
  materials: 'Danh tính học liệu của học phần; nội dung nằm trong các phiên bản.',
  material_versions: 'Phiên bản học liệu bất biến: một tệp hoặc một liên kết ngoài.',
  material_publications: 'Vị trí và điều kiện công bố một học liệu trong một lớp.',
  material_publication_versions:
    'Lịch sử đổi phiên bản công bố. Khóa là id, không phải changed_at.',
  question_banks: 'Ngân hàng câu hỏi của học phần.',
  question_bank_grants: 'Quyền use, author hoặc manage được cấp riêng cho giảng viên.',
  questions: 'Danh tính câu hỏi; lưu trữ bằng archived_at, không xóa lịch sử.',
  question_versions: 'Nội dung, dạng câu, đáp án và trạng thái duyệt theo từng phiên bản.',
  question_options: 'Phương án có thứ tự của câu hỏi lựa chọn hoặc đúng/sai.',
  question_accepted_answers: 'Các đáp án văn bản được chấp nhận cho câu điền khuyết.',
  assessments: 'Cấu hình đề, lịch mở, khung thi, chính sách lượt làm và liên kết đề thay thế.',
  assessment_approvals: 'Lịch sử từng lần trình duyệt đề giữa kỳ hoặc cuối kỳ.',
  assessment_items: 'Câu trong đề, trỏ đến phiên bản câu hỏi đã giao và điểm tối đa.',
  attempts: 'Lượt làm của một ghi danh trên một đề, với deadline do server quyết định.',
  responses: 'Câu trả lời hiện hành của một lượt cho một câu trong đề; khóa ghép.',
  response_options: 'Các phương án được tick của câu nhiều đáp án, ánh xạ quan hệ N:M ticks.',
  assessment_exceptions:
    'Quyết định thêm giờ, thêm lượt hoặc hủy lượt của một ghi danh trên một đề.',
  exception_attempts: 'Liên kết tùy chọn từ một ngoại lệ tới lượt được gia hạn, hủy hoặc thay thế.',
  regrade_decisions: 'Chuỗi quyết định đổi phiên bản đáp án chấm cho một câu của một đề.',
  review_requests: 'Yêu cầu phúc khảo toàn lượt hoặc một câu, cùng quyết định xử lý.',
  results: 'Phiên bản kết quả của lượt làm; sửa điểm tạo dòng mới, giữ nguyên phiên bản cũ.',
  result_item_marks: 'Ảnh chụp điểm từng câu và phiên bản đáp án dùng chấm trong một kết quả.',
  announcements: 'Thông báo lớp do giảng viên đăng, là một nguồn của thông báo cá nhân.',
  notification_events:
    'Sự kiện nghiệp vụ dùng chung cho nhiều người nhận; actor có thể là hệ thống.',
  notifications: 'Một thông báo cho một người nhận và đúng một nguồn; lưu trạng thái đọc riêng.',
  audit_logs:
    'Nhật ký kiểm toán chỉ ghi thêm. Payload có cấu trúc không chứa điểm, bài làm hoặc đáp án; reason được lưu nguyên văn theo G17.',
  session: 'Bảng kỹ thuật của connect-pg-simple, nằm ngoài ERD nghiệp vụ.',
};
const meanings = {
  id: 'Định danh bản ghi.',
  code: 'Mã định danh nghiệp vụ.',
  name: 'Tên hiển thị.',
  description: 'Mô tả.',
  email: 'Email đăng nhập, lưu dạng chữ thường.',
  password_hash: 'Mật khẩu băm; NULL khi dùng Microsoft.',
  must_change_password: 'Bắt buộc đổi mật khẩu cục bộ tạm.',
  full_name: 'Họ tên.',
  status: 'Trạng thái; xem ENUM và CHECK của bảng.',
  created_at: 'Thời điểm tạo.',
  updated_at: 'Thời điểm cập nhật.',
  granted_at: 'Thời điểm cấp quyền.',
  revoked_at: 'Thời điểm thu hồi; NULL khi còn hiệu lực.',
  student_code: 'Mã sinh viên.',
  intake_year: 'Năm nhập học.',
  staff_code: 'Mã giảng viên.',
  academic_title: 'Học hàm hoặc học vị.',
  start_date: 'Ngày bắt đầu học kỳ.',
  end_date: 'Ngày kết thúc học kỳ.',
  credits: 'Số tín chỉ.',
  class_code: 'Mã lớp trong học kỳ.',
  enrolled_at: 'Thời điểm ghi danh.',
  ended_at: 'Thời điểm kết thúc ghi danh.',
  end_reason: 'Lý do kết thúc ghi danh.',
  changed_at: 'Thời điểm thay đổi do server gán; không bảo đảm duy nhất.',
  reason: 'Lý do nghiệp vụ.',
  teaching_role: 'Vai trò phụ trách hoặc hỗ trợ.',
  can_manage_roster: 'Được ủy quyền quản lý danh sách lớp.',
  valid_from: 'Bắt đầu hiệu lực.',
  valid_to: 'Kết thúc hiệu lực; NULL khi còn hiệu lực.',
  title: 'Tiêu đề.',
  category: 'Nhóm học liệu.',
  archived_at: 'Thời điểm lưu trữ; NULL khi chưa lưu trữ.',
  version_no: 'Số phiên bản trong phạm vi thực thể chủ.',
  storage_key: 'Khóa tệp nội bộ do server sinh.',
  file_name: 'Tên tệp gốc.',
  mime_type: 'Kiểu MIME của tệp.',
  size_bytes: 'Kích thước tệp theo byte.',
  external_url: 'URL liên kết ngoài thay cho tệp.',
  change_note: 'Ghi chú thay đổi phiên bản.',
  unit_type: 'Phân theo chương hoặc tuần.',
  unit_no: 'Số chương hoặc tuần.',
  sort_order: 'Thứ tự hiển thị.',
  release_at: 'Bắt đầu được truy cập.',
  available_until: 'Hết hạn truy cập; NULL khi không đặt hạn.',
  allow_download: 'Cho phép tải xuống.',
  note: 'Ghi chú lịch sử.',
  permission: 'Mức quyền trên ngân hàng câu hỏi.',
  topic: 'Chủ đề câu hỏi.',
  question_type: 'Dạng câu hỏi; multiple_choice là câu nhiều đáp án.',
  prompt: 'Nội dung câu hỏi.',
  feedback: 'Phản hồi hoặc giải thích đáp án.',
  case_sensitive: 'So khớp phân biệt hoa thường.',
  normalize_whitespace: 'Chuẩn hóa khoảng trắng khi so khớp đáp án điền khuyết.',
  approved_at: 'Thời điểm duyệt.',
  position: 'Vị trí trong danh sách thuộc thực thể chủ.',
  content: 'Nội dung phương án.',
  is_correct: 'Phương án thuộc đáp án đúng.',
  answer_text: 'Văn bản đáp án được chấp nhận.',
  kind: 'Đề luyện tập hoặc tính điểm.',
  purpose: 'Mục đích đề: quiz tuần, giữa kỳ, cuối kỳ hoặc khác.',
  instructions: 'Hướng dẫn làm bài.',
  open_at: 'Thời điểm mở đề.',
  close_at: 'Thời điểm đóng đề.',
  duration_minutes: 'Thời lượng theo phút.',
  max_attempts: 'Số lượt làm tối đa theo cấu hình đề.',
  score_policy: 'Chọn điểm cao nhất hoặc lượt mới nhất.',
  window_starts_at: 'Bắt đầu khung thi được Admin ghi nhận.',
  window_ends_at: 'Kết thúc khung thi.',
  responses_released_at: 'Thời điểm mở phần bài làm cho sinh viên.',
  answers_released_at: 'Thời điểm mở đáp án và điểm từng câu.',
  published_at: 'Thời điểm công bố; xem quy tắc riêng của bảng.',
  requested_at: 'Thời điểm trình duyệt do server gán.',
  decided_at: 'Thời điểm ra quyết định.',
  decision_note: 'Nội dung quyết định.',
  max_mark: 'Điểm tối đa của câu trong đề.',
  attempt_no: 'Số thứ tự lượt làm, bất biến.',
  started_at: 'Thời điểm bắt đầu do server gán.',
  deadline_at: 'Hạn nộp hiện hành; ngoại lệ thêm giờ có thể gia hạn.',
  finalized_at: 'Thời điểm chốt lượt do server gán.',
  text_answer: 'Câu trả lời văn bản.',
  saved_at: 'Thời điểm autosave do server gán.',
  revision: 'Số revision tăng dần, chống ghi đè bởi yêu cầu cũ.',
  exception_type: 'Loại ngoại lệ: thêm giờ, thêm lượt hoặc hủy lượt.',
  extra_minutes: 'Số phút gia hạn.',
  effective_from: 'Mở khung thi bù của ngoại lệ thêm lượt.',
  effective_until: 'Đóng khung thi bù.',
  submitted_at: 'Thời điểm gửi yêu cầu.',
  closed_at: 'Thời điểm chốt yêu cầu do server gán.',
  total_marks: 'Ảnh chụp tổng điểm của phiên bản kết quả, không ghi đè.',
  basis: 'Nguồn hình thành kết quả: tự động, thủ công, chấm lại hoặc phúc khảo.',
  change_reason: 'Lý do tạo phiên bản kết quả mới.',
  reviewed_at: 'Thời điểm duyệt phiên bản câu hỏi hoặc rà soát kết quả.',
  awarded_mark: 'Điểm được cho ở câu này.',
  body: 'Nội dung thông báo lớp.',
  event_type: 'Loại sự kiện thông báo.',
  entity_type: 'Loại đối tượng nghiệp vụ, không phải khóa ngoại SQL.',
  entity_id: 'Định danh đối tượng theo entity_type, không phải khóa ngoại SQL.',
  payload: 'Dữ liệu hiển thị/điều hướng của sự kiện; không chứa điểm hoặc đáp án.',
  delivered_at: 'Mốc gửi qua kênh ngoài; Sprint 3 không sử dụng.',
  read_at: 'Thời điểm đánh dấu đã đọc.',
  action: 'Tên hành động kiểm toán dạng đối_tượng.hành_động.',
  old_data: 'Dữ liệu trước thay đổi đã lọc.',
  new_data: 'Dữ liệu sau thay đổi đã lọc.',
  ip_address: 'IP của yêu cầu nếu có.',
  occurred_at: 'Thời điểm phát sinh nhật ký.',
  sid: 'Định danh session.',
  sess: 'Nội dung session dạng JSON; không dùng làm dữ liệu nghiệp vụ.',
  expire: 'Hạn hết hiệu lực session.',
  item_count: 'Số câu trong đề.',
  max_total: 'Tổng điểm tối đa, tính từ các câu trong đề.',
  enrollment_id: 'Ghi danh của sinh viên trong lớp.',
  assessment_id: 'Đề kiểm tra liên quan.',
  attempt_id: 'Lượt làm bài liên quan.',
  class_id: 'Lớp học liên quan.',
  student_id: 'Sinh viên của ghi danh.',
  created_by: 'Tài khoản tạo bản ghi.',
  approved_by: 'Tài khoản phê duyệt bản ghi.',
  published_by: 'Tài khoản công bố.',
  changed_by: 'Tài khoản thực hiện thay đổi lịch sử.',
  decided_by: 'Tài khoản ra quyết định.',
  granted_by: 'Tài khoản cấp quyền.',
  revoked_by: 'Tài khoản thu hồi quyền.',
  assigned_by: 'Tài khoản ghi nhận phân công giảng dạy.',
  assigned_to: 'Giảng viên được giao xử lý phúc khảo.',
  author_id: 'Tài khoản tác giả thông báo lớp.',
  actor_id: 'Tài khoản gây ra sự kiện; NULL khi hệ thống thực hiện.',
  reviewed_by: 'Tài khoản duyệt phiên bản câu hỏi hoặc rà soát kết quả.',
  requested_by: 'Tài khoản trình duyệt đề.',
  responses_released_by: 'Tài khoản mở bài làm.',
  answers_released_by: 'Tài khoản mở đáp án.',
  window_recorded_by: 'Admin ghi nhận khung thi.',
  user_id: 'Tài khoản liên quan.',
  role_code: 'Mã vai trò được cấp.',
  department_id: 'Bộ môn quản lý.',
  leader_id: 'Giảng viên trưởng bộ môn, phải thuộc chính bộ môn đó.',
  term_id: 'Học kỳ mở lớp.',
  course_id: 'Học phần liên quan.',
  lecturer_id: 'Giảng viên được phân công hoặc cấp quyền.',
  material_id: 'Danh tính học liệu.',
  material_version_id: 'Phiên bản học liệu được công bố hoặc ghi vào lịch sử.',
  publication_id: 'Danh tính công bố học liệu trong lớp.',
  bank_id: 'Ngân hàng chứa câu hỏi hoặc quyền truy cập.',
  question_id: 'Danh tính câu hỏi.',
  question_version_id: 'Phiên bản câu hỏi được tham chiếu.',
  assessment_item_id: 'Câu của đề.',
  selected_option_id:
    'Phương án chọn của câu một đáp án hoặc đúng/sai; không dùng cho nhiều đáp án.',
  option_id: 'Phương án được tick trong câu nhiều đáp án.',
  exception_id: 'Quyết định ngoại lệ áp dụng cho lượt.',
  from_question_version_id: 'Phiên bản đáp án đang có hiệu lực trước quyết định chấm lại.',
  to_question_version_id: 'Phiên bản đáp án đã duyệt được chọn thay thế khi chấm lại.',
  regrade_decision_id: 'Quyết định chấm lại dẫn tới phiên bản kết quả.',
  review_request_id: 'Yêu cầu phúc khảo dẫn tới phiên bản kết quả.',
  result_id: 'Phiên bản kết quả chứa điểm từng câu.',
  marking_version_id: 'Phiên bản đáp án thực tế dùng để chấm câu.',
  announcement_id: 'Thông báo lớp làm nguồn; loại trừ event_id.',
  event_id: 'Sự kiện làm nguồn; loại trừ announcement_id.',
  recipient_id: 'Tài khoản nhận thông báo.',
  replaces_assessment_id: 'Đề gốc mà đề này thay thế; tối đa một đề thay thế mỗi đề gốc.',
  selected_marks: 'Điểm được chọn theo chính sách từ các lượt đủ điều kiện.',
  policy: 'Chính sách chọn điểm có hiệu lực.',
  published_assessments: 'Số đề đang công bố trong lớp.',
  submitted_assessments: 'Số đề có lượt đã nộp.',
};
const columnMeanings = {
  results: {
    created_by: 'Tài khoản tạo phiên bản kết quả; NULL khi hệ thống chấm tự động.',
    reviewed_by: 'Tài khoản rà soát kết quả nếu có; feature 009 không ghi cột này.',
    reviewed_at: 'Thời điểm rà soát kết quả nếu có; feature 009 không ghi cột này.',
  },
  review_requests: {
    assessment_item_id: 'Câu của đề; NULL nghĩa là yêu cầu phúc khảo xem xét toàn lượt.',
  },
  enrollments: { approved_by: 'Tài khoản phê duyệt ghi danh sinh viên vào lớp.' },
  question_versions: {
    reviewed_by: 'Giảng viên duyệt phiên bản câu hỏi, khác người soạn.',
    reviewed_at: 'Thời điểm duyệt phiên bản câu hỏi.',
  },
};
const viewSources = { v_current_results: 'results', v_published_results: 'results' };
const viewMeaning = {
  v_current_results:
    'Phiên bản kết quả mới nhất của mỗi lượt, kể cả chưa công bố; dành cho giảng viên.',
  v_published_results:
    'Phiên bản đã công bố mới nhất của mỗi lượt; bản sửa chưa công bố không thay bản sinh viên thấy.',
  v_assessment_totals: 'Số câu và tổng điểm tối đa của đề.',
  v_assessment_scores:
    'Điểm được chọn từ kết quả hiện hành của các lượt đã nộp; loại lượt bị thay thế bằng extra_attempt.',
  v_published_assessment_scores: 'Như v_assessment_scores nhưng chỉ dùng kết quả đã công bố.',
  v_enrollment_progress:
    'Số đề công bố và số đề đã nộp theo ghi danh; không lưu thêm bảng tiến độ.',
};
const queries = {
  columns: `SELECT c.relname AS relation, c.relkind, a.attnum, a.attname AS name,
    format_type(a.atttypid,a.atttypmod) AS type, a.attnotnull AS required,
    pg_get_expr(d.adbin,d.adrelid) AS default_value
    FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
    JOIN pg_attribute a ON a.attrelid=c.oid AND a.attnum>0 AND NOT a.attisdropped
    LEFT JOIN pg_attrdef d ON d.adrelid=c.oid AND d.adnum=a.attnum
    WHERE n.nspname='public' AND c.relkind IN ('r','v') ORDER BY c.relname,a.attnum`,
  constraints: `SELECT c.relname AS relation, k.conname AS name, k.contype AS kind,
    pg_get_constraintdef(k.oid,true) AS definition,
    ARRAY(SELECT a.attname::text FROM unnest(k.conkey) WITH ORDINALITY u(num,pos)
      JOIN pg_attribute a ON a.attrelid=c.oid AND a.attnum=u.num ORDER BY u.pos) AS columns
    FROM pg_constraint k JOIN pg_class c ON c.oid=k.conrelid
    JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname='public' AND k.contype IN ('p','f','u','c') ORDER BY c.relname,k.conname`,
  indexes: `SELECT c.relname AS relation, i.relname AS name, pg_get_indexdef(i.oid) AS definition,
    EXISTS(SELECT 1 FROM pg_constraint k WHERE k.conindid=i.oid AND k.contype IN ('p','u')) AS constraint_backed
    FROM pg_index x JOIN pg_class c ON c.oid=x.indrelid JOIN pg_class i ON i.oid=x.indexrelid
    JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' ORDER BY c.relname,i.relname`,
  triggers: `SELECT c.relname AS relation, t.tgname AS name, pg_get_triggerdef(t.oid,true) AS definition
    FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname='public' AND NOT t.tgisinternal ORDER BY c.relname,t.tgname`,
  enums: `SELECT t.typname AS name, array_agg(e.enumlabel::text ORDER BY e.enumsortorder) AS labels
    FROM pg_type t JOIN pg_namespace n ON n.oid=t.typnamespace JOIN pg_enum e ON e.enumtypid=t.oid
    WHERE n.nspname='public' GROUP BY t.typname ORDER BY t.typname`,
  views: `SELECT c.relname AS name, pg_get_viewdef(c.oid,false) AS definition
    FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname='public' AND c.relkind='v' ORDER BY c.relname`,
  functions: `SELECT p.proname AS name, pg_get_function_identity_arguments(p.oid) AS arguments,
    pg_get_functiondef(p.oid) AS definition
    FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
    WHERE n.nspname='public' AND p.prokind='f' ORDER BY p.proname,arguments`,
};
const hash = (value) => createHash('sha256').update(value.replaceAll('\r\n', '\n')).digest('hex');
const code = (value) =>
  value == null ? '—' : '`' + String(value).replaceAll('|', '&#124;').replaceAll(/\s+/g, ' ') + '`';
await client.connect();
try {
  await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
  await client.query('SET LOCAL search_path = pg_catalog, public');
  const catalog = {};
  for (const [key, query] of Object.entries(queries))
    catalog[key] = (await client.query(query)).rows;
  const schema = await fs.readFile(new URL('database/01_schema.sql', root), 'utf8');
  const tables = [...schema.matchAll(/CREATE TABLE "?(\w+)"?\s*\(/g)].map((m) => m[1]);
  const actual = [
    ...new Set(catalog.columns.filter((c) => c.relkind === 'r').map((c) => c.relation)),
  ];
  if (actual.length !== tables.length || actual.some((name) => !tables.includes(name))) {
    throw new Error(
      'Catalog tables differ from 01_schema.sql. Use a database loaded from this checkout.',
    );
  }
  const businessTables = tables.filter((table) => !technicalTables.has(table));
  const technical = tables.filter((table) => technicalTables.has(table));
  const business = new Set(businessTables);
  const businessColumns = catalog.columns.filter(
    (c) => c.relkind === 'r' && business.has(c.relation),
  );
  const count = (key, predicate = () => true) => catalog[key].filter(predicate).length;
  const sourceHashes = [];
  for (const file of ['01_schema.sql', '02_business_rules.sql', '03_views.sql']) {
    sourceHashes.push([file, hash(await fs.readFile(new URL('database/' + file, root), 'utf8'))]);
  }
  const lines = [
    '# Từ điển dữ liệu',
    '',
    'Tài liệu sinh từ catalog PostgreSQL của schema hiện tại. Lịch sử task 3.5 và đối chiếu yêu cầu Sprint 3 nằm trong [bản đối chiếu ERD v3](erd-v3-review.md); thông tin tác giả, ngày review và trạng thái task không được suy ra từ catalog.',
    '',
    'Nguồn cấu trúc: [01_schema.sql](../../database/01_schema.sql), [02_business_rules.sql](../../database/02_business_rules.sql), [03_views.sql](../../database/03_views.sql). Xem [ERD v3](erd.md) và [đối chiếu Sprint 3](erd-v3-review.md) cho ý nghĩa quan hệ và phần service chịu trách nhiệm.',
    '',
    `Có **${businessTables.length} bảng nghiệp vụ, ${businessColumns.length} cột (${businessColumns.filter((c) => !c.required).length} cột cho phép NULL), ${count('enums')} ENUM, ${count('constraints', (c) => c.kind === 'f' && business.has(c.relation))} FK nghiệp vụ, ${count('indexes', (i) => business.has(i.relation))} index nghiệp vụ và ${count('triggers', (t) => business.has(t.relation))} trigger nghiệp vụ**. Có ${catalog.views.length} view tính khi đọc.`,
    '',
    ...technical.map(
      (table) =>
        `Bảng kỹ thuật ${code(table)}: ${count('columns', (c) => c.relkind === 'r' && c.relation === table)} cột, ${count('constraints', (c) => c.kind === 'f' && c.relation === table)} FK, ${count('indexes', (i) => i.relation === table)} index, ${count('triggers', (t) => t.relation === table)} trigger; ghi riêng, không tính vào các tổng nghiệp vụ trên.`,
    ),
    '',
    '## Quy ước',
    '',
    '- `PK`, `FK`, `UQ` đánh dấu cột thuộc khóa; khóa ghép và UNIQUE có điều kiện phải đọc đầy đủ định nghĩa bên dưới bảng.',
    '- NULL = Có nghĩa là cột không có NOT NULL; CHECK hoặc trigger vẫn có thể yêu cầu giá trị theo trạng thái. Mặc định “—” là không khai báo DEFAULT, không có nghĩa tự sinh giá trị.',
    '- `timestamp with time zone` lưu thời điểm; database dùng UTC. `numeric` lưu điểm chính xác. `uuidv7()` sinh khóa tại PostgreSQL 18.',
    '- Danh sách dưới mỗi bảng giữ nguyên tên và biểu thức từ catalog. Index hỗ trợ PK/UNIQUE không lặp lại trong danh sách index; trigger nội bộ của FK không liệt kê.',
    '- Mô tả là ý nghĩa dữ liệu. Quyền, giới hạn đầu vào và luồng chưa triển khai đọc trong spec; ENUM có giá trị không được API hiện tại sử dụng vẫn được giữ nguyên.',
    '',
    '## ENUM',
    '',
    '| Kiểu | Giá trị theo thứ tự |',
    '|---|---|',
    ...catalog.enums.map((e) => `| ${code(e.name)} | ${e.labels.map(code).join(', ')} |`),
    '',
    '## Bảng',
    '',
    ...tables.map((t) => `- [${t}](#${t})`),
    '',
  ];
  function description(column) {
    const source = viewSources[column.relation] ?? column.relation;
    const override = columnMeanings[source]?.[column.name];
    if (override) return override;
    if (meanings[column.name]) return meanings[column.name];
    const foreign = catalog.constraints.find(
      (c) => c.relation === source && c.kind === 'f' && c.columns.includes(column.name),
    );
    if (foreign)
      return 'Tham chiếu theo ' + code(foreign.name) + ' trong bảng ' + code(source) + '.';
    throw new Error(`Missing meaning for ${column.relation}.${column.name}`);
  }
  for (const table of tables) {
    if (!tableMeaning[table]) throw new Error(`Missing table meaning: ${table}`);
    const constraints = catalog.constraints.filter((c) => c.relation === table);
    lines.push(
      `### ${table}`,
      '',
      tableMeaning[table],
      '',
      '| Cột | Kiểu PostgreSQL | NULL | Mặc định | Khóa | Ý nghĩa |',
      '|---|---|---|---|---|---|',
    );
    for (const column of catalog.columns.filter((c) => c.relation === table)) {
      const keys = ['p', 'f', 'u'].filter((kind) =>
        constraints.some((c) => c.kind === kind && c.columns.includes(column.name)),
      );
      lines.push(
        `| ${code(column.name)} | ${code(column.type)} | ${column.required ? 'Không' : 'Có'} | ${code(column.default_value)} | ${keys.map((k) => ({ p: 'PK', f: 'FK', u: 'UQ' })[k]).join(', ') || '—'} | ${description(column)} |`,
      );
    }
    lines.push(
      '',
      'Ràng buộc:',
      '',
      ...constraints.map((c) => `- ${code(c.name)}: ${code(c.definition)}`),
    );
    const indexes = catalog.indexes.filter((i) => i.relation === table && !i.constraint_backed);
    if (indexes.length)
      lines.push(
        '',
        'Index bổ sung:',
        '',
        ...indexes.map((i) => `- ${code(i.name)}: ${code(i.definition)}`),
      );
    const triggers = catalog.triggers.filter((t) => t.relation === table);
    if (triggers.length)
      lines.push(
        '',
        'Trigger nghiệp vụ:',
        '',
        ...triggers.map((t) => `- ${code(t.name)}: ${code(t.definition)}`),
      );
    lines.push('');
  }
  lines.push(
    '## View và dữ liệu dẫn xuất',
    '',
    'View không lưu bản ghi riêng, không có PK/FK/DEFAULT riêng; khả năng NULL của đầu ra phụ thuộc phép join và dữ liệu nguồn, không suy từ `pg_attribute.attnotnull` của view. Công thức đầy đủ nằm trong `03_views.sql`. Không dùng view nội bộ của giảng viên để trả điểm cho sinh viên.',
    '',
  );
  for (const { name: view } of catalog.views) {
    if (!viewMeaning[view]) throw new Error(`Missing view meaning: ${view}`);
    lines.push(
      `### ${view}`,
      '',
      viewMeaning[view],
      '',
      '| Cột đầu ra | Kiểu PostgreSQL | Ý nghĩa |',
      '|---|---|---|',
    );
    for (const column of catalog.columns.filter((c) => c.relation === view)) {
      lines.push(`| ${code(column.name)} | ${code(column.type)} | ${description(column)} |`);
    }
    lines.push('');
  }
  lines.push(
    '## Dấu vân tay nguồn và quy tắc',
    '',
    'SHA-256 chuẩn hóa CRLF thành LF, không ghi ngày giờ hoặc OID. Hash nguồn phát hiện thay đổi ba file SQL; hash catalog dùng toàn bộ `pg_get_viewdef` và `pg_get_functiondef`, gồm công thức view, thân hàm trigger và hàm hỗ trợ. `--check` vì vậy phát hiện cả thay đổi quy tắc không làm đổi cột hoặc chữ ký trigger. Nạp SQL từ checkout vào database riêng trước khi sinh hoặc kiểm tra.',
    '',
    '| Nguồn SQL | SHA-256 |',
    '|---|---|',
    ...sourceHashes.map(([file, fingerprint]) => `| ${code(file)} | ${code(fingerprint)} |`),
    '',
    '| Đối tượng catalog | SHA-256 định nghĩa đầy đủ |',
    '|---|---|',
    ...catalog.views.map((v) => `| View ${code(v.name)} | ${code(hash(v.definition))} |`),
    ...catalog.functions.map(
      (f) => `| Hàm ${code(f.name + '(' + f.arguments + ')')} | ${code(hash(f.definition))} |`,
    ),
    '',
    '## Sinh lại và kiểm tra',
    '',
    'Cài dependency backend, nạp ba file SQL theo thứ tự vào một database PostgreSQL 18 riêng, rồi chạy từ thư mục gốc repo với `DATABASE_URL` trỏ đến database đó:',
    '',
    '```sh',
    'node scripts/data-dictionary.mjs',
    'node scripts/data-dictionary.mjs --check',
    '```',
    '',
    'Script chỉ đọc catalog trong transaction READ ONLY; không tạo/sửa bảng và không đọc dữ liệu người dùng. `--check` trả mã lỗi nếu tài liệu khác bản sinh từ catalog. `--output <path>` chọn file xuất hoặc file cần kiểm tra. Khi đổi schema, cập nhật mô tả theo bảng, danh sách bảng kỹ thuật, ERD và tài liệu liên quan trong cùng PR; CI chạy lại kiểm tra từ điển.',
    '',
  );
  const content = lines.join('\n');
  if (values.check) {
    if ((await fs.readFile(output, 'utf8')).replaceAll('\r\n', '\n') !== content)
      throw new Error('Data dictionary differs from catalog; regenerate and review it.');
    console.log('Data dictionary matches the database catalog.');
  } else {
    await fs.writeFile(output, content, 'utf8');
    console.log(`Wrote ${tables.length} tables and ${catalog.views.length} views.`);
  }
  await client.query('COMMIT');
} finally {
  await client.end();
}
