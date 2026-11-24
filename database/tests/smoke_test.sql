-- =============================================================================
-- LMS Nhóm 9 — Kiểm thử nhanh lược đồ (chạy sau 01, 02, 03)
--   psql -v ON_ERROR_STOP=1 -f tests/smoke_test.sql
-- Toàn bộ chạy trong 1 giao dịch và ROLLBACK ở cuối → không để lại dữ liệu.
-- Mỗi ca "phải lỗi" in ra PASS kèm tên luật đã chặn; sai kỳ vọng → dừng ngay.
-- Có một ca chờ thật 2,5 giây để thử hết giờ theo đồng hồ server.
-- =============================================================================
\set ON_ERROR_STOP on
SET client_encoding = 'UTF8';
SET client_min_messages = notice;

BEGIN;

-- expect_fail(sql, nhãn, luật kỳ vọng, kiểm ngay các ràng buộc hoãn?)
CREATE PROCEDURE pg_temp.expect_fail(p_sql text, p_label text, p_expect text, p_immediate boolean DEFAULT false)
LANGUAGE plpgsql AS $$
DECLARE
    v_constraint text;
    v_state      text;
    v_msg        text;
BEGIN
    BEGIN
        EXECUTE p_sql;
        IF p_immediate THEN
            SET CONSTRAINTS ALL IMMEDIATE;
        END IF;
    EXCEPTION WHEN OTHERS THEN
        GET STACKED DIAGNOSTICS v_constraint = CONSTRAINT_NAME, v_state = RETURNED_SQLSTATE, v_msg = MESSAGE_TEXT;
        SET CONSTRAINTS ALL DEFERRED;
        IF v_constraint IS DISTINCT FROM p_expect THEN
            RAISE EXCEPTION 'FAIL  %: mong đợi %, nhận % [%] %', p_label, p_expect, v_constraint, v_state, v_msg;
        END IF;
        RAISE NOTICE 'PASS  % → %', p_label, v_constraint;
        RETURN;
    END;
    RAISE EXCEPTION 'FAIL  %: câu lệnh chạy được nhưng lẽ ra phải bị chặn', p_label;
END $$;

-- expect(câu SELECT trả về boolean, nhãn)
CREATE PROCEDURE pg_temp.expect(p_query text, p_label text) LANGUAGE plpgsql AS $$
DECLARE
    v_ok boolean;
BEGIN
    EXECUTE p_query INTO v_ok;
    IF v_ok IS NOT TRUE THEN
        RAISE EXCEPTION 'FAIL  %', p_label;
    END IF;
    RAISE NOTICE 'PASS  %', p_label;
END $$;

-- ---------------------------------------------------------------- 1. Người dùng, vai trò
-- BR22: sinh viên và giảng viên đăng nhập bằng tài khoản Microsoft của trường (khớp theo email) nên
-- không có mật khẩu cục bộ; chỉ Admin và tài khoản thử có mật khẩu.
INSERT INTO users (id, email, password_hash, full_name) VALUES
    ('a1000000-0000-7000-8000-000000000000', 'admin@lms.test',      '$argon2id$placeholder', 'Quản trị viên'),
    ('a1000000-0000-7000-8000-000000000001', 'truong.bm@lms.test',  NULL, 'GV Trưởng bộ môn'),
    ('a1000000-0000-7000-8000-000000000002', 'gv.hai@lms.test',     NULL, 'GV Hai'),
    ('a1000000-0000-7000-8000-000000000003', 'gv.ba@lms.test',      NULL, 'GV Ba'),
    ('a1000000-0000-7000-8000-000000000011', 'sv.mot@lms.test',     NULL, 'SV Một'),
    ('a1000000-0000-7000-8000-000000000012', 'sv.hai@lms.test',     NULL, 'SV Hai'),
    ('a1000000-0000-7000-8000-000000000013', 'sv.ba@lms.test',      NULL, 'SV Ba');
CALL pg_temp.expect($q$SELECT count(*) = 6 AND bool_and(NOT must_change_password) FROM users WHERE password_hash IS NULL$q$,
    'SV và GV không có mật khẩu cục bộ (đăng nhập bằng Microsoft), must_change_password mặc định false');

CALL pg_temp.expect_fail($$INSERT INTO users (email, password_hash, full_name) VALUES ('Admin@LMS.test', 'h', 'x')$$,
    'email phải viết thường', 'ck_users_email');
CALL pg_temp.expect_fail($$INSERT INTO users (email, password_hash, full_name) VALUES ('admin@lms.test', 'h', 'x')$$,
    'email là duy nhất', 'uq_users_email');

-- Tài khoản thử được cấp mật khẩu tạm, phải đổi ở lần đăng nhập đầu; đổi xong thì hạ cờ
INSERT INTO users (id, email, password_hash, must_change_password, full_name) VALUES
    ('a1000000-0000-7000-8000-0000000000f1', 'thu.nghiem@lms.test', '$argon2id$temporary', true, 'Tài khoản thử');
UPDATE users SET password_hash = '$argon2id$changed', must_change_password = false
 WHERE id = 'a1000000-0000-7000-8000-0000000000f1';
CALL pg_temp.expect($q$SELECT NOT must_change_password AND password_hash = '$argon2id$changed' FROM users
    WHERE id = 'a1000000-0000-7000-8000-0000000000f1'$q$,
    'tài khoản có mật khẩu tạm: tạo với must_change_password, đổi mật khẩu thì hạ cờ');
CALL pg_temp.expect_fail($$INSERT INTO users (email, must_change_password, full_name) VALUES ('sv.bon@lms.test', true, 'x')$$,
    'không có mật khẩu cục bộ thì không thể bị buộc đổi mật khẩu', 'ck_users_must_change_password');
CALL pg_temp.expect_fail($$UPDATE users SET must_change_password = true, password_hash = NULL
    WHERE id = 'a1000000-0000-7000-8000-0000000000f1'$$,
    'không gỡ mật khẩu cục bộ khi cờ buộc đổi mật khẩu còn bật', 'ck_users_must_change_password');

INSERT INTO user_roles (user_id, role_code, granted_by) VALUES
    ('a1000000-0000-7000-8000-000000000000', 'ADMIN',    NULL),
    ('a1000000-0000-7000-8000-000000000001', 'LECTURER', 'a1000000-0000-7000-8000-000000000000'),
    ('a1000000-0000-7000-8000-000000000002', 'LECTURER', 'a1000000-0000-7000-8000-000000000000'),
    ('a1000000-0000-7000-8000-000000000002', 'STUDENT',  'a1000000-0000-7000-8000-000000000000'),
    ('a1000000-0000-7000-8000-000000000003', 'LECTURER', 'a1000000-0000-7000-8000-000000000000'),
    ('a1000000-0000-7000-8000-000000000011', 'STUDENT',  'a1000000-0000-7000-8000-000000000000'),
    ('a1000000-0000-7000-8000-000000000012', 'STUDENT',  'a1000000-0000-7000-8000-000000000000'),
    ('a1000000-0000-7000-8000-000000000013', 'STUDENT',  'a1000000-0000-7000-8000-000000000000');

CALL pg_temp.expect_fail($$INSERT INTO user_roles (user_id, role_code, granted_by)
    VALUES ('a1000000-0000-7000-8000-000000000001', 'LECTURER', 'a1000000-0000-7000-8000-000000000000')$$,
    'không cấp trùng vai trò đang hiệu lực', 'uq_user_roles_active');
UPDATE user_roles SET revoked_at = now(), revoked_by = 'a1000000-0000-7000-8000-000000000000'
 WHERE user_id = 'a1000000-0000-7000-8000-000000000003' AND role_code = 'LECTURER';
INSERT INTO user_roles (user_id, role_code, granted_by)
    VALUES ('a1000000-0000-7000-8000-000000000003', 'LECTURER', 'a1000000-0000-7000-8000-000000000000');
CALL pg_temp.expect($q$SELECT count(*) = 2 FROM user_roles WHERE user_id = 'a1000000-0000-7000-8000-000000000003'$q$,
    'thu hồi rồi cấp lại vẫn giữ lịch sử');
CALL pg_temp.expect_fail($$DELETE FROM user_roles WHERE user_id = 'a1000000-0000-7000-8000-000000000003'$$,
    'không xóa lịch sử vai trò', 'user_roles_no_delete');
CALL pg_temp.expect_fail($$UPDATE user_roles SET revoked_by = 'a1000000-0000-7000-8000-000000000001'
    WHERE user_id = 'a1000000-0000-7000-8000-000000000003' AND revoked_at IS NOT NULL$$,
    'dòng vai trò đã thu hồi không sửa lại được', 'user_roles_revoked_once');
CALL pg_temp.expect_fail($$UPDATE user_roles SET revoked_at = now() + interval '1 day', revoked_by = 'a1000000-0000-7000-8000-000000000000'
    WHERE user_id = 'a1000000-0000-7000-8000-000000000002' AND role_code = 'STUDENT'$$,
    'không thu hồi vai trò ở thời điểm tương lai', 'user_roles_revoked_once');

-- ---------------------------------------------------------------- 2. Bộ môn, hồ sơ
INSERT INTO departments (id, code, name) VALUES
    ('a2000000-0000-7000-8000-000000000001', 'HTTT', 'Bộ môn Hệ thống thông tin'),
    ('a2000000-0000-7000-8000-000000000002', 'KHMT', 'Bộ môn Khoa học máy tính');
INSERT INTO lecturer_profiles (user_id, staff_code, department_id) VALUES
    ('a1000000-0000-7000-8000-000000000001', 'GV001', 'a2000000-0000-7000-8000-000000000001'),
    ('a1000000-0000-7000-8000-000000000002', 'GV002', 'a2000000-0000-7000-8000-000000000001'),
    ('a1000000-0000-7000-8000-000000000003', 'GV003', 'a2000000-0000-7000-8000-000000000002');
UPDATE departments SET leader_id = 'a1000000-0000-7000-8000-000000000001' WHERE code = 'HTTT';
UPDATE departments SET leader_id = 'a1000000-0000-7000-8000-000000000003' WHERE code = 'KHMT';
CALL pg_temp.expect_fail($$UPDATE departments SET leader_id = 'a1000000-0000-7000-8000-000000000002' WHERE code = 'KHMT'$$,
    'trưởng nhóm phải là thành viên bộ môn', 'fk_departments_leader');

INSERT INTO student_profiles (user_id, student_code, intake_year) VALUES
    ('a1000000-0000-7000-8000-000000000011', '20225001', 2022),
    ('a1000000-0000-7000-8000-000000000012', '20225002', 2022),
    ('a1000000-0000-7000-8000-000000000013', '20225003', 2022),
    ('a1000000-0000-7000-8000-000000000002', '20195999', 2019);   -- GV Hai đồng thời là học viên

-- ---------------------------------------------------------------- 3. Học kỳ, học phần, lớp
INSERT INTO academic_terms (id, code, name, start_date, end_date) VALUES
    ('a3000000-0000-7000-8000-000000000001', '20261', 'Học kỳ 2026.1', '2026-09-01', '2027-01-31');
CALL pg_temp.expect_fail($$INSERT INTO academic_terms (code, name, start_date, end_date) VALUES ('20262', 'x', '2027-03-01', '2027-02-01')$$,
    'kết thúc phải sau bắt đầu', 'ck_academic_terms_dates');

INSERT INTO courses (id, code, title, credits, department_id) VALUES
    ('a4000000-0000-7000-8000-000000000001', 'IT3090', 'Cơ sở dữ liệu',    3, 'a2000000-0000-7000-8000-000000000001'),
    ('a4000000-0000-7000-8000-000000000002', 'IT3011', 'Cấu trúc dữ liệu', 2, 'a2000000-0000-7000-8000-000000000002');
INSERT INTO classes (id, course_id, term_id, class_code, created_by) VALUES
    ('a5000000-0000-7000-8000-000000000001', 'a4000000-0000-7000-8000-000000000001', 'a3000000-0000-7000-8000-000000000001', '161234', 'a1000000-0000-7000-8000-000000000000'),
    ('a5000000-0000-7000-8000-000000000002', 'a4000000-0000-7000-8000-000000000001', 'a3000000-0000-7000-8000-000000000001', '161235', 'a1000000-0000-7000-8000-000000000000'),
    ('a5000000-0000-7000-8000-000000000003', 'a4000000-0000-7000-8000-000000000002', 'a3000000-0000-7000-8000-000000000001', '161300', 'a1000000-0000-7000-8000-000000000000');
CALL pg_temp.expect_fail($$INSERT INTO classes (course_id, term_id, class_code, created_by) VALUES
    ('a4000000-0000-7000-8000-000000000002', 'a3000000-0000-7000-8000-000000000001', '161234', 'a1000000-0000-7000-8000-000000000000')$$,
    'mã lớp duy nhất trong học kỳ', 'uq_classes_term_code');

-- ---------------------------------------------------------------- 4. Phân công, kích hoạt lớp
CALL pg_temp.expect_fail($$UPDATE classes SET status = 'active' WHERE class_code = '161234'$$,
    'không kích hoạt lớp khi chưa có GV phụ trách', 'classes_active_has_responsible', true);

INSERT INTO teaching_assignments (class_id, lecturer_id, teaching_role, can_manage_roster, assigned_by) VALUES
    ('a5000000-0000-7000-8000-000000000001', 'a1000000-0000-7000-8000-000000000001', 'responsible', true,  'a1000000-0000-7000-8000-000000000000'),
    ('a5000000-0000-7000-8000-000000000001', 'a1000000-0000-7000-8000-000000000002', 'supporting',  false, 'a1000000-0000-7000-8000-000000000000'),
    ('a5000000-0000-7000-8000-000000000002', 'a1000000-0000-7000-8000-000000000002', 'responsible', false, 'a1000000-0000-7000-8000-000000000000'),
    ('a5000000-0000-7000-8000-000000000003', 'a1000000-0000-7000-8000-000000000003', 'responsible', false, 'a1000000-0000-7000-8000-000000000000');
UPDATE classes SET status = 'active';
SET CONSTRAINTS ALL IMMEDIATE;
SET CONSTRAINTS ALL DEFERRED;
CALL pg_temp.expect('SELECT true', 'kích hoạt lớp khi đã có GV phụ trách');

CALL pg_temp.expect_fail($$INSERT INTO teaching_assignments (class_id, lecturer_id, teaching_role, assigned_by) VALUES
    ('a5000000-0000-7000-8000-000000000001', 'a1000000-0000-7000-8000-000000000003', 'responsible', 'a1000000-0000-7000-8000-000000000000')$$,
    'tối đa 1 GV phụ trách đang hiệu lực', 'uq_teaching_assignments_responsible');
CALL pg_temp.expect_fail($$INSERT INTO teaching_assignments (class_id, lecturer_id, teaching_role, can_manage_roster, assigned_by) VALUES
    ('a5000000-0000-7000-8000-000000000001', 'a1000000-0000-7000-8000-000000000003', 'supporting', true, 'a1000000-0000-7000-8000-000000000000')$$,
    'chỉ GV phụ trách được ủy quyền danh sách lớp', 'ck_teaching_assignments_delegation');
CALL pg_temp.expect_fail($$UPDATE teaching_assignments SET valid_to = now(), end_reason = 'nghỉ'
    WHERE class_id = 'a5000000-0000-7000-8000-000000000002' AND teaching_role = 'responsible'$$,
    'lớp active không được mất GV phụ trách', 'classes_active_has_responsible', true);
CALL pg_temp.expect_fail($$UPDATE teaching_assignments SET valid_to = now() + interval '1 day'
    WHERE class_id = 'a5000000-0000-7000-8000-000000000003' AND valid_to IS NULL$$,
    'không đóng phân công ở thời điểm tương lai', 'teaching_assignments_period');
CALL pg_temp.expect_fail($$UPDATE teaching_assignments SET teaching_role = 'supporting'
    WHERE class_id = 'a5000000-0000-7000-8000-000000000003' AND valid_to IS NULL$$,
    'đổi vai trò phải đóng dòng cũ, mở dòng mới', 'teaching_assignments_immutable');
CALL pg_temp.expect_fail($$DELETE FROM teaching_assignments WHERE class_id = 'a5000000-0000-7000-8000-000000000003'$$,
    'không xóa lịch sử phân công', 'teaching_assignments_no_delete');

-- đổi người phụ trách trong cùng giao dịch: hợp lệ, dòng cũ được giữ làm lịch sử
UPDATE teaching_assignments SET valid_to = now(), end_reason = 'Đổi người phụ trách'
 WHERE class_id = 'a5000000-0000-7000-8000-000000000002' AND valid_to IS NULL;
INSERT INTO teaching_assignments (class_id, lecturer_id, teaching_role, assigned_by) VALUES
    ('a5000000-0000-7000-8000-000000000002', 'a1000000-0000-7000-8000-000000000001', 'responsible', 'a1000000-0000-7000-8000-000000000000');
SET CONSTRAINTS ALL IMMEDIATE;
SET CONSTRAINTS ALL DEFERRED;
CALL pg_temp.expect($q$SELECT count(*) = 2 FROM teaching_assignments WHERE class_id = 'a5000000-0000-7000-8000-000000000002'$q$,
    'đổi GV phụ trách trong 1 giao dịch, giữ lịch sử');

-- ---------------------------------------------------------------- 5. Ghi danh
INSERT INTO enrollments (id, class_id, student_id, approved_by) VALUES
    ('a6000000-0000-7000-8000-000000000011', 'a5000000-0000-7000-8000-000000000001', 'a1000000-0000-7000-8000-000000000011', 'a1000000-0000-7000-8000-000000000000'),
    ('a6000000-0000-7000-8000-000000000012', 'a5000000-0000-7000-8000-000000000001', 'a1000000-0000-7000-8000-000000000012', 'a1000000-0000-7000-8000-000000000000'),
    ('a6000000-0000-7000-8000-000000000013', 'a5000000-0000-7000-8000-000000000002', 'a1000000-0000-7000-8000-000000000013', 'a1000000-0000-7000-8000-000000000000'),
    ('a6000000-0000-7000-8000-000000000021', 'a5000000-0000-7000-8000-000000000003', 'a1000000-0000-7000-8000-000000000002', 'a1000000-0000-7000-8000-000000000000');
INSERT INTO enrollment_status_history (enrollment_id, status, changed_by, reason)
SELECT id, status, 'a1000000-0000-7000-8000-000000000000', 'Nhập danh sách lớp đã duyệt' FROM enrollments;

CALL pg_temp.expect_fail($$INSERT INTO enrollments (class_id, student_id, approved_by) VALUES
    ('a5000000-0000-7000-8000-000000000001', 'a1000000-0000-7000-8000-000000000011', 'a1000000-0000-7000-8000-000000000000')$$,
    'mỗi cặp SV–lớp chỉ một ghi danh', 'uq_enrollments_class_student');
CALL pg_temp.expect_fail($$INSERT INTO enrollments (class_id, student_id, approved_by) VALUES
    ('a5000000-0000-7000-8000-000000000001', 'a1000000-0000-7000-8000-000000000002', 'a1000000-0000-7000-8000-000000000000')$$,
    'GV đang dạy lớp không được ghi danh làm SV lớp đó', 'membership_exclusive');
CALL pg_temp.expect_fail($$INSERT INTO teaching_assignments (class_id, lecturer_id, teaching_role, assigned_by) VALUES
    ('a5000000-0000-7000-8000-000000000003', 'a1000000-0000-7000-8000-000000000002', 'supporting', 'a1000000-0000-7000-8000-000000000000')$$,
    'SV active của lớp không được phân công dạy lớp đó', 'membership_exclusive');
CALL pg_temp.expect_fail($$UPDATE enrollments SET status = 'withdrawn' WHERE id = 'a6000000-0000-7000-8000-000000000012'$$,
    'rút khỏi lớp phải ghi ngày kết thúc', 'ck_enrollments_ended');
CALL pg_temp.expect_fail($$UPDATE enrollments SET class_id = 'a5000000-0000-7000-8000-000000000002' WHERE id = 'a6000000-0000-7000-8000-000000000011'$$,
    'không chuyển ghi danh sang lớp khác', 'enrollments_immutable');
CALL pg_temp.expect_fail($$UPDATE enrollments SET status = 'suspended' WHERE id = 'a6000000-0000-7000-8000-000000000013'$$,
    'đổi trạng thái ghi danh phải ghi lịch sử', 'enrollments_history_in_sync', true);

-- ---------------------------------------------------------------- 6. Học liệu
INSERT INTO materials (id, course_id, title, category, created_by) VALUES
    ('a7000000-0000-7000-8000-000000000001', 'a4000000-0000-7000-8000-000000000001', 'Chương 1 — Mô hình ER', 'lecture', 'a1000000-0000-7000-8000-000000000001'),
    ('a7000000-0000-7000-8000-000000000002', 'a4000000-0000-7000-8000-000000000002', 'Giới thiệu CTDL',      'lecture', 'a1000000-0000-7000-8000-000000000003');
INSERT INTO material_versions (id, material_id, version_no, storage_key, file_name, mime_type, size_bytes, external_url, created_by) VALUES
    ('a7100000-0000-7000-8000-000000000011', 'a7000000-0000-7000-8000-000000000001', 1, 'materials/a7/1.pdf', 'chuong1.pdf',    'application/pdf', 102400, NULL, 'a1000000-0000-7000-8000-000000000001'),
    ('a7100000-0000-7000-8000-000000000012', 'a7000000-0000-7000-8000-000000000001', 2, 'materials/a7/2.pdf', 'chuong1-v2.pdf', 'application/pdf', 112640, NULL, 'a1000000-0000-7000-8000-000000000001'),
    ('a7100000-0000-7000-8000-000000000021', 'a7000000-0000-7000-8000-000000000002', 1, NULL, NULL, NULL, NULL, 'https://example.edu/ctdl', 'a1000000-0000-7000-8000-000000000003');
CALL pg_temp.expect_fail($$INSERT INTO material_versions (material_id, version_no, storage_key, file_name, mime_type, size_bytes, external_url, created_by) VALUES
    ('a7000000-0000-7000-8000-000000000001', 3, 'k3', 'a.pdf', 'application/pdf', 1, 'https://x.y', 'a1000000-0000-7000-8000-000000000001')$$,
    'phiên bản là file HOẶC liên kết', 'ck_material_versions_source');
CALL pg_temp.expect_fail($$UPDATE material_versions SET storage_key = 'materials/a7/khac.pdf' WHERE id = 'a7100000-0000-7000-8000-000000000011'$$,
    'phiên bản học liệu là bất biến', 'material_versions_immutable');

INSERT INTO material_publications (id, class_id, material_id, material_version_id, unit_type, unit_no, status, published_by, published_at) VALUES
    ('a7200000-0000-7000-8000-000000000001', 'a5000000-0000-7000-8000-000000000001', 'a7000000-0000-7000-8000-000000000001',
     'a7100000-0000-7000-8000-000000000011', 'chapter', 1, 'published', 'a1000000-0000-7000-8000-000000000001', now());
-- Mỗi lần gán/đổi phiên bản công bố phải ghi một dòng lịch sử trong cùng giao dịch (ER4)
INSERT INTO material_publication_versions (publication_id, material_version_id, changed_by, changed_at, note) VALUES
    ('a7200000-0000-7000-8000-000000000001', 'a7100000-0000-7000-8000-000000000011', 'a1000000-0000-7000-8000-000000000001',
     '2000-01-01', 'Công bố lần đầu');
UPDATE material_publications SET material_version_id = 'a7100000-0000-7000-8000-000000000012'
 WHERE id = 'a7200000-0000-7000-8000-000000000001';
INSERT INTO material_publication_versions (publication_id, material_version_id, changed_by, note) VALUES
    ('a7200000-0000-7000-8000-000000000001', 'a7100000-0000-7000-8000-000000000012', 'a1000000-0000-7000-8000-000000000001',
     'Cập nhật slide chương 1');
SET CONSTRAINTS ALL IMMEDIATE;
SET CONSTRAINTS ALL DEFERRED;
CALL pg_temp.expect($q$SELECT count(*) = 2 AND bool_and(changed_at > now()) FROM material_publication_versions
    WHERE publication_id = 'a7200000-0000-7000-8000-000000000001'$q$,
    'đổi phiên bản công bố giữ lịch sử; giờ đổi do server gán');
CALL pg_temp.expect_fail($$UPDATE material_publications SET material_version_id = 'a7100000-0000-7000-8000-000000000011'
    WHERE id = 'a7200000-0000-7000-8000-000000000001'$$,
    'đổi phiên bản công bố phải ghi lịch sử trong cùng giao dịch', 'material_publications_history_in_sync', true);
CALL pg_temp.expect_fail($$INSERT INTO material_publications (class_id, material_id, material_version_id, unit_type, unit_no) VALUES
    ('a5000000-0000-7000-8000-000000000002', 'a7000000-0000-7000-8000-000000000001', 'a7100000-0000-7000-8000-000000000011', 'week', 1)$$,
    'publication mới phải có dòng lịch sử phiên bản đầu tiên', 'material_publications_history_in_sync', true);
CALL pg_temp.expect_fail($$INSERT INTO material_publication_versions (publication_id, material_version_id, changed_by) VALUES
    ('a7200000-0000-7000-8000-000000000001', 'a7100000-0000-7000-8000-000000000011', 'a1000000-0000-7000-8000-000000000001')$$,
    'dòng lịch sử mới nhất phải khớp phiên bản đang công bố', 'material_publications_history_in_sync', true);
CALL pg_temp.expect_fail($$INSERT INTO material_publication_versions (publication_id, material_version_id, changed_by) VALUES
    ('a7200000-0000-7000-8000-000000000001', 'a7100000-0000-7000-8000-000000000021', 'a1000000-0000-7000-8000-000000000001')$$,
    'phiên bản trong lịch sử phải thuộc học liệu của publication', 'material_publication_versions_same_material');
CALL pg_temp.expect_fail($$UPDATE material_publication_versions SET note = 'sửa lén'$$,
    'lịch sử phiên bản công bố chỉ ghi thêm', 'material_publication_versions_append_only');
CALL pg_temp.expect_fail($$UPDATE material_publications SET material_version_id = 'a7100000-0000-7000-8000-000000000021'
    WHERE id = 'a7200000-0000-7000-8000-000000000001'$$,
    'phiên bản phải thuộc đúng học liệu đã công bố', 'fk_material_publications_version');
CALL pg_temp.expect_fail($$INSERT INTO material_publications (class_id, material_id, material_version_id, unit_type, unit_no) VALUES
    ('a5000000-0000-7000-8000-000000000001', 'a7000000-0000-7000-8000-000000000002', 'a7100000-0000-7000-8000-000000000021', 'week', 1)$$,
    'học liệu phải cùng học phần với lớp', 'material_publications_same_course');
CALL pg_temp.expect_fail($$INSERT INTO material_publications (class_id, material_id, material_version_id, unit_type, unit_no) VALUES
    ('a5000000-0000-7000-8000-000000000001', 'a7000000-0000-7000-8000-000000000001', 'a7100000-0000-7000-8000-000000000011', 'week', 2)$$,
    'mỗi học liệu một publication trong một lớp', 'uq_material_publications_class_material');
CALL pg_temp.expect_fail($$DELETE FROM material_publications WHERE id = 'a7200000-0000-7000-8000-000000000001'$$,
    'không xóa publication (muốn gỡ thì chuyển hidden)', 'material_publications_no_delete');

-- ---------------------------------------------------------------- 7. Ngân hàng câu hỏi
INSERT INTO question_banks (id, course_id, name, created_by) VALUES
    ('a8000000-0000-7000-8000-000000000001', 'a4000000-0000-7000-8000-000000000001', 'Ngân hàng CSDL', 'a1000000-0000-7000-8000-000000000001'),
    ('a8000000-0000-7000-8000-000000000002', 'a4000000-0000-7000-8000-000000000002', 'Ngân hàng CTDL', 'a1000000-0000-7000-8000-000000000003');
INSERT INTO question_bank_grants (bank_id, lecturer_id, permission, granted_by) VALUES
    ('a8000000-0000-7000-8000-000000000001', 'a1000000-0000-7000-8000-000000000001', 'manage', 'a1000000-0000-7000-8000-000000000000'),
    ('a8000000-0000-7000-8000-000000000001', 'a1000000-0000-7000-8000-000000000002', 'author', 'a1000000-0000-7000-8000-000000000000');
CALL pg_temp.expect_fail($$INSERT INTO question_bank_grants (bank_id, lecturer_id, permission, granted_by) VALUES
    ('a8000000-0000-7000-8000-000000000001', 'a1000000-0000-7000-8000-000000000002', 'use', 'a1000000-0000-7000-8000-000000000000')$$,
    'một quyền đang hiệu lực cho mỗi (ngân hàng, GV)', 'uq_question_bank_grants_active');
CALL pg_temp.expect_fail($$UPDATE question_bank_grants SET revoked_at = now(), revoked_by = 'a1000000-0000-7000-8000-000000000000'
        WHERE permission = 'author';
    UPDATE question_bank_grants SET revoked_at = NULL, revoked_by = NULL WHERE permission = 'author'$$,
    'quyền ngân hàng đã thu hồi không kích hoạt lại tại chỗ (phải cấp dòng mới)', 'question_bank_grants_revoked_once');

INSERT INTO questions (id, bank_id, topic, created_by) VALUES
    ('a8100000-0000-7000-8000-000000000001', 'a8000000-0000-7000-8000-000000000001', 'Khóa',  'a1000000-0000-7000-8000-000000000002'),
    ('a8100000-0000-7000-8000-000000000002', 'a8000000-0000-7000-8000-000000000001', 'SQL',   'a1000000-0000-7000-8000-000000000002'),
    ('a8100000-0000-7000-8000-000000000003', 'a8000000-0000-7000-8000-000000000002', 'Cây',   'a1000000-0000-7000-8000-000000000003'),
    ('a8100000-0000-7000-8000-000000000004', 'a8000000-0000-7000-8000-000000000001', 'ER',    'a1000000-0000-7000-8000-000000000002'),
    ('a8100000-0000-7000-8000-000000000005', 'a8000000-0000-7000-8000-000000000001', 'Nháp',  'a1000000-0000-7000-8000-000000000002');
CALL pg_temp.expect_fail($$INSERT INTO question_versions (question_id, version_no, question_type, prompt, status, created_by, reviewed_by, reviewed_at) VALUES
    ('a8100000-0000-7000-8000-000000000005', 9, 'true_false', 'Sinh ra đã duyệt?', 'approved',
     'a1000000-0000-7000-8000-000000000002', 'a1000000-0000-7000-8000-000000000001', now())$$,
    'phiên bản câu hỏi mới phải là draft', 'question_versions_initial_status');
INSERT INTO question_versions (id, question_id, version_no, question_type, prompt, created_by) VALUES
    ('a8200000-0000-7000-8000-000000000011', 'a8100000-0000-7000-8000-000000000001', 1, 'single_choice', 'Phát biểu nào đúng về khóa chính?', 'a1000000-0000-7000-8000-000000000002'),
    ('a8200000-0000-7000-8000-000000000021', 'a8100000-0000-7000-8000-000000000002', 1, 'fill_blank',    'Lệnh SQL dùng để truy vấn dữ liệu là ___', 'a1000000-0000-7000-8000-000000000002'),
    ('a8200000-0000-7000-8000-000000000031', 'a8100000-0000-7000-8000-000000000003', 1, 'true_false',    'Cây AVL luôn cân bằng theo chiều cao?', 'a1000000-0000-7000-8000-000000000003'),
    ('a8200000-0000-7000-8000-000000000041', 'a8100000-0000-7000-8000-000000000004', 1, 'true_false',    'Thực thể yếu có khóa của riêng nó?', 'a1000000-0000-7000-8000-000000000002'),
    ('a8200000-0000-7000-8000-000000000051', 'a8100000-0000-7000-8000-000000000005', 1, 'true_false',    'Câu nháp', 'a1000000-0000-7000-8000-000000000002');
-- Phiên bản 1 của câu 1 đánh dấu nhầm đáp án (dùng cho ca chấm lại ở mục 12)
INSERT INTO question_options (id, question_version_id, position, content, is_correct) VALUES
    ('a8300000-0000-7000-8000-000000000111', 'a8200000-0000-7000-8000-000000000011', 1, 'Được phép NULL',                 true),
    ('a8300000-0000-7000-8000-000000000112', 'a8200000-0000-7000-8000-000000000011', 2, 'Định danh duy nhất mỗi bộ',       false),
    ('a8300000-0000-7000-8000-000000000311', 'a8200000-0000-7000-8000-000000000031', 1, 'Đúng', true),
    ('a8300000-0000-7000-8000-000000000312', 'a8200000-0000-7000-8000-000000000031', 2, 'Sai',  false),
    ('a8300000-0000-7000-8000-000000000411', 'a8200000-0000-7000-8000-000000000041', 1, 'Đúng', false),
    ('a8300000-0000-7000-8000-000000000412', 'a8200000-0000-7000-8000-000000000041', 2, 'Sai',  true),
    ('a8300000-0000-7000-8000-000000000511', 'a8200000-0000-7000-8000-000000000051', 1, 'Đúng', true),
    ('a8300000-0000-7000-8000-000000000512', 'a8200000-0000-7000-8000-000000000051', 2, 'Sai',  false);
INSERT INTO question_accepted_answers (question_version_id, answer_text) VALUES
    ('a8200000-0000-7000-8000-000000000021', 'SELECT');

-- SCR-1: bản nháp được có hai phương án đúng (dạng nhiều đáp án cần vậy); câu một đáp án bị chặn ở bước duyệt
INSERT INTO question_options (id, question_version_id, position, content, is_correct) VALUES
    ('a8300000-0000-7000-8000-000000000113', 'a8200000-0000-7000-8000-000000000011', 3, 'Cả hai', true);
CALL pg_temp.expect_fail($$UPDATE question_versions SET status = 'approved', reviewed_by = 'a1000000-0000-7000-8000-000000000001', reviewed_at = now()
    WHERE id = 'a8200000-0000-7000-8000-000000000011'$$,
    'câu một đáp án có hai phương án đúng thì không duyệt được', 'question_versions_answer_key');
DELETE FROM question_options WHERE id = 'a8300000-0000-7000-8000-000000000113';

-- BR17: người duyệt phải là giảng viên khác người soạn
CALL pg_temp.expect_fail($$UPDATE question_versions SET status = 'approved', reviewed_by = created_by, reviewed_at = now()
    WHERE id = 'a8200000-0000-7000-8000-000000000021'$$,
    'người soạn không tự duyệt phiên bản câu hỏi của mình', 'ck_question_versions_reviewer_not_author');
CALL pg_temp.expect_fail($$UPDATE question_versions SET created_by = 'a1000000-0000-7000-8000-000000000001'
    WHERE id = 'a8200000-0000-7000-8000-000000000021'$$,
    'không đổi được người soạn của phiên bản câu hỏi đang draft', 'question_versions_author_immutable');
UPDATE question_versions SET status = 'approved', reviewed_by = 'a1000000-0000-7000-8000-000000000001', reviewed_at = now()
 WHERE id IN ('a8200000-0000-7000-8000-000000000011', 'a8200000-0000-7000-8000-000000000021', 'a8200000-0000-7000-8000-000000000041');
-- Câu của GV Ba (ngân hàng CTDL) do một giảng viên khác duyệt
UPDATE question_versions SET status = 'approved', reviewed_by = 'a1000000-0000-7000-8000-000000000001', reviewed_at = now()
 WHERE id = 'a8200000-0000-7000-8000-000000000031';
CALL pg_temp.expect($q$SELECT count(*) = 4 AND bool_and(reviewed_by <> created_by) FROM question_versions WHERE status = 'approved'$q$,
    'phiên bản câu hỏi được duyệt bởi giảng viên khác người soạn');

CALL pg_temp.expect_fail($$UPDATE question_options SET is_correct = NOT is_correct
    WHERE question_version_id = 'a8200000-0000-7000-8000-000000000011'$$,
    'đáp án của phiên bản đã duyệt là bất biến', 'question_versions_immutable');
CALL pg_temp.expect_fail($$UPDATE question_versions SET prompt = 'sửa lén' WHERE id = 'a8200000-0000-7000-8000-000000000011'$$,
    'nội dung phiên bản đã duyệt là bất biến', 'question_versions_immutable');
CALL pg_temp.expect_fail($$DELETE FROM question_versions WHERE id = 'a8200000-0000-7000-8000-000000000011'$$,
    'không xóa phiên bản đã duyệt', 'question_versions_immutable');

-- Phiên bản 2 sửa đáp án câu 1; duyệt khi thiếu phương án → bị chặn
INSERT INTO question_versions (id, question_id, version_no, question_type, prompt, created_by) VALUES
    ('a8200000-0000-7000-8000-000000000012', 'a8100000-0000-7000-8000-000000000001', 2, 'single_choice', 'Phát biểu nào đúng về khóa chính?', 'a1000000-0000-7000-8000-000000000002');
INSERT INTO question_options (id, question_version_id, position, content, is_correct) VALUES
    ('a8300000-0000-7000-8000-000000000121', 'a8200000-0000-7000-8000-000000000012', 1, 'Được phép NULL', false);
CALL pg_temp.expect_fail($$UPDATE question_versions SET status = 'approved', reviewed_by = 'a1000000-0000-7000-8000-000000000001', reviewed_at = now()
    WHERE id = 'a8200000-0000-7000-8000-000000000012'$$,
    'không duyệt phiên bản thiếu đáp án đúng', 'question_versions_answer_key');
INSERT INTO question_options (id, question_version_id, position, content, is_correct) VALUES
    ('a8300000-0000-7000-8000-000000000122', 'a8200000-0000-7000-8000-000000000012', 2, 'Định danh duy nhất mỗi bộ', true);
UPDATE question_versions SET status = 'approved', reviewed_by = 'a1000000-0000-7000-8000-000000000001', reviewed_at = now()
 WHERE id = 'a8200000-0000-7000-8000-000000000012';

DELETE FROM question_versions WHERE id = 'a8200000-0000-7000-8000-000000000051';
CALL pg_temp.expect($q$SELECT count(*) = 0 FROM question_options WHERE question_version_id = 'a8200000-0000-7000-8000-000000000051'$q$,
    'xóa phiên bản nháp thì phương án bị xóa dây chuyền');

-- SCR-1: dạng nhiều đáp án (multiple_choice): ít nhất 2 phương án, ít nhất 1 phương án đúng, không có đáp án dạng chữ
INSERT INTO questions (id, bank_id, topic, created_by) VALUES
    ('a8100000-0000-7000-8000-000000000006', 'a8000000-0000-7000-8000-000000000001', 'Chuẩn hóa', 'a1000000-0000-7000-8000-000000000002');
INSERT INTO question_versions (id, question_id, version_no, question_type, prompt, created_by) VALUES
    ('a8200000-0000-7000-8000-000000000061', 'a8100000-0000-7000-8000-000000000006', 1, 'multiple_choice',
     'Những phát biểu nào đúng về dạng chuẩn 3NF?', 'a1000000-0000-7000-8000-000000000002');
INSERT INTO question_options (id, question_version_id, position, content, is_correct) VALUES
    ('a8300000-0000-7000-8000-000000000611', 'a8200000-0000-7000-8000-000000000061', 1, 'Đã ở dạng chuẩn 2NF', true);
CALL pg_temp.expect_fail($$UPDATE question_versions SET status = 'approved', reviewed_by = 'a1000000-0000-7000-8000-000000000001', reviewed_at = now()
    WHERE id = 'a8200000-0000-7000-8000-000000000061'$$,
    'câu nhiều đáp án cần ít nhất 2 phương án', 'question_versions_answer_key');
INSERT INTO question_options (id, question_version_id, position, content, is_correct) VALUES
    ('a8300000-0000-7000-8000-000000000612', 'a8200000-0000-7000-8000-000000000061', 2, 'Cho phép phụ thuộc bắc cầu', false),
    ('a8300000-0000-7000-8000-000000000613', 'a8200000-0000-7000-8000-000000000061', 3, 'Không có phụ thuộc bắc cầu vào khóa', true),
    ('a8300000-0000-7000-8000-000000000614', 'a8200000-0000-7000-8000-000000000061', 4, 'Mọi bảng chỉ có một cột', false);
UPDATE question_options SET is_correct = false WHERE question_version_id = 'a8200000-0000-7000-8000-000000000061';
CALL pg_temp.expect_fail($$UPDATE question_versions SET status = 'approved', reviewed_by = 'a1000000-0000-7000-8000-000000000001', reviewed_at = now()
    WHERE id = 'a8200000-0000-7000-8000-000000000061'$$,
    'câu nhiều đáp án cần ít nhất 1 phương án đúng', 'question_versions_answer_key');
UPDATE question_options SET is_correct = true
 WHERE id IN ('a8300000-0000-7000-8000-000000000611', 'a8300000-0000-7000-8000-000000000613');
INSERT INTO question_accepted_answers (question_version_id, answer_text) VALUES
    ('a8200000-0000-7000-8000-000000000061', '3NF');
CALL pg_temp.expect_fail($$UPDATE question_versions SET status = 'approved', reviewed_by = 'a1000000-0000-7000-8000-000000000001', reviewed_at = now()
    WHERE id = 'a8200000-0000-7000-8000-000000000061'$$,
    'câu nhiều đáp án không có đáp án dạng chữ', 'question_versions_answer_key');
DELETE FROM question_accepted_answers WHERE question_version_id = 'a8200000-0000-7000-8000-000000000061';
UPDATE question_versions SET status = 'approved', reviewed_by = 'a1000000-0000-7000-8000-000000000001', reviewed_at = now()
 WHERE id = 'a8200000-0000-7000-8000-000000000061';
CALL pg_temp.expect($q$SELECT qv.status = 'approved' AND count(*) FILTER (WHERE o.is_correct) = 2
    FROM question_versions qv JOIN question_options o ON o.question_version_id = qv.id
    WHERE qv.id = 'a8200000-0000-7000-8000-000000000061' GROUP BY qv.status$q$,
    'câu nhiều đáp án có hai phương án đúng được duyệt');
-- Được phép mọi phương án đều đúng (quyết định F4, 22/11/2026)
INSERT INTO question_versions (id, question_id, version_no, question_type, prompt, created_by) VALUES
    ('a8200000-0000-7000-8000-000000000062', 'a8100000-0000-7000-8000-000000000006', 2, 'multiple_choice',
     'Những phát biểu nào đúng về khóa chính?', 'a1000000-0000-7000-8000-000000000002');
INSERT INTO question_options (question_version_id, position, content, is_correct) VALUES
    ('a8200000-0000-7000-8000-000000000062', 1, 'Duy nhất', true),
    ('a8200000-0000-7000-8000-000000000062', 2, 'Không NULL', true);
UPDATE question_versions SET status = 'approved', reviewed_by = 'a1000000-0000-7000-8000-000000000001', reviewed_at = now()
 WHERE id = 'a8200000-0000-7000-8000-000000000062';
CALL pg_temp.expect($q$SELECT status = 'approved' FROM question_versions WHERE id = 'a8200000-0000-7000-8000-000000000062'$q$,
    'câu nhiều đáp án có mọi phương án đều đúng được duyệt');

-- ---------------------------------------------------------------- 8. Đề kiểm tra, duyệt đề
INSERT INTO assessments (id, class_id, title, kind, purpose, open_at, close_at, duration_minutes, max_attempts, created_by) VALUES
    ('a9000000-0000-7000-8000-000000000001', 'a5000000-0000-7000-8000-000000000001', 'Kiểm tra giữa kỳ', 'assessed', 'midterm',
     now() - interval '1 hour', now() + interval '2 hours', 60, 1, 'a1000000-0000-7000-8000-000000000002'),
    ('a9000000-0000-7000-8000-000000000002', 'a5000000-0000-7000-8000-000000000001', 'Quiz tuần 1', 'practice', 'weekly_quiz',
     now() - interval '1 day', now() + interval '1 day', 15, 3, 'a1000000-0000-7000-8000-000000000002');
CALL pg_temp.expect_fail($$INSERT INTO assessments (class_id, title, kind, purpose, created_by) VALUES
    ('a5000000-0000-7000-8000-000000000001', 'x', 'practice', 'final', 'a1000000-0000-7000-8000-000000000001')$$,
    'thi cuối kỳ phải là đề tính điểm', 'ck_assessments_exam_is_assessed');
CALL pg_temp.expect_fail($$INSERT INTO assessments (class_id, title, kind, purpose, status, created_by) VALUES
    ('a5000000-0000-7000-8000-000000000001', 'x', 'practice', 'other', 'published', 'a1000000-0000-7000-8000-000000000001')$$,
    'đề mới tạo phải là draft', 'assessments_initial_status');

INSERT INTO assessment_items (id, assessment_id, question_id, question_version_id, position, max_mark) VALUES
    ('a9200000-0000-7000-8000-000000000011', 'a9000000-0000-7000-8000-000000000001', 'a8100000-0000-7000-8000-000000000001', 'a8200000-0000-7000-8000-000000000011', 1, 5.00),
    ('a9200000-0000-7000-8000-000000000012', 'a9000000-0000-7000-8000-000000000001', 'a8100000-0000-7000-8000-000000000002', 'a8200000-0000-7000-8000-000000000021', 2, 5.00),
    ('a9200000-0000-7000-8000-000000000021', 'a9000000-0000-7000-8000-000000000002', 'a8100000-0000-7000-8000-000000000004', 'a8200000-0000-7000-8000-000000000041', 1, 10.00);
CALL pg_temp.expect_fail($$INSERT INTO assessment_items (assessment_id, question_id, question_version_id, position, max_mark) VALUES
    ('a9000000-0000-7000-8000-000000000001', 'a8100000-0000-7000-8000-000000000001', 'a8200000-0000-7000-8000-000000000012', 3, 1)$$,
    'một câu hỏi không lặp trong đề (kể cả khác phiên bản)', 'uq_assessment_items_question');
CALL pg_temp.expect_fail($$INSERT INTO assessment_items (assessment_id, question_id, question_version_id, position, max_mark) VALUES
    ('a9000000-0000-7000-8000-000000000001', 'a8100000-0000-7000-8000-000000000004', 'a8200000-0000-7000-8000-000000000011', 3, 1)$$,
    'question_id phải khớp phiên bản được chọn', 'fk_assessment_items_version');
CALL pg_temp.expect_fail($$INSERT INTO assessment_items (assessment_id, question_id, question_version_id, position, max_mark) VALUES
    ('a9000000-0000-7000-8000-000000000001', 'a8100000-0000-7000-8000-000000000003', 'a8200000-0000-7000-8000-000000000031', 3, 1)$$,
    'câu hỏi phải cùng học phần với lớp', 'assessment_items_version');

CALL pg_temp.expect_fail($$UPDATE assessments SET status = 'published', published_by = 'a1000000-0000-7000-8000-000000000001', published_at = now()
    WHERE id = 'a9000000-0000-7000-8000-000000000001'$$,
    'đề giữa kỳ phải được trưởng bộ môn duyệt trước khi công bố', 'assessments_need_approval');
CALL pg_temp.expect_fail($$UPDATE assessments SET status = 'pending_approval' WHERE id = 'a9000000-0000-7000-8000-000000000001'$$,
    'chuyển sang chờ duyệt phải có yêu cầu duyệt', 'assessments_need_request');
CALL pg_temp.expect_fail($$INSERT INTO assessment_approvals (assessment_id, requested_by, status, decided_by, decided_at) VALUES
    ('a9000000-0000-7000-8000-000000000001', 'a1000000-0000-7000-8000-000000000002', 'approved',
     'a1000000-0000-7000-8000-000000000001', now())$$,
    'yêu cầu duyệt không được sinh ra ở trạng thái đã duyệt', 'assessment_approvals_initial_status');

INSERT INTO assessment_approvals (id, assessment_id, requested_by) VALUES
    ('a9100000-0000-7000-8000-000000000001', 'a9000000-0000-7000-8000-000000000001', 'a1000000-0000-7000-8000-000000000002');
CALL pg_temp.expect_fail($$UPDATE assessment_approvals SET status = 'approved', decided_by = 'a1000000-0000-7000-8000-000000000001', decided_at = now()
    WHERE id = 'a9100000-0000-7000-8000-000000000001'$$,
    'không quyết định khi đề còn draft', 'assessment_approvals_state');
UPDATE assessments SET status = 'pending_approval' WHERE id = 'a9000000-0000-7000-8000-000000000001';
CALL pg_temp.expect_fail($$UPDATE assessment_items SET max_mark = 4 WHERE id = 'a9200000-0000-7000-8000-000000000011'$$,
    'trình duyệt rồi thì khóa bộ câu hỏi', 'assessment_items_locked');
CALL pg_temp.expect_fail($$UPDATE assessments SET duration_minutes = 90 WHERE id = 'a9000000-0000-7000-8000-000000000001'$$,
    'đang chờ duyệt thì khóa thời lượng, giờ mở/đóng, tiêu đề, hướng dẫn', 'assessments_under_approval_locked');
CALL pg_temp.expect_fail($$UPDATE assessment_approvals SET status = 'approved', decided_by = 'a1000000-0000-7000-8000-000000000002', decided_at = now()
    WHERE id = 'a9100000-0000-7000-8000-000000000001'$$,
    'chỉ trưởng bộ môn được duyệt đề', 'assessment_approvals_leader');

-- Trưởng bộ môn từ chối → về draft, chỉnh, trình lại, duyệt
UPDATE assessment_approvals SET status = 'rejected', decided_by = 'a1000000-0000-7000-8000-000000000001', decided_at = now(),
       decision_note = 'Cân lại thang điểm: câu SQL nặng hơn'
 WHERE id = 'a9100000-0000-7000-8000-000000000001';
CALL pg_temp.expect_fail($$DELETE FROM assessment_approvals WHERE id = 'a9100000-0000-7000-8000-000000000001'$$,
    'không xóa lịch sử trình duyệt đề', 'assessment_approvals_no_delete');
UPDATE assessments SET status = 'draft' WHERE id = 'a9000000-0000-7000-8000-000000000001';
UPDATE assessment_items SET max_mark = 4.00 WHERE id = 'a9200000-0000-7000-8000-000000000011';
UPDATE assessment_items SET max_mark = 6.00 WHERE id = 'a9200000-0000-7000-8000-000000000012';
INSERT INTO assessment_approvals (id, assessment_id, requested_by) VALUES
    ('a9100000-0000-7000-8000-000000000002', 'a9000000-0000-7000-8000-000000000001', 'a1000000-0000-7000-8000-000000000002');
UPDATE assessments SET status = 'pending_approval' WHERE id = 'a9000000-0000-7000-8000-000000000001';
CALL pg_temp.expect_fail($$INSERT INTO assessment_approvals (assessment_id, requested_by) VALUES
    ('a9000000-0000-7000-8000-000000000001', 'a1000000-0000-7000-8000-000000000002')$$,
    'tối đa một lần trình duyệt đang chờ', 'uq_assessment_approvals_pending');
UPDATE assessment_approvals SET status = 'approved', decided_by = 'a1000000-0000-7000-8000-000000000001', decided_at = now()
 WHERE id = 'a9100000-0000-7000-8000-000000000002';
CALL pg_temp.expect_fail($$UPDATE assessment_approvals SET decision_note = 'sửa sau' WHERE id = 'a9100000-0000-7000-8000-000000000002'$$,
    'quyết định duyệt là bất biến', 'assessment_approvals_final');
UPDATE assessments SET status = 'approved' WHERE id = 'a9000000-0000-7000-8000-000000000001';

-- Thử lách duyệt: đã duyệt → về draft → sửa câu → trình lại mà không có yêu cầu mới
UPDATE assessments SET status = 'draft' WHERE id = 'a9000000-0000-7000-8000-000000000001';
UPDATE assessment_items SET max_mark = 4.00 WHERE id = 'a9200000-0000-7000-8000-000000000011';
CALL pg_temp.expect_fail($$UPDATE assessments SET status = 'pending_approval' WHERE id = 'a9000000-0000-7000-8000-000000000001'$$,
    'không dùng lại lần duyệt cũ sau khi sửa đề', 'assessments_need_request');
-- Thử lách duyệt: ghi lùi requested_at để lần duyệt cũ vẫn là "lần gần nhất"
INSERT INTO assessment_approvals (id, assessment_id, requested_by, requested_at) VALUES
    ('a9100000-0000-7000-8000-000000000003', 'a9000000-0000-7000-8000-000000000001', 'a1000000-0000-7000-8000-000000000002',
     '2000-01-01');
CALL pg_temp.expect($q$SELECT requested_at > now() FROM assessment_approvals WHERE id = 'a9100000-0000-7000-8000-000000000003'$q$,
    'giờ trình duyệt do server gán (bỏ qua giá trị client gửi)');
UPDATE assessments SET status = 'pending_approval' WHERE id = 'a9000000-0000-7000-8000-000000000001';
CALL pg_temp.expect_fail($$UPDATE assessments SET status = 'approved' WHERE id = 'a9000000-0000-7000-8000-000000000001'$$,
    'yêu cầu ghi lùi ngày không làm sống lại lần duyệt cũ', 'assessments_need_approval');
-- Hai yêu cầu của cùng một đề trong một câu lệnh sẽ trùng giờ server → không xác định được lần gần nhất
CALL pg_temp.expect_fail($$UPDATE assessment_approvals SET status = 'rejected', decided_by = 'a1000000-0000-7000-8000-000000000001',
               decided_at = now(), decision_note = 'x'
         WHERE id = 'a9100000-0000-7000-8000-000000000003';
    INSERT INTO assessment_approvals (id, assessment_id, requested_by) VALUES
        ('a9100000-0000-7000-8000-0000000000a1', 'a9000000-0000-7000-8000-000000000001', 'a1000000-0000-7000-8000-000000000002');
    UPDATE assessment_approvals SET status = 'rejected', decided_by = 'a1000000-0000-7000-8000-000000000001',
               decided_at = now(), decision_note = 'x'
         WHERE id = 'a9100000-0000-7000-8000-0000000000a1';
    INSERT INTO assessment_approvals (id, assessment_id, requested_by) VALUES
        ('a9100000-0000-7000-8000-0000000000a0', 'a9000000-0000-7000-8000-000000000001', 'a1000000-0000-7000-8000-000000000002')$$,
    'mỗi yêu cầu duyệt phải có giờ trình sau mọi yêu cầu trước của đề', 'assessment_approvals_order');
UPDATE assessment_approvals SET status = 'approved', decided_by = 'a1000000-0000-7000-8000-000000000001', decided_at = now()
 WHERE id = 'a9100000-0000-7000-8000-000000000003';
UPDATE assessments SET status = 'approved' WHERE id = 'a9000000-0000-7000-8000-000000000001';
CALL pg_temp.expect_fail($$UPDATE assessments SET title = 'Đề khác', instructions = 'Được mở tài liệu'
    WHERE id = 'a9000000-0000-7000-8000-000000000001'$$,
    'đề đã duyệt: không sửa tiêu đề, hướng dẫn, giờ mở/đóng, thời lượng', 'assessments_under_approval_locked');
CALL pg_temp.expect_fail($$UPDATE assessments SET status = 'published', published_by = 'a1000000-0000-7000-8000-000000000001',
           duration_minutes = 600
    WHERE id = 'a9000000-0000-7000-8000-000000000001'$$,
    'không đổi thời lượng ngay trong câu lệnh công bố đề đã duyệt', 'assessments_under_approval_locked');

CALL pg_temp.expect_fail($$UPDATE assessments SET status = 'published', published_by = 'a1000000-0000-7000-8000-000000000001', published_at = now()
    WHERE id = 'a9000000-0000-7000-8000-000000000001'$$,
    'đề giữa kỳ cần khung thi do Admin ghi nhận', 'ck_assessments_exam_window');
CALL pg_temp.expect_fail($$UPDATE assessments SET window_starts_at = now(), window_ends_at = now() + interval '1 hour',
    window_recorded_by = 'a1000000-0000-7000-8000-000000000000' WHERE id = 'a9000000-0000-7000-8000-000000000001'$$,
    'giờ mở/đóng đề phải nằm trong khung thi', 'ck_assessments_in_window');
UPDATE assessments SET window_starts_at = now() - interval '1 day', window_ends_at = now() + interval '1 day',
       window_recorded_by = 'a1000000-0000-7000-8000-000000000000'
 WHERE id = 'a9000000-0000-7000-8000-000000000001';
UPDATE assessments SET status = 'published', published_by = 'a1000000-0000-7000-8000-000000000001', published_at = now()
 WHERE id = 'a9000000-0000-7000-8000-000000000001';
UPDATE assessments SET status = 'published', published_by = 'a1000000-0000-7000-8000-000000000002', published_at = now()
 WHERE id = 'a9000000-0000-7000-8000-000000000002';
CALL pg_temp.expect('SELECT true', 'quiz luyện tập công bố thẳng; đề giữa kỳ công bố sau khi duyệt');

-- BR21: chỉ đề giữa kỳ/cuối kỳ qua bước duyệt. Quiz tuần tính điểm (assessed) cũng công bố thẳng,
-- không tạo được yêu cầu duyệt và không vào pending_approval/approved.
INSERT INTO assessments (id, class_id, title, kind, purpose, open_at, close_at, duration_minutes, max_attempts, created_by) VALUES
    ('a9000000-0000-7000-8000-000000000005', 'a5000000-0000-7000-8000-000000000002', 'Quiz tuần 2 (tính điểm)', 'assessed', 'weekly_quiz',
     now() - interval '1 hour', now() + interval '1 day', 15, 1, 'a1000000-0000-7000-8000-000000000001');
INSERT INTO assessment_items (id, assessment_id, question_id, question_version_id, position, max_mark) VALUES
    ('a9200000-0000-7000-8000-000000000051', 'a9000000-0000-7000-8000-000000000005', 'a8100000-0000-7000-8000-000000000004',
     'a8200000-0000-7000-8000-000000000041', 1, 10.00);
CALL pg_temp.expect_fail($$INSERT INTO assessment_approvals (assessment_id, requested_by) VALUES
    ('a9000000-0000-7000-8000-000000000005', 'a1000000-0000-7000-8000-000000000001')$$,
    'không tạo yêu cầu duyệt cho đề không phải giữa kỳ/cuối kỳ', 'assessment_approvals_exam_only');
CALL pg_temp.expect_fail($$UPDATE assessments SET status = 'pending_approval' WHERE id = 'a9000000-0000-7000-8000-000000000005'$$,
    'quiz tuần không vào chờ duyệt (không có yêu cầu duyệt nào để dùng)', 'assessments_need_request');
-- Thử lách: trình duyệt khi còn là đề giữa kỳ, đổi mục đích sang "other" lúc còn draft, rồi chuyển chờ duyệt
CALL pg_temp.expect_fail($$INSERT INTO assessments (id, class_id, title, kind, purpose, created_by) VALUES
        ('a9000000-0000-7000-8000-0000000000b1', 'a5000000-0000-7000-8000-000000000002', 'Đề đổi mục đích', 'assessed', 'midterm',
         'a1000000-0000-7000-8000-000000000001');
    INSERT INTO assessment_items (assessment_id, question_id, question_version_id, position, max_mark) VALUES
        ('a9000000-0000-7000-8000-0000000000b1', 'a8100000-0000-7000-8000-000000000004', 'a8200000-0000-7000-8000-000000000041', 1, 10);
    INSERT INTO assessment_approvals (assessment_id, requested_by) VALUES
        ('a9000000-0000-7000-8000-0000000000b1', 'a1000000-0000-7000-8000-000000000001');
    UPDATE assessments SET purpose = 'other' WHERE id = 'a9000000-0000-7000-8000-0000000000b1';
    UPDATE assessments SET status = 'pending_approval' WHERE id = 'a9000000-0000-7000-8000-0000000000b1'$$,
    'đề không phải giữa kỳ/cuối kỳ không ở trạng thái chờ duyệt/đã duyệt', 'ck_assessments_approval_scope');
UPDATE assessments SET status = 'published', published_by = 'a1000000-0000-7000-8000-000000000001'
 WHERE id = 'a9000000-0000-7000-8000-000000000005';
CALL pg_temp.expect($q$SELECT status = 'published' AND published_at IS NOT NULL
    AND NOT EXISTS (SELECT 1 FROM assessment_approvals p WHERE p.assessment_id = a.id)
    FROM assessments a WHERE id = 'a9000000-0000-7000-8000-000000000005'$q$,
    'quiz tuần tính điểm công bố thẳng draft → published, không cần duyệt');

CALL pg_temp.expect_fail($$UPDATE assessments SET status = 'draft' WHERE id = 'a9000000-0000-7000-8000-000000000001'$$,
    'không quay về draft sau khi công bố', 'assessments_status_transition');
CALL pg_temp.expect_fail($$UPDATE assessments SET max_attempts = 2 WHERE id = 'a9000000-0000-7000-8000-000000000001'$$,
    'khóa cấu hình sau khi công bố', 'assessments_config_locked');
CALL pg_temp.expect_fail($$UPDATE assessments SET answers_released_by = 'a1000000-0000-7000-8000-000000000001', answers_released_at = now()
    WHERE id = 'a9000000-0000-7000-8000-000000000001'$$,
    'đề tính điểm chỉ mở đáp án sau giờ đóng', 'ck_assessments_answers_after_close');
CALL pg_temp.expect_fail($$INSERT INTO assessments (id, class_id, title, kind, purpose, created_by) VALUES
        ('a9000000-0000-7000-8000-0000000000dd', 'a5000000-0000-7000-8000-000000000001', 'Đề nháp bỏ đi', 'practice', 'other',
         'a1000000-0000-7000-8000-000000000002');
    DELETE FROM assessments WHERE id = 'a9000000-0000-7000-8000-0000000000dd'$$,
    'không xóa đề, kể cả đề nháp chưa có câu (muốn bỏ thì chuyển cancelled)', 'assessments_no_delete');
CALL pg_temp.expect($q$SELECT published_at > now() FROM assessments WHERE id = 'a9000000-0000-7000-8000-000000000001'$q$,
    'giờ công bố đề do server gán (bỏ qua giá trị client gửi)');
CALL pg_temp.expect_fail($$UPDATE assessments SET published_at = '2000-01-01', published_by = 'a1000000-0000-7000-8000-000000000002'
    WHERE id = 'a9000000-0000-7000-8000-000000000001'$$,
    'không ghi lại người/giờ công bố đề', 'assessments_published_once');
CALL pg_temp.expect_fail($$INSERT INTO assessments (class_id, title, kind, purpose, created_by, published_by, published_at) VALUES
    ('a5000000-0000-7000-8000-000000000001', 'x', 'practice', 'other', 'a1000000-0000-7000-8000-000000000002',
     'a1000000-0000-7000-8000-000000000002', now())$$,
    'published_by/published_at chỉ gán đúng lúc công bố', 'assessments_published_once');

-- Đề thay thế (ER7): cùng lớp với đề gốc, không tạo vòng
CALL pg_temp.expect_fail($$INSERT INTO assessments (class_id, title, kind, purpose, replaces_assessment_id, created_by) VALUES
    ('a5000000-0000-7000-8000-000000000003', 'Thay thế sai lớp', 'assessed', 'midterm',
     'a9000000-0000-7000-8000-000000000001', 'a1000000-0000-7000-8000-000000000003')$$,
    'đề thay thế phải cùng lớp với đề gốc', 'assessments_replaces_same_class');
INSERT INTO assessments (id, class_id, title, kind, purpose, replaces_assessment_id, created_by) VALUES
    ('a9000000-0000-7000-8000-000000000009', 'a5000000-0000-7000-8000-000000000001', 'Kiểm tra giữa kỳ (đề thay thế)', 'assessed', 'midterm',
     'a9000000-0000-7000-8000-000000000001', 'a1000000-0000-7000-8000-000000000002');
CALL pg_temp.expect_fail($$UPDATE assessments SET replaces_assessment_id = 'a9000000-0000-7000-8000-000000000009'
    WHERE id = 'a9000000-0000-7000-8000-000000000001'$$,
    'quan hệ thay thế không được tạo vòng', 'assessments_replaces_cycle');

-- ---------------------------------------------------------------- 9. Lượt làm bài (server giữ đồng hồ)
INSERT INTO attempts (id, enrollment_id, assessment_id, attempt_no, started_at, deadline_at) VALUES
    ('b1000000-0000-7000-8000-000000000001', 'a6000000-0000-7000-8000-000000000011', 'a9000000-0000-7000-8000-000000000001', 1,
     now() - interval '1 day', now() + interval '10 years'),
    ('b1000000-0000-7000-8000-000000000002', 'a6000000-0000-7000-8000-000000000011', 'a9000000-0000-7000-8000-000000000002', 1,
     DEFAULT, DEFAULT);
CALL pg_temp.expect($q$SELECT started_at >= now() AND deadline_at = started_at + interval '60 minutes'
    FROM attempts WHERE id = 'b1000000-0000-7000-8000-000000000001'$q$,
    'bỏ qua giờ client gửi: started_at = giờ server, deadline = min(bắt đầu + 60 phút, giờ đóng)');
CALL pg_temp.expect_fail($$UPDATE attempts SET deadline_at = deadline_at + interval '1 year' WHERE id = 'b1000000-0000-7000-8000-000000000002'$$,
    'không sửa deadline trực tiếp (chỉ qua ngoại lệ)', 'attempts_deadline_locked');
CALL pg_temp.expect_fail($$DELETE FROM attempts WHERE id = 'b1000000-0000-7000-8000-000000000002'$$,
    'không xóa lượt làm, kể cả lượt chưa có câu trả lời', 'attempts_no_delete');
CALL pg_temp.expect_fail($$INSERT INTO attempts (enrollment_id, assessment_id, attempt_no) VALUES
    ('a6000000-0000-7000-8000-000000000011', 'a9000000-0000-7000-8000-000000000002', 2)$$,
    'tối đa một lượt đang làm cho mỗi (enrollment, đề)', 'uq_attempts_one_active');
CALL pg_temp.expect_fail($$INSERT INTO attempts (enrollment_id, assessment_id, attempt_no) VALUES
    ('a6000000-0000-7000-8000-000000000011', 'a9000000-0000-7000-8000-000000000001', 2)$$,
    'không vượt số lượt cho phép', 'attempts_limit');
CALL pg_temp.expect_fail($$INSERT INTO attempts (enrollment_id, assessment_id, attempt_no) VALUES
    ('a6000000-0000-7000-8000-000000000013', 'a9000000-0000-7000-8000-000000000001', 1)$$,
    'enrollment và đề phải cùng lớp', 'attempts_same_class');
UPDATE classes SET status = 'closed' WHERE id = 'a5000000-0000-7000-8000-000000000001';
CALL pg_temp.expect_fail($$INSERT INTO attempts (enrollment_id, assessment_id, attempt_no) VALUES
    ('a6000000-0000-7000-8000-000000000012', 'a9000000-0000-7000-8000-000000000001', 1)$$,
    'lớp đã đóng không tạo lượt mới', 'attempts_class_active');
-- Lớp đã đóng chỉ đọc: không công bố thêm đề hay học liệu; gỡ học liệu (hidden) thì vẫn được
CALL pg_temp.expect_fail($$INSERT INTO assessments (id, class_id, title, kind, purpose, open_at, close_at, duration_minutes, created_by) VALUES
        ('a9000000-0000-7000-8000-0000000000c1', 'a5000000-0000-7000-8000-000000000001', 'Quiz sau khi đóng lớp', 'practice', 'weekly_quiz',
         now(), now() + interval '1 day', 15, 'a1000000-0000-7000-8000-000000000002');
    INSERT INTO assessment_items (assessment_id, question_id, question_version_id, position, max_mark) VALUES
        ('a9000000-0000-7000-8000-0000000000c1', 'a8100000-0000-7000-8000-000000000004', 'a8200000-0000-7000-8000-000000000041', 1, 10);
    UPDATE assessments SET status = 'published', published_by = 'a1000000-0000-7000-8000-000000000002'
     WHERE id = 'a9000000-0000-7000-8000-0000000000c1'$$,
    'lớp đã đóng: không công bố đề', 'assessments_class_closed');
UPDATE material_publications SET status = 'hidden' WHERE id = 'a7200000-0000-7000-8000-000000000001';
CALL pg_temp.expect($q$SELECT status = 'hidden' FROM material_publications WHERE id = 'a7200000-0000-7000-8000-000000000001'$q$,
    'lớp đã đóng: vẫn gỡ (hidden) được học liệu đã công bố');
CALL pg_temp.expect_fail($$UPDATE material_publications SET status = 'published' WHERE id = 'a7200000-0000-7000-8000-000000000001'$$,
    'lớp đã đóng: không công bố lại học liệu (cập nhật sang published)', 'material_publications_class_closed');
CALL pg_temp.expect_fail($$INSERT INTO materials (id, course_id, title, category, created_by) VALUES
        ('a7000000-0000-7000-8000-000000000003', 'a4000000-0000-7000-8000-000000000001', 'Bài đọc thêm', 'reading',
         'a1000000-0000-7000-8000-000000000001');
    INSERT INTO material_versions (id, material_id, version_no, external_url, created_by) VALUES
        ('a7100000-0000-7000-8000-000000000031', 'a7000000-0000-7000-8000-000000000003', 1, 'https://example.edu/doc-them',
         'a1000000-0000-7000-8000-000000000001');
    INSERT INTO material_publications (class_id, material_id, material_version_id, unit_type, unit_no, status, published_by, published_at) VALUES
        ('a5000000-0000-7000-8000-000000000001', 'a7000000-0000-7000-8000-000000000003', 'a7100000-0000-7000-8000-000000000031',
         'week', 2, 'published', 'a1000000-0000-7000-8000-000000000001', now())$$,
    'lớp đã đóng: không tạo publication ở trạng thái published', 'material_publications_class_closed');
UPDATE classes SET status = 'active' WHERE id = 'a5000000-0000-7000-8000-000000000001';
UPDATE material_publications SET status = 'published' WHERE id = 'a7200000-0000-7000-8000-000000000001';
CALL pg_temp.expect($q$SELECT status = 'published' FROM material_publications WHERE id = 'a7200000-0000-7000-8000-000000000001'$q$,
    'lớp hoạt động trở lại: công bố lại học liệu được');
-- Lượt đang làm vẫn tiếp tục khi ghi danh thôi active: SV Một bị đình chỉ nhưng lượt quiz đang làm vẫn lưu được
UPDATE enrollments SET status = 'suspended' WHERE id = 'a6000000-0000-7000-8000-000000000011';
CALL pg_temp.expect($q$WITH saved AS (
        INSERT INTO responses (attempt_id, assessment_item_id, selected_option_id) VALUES
            ('b1000000-0000-7000-8000-000000000002', 'a9200000-0000-7000-8000-000000000021', 'a8300000-0000-7000-8000-000000000412')
        RETURNING 1)
    SELECT count(*) = 1 FROM saved$q$,
    'ghi danh bị đình chỉ: lượt đang làm vẫn lưu được câu trả lời');
UPDATE enrollments SET status = 'active' WHERE id = 'a6000000-0000-7000-8000-000000000011';
INSERT INTO enrollment_status_history (enrollment_id, status, changed_by, reason) VALUES
    ('a6000000-0000-7000-8000-000000000011', 'suspended', 'a1000000-0000-7000-8000-000000000000', 'Tạm đình chỉ'),
    ('a6000000-0000-7000-8000-000000000011', 'active',    'a1000000-0000-7000-8000-000000000000', 'Khôi phục');
UPDATE enrollments SET status = 'suspended' WHERE id = 'a6000000-0000-7000-8000-000000000012';
CALL pg_temp.expect_fail($$INSERT INTO attempts (enrollment_id, assessment_id, attempt_no) VALUES
    ('a6000000-0000-7000-8000-000000000012', 'a9000000-0000-7000-8000-000000000001', 1)$$,
    'ghi danh bị đình chỉ không được bắt đầu lượt mới', 'attempts_active_enrollment');
UPDATE enrollments SET status = 'active' WHERE id = 'a6000000-0000-7000-8000-000000000012';
INSERT INTO enrollment_status_history (enrollment_id, status, changed_by, reason) VALUES
    ('a6000000-0000-7000-8000-000000000012', 'suspended', 'a1000000-0000-7000-8000-000000000000', 'Tạm đình chỉ'),
    ('a6000000-0000-7000-8000-000000000012', 'active',    'a1000000-0000-7000-8000-000000000000', 'Khôi phục');

-- ---------------------------------------------------------------- 10. Autosave câu trả lời
INSERT INTO responses (attempt_id, assessment_item_id, selected_option_id, revision) VALUES
    ('b1000000-0000-7000-8000-000000000001', 'a9200000-0000-7000-8000-000000000011', 'a8300000-0000-7000-8000-000000000111', 1);
-- request mới (revision 3) ghi đè; request cũ (revision 2) đến muộn bị bỏ qua
INSERT INTO responses AS r (attempt_id, assessment_item_id, selected_option_id, revision) VALUES
    ('b1000000-0000-7000-8000-000000000001', 'a9200000-0000-7000-8000-000000000011', 'a8300000-0000-7000-8000-000000000112', 3)
ON CONFLICT (attempt_id, assessment_item_id) DO UPDATE
   SET selected_option_id = EXCLUDED.selected_option_id, text_answer = EXCLUDED.text_answer, revision = EXCLUDED.revision;
INSERT INTO responses AS r (attempt_id, assessment_item_id, selected_option_id, revision) VALUES
    ('b1000000-0000-7000-8000-000000000001', 'a9200000-0000-7000-8000-000000000011', 'a8300000-0000-7000-8000-000000000111', 2)
ON CONFLICT (attempt_id, assessment_item_id) DO UPDATE
   SET selected_option_id = EXCLUDED.selected_option_id, text_answer = EXCLUDED.text_answer, revision = EXCLUDED.revision;
CALL pg_temp.expect($q$SELECT revision = 3 AND selected_option_id = 'a8300000-0000-7000-8000-000000000112' FROM responses
    WHERE attempt_id = 'b1000000-0000-7000-8000-000000000001' AND assessment_item_id = 'a9200000-0000-7000-8000-000000000011'$q$,
    'request cũ đến muộn không ghi đè câu trả lời mới');
INSERT INTO responses (attempt_id, assessment_item_id, text_answer, revision) VALUES
    ('b1000000-0000-7000-8000-000000000001', 'a9200000-0000-7000-8000-000000000012', 'select', 1);

CALL pg_temp.expect_fail($$INSERT INTO responses (attempt_id, assessment_item_id, selected_option_id) VALUES
    ('b1000000-0000-7000-8000-000000000002', 'a9200000-0000-7000-8000-000000000021', 'a8300000-0000-7000-8000-000000000111')$$,
    'phương án phải thuộc phiên bản câu hỏi của item', 'responses_option_in_version');
CALL pg_temp.expect_fail($$INSERT INTO responses (attempt_id, assessment_item_id, selected_option_id) VALUES
    ('b1000000-0000-7000-8000-000000000001', 'a9200000-0000-7000-8000-000000000021', 'a8300000-0000-7000-8000-000000000412')$$,
    'item phải thuộc đề của lượt làm', 'responses_item_in_assessment');
CALL pg_temp.expect_fail($$INSERT INTO responses (attempt_id, assessment_item_id, text_answer) VALUES
    ('b1000000-0000-7000-8000-000000000002', 'a9200000-0000-7000-8000-000000000021', 'Sai')$$,
    'câu đúng/sai không nhận câu trả lời dạng chữ', 'responses_text_for_fill_blank');
CALL pg_temp.expect_fail($$DELETE FROM responses WHERE attempt_id = 'b1000000-0000-7000-8000-000000000001'$$,
    'không xóa câu trả lời (tránh request cũ hồi sinh)', 'responses_no_delete');

-- SCR-1: câu trả lời dạng nhiều đáp án = một dòng responses (hai cột trả lời NULL) + các dòng response_options
INSERT INTO assessments (id, class_id, title, kind, purpose, open_at, close_at, duration_minutes, max_attempts, created_by) VALUES
    ('a9000000-0000-7000-8000-0000000000e1', 'a5000000-0000-7000-8000-000000000001', 'Quiz nhiều đáp án', 'practice', 'weekly_quiz',
     now() - interval '1 hour', now() + interval '1 day', 15, 2, 'a1000000-0000-7000-8000-000000000002');
INSERT INTO assessment_items (id, assessment_id, question_id, question_version_id, position, max_mark) VALUES
    ('a9200000-0000-7000-8000-0000000000e1', 'a9000000-0000-7000-8000-0000000000e1', 'a8100000-0000-7000-8000-000000000006',
     'a8200000-0000-7000-8000-000000000061', 1, 2.00),
    ('a9200000-0000-7000-8000-0000000000e2', 'a9000000-0000-7000-8000-0000000000e1', 'a8100000-0000-7000-8000-000000000004',
     'a8200000-0000-7000-8000-000000000041', 2, 1.00);
UPDATE assessments SET status = 'published', published_by = 'a1000000-0000-7000-8000-000000000002', published_at = now()
 WHERE id = 'a9000000-0000-7000-8000-0000000000e1';
INSERT INTO attempts (id, enrollment_id, assessment_id, attempt_no) VALUES
    ('b1000000-0000-7000-8000-0000000000e1', 'a6000000-0000-7000-8000-000000000011', 'a9000000-0000-7000-8000-0000000000e1', 1);

CALL pg_temp.expect_fail($$INSERT INTO response_options (attempt_id, assessment_item_id, option_id) VALUES
    ('b1000000-0000-7000-8000-0000000000e1', 'a9200000-0000-7000-8000-0000000000e1', 'a8300000-0000-7000-8000-000000000611')$$,
    'phương án đã chọn phải thuộc một câu trả lời đã có', 'fk_response_options_response');
INSERT INTO responses (attempt_id, assessment_item_id, revision) VALUES
    ('b1000000-0000-7000-8000-0000000000e1', 'a9200000-0000-7000-8000-0000000000e1', 1),
    ('b1000000-0000-7000-8000-0000000000e1', 'a9200000-0000-7000-8000-0000000000e2', 1);
INSERT INTO response_options (attempt_id, assessment_item_id, option_id) VALUES
    ('b1000000-0000-7000-8000-0000000000e1', 'a9200000-0000-7000-8000-0000000000e1', 'a8300000-0000-7000-8000-000000000611'),
    ('b1000000-0000-7000-8000-0000000000e1', 'a9200000-0000-7000-8000-0000000000e1', 'a8300000-0000-7000-8000-000000000613');
CALL pg_temp.expect($q$SELECT count(*) = 2 FROM response_options
    WHERE attempt_id = 'b1000000-0000-7000-8000-0000000000e1' AND assessment_item_id = 'a9200000-0000-7000-8000-0000000000e1'$q$,
    'câu nhiều đáp án lưu được hai phương án đã chọn');
CALL pg_temp.expect_fail($$UPDATE responses SET selected_option_id = 'a8300000-0000-7000-8000-000000000611', revision = 2
    WHERE attempt_id = 'b1000000-0000-7000-8000-0000000000e1' AND assessment_item_id = 'a9200000-0000-7000-8000-0000000000e1'$$,
    'câu nhiều đáp án không nhận một phương án đơn ở responses', 'responses_option_in_version');
CALL pg_temp.expect_fail($$INSERT INTO response_options (attempt_id, assessment_item_id, option_id) VALUES
    ('b1000000-0000-7000-8000-0000000000e1', 'a9200000-0000-7000-8000-0000000000e2', 'a8300000-0000-7000-8000-000000000412')$$,
    'chỉ câu nhiều đáp án mới có nhiều phương án đã chọn', 'response_options_multiple_choice_only');
CALL pg_temp.expect_fail($$INSERT INTO response_options (attempt_id, assessment_item_id, option_id) VALUES
    ('b1000000-0000-7000-8000-0000000000e1', 'a9200000-0000-7000-8000-0000000000e1', 'a8300000-0000-7000-8000-000000000412')$$,
    'phương án đã chọn phải thuộc phiên bản câu hỏi của item', 'response_options_option_in_version');
CALL pg_temp.expect_fail($$UPDATE response_options SET option_id = 'a8300000-0000-7000-8000-000000000612'
    WHERE attempt_id = 'b1000000-0000-7000-8000-0000000000e1' AND option_id = 'a8300000-0000-7000-8000-000000000611'$$,
    'dòng phương án đã chọn chỉ thêm hoặc xóa, không sửa', 'response_options_no_update');
-- Bỏ chọn = xóa dòng (khác responses, bảng này cho xóa khi lượt còn mở)
DELETE FROM response_options
 WHERE attempt_id = 'b1000000-0000-7000-8000-0000000000e1' AND option_id = 'a8300000-0000-7000-8000-000000000611';
CALL pg_temp.expect($q$SELECT array_agg(option_id) = ARRAY['a8300000-0000-7000-8000-000000000613'::uuid] FROM response_options
    WHERE attempt_id = 'b1000000-0000-7000-8000-0000000000e1'$q$,
    'bỏ chọn một phương án khi lượt còn mở');
-- Thay cả tập bằng một câu lệnh (câu lệnh S6 của feature 007): tập mới là {612, 613}
WITH removed AS (
    DELETE FROM response_options
     WHERE attempt_id = 'b1000000-0000-7000-8000-0000000000e1' AND assessment_item_id = 'a9200000-0000-7000-8000-0000000000e1'
       AND option_id <> ALL (ARRAY['a8300000-0000-7000-8000-000000000612', 'a8300000-0000-7000-8000-000000000613']::uuid[]))
INSERT INTO response_options (attempt_id, assessment_item_id, option_id)
SELECT 'b1000000-0000-7000-8000-0000000000e1', 'a9200000-0000-7000-8000-0000000000e1', o
  FROM unnest(ARRAY['a8300000-0000-7000-8000-000000000612', 'a8300000-0000-7000-8000-000000000613']::uuid[]) AS o
ON CONFLICT DO NOTHING;
CALL pg_temp.expect($q$SELECT array_agg(option_id ORDER BY option_id) =
        ARRAY['a8300000-0000-7000-8000-000000000612', 'a8300000-0000-7000-8000-000000000613']::uuid[]
    FROM response_options WHERE attempt_id = 'b1000000-0000-7000-8000-0000000000e1'$q$,
    'thay cả tập phương án đã chọn bằng một câu lệnh');
-- Thay lần nữa bằng tập {611, 613}: câu lệnh vừa xóa (612) vừa thêm (611) và giữ (613)
WITH removed AS (
    DELETE FROM response_options
     WHERE attempt_id = 'b1000000-0000-7000-8000-0000000000e1' AND assessment_item_id = 'a9200000-0000-7000-8000-0000000000e1'
       AND option_id <> ALL (ARRAY['a8300000-0000-7000-8000-000000000611', 'a8300000-0000-7000-8000-000000000613']::uuid[]))
INSERT INTO response_options (attempt_id, assessment_item_id, option_id)
SELECT 'b1000000-0000-7000-8000-0000000000e1', 'a9200000-0000-7000-8000-0000000000e1', o
  FROM unnest(ARRAY['a8300000-0000-7000-8000-000000000611', 'a8300000-0000-7000-8000-000000000613']::uuid[]) AS o
ON CONFLICT DO NOTHING;
CALL pg_temp.expect($q$SELECT array_agg(option_id ORDER BY option_id) =
        ARRAY['a8300000-0000-7000-8000-000000000611', 'a8300000-0000-7000-8000-000000000613']::uuid[]
    FROM response_options WHERE attempt_id = 'b1000000-0000-7000-8000-0000000000e1'$q$,
    'thay tập phương án: xóa phương án bị bỏ, thêm phương án mới, giữ phương án chung');
-- Lượt đã nộp: không thêm, không xóa phương án đã chọn
UPDATE attempts SET status = 'submitted' WHERE id = 'b1000000-0000-7000-8000-0000000000e1' AND status = 'in_progress';
CALL pg_temp.expect_fail($$INSERT INTO response_options (attempt_id, assessment_item_id, option_id) VALUES
    ('b1000000-0000-7000-8000-0000000000e1', 'a9200000-0000-7000-8000-0000000000e1', 'a8300000-0000-7000-8000-000000000614')$$,
    'không chọn thêm phương án sau khi nộp', 'response_options_attempt_open');
CALL pg_temp.expect_fail($$DELETE FROM response_options WHERE attempt_id = 'b1000000-0000-7000-8000-0000000000e1'$$,
    'không bỏ chọn phương án sau khi nộp', 'response_options_attempt_open');
CALL pg_temp.expect($q$SELECT count(*) = 2 FROM response_options WHERE attempt_id = 'b1000000-0000-7000-8000-0000000000e1'$q$,
    'các phương án đã chọn của lượt đã nộp giữ nguyên');

-- ---------------------------------------------------------------- 11. Nộp bài, tự nộp
UPDATE attempts SET status = 'submitted'
 WHERE id = 'b1000000-0000-7000-8000-000000000001' AND status = 'in_progress';
DO $$
DECLARE
    n integer;
BEGIN
    UPDATE attempts SET status = 'submitted'
     WHERE id = 'b1000000-0000-7000-8000-000000000001' AND status = 'in_progress';
    GET DIAGNOSTICS n = ROW_COUNT;
    IF n <> 0 THEN
        RAISE EXCEPTION 'FAIL  nộp lại (retry) không chốt lần hai — idempotent';
    END IF;
    RAISE NOTICE 'PASS  nộp lại (retry) không chốt lần hai — idempotent';
END $$;
CALL pg_temp.expect_fail($$UPDATE attempts SET status = 'submitted', finalized_at = now() + interval '5 minutes'
    WHERE id = 'b1000000-0000-7000-8000-000000000001'$$,
    'không ghi lại thời điểm chốt của lượt đã nộp', 'attempts_finalized_once');
CALL pg_temp.expect_fail($$UPDATE responses SET selected_option_id = 'a8300000-0000-7000-8000-000000000111', revision = 9
    WHERE attempt_id = 'b1000000-0000-7000-8000-000000000001' AND assessment_item_id = 'a9200000-0000-7000-8000-000000000011'$$,
    'không sửa câu trả lời sau khi nộp', 'responses_attempt_open');
CALL pg_temp.expect_fail($$UPDATE attempts SET deadline_at = deadline_at + interval '10 minutes' WHERE id = 'b1000000-0000-7000-8000-000000000001'$$,
    'không gia hạn lượt đã chốt', 'attempts_deadline_locked');
CALL pg_temp.expect_fail($$UPDATE attempts SET status = 'auto_submitted' WHERE id = 'b1000000-0000-7000-8000-000000000002'$$,
    'job không được tự nộp lượt chưa quá deadline', 'attempts_status_transition');

-- Quiz ngắn đóng sau 2 giây: SV Hai bắt đầu, hết giờ theo đồng hồ server
INSERT INTO assessments (id, class_id, title, kind, purpose, open_at, close_at, duration_minutes, max_attempts, created_by) VALUES
    ('a9000000-0000-7000-8000-000000000003', 'a5000000-0000-7000-8000-000000000001', 'Quiz nhanh', 'practice', 'weekly_quiz',
     now() - interval '1 hour', clock_timestamp() + interval '2 seconds', 15, 1, 'a1000000-0000-7000-8000-000000000002');
INSERT INTO assessment_items (id, assessment_id, question_id, question_version_id, position, max_mark) VALUES
    ('a9200000-0000-7000-8000-000000000031', 'a9000000-0000-7000-8000-000000000003', 'a8100000-0000-7000-8000-000000000004',
     'a8200000-0000-7000-8000-000000000041', 1, 10.00);
UPDATE assessments SET status = 'published', published_by = 'a1000000-0000-7000-8000-000000000002', published_at = now()
 WHERE id = 'a9000000-0000-7000-8000-000000000003';
CALL pg_temp.expect($q$SELECT a.status = 'published' AND c.status = 'active' FROM assessments a JOIN classes c ON c.id = a.class_id
    WHERE a.id = 'a9000000-0000-7000-8000-000000000003'$q$,
    'lớp hoạt động trở lại (từng đóng ở mục 9): công bố đề được');
INSERT INTO attempts (id, enrollment_id, assessment_id, attempt_no) VALUES
    ('b1000000-0000-7000-8000-000000000004', 'a6000000-0000-7000-8000-000000000012', 'a9000000-0000-7000-8000-000000000003', 1);
CALL pg_temp.expect($q$SELECT t.deadline_at = a.close_at FROM attempts t JOIN assessments a ON a.id = t.assessment_id
    WHERE t.id = 'b1000000-0000-7000-8000-000000000004'$q$,
    'bắt đầu sát giờ đóng thì deadline = giờ đóng đề');
DO $$ BEGIN PERFORM pg_sleep(2.5); END $$;
CALL pg_temp.expect_fail($$INSERT INTO responses (attempt_id, assessment_item_id, selected_option_id) VALUES
    ('b1000000-0000-7000-8000-000000000004', 'a9200000-0000-7000-8000-000000000031', 'a8300000-0000-7000-8000-000000000412')$$,
    'quá deadline theo giờ server thì không lưu được', 'responses_attempt_open');
WITH due AS (
    SELECT id FROM attempts
     WHERE status = 'in_progress' AND deadline_at < statement_timestamp()
     FOR UPDATE SKIP LOCKED)
UPDATE attempts t SET status = 'auto_submitted'
  FROM due WHERE t.id = due.id;
CALL pg_temp.expect($q$SELECT status = 'auto_submitted' AND finalized_at > deadline_at FROM attempts
    WHERE id = 'b1000000-0000-7000-8000-000000000004'$q$,
    'job chốt lượt quá hạn (auto_submitted, giờ chốt do server gán)');

-- ---------------------------------------------------------------- 12. Kết quả, công bố, xem xét, chấm lại
CALL pg_temp.expect_fail($$INSERT INTO results (attempt_id, version_no, total_marks) VALUES ('b1000000-0000-7000-8000-000000000002', 1, 0)$$,
    'không chấm lượt chưa chốt', 'results_attempt_finalized');
INSERT INTO results (id, attempt_id, version_no, total_marks) VALUES
    ('b3000000-0000-7000-8000-000000000001', 'b1000000-0000-7000-8000-000000000001', 1, 6.00);
INSERT INTO result_item_marks (result_id, assessment_item_id, awarded_mark, marking_version_id) VALUES
    ('b3000000-0000-7000-8000-000000000001', 'a9200000-0000-7000-8000-000000000011', 0.00, 'a8200000-0000-7000-8000-000000000011'),
    ('b3000000-0000-7000-8000-000000000001', 'a9200000-0000-7000-8000-000000000012', 6.00, 'a8200000-0000-7000-8000-000000000021');
SET CONSTRAINTS ALL IMMEDIATE;
SET CONSTRAINTS ALL DEFERRED;
CALL pg_temp.expect('SELECT true', 'phiên bản 1 có điểm đủ mọi câu và tổng khớp');

CALL pg_temp.expect_fail($$INSERT INTO results (attempt_id, version_no, total_marks) VALUES ('b1000000-0000-7000-8000-000000000001', 1, 6)$$,
    'không tạo trùng Result ban đầu', 'uq_results_version');
CALL pg_temp.expect_fail($$UPDATE results SET total_marks = 10 WHERE id = 'b3000000-0000-7000-8000-000000000001'$$,
    'không ghi đè điểm của phiên bản cũ', 'results_immutable');
CALL pg_temp.expect_fail($$DELETE FROM results WHERE id = 'b3000000-0000-7000-8000-000000000001'$$,
    'không xóa phiên bản kết quả', 'results_no_delete');
CALL pg_temp.expect_fail($$UPDATE result_item_marks SET awarded_mark = 4 WHERE result_id = 'b3000000-0000-7000-8000-000000000001'$$,
    'điểm từng câu là bất biến', 'result_item_marks_append_only');
CALL pg_temp.expect_fail($$INSERT INTO result_item_marks (result_id, assessment_item_id, awarded_mark, marking_version_id) VALUES
    ('b3000000-0000-7000-8000-000000000001', 'a9200000-0000-7000-8000-000000000021', 1, 'a8200000-0000-7000-8000-000000000041')$$,
    'điểm câu chỉ cho item thuộc đề của lượt', 'result_item_marks_valid');
CALL pg_temp.expect_fail($$INSERT INTO results (attempt_id, version_no, status, total_marks, basis, created_by, change_reason) VALUES
    ('b1000000-0000-7000-8000-000000000001', 7, 'graded', 99, 'manual', 'a1000000-0000-7000-8000-000000000001', 'thử')$$,
    'total_marks phải bằng tổng điểm các câu', 'results_marks_consistent', true);
CALL pg_temp.expect_fail($$INSERT INTO results (id, attempt_id, version_no, total_marks, basis, created_by, change_reason) VALUES
        ('b3000000-0000-7000-8000-000000000008', 'b1000000-0000-7000-8000-000000000001', 8, 4, 'manual',
         'a1000000-0000-7000-8000-000000000001', 'thiếu câu');
    INSERT INTO result_item_marks (result_id, assessment_item_id, awarded_mark, marking_version_id) VALUES
        ('b3000000-0000-7000-8000-000000000008', 'a9200000-0000-7000-8000-000000000011', 4, 'a8200000-0000-7000-8000-000000000011')$$,
    'phiên bản graded phải có điểm cho mọi câu', 'results_marks_consistent', true);

UPDATE results SET reviewed_by = 'a1000000-0000-7000-8000-000000000002', reviewed_at = now(),
                   published_by = 'a1000000-0000-7000-8000-000000000001', published_at = now()
 WHERE id = 'b3000000-0000-7000-8000-000000000001';
CALL pg_temp.expect($q$SELECT published_at > now() AND reviewed_at > now() FROM results WHERE id = 'b3000000-0000-7000-8000-000000000001'$q$,
    'giờ rà soát và giờ công bố kết quả do server gán');
CALL pg_temp.expect_fail($$UPDATE results SET published_at = NULL, published_by = NULL WHERE id = 'b3000000-0000-7000-8000-000000000001'$$,
    'không gỡ công bố kết quả', 'results_published_once');
CALL pg_temp.expect_fail($$UPDATE results SET published_at = '2020-01-01' WHERE id = 'b3000000-0000-7000-8000-000000000001'$$,
    'không ghi lùi ngày công bố kết quả', 'results_published_once');
CALL pg_temp.expect_fail($$UPDATE results SET reviewed_by = 'a1000000-0000-7000-8000-000000000003' WHERE id = 'b3000000-0000-7000-8000-000000000001'$$,
    'không đổi người đã rà soát kết quả', 'results_reviewed_once');

INSERT INTO review_requests (id, attempt_id, assessment_item_id, reason, assigned_to) VALUES
    ('b5000000-0000-7000-8000-000000000001', 'b1000000-0000-7000-8000-000000000001', 'a9200000-0000-7000-8000-000000000011',
     'Em cho rằng đáp án câu 1 bị đánh dấu nhầm', 'a1000000-0000-7000-8000-000000000001');
CALL pg_temp.expect_fail($$INSERT INTO review_requests (attempt_id, assessment_item_id, reason) VALUES
    ('b1000000-0000-7000-8000-000000000001', 'a9200000-0000-7000-8000-000000000011', 'gửi lặp')$$,
    'tối đa 1 yêu cầu đang mở cho cùng một câu', 'uq_review_requests_open');
INSERT INTO review_requests (attempt_id, reason) VALUES ('b1000000-0000-7000-8000-000000000001', 'Xem lại toàn bài');
CALL pg_temp.expect_fail($$INSERT INTO review_requests (attempt_id, reason) VALUES ('b1000000-0000-7000-8000-000000000001', 'toàn bài lần 2')$$,
    'tối đa 1 yêu cầu đang mở cho toàn bài (NULLS NOT DISTINCT)', 'uq_review_requests_open');
CALL pg_temp.expect_fail($$DELETE FROM review_requests WHERE attempt_id = 'b1000000-0000-7000-8000-000000000001' AND assessment_item_id IS NULL$$,
    'không xóa yêu cầu xem xét', 'review_requests_no_delete');
CALL pg_temp.expect_fail($$INSERT INTO review_requests (attempt_id, assessment_item_id, reason) VALUES
    ('b1000000-0000-7000-8000-000000000001', 'a9200000-0000-7000-8000-000000000021', 'x')$$,
    'câu được nêu phải thuộc đề của lượt', 'review_requests_item_in_assessment');
CALL pg_temp.expect_fail($$INSERT INTO review_requests (attempt_id, assessment_item_id, reason, decided_by) VALUES
    ('b1000000-0000-7000-8000-000000000001', 'a9200000-0000-7000-8000-000000000012', 'x', 'a1000000-0000-7000-8000-000000000001')$$,
    'yêu cầu đang mở chưa có người quyết định', 'ck_review_requests_decider');
CALL pg_temp.expect_fail($$INSERT INTO review_requests (attempt_id, assessment_item_id, reason, status, closed_at) VALUES
    ('b1000000-0000-7000-8000-000000000001', 'a9200000-0000-7000-8000-000000000012', 'x', 'withdrawn', now())$$,
    'yêu cầu xem xét mới phải ở trạng thái open', 'review_requests_initial_status');

-- Cơ sở chấm (ER7, ER9): phiên bản đã giao trong đề, hoặc phiên bản sửa của một quyết định chấm lại
CALL pg_temp.expect_fail($$INSERT INTO results (id, attempt_id, version_no, total_marks, basis, created_by, change_reason) VALUES
        ('b3000000-0000-7000-8000-000000000009', 'b1000000-0000-7000-8000-000000000001', 9, 10, 'manual',
         'a1000000-0000-7000-8000-000000000001', 'thử cơ sở chấm sai');
    INSERT INTO result_item_marks (result_id, assessment_item_id, awarded_mark, marking_version_id) VALUES
        ('b3000000-0000-7000-8000-000000000009', 'a9200000-0000-7000-8000-000000000011', 4, 'a8200000-0000-7000-8000-000000000012')$$,
    'cơ sở chấm phải là phiên bản đã giao hoặc phiên bản sửa của quyết định chấm lại', 'result_item_marks_marking_basis');
CALL pg_temp.expect_fail($$INSERT INTO regrade_decisions (assessment_item_id, from_question_version_id, to_question_version_id, reason, decided_by) VALUES
    ('a9200000-0000-7000-8000-000000000011', 'a8200000-0000-7000-8000-000000000012', 'a8200000-0000-7000-8000-000000000011',
     'gốc không phải phiên bản đã giao', 'a1000000-0000-7000-8000-000000000001')$$,
    'phiên bản gốc của quyết định chấm lại phải là phiên bản đã giao trong đề', 'regrade_decisions_from_version');

INSERT INTO regrade_decisions (id, assessment_item_id, from_question_version_id, to_question_version_id, reason, decided_by) VALUES
    ('b4000000-0000-7000-8000-000000000001', 'a9200000-0000-7000-8000-000000000011',
     'a8200000-0000-7000-8000-000000000011', 'a8200000-0000-7000-8000-000000000012',
     'Đáp án gốc đánh dấu nhầm phương án 1', 'a1000000-0000-7000-8000-000000000001');
CALL pg_temp.expect_fail($$INSERT INTO regrade_decisions (assessment_item_id, from_question_version_id, to_question_version_id, reason, decided_by) VALUES
    ('a9200000-0000-7000-8000-000000000011', 'a8200000-0000-7000-8000-000000000011', 'a8200000-0000-7000-8000-000000000021', 'x',
     'a1000000-0000-7000-8000-000000000001')$$,
    'phiên bản sửa phải cùng câu hỏi với item', 'regrade_decisions_versions');
CALL pg_temp.expect_fail($$INSERT INTO results (attempt_id, version_no, total_marks, basis, regrade_decision_id, created_by) VALUES
    ('b1000000-0000-7000-8000-000000000001', 2, 10, 'regrade', 'b4000000-0000-7000-8000-000000000001', 'a1000000-0000-7000-8000-000000000001')$$,
    'sửa điểm phải ghi lý do', 'ck_results_reason');

INSERT INTO results (id, attempt_id, version_no, total_marks, basis, regrade_decision_id, review_request_id, change_reason, created_by) VALUES
    ('b3000000-0000-7000-8000-000000000002', 'b1000000-0000-7000-8000-000000000001', 2, 10.00, 'regrade',
     'b4000000-0000-7000-8000-000000000001', 'b5000000-0000-7000-8000-000000000001',
     'Chấm lại theo đáp án đã sửa (phiên bản 2)', 'a1000000-0000-7000-8000-000000000001');
CALL pg_temp.expect_fail($$INSERT INTO result_item_marks (result_id, assessment_item_id, awarded_mark, marking_version_id) VALUES
    ('b3000000-0000-7000-8000-000000000002', 'a9200000-0000-7000-8000-000000000011', 4.5, 'a8200000-0000-7000-8000-000000000012')$$,
    'điểm câu không vượt điểm tối đa', 'result_item_marks_valid');
INSERT INTO result_item_marks (result_id, assessment_item_id, awarded_mark, marking_version_id) VALUES
    ('b3000000-0000-7000-8000-000000000002', 'a9200000-0000-7000-8000-000000000011', 4.00, 'a8200000-0000-7000-8000-000000000012'),
    ('b3000000-0000-7000-8000-000000000002', 'a9200000-0000-7000-8000-000000000012', 6.00, 'a8200000-0000-7000-8000-000000000021');
SET CONSTRAINTS ALL IMMEDIATE;
SET CONSTRAINTS ALL DEFERRED;
UPDATE review_requests SET status = 'accepted', closed_at = now(), decided_by = 'a1000000-0000-7000-8000-000000000001',
       decision_note = 'Chấp nhận: đã chấm lại theo quyết định chấm lại'
 WHERE id = 'b5000000-0000-7000-8000-000000000001';
CALL pg_temp.expect($q$SELECT closed_at > now() FROM review_requests WHERE id = 'b5000000-0000-7000-8000-000000000001'$q$,
    'giờ đóng yêu cầu xem xét do server gán');
CALL pg_temp.expect_fail($$UPDATE review_requests SET status = 'rejected', decision_note = 'Đổi ý'
    WHERE id = 'b5000000-0000-7000-8000-000000000001'$$,
    'quyết định xem xét đã chốt không sửa được', 'review_requests_final');
CALL pg_temp.expect_fail($$UPDATE review_requests SET status = 'open', closed_at = NULL, decided_by = NULL, decision_note = NULL
    WHERE id = 'b5000000-0000-7000-8000-000000000001'$$,
    'không mở lại yêu cầu xem xét đã đóng', 'review_requests_final');

CALL pg_temp.expect($q$SELECT total_marks = 6 FROM v_published_results WHERE attempt_id = 'b1000000-0000-7000-8000-000000000001'$q$,
    'bản sửa chưa công bố → SV vẫn thấy điểm cũ 6');
CALL pg_temp.expect($q$SELECT total_marks = 10 FROM v_current_results WHERE attempt_id = 'b1000000-0000-7000-8000-000000000001'$q$,
    'GV thấy phiên bản hiện hành 10');
UPDATE results SET published_by = 'a1000000-0000-7000-8000-000000000001', published_at = now()
 WHERE id = 'b3000000-0000-7000-8000-000000000002';
CALL pg_temp.expect($q$SELECT total_marks = 10 FROM v_published_results WHERE attempt_id = 'b1000000-0000-7000-8000-000000000001'$q$,
    'công bố bản sửa → SV thấy 10, bản 6 vẫn còn trong lịch sử');

-- Chấm lại lần hai: phiên bản gốc là phiên bản sửa của quyết định trước (chuỗi v1 → v2 → v3)
INSERT INTO question_versions (id, question_id, version_no, question_type, prompt, created_by) VALUES
    ('a8200000-0000-7000-8000-000000000013', 'a8100000-0000-7000-8000-000000000001', 3, 'single_choice', 'Phát biểu nào đúng về khóa chính?', 'a1000000-0000-7000-8000-000000000002');
INSERT INTO question_options (question_version_id, position, content, is_correct) VALUES
    ('a8200000-0000-7000-8000-000000000013', 1, 'Được phép NULL', false),
    ('a8200000-0000-7000-8000-000000000013', 2, 'Duy nhất và không NULL', true);
CALL pg_temp.expect_fail($$INSERT INTO regrade_decisions (assessment_item_id, from_question_version_id, to_question_version_id, reason, decided_by) VALUES
    ('a9200000-0000-7000-8000-000000000011', 'a8200000-0000-7000-8000-000000000012', 'a8200000-0000-7000-8000-000000000013',
     'phiên bản sửa chưa duyệt', 'a1000000-0000-7000-8000-000000000001')$$,
    'phiên bản sửa của quyết định chấm lại phải đã duyệt', 'regrade_decisions_versions');
UPDATE question_versions SET status = 'approved', reviewed_by = 'a1000000-0000-7000-8000-000000000001', reviewed_at = now()
 WHERE id = 'a8200000-0000-7000-8000-000000000013';
INSERT INTO regrade_decisions (id, assessment_item_id, from_question_version_id, to_question_version_id, reason, decided_by) VALUES
    ('b4000000-0000-7000-8000-000000000002', 'a9200000-0000-7000-8000-000000000011',
     'a8200000-0000-7000-8000-000000000012', 'a8200000-0000-7000-8000-000000000013',
     'Diễn đạt lại phương án đúng', 'a1000000-0000-7000-8000-000000000001');
CALL pg_temp.expect('SELECT true', 'chấm lại lần hai nối tiếp từ phiên bản sửa của quyết định trước');

-- ---------------------------------------------------------------- 13. Ngoại lệ (có hiệu lực thật)
CALL pg_temp.expect_fail($$INSERT INTO assessment_exceptions (assessment_id, enrollment_id, exception_type, reason, extra_minutes, approved_by) VALUES
    ('a9000000-0000-7000-8000-000000000001', 'a6000000-0000-7000-8000-000000000013', 'time_extension', 'x', 15,
     'a1000000-0000-7000-8000-000000000001')$$,
    'ngoại lệ chỉ cho enrollment thuộc lớp của đề', 'assessment_exceptions_same_class');
CALL pg_temp.expect_fail($$INSERT INTO assessment_exceptions (assessment_id, enrollment_id, exception_type, reason, approved_by) VALUES
    ('a9000000-0000-7000-8000-000000000001', 'a6000000-0000-7000-8000-000000000011', 'time_extension', 'x',
     'a1000000-0000-7000-8000-000000000001')$$,
    'gia hạn phải ghi số phút', 'ck_assessment_exceptions_extension');

-- Thêm lượt cho SV Một, thay thế lượt 1 (lượt bị thay thế không tính điểm)
INSERT INTO assessment_exceptions (id, assessment_id, enrollment_id, exception_type, reason, score_policy, approved_by) VALUES
    ('b2000000-0000-7000-8000-000000000001', 'a9000000-0000-7000-8000-000000000001', 'a6000000-0000-7000-8000-000000000011',
     'extra_attempt', 'Mất điện giữa giờ, được thi lại thay lượt 1', 'latest', 'a1000000-0000-7000-8000-000000000001');
INSERT INTO exception_attempts (exception_id, attempt_id) VALUES
    ('b2000000-0000-7000-8000-000000000001', 'b1000000-0000-7000-8000-000000000001');
INSERT INTO attempts (id, enrollment_id, assessment_id, attempt_no) VALUES
    ('b1000000-0000-7000-8000-000000000003', 'a6000000-0000-7000-8000-000000000011', 'a9000000-0000-7000-8000-000000000001', 2);
CALL pg_temp.expect('SELECT true', 'ngoại lệ thêm lượt cho phép lượt thứ 2');

-- Gia hạn 15 phút cho lượt đang làm: deadline được cộng ngay
INSERT INTO assessment_exceptions (id, assessment_id, enrollment_id, exception_type, reason, extra_minutes, approved_by) VALUES
    ('b2000000-0000-7000-8000-000000000003', 'a9000000-0000-7000-8000-000000000001', 'a6000000-0000-7000-8000-000000000011',
     'time_extension', 'Sự cố mạng phòng thi', 15, 'a1000000-0000-7000-8000-000000000001');
INSERT INTO exception_attempts (exception_id, attempt_id) VALUES
    ('b2000000-0000-7000-8000-000000000003', 'b1000000-0000-7000-8000-000000000003');
CALL pg_temp.expect($q$SELECT deadline_at = started_at + interval '75 minutes' FROM attempts WHERE id = 'b1000000-0000-7000-8000-000000000003'$q$,
    'gia hạn 15 phút được cộng vào deadline của lượt đang làm');

-- Gia hạn có trước khi bắt đầu: tự áp vào lượt mới
INSERT INTO assessment_exceptions (id, assessment_id, enrollment_id, exception_type, reason, extra_minutes, approved_by) VALUES
    ('b2000000-0000-7000-8000-000000000004', 'a9000000-0000-7000-8000-000000000001', 'a6000000-0000-7000-8000-000000000012',
     'time_extension', 'Hỗ trợ khuyết tật: thêm 20 phút', 20, 'a1000000-0000-7000-8000-000000000001');
INSERT INTO attempts (id, enrollment_id, assessment_id, attempt_no) VALUES
    ('b1000000-0000-7000-8000-000000000006', 'a6000000-0000-7000-8000-000000000012', 'a9000000-0000-7000-8000-000000000001', 1);
CALL pg_temp.expect($q$SELECT t.deadline_at = t.started_at + interval '80 minutes'
    AND EXISTS (SELECT 1 FROM exception_attempts WHERE exception_id = 'b2000000-0000-7000-8000-000000000004' AND attempt_id = t.id)
    FROM attempts t WHERE t.id = 'b1000000-0000-7000-8000-000000000006'$q$,
    'gia hạn duyệt trước được tự áp khi bắt đầu (60 + 20 phút)');

-- Hủy bài qua ngoại lệ
INSERT INTO assessment_exceptions (id, assessment_id, enrollment_id, exception_type, reason, approved_by) VALUES
    ('b2000000-0000-7000-8000-000000000005', 'a9000000-0000-7000-8000-000000000001', 'a6000000-0000-7000-8000-000000000012',
     'cancellation', 'Hội đồng thi hủy bài do sự cố', 'a1000000-0000-7000-8000-000000000001');
INSERT INTO exception_attempts (exception_id, attempt_id) VALUES
    ('b2000000-0000-7000-8000-000000000005', 'b1000000-0000-7000-8000-000000000006');
CALL pg_temp.expect($q$SELECT status = 'cancelled' AND finalized_at IS NOT NULL FROM attempts WHERE id = 'b1000000-0000-7000-8000-000000000006'$q$,
    'ngoại lệ hủy bài chuyển lượt sang cancelled');
-- Lượt bị hủy vẫn tính là một lượt đã dùng: đề cho 1 lượt, lượt 1 đã hủy thì không có lượt 2
CALL pg_temp.expect_fail($$INSERT INTO attempts (enrollment_id, assessment_id, attempt_no) VALUES
    ('a6000000-0000-7000-8000-000000000012', 'a9000000-0000-7000-8000-000000000001', 2)$$,
    'lượt bị hủy vẫn tính vào số lượt đã dùng', 'attempts_limit');

-- Khung thi bù: đề đã đóng; chỉ vào được trong khung có thời hạn rõ ràng của ngoại lệ
INSERT INTO assessments (id, class_id, title, kind, purpose, open_at, close_at, duration_minutes, max_attempts, created_by) VALUES
    ('a9000000-0000-7000-8000-000000000004', 'a5000000-0000-7000-8000-000000000001', 'Quiz đã đóng', 'practice', 'weekly_quiz',
     now() - interval '3 hours', now() - interval '2 hours', 30, 1, 'a1000000-0000-7000-8000-000000000002');
INSERT INTO assessment_items (id, assessment_id, question_id, question_version_id, position, max_mark) VALUES
    ('a9200000-0000-7000-8000-000000000041', 'a9000000-0000-7000-8000-000000000004', 'a8100000-0000-7000-8000-000000000004',
     'a8200000-0000-7000-8000-000000000041', 1, 10.00);
UPDATE assessments SET status = 'published', published_by = 'a1000000-0000-7000-8000-000000000002', published_at = now()
 WHERE id = 'a9000000-0000-7000-8000-000000000004';
CALL pg_temp.expect_fail($$INSERT INTO attempts (enrollment_id, assessment_id, attempt_no) VALUES
    ('a6000000-0000-7000-8000-000000000012', 'a9000000-0000-7000-8000-000000000004', 1)$$,
    'đề đã đóng: không bắt đầu được nếu không có khung thi bù', 'attempts_window');
-- BR18: thi bù chỉ cấp bằng extra_attempt; time_extension có khung hiệu lực cũng không mở được lượt ngoài giờ
CALL pg_temp.expect_fail($$INSERT INTO assessment_exceptions (assessment_id, enrollment_id, exception_type, reason, extra_minutes,
                                               effective_from, effective_until, approved_by) VALUES
        ('a9000000-0000-7000-8000-000000000004', 'a6000000-0000-7000-8000-000000000012', 'time_extension', 'Gia hạn có khung giờ', 30,
         now() - interval '1 minute', now() + interval '20 minutes', 'a1000000-0000-7000-8000-000000000002');
    INSERT INTO attempts (enrollment_id, assessment_id, attempt_no) VALUES
        ('a6000000-0000-7000-8000-000000000012', 'a9000000-0000-7000-8000-000000000004', 1)$$,
    'gia hạn (time_extension) không mở được lượt thi bù ngoài giờ mở đề', 'attempts_window');
INSERT INTO assessment_exceptions (id, assessment_id, enrollment_id, exception_type, reason, score_policy,
                                   effective_from, effective_until, approved_by) VALUES
    ('b2000000-0000-7000-8000-000000000007', 'a9000000-0000-7000-8000-000000000004', 'a6000000-0000-7000-8000-000000000012',
     'extra_attempt', 'Ốm có giấy xác nhận: làm bù', 'latest',
     now() - interval '1 minute', now() + interval '20 minutes', 'a1000000-0000-7000-8000-000000000002');
INSERT INTO attempts (id, enrollment_id, assessment_id, attempt_no) VALUES
    ('b1000000-0000-7000-8000-000000000007', 'a6000000-0000-7000-8000-000000000012', 'a9000000-0000-7000-8000-000000000004', 1);
CALL pg_temp.expect($q$SELECT deadline_at = now() + interval '20 minutes' FROM attempts WHERE id = 'b1000000-0000-7000-8000-000000000007'$q$,
    'làm bù bằng extra_attempt có khung riêng: deadline = min(bắt đầu + 30 phút, hết khung bù)');
CALL pg_temp.expect_fail($$UPDATE assessment_exceptions SET effective_until = now() + interval '30 days'
    WHERE id = 'b2000000-0000-7000-8000-000000000007'$$,
    'không nới khung thi bù sau khi đã duyệt (phải tạo ngoại lệ mới)', 'assessment_exceptions_immutable');
CALL pg_temp.expect_fail($$UPDATE assessment_exceptions SET reason = 'Lý do khác' WHERE id = 'b2000000-0000-7000-8000-000000000007'$$,
    'không sửa lý do của ngoại lệ đã duyệt', 'assessment_exceptions_immutable');

INSERT INTO assessment_exceptions (id, assessment_id, enrollment_id, exception_type, reason, extra_minutes, approved_by) VALUES
    ('b2000000-0000-7000-8000-000000000002', 'a9000000-0000-7000-8000-000000000002', 'a6000000-0000-7000-8000-000000000012',
     'time_extension', 'Hỗ trợ thiết bị', 10, 'a1000000-0000-7000-8000-000000000002');
CALL pg_temp.expect_fail($$INSERT INTO exception_attempts (exception_id, attempt_id) VALUES
    ('b2000000-0000-7000-8000-000000000002', 'b1000000-0000-7000-8000-000000000002')$$,
    'lượt liên kết phải là lượt của đúng SV và đề trong ngoại lệ', 'exception_attempts_match');
CALL pg_temp.expect_fail($$DELETE FROM assessment_exceptions WHERE id = 'b2000000-0000-7000-8000-000000000002'$$,
    'không xóa quyết định ngoại lệ, kể cả khi chưa gắn lượt', 'assessment_exceptions_no_delete');
INSERT INTO assessment_exceptions (id, assessment_id, enrollment_id, exception_type, reason, score_policy, approved_by) VALUES
    ('b2000000-0000-7000-8000-000000000006', 'a9000000-0000-7000-8000-000000000002', 'a6000000-0000-7000-8000-000000000011',
     'extra_attempt', 'Thêm lượt luyện tập', 'highest', 'a1000000-0000-7000-8000-000000000002');
CALL pg_temp.expect_fail($$INSERT INTO exception_attempts (exception_id, attempt_id) VALUES
    ('b2000000-0000-7000-8000-000000000006', 'b1000000-0000-7000-8000-000000000002')$$,
    'chỉ thay thế được lượt đã nộp', 'exception_attempts_state');
CALL pg_temp.expect_fail($$UPDATE exception_attempts SET attempt_id = 'b1000000-0000-7000-8000-000000000003'
    WHERE exception_id = 'b2000000-0000-7000-8000-000000000001'$$,
    'liên kết ngoại lệ là bất biến', 'exception_attempts_append_only');

-- ---------------------------------------------------------------- 14. Thông báo, audit
INSERT INTO announcements (id, class_id, author_id, title, body, published_at) VALUES
    ('b6000000-0000-7000-8000-000000000001', 'a5000000-0000-7000-8000-000000000001', 'a1000000-0000-7000-8000-000000000001',
     'Lịch thi giữa kỳ', 'Thi giữa kỳ trong tuần 9.', now());
INSERT INTO notification_events (id, event_type, entity_type, entity_id, payload) VALUES
    ('b7000000-0000-7000-8000-000000000001', 'result_published', 'assessment', 'a9000000-0000-7000-8000-000000000001',
     '{"title": "Kiểm tra giữa kỳ"}');
INSERT INTO notifications (recipient_id, announcement_id)
SELECT student_id, 'b6000000-0000-7000-8000-000000000001' FROM enrollments WHERE class_id = 'a5000000-0000-7000-8000-000000000001';
INSERT INTO notifications (recipient_id, event_id) VALUES
    ('a1000000-0000-7000-8000-000000000011', 'b7000000-0000-7000-8000-000000000001');
CALL pg_temp.expect_fail($$INSERT INTO notifications (recipient_id, event_id) VALUES
    ('a1000000-0000-7000-8000-000000000011', 'b7000000-0000-7000-8000-000000000001')$$,
    'mỗi người nhận một thông báo cho một sự kiện', 'uq_notifications_event');
CALL pg_temp.expect_fail($$INSERT INTO notifications (recipient_id, announcement_id, event_id) VALUES
    ('a1000000-0000-7000-8000-000000000013', 'b6000000-0000-7000-8000-000000000001', 'b7000000-0000-7000-8000-000000000001')$$,
    'thông báo có đúng một nguồn', 'ck_notifications_source');
UPDATE notifications SET read_at = now() WHERE recipient_id = 'a1000000-0000-7000-8000-000000000011' AND announcement_id IS NOT NULL;
CALL pg_temp.expect($q$SELECT count(*) = 1 FROM notifications WHERE read_at IS NULL AND recipient_id = 'a1000000-0000-7000-8000-000000000011'$q$,
    'trạng thái đã đọc lưu riêng cho từng người nhận');

INSERT INTO audit_logs (actor_id, action, entity_type, entity_id, old_data, new_data, reason) VALUES
    ('a1000000-0000-7000-8000-000000000001', 'result.regrade', 'result', 'b3000000-0000-7000-8000-000000000002',
     '{"total_marks": 6}', '{"total_marks": 10}', 'Đáp án gốc sai');
CALL pg_temp.expect_fail($$UPDATE audit_logs SET reason = 'sửa'$$, 'audit_logs không sửa được', 'audit_logs_append_only');
CALL pg_temp.expect_fail($$DELETE FROM audit_logs$$, 'audit_logs không xóa được', 'audit_logs_append_only');
CALL pg_temp.expect_fail($$TRUNCATE audit_logs$$, 'audit_logs không TRUNCATE được', 'audit_logs_append_only');

-- ---------------------------------------------------------------- 15. View dẫn xuất, ràng buộc hoãn còn lại
SET CONSTRAINTS ALL IMMEDIATE;
SET CONSTRAINTS ALL DEFERRED;
CALL pg_temp.expect($q$SELECT max_total = 10 AND item_count = 2 FROM v_assessment_totals
    WHERE assessment_id = 'a9000000-0000-7000-8000-000000000001'$q$, 'tổng điểm tối đa của đề = 10');
CALL pg_temp.expect($q$SELECT count(*) = 0 FROM v_assessment_scores
    WHERE enrollment_id = 'a6000000-0000-7000-8000-000000000011' AND assessment_id = 'a9000000-0000-7000-8000-000000000001'$q$,
    'lượt bị thay thế không được tính điểm (lượt 2 chưa nộp)');
CALL pg_temp.expect($q$SELECT published_assessments = 5 AND submitted_assessments = 2 FROM v_enrollment_progress
    WHERE enrollment_id = 'a6000000-0000-7000-8000-000000000011'$q$, 'tiến độ: 5 đề công bố (tính cả quiz nhiều đáp án của SCR-1), đã nộp 2');

-- Điểm được chọn phía sinh viên chỉ tính kết quả đã công bố (v_published_assessment_scores)
INSERT INTO results (id, attempt_id, version_no, total_marks) VALUES
    ('b3000000-0000-7000-8000-000000000004', 'b1000000-0000-7000-8000-000000000004', 1, 0.00);
INSERT INTO result_item_marks (result_id, assessment_item_id, awarded_mark, marking_version_id) VALUES
    ('b3000000-0000-7000-8000-000000000004', 'a9200000-0000-7000-8000-000000000031', 0.00, 'a8200000-0000-7000-8000-000000000041');
SET CONSTRAINTS ALL IMMEDIATE;
SET CONSTRAINTS ALL DEFERRED;
CALL pg_temp.expect($q$SELECT (SELECT count(*) FROM v_assessment_scores
                              WHERE enrollment_id = 'a6000000-0000-7000-8000-000000000012' AND assessment_id = 'a9000000-0000-7000-8000-000000000003') = 1
                        AND (SELECT count(*) FROM v_published_assessment_scores
                              WHERE enrollment_id = 'a6000000-0000-7000-8000-000000000012' AND assessment_id = 'a9000000-0000-7000-8000-000000000003') = 0$q$,
    'kết quả chưa công bố: GV thấy điểm được chọn, SV chưa thấy');
UPDATE results SET published_by = 'a1000000-0000-7000-8000-000000000002' WHERE id = 'b3000000-0000-7000-8000-000000000004';
CALL pg_temp.expect($q$SELECT selected_marks = 0 AND attempt_id = 'b1000000-0000-7000-8000-000000000004' AND policy = 'highest'
    FROM v_published_assessment_scores
    WHERE enrollment_id = 'a6000000-0000-7000-8000-000000000012' AND assessment_id = 'a9000000-0000-7000-8000-000000000003'$q$,
    'công bố rồi SV thấy điểm được chọn (điểm 0 khác chưa chấm)');

CALL pg_temp.expect($q$SELECT count(*) = 3 FROM pg_indexes WHERE schemaname = 'public'
    AND indexname IN ('ix_review_requests_attempt', 'ix_notifications_announcement', 'ix_notifications_event')$q$,
    'có chỉ mục cho lịch sử phúc khảo theo lượt và thông báo theo nguồn');

-- ---------------------------------------------------------------- 16. Mở đáp án đề tính điểm (ER7)
-- Đóng đề giữa kỳ sớm; lượt 2 của SV Một được gia hạn nên vẫn đang làm sau giờ đóng
UPDATE assessments SET close_at = statement_timestamp() WHERE id = 'a9000000-0000-7000-8000-000000000001';
CALL pg_temp.expect_fail($$UPDATE assessments SET answers_released_by = 'a1000000-0000-7000-8000-000000000001', answers_released_at = clock_timestamp()
    WHERE id = 'a9000000-0000-7000-8000-000000000001'$$,
    'không mở đáp án khi còn lượt đang làm (lượt được gia hạn quá giờ đóng)', 'assessments_answers_sittings_open');
UPDATE attempts SET status = 'submitted' WHERE id = 'b1000000-0000-7000-8000-000000000003' AND status = 'in_progress';
CALL pg_temp.expect_fail($$INSERT INTO assessment_exceptions (assessment_id, enrollment_id, exception_type, reason, score_policy,
                                               effective_from, effective_until, approved_by) VALUES
        ('a9000000-0000-7000-8000-000000000001', 'a6000000-0000-7000-8000-000000000012', 'extra_attempt', 'Làm bù sau giờ đóng', 'latest',
         now() - interval '1 minute', now() + interval '20 minutes', 'a1000000-0000-7000-8000-000000000001');
    UPDATE assessments SET answers_released_by = 'a1000000-0000-7000-8000-000000000001', answers_released_at = clock_timestamp()
     WHERE id = 'a9000000-0000-7000-8000-000000000001'$$,
    'không mở đáp án khi còn khung thi bù chưa hết hạn', 'assessments_answers_sittings_open');
-- BR18: gia hạn chưa dùng, còn hiệu lực không phải khung thi bù (không mở được lượt sau giờ đóng) nên không chặn mở đáp án
INSERT INTO assessment_exceptions (id, assessment_id, enrollment_id, exception_type, reason, extra_minutes,
                                   effective_from, effective_until, approved_by) VALUES
    ('b2000000-0000-7000-8000-000000000008', 'a9000000-0000-7000-8000-000000000001', 'a6000000-0000-7000-8000-000000000012',
     'time_extension', 'Gia hạn duyệt trước nhưng chưa dùng', 10,
     now() - interval '1 minute', now() + interval '20 minutes', 'a1000000-0000-7000-8000-000000000001');
UPDATE assessments SET answers_released_by = 'a1000000-0000-7000-8000-000000000001', answers_released_at = clock_timestamp()
 WHERE id = 'a9000000-0000-7000-8000-000000000001';
CALL pg_temp.expect($q$SELECT answers_released_at >= close_at FROM assessments WHERE id = 'a9000000-0000-7000-8000-000000000001'$q$,
    'mở đáp án được khi mọi lượt đã chốt và không còn khung thi bù');
CALL pg_temp.expect($q$SELECT a.answers_released_at IS NOT NULL AND EXISTS (
        SELECT 1 FROM assessment_exceptions x WHERE x.assessment_id = a.id AND x.exception_type = 'time_extension'
           AND x.effective_until > now())
    FROM assessments a WHERE a.id = 'a9000000-0000-7000-8000-000000000001'$q$,
    'gia hạn (time_extension) còn hiệu lực không chặn mở đáp án; chỉ khung thi bù extra_attempt mới chặn');
CALL pg_temp.expect_fail($$INSERT INTO assessment_exceptions (assessment_id, enrollment_id, exception_type, reason, score_policy,
                                               effective_from, effective_until, approved_by) VALUES
        ('a9000000-0000-7000-8000-000000000001', 'a6000000-0000-7000-8000-000000000012', 'extra_attempt', 'Làm bù sau khi đã mở đáp án', 'latest',
         now() - interval '1 minute', now() + interval '20 minutes', 'a1000000-0000-7000-8000-000000000001');
    INSERT INTO attempts (enrollment_id, assessment_id, attempt_no) VALUES
        ('a6000000-0000-7000-8000-000000000012', 'a9000000-0000-7000-8000-000000000001', 2)$$,
    'đề tính điểm đã mở đáp án thì không bắt đầu lượt mới', 'attempts_answers_released');

\echo '--- Thống kê đối tượng ---'
SELECT count(*) FILTER (WHERE c.relkind = 'r' AND c.relname <> 'session') AS business_tables,
       count(*) FILTER (WHERE c.relkind = 'v')                             AS views,
       count(*) FILTER (WHERE c.relkind = 'i')                             AS indexes,
       (SELECT count(*) FROM pg_trigger t JOIN pg_class r ON r.oid = t.tgrelid
         JOIN pg_namespace rn ON rn.oid = r.relnamespace
         WHERE rn.nspname = 'public' AND NOT t.tgisinternal)              AS triggers
  FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
 WHERE n.nspname = 'public';

ROLLBACK;
