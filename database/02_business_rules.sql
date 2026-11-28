-- =============================================================================
-- LMS Nhóm 9 — File 02: luật nghiệp vụ liên bảng (trigger PL/pgSQL)
--
-- Các luật dưới đây cần đọc dữ liệu ở bảng khác nên không viết được bằng CHECK;
-- viết bằng FK ghép thì phải lưu lặp cột (vd. class_id trong attempts) và phá
-- 2NF/3NF. Vì vậy chúng được kiểm ở CSDL như hàng rào cuối; service NestJS vẫn
-- kiểm trước để trả thông báo thân thiện.
--
-- Nguyên tắc chung
--   * Server giữ đồng hồ: started_at, deadline_at, finalized_at, saved_at,
--     published_at của đề, reviewed_at/published_at của kết quả, closed_at của yêu cầu
--     xem xét, requested_at của yêu cầu duyệt đề và changed_at của các bảng lịch sử do
--     trigger gán theo giờ server, bỏ qua giá trị client gửi.
--   * Trigger kiểm dòng cha thì khóa dòng cha (FOR SHARE / FOR NO KEY UPDATE)
--     để luật không bị lọt khi hai giao dịch chạy song song (READ COMMITTED).
--   * Cột định danh của dòng là bất biến; muốn đổi thì tạo dòng mới để giữ lịch sử.
--   * Lỗi dùng SQLSTATE 23514 (check_violation); tên luật nằm trong CONSTRAINT,
--     DETAIL và đầu MESSAGE để mọi client (kể cả Prisma) đọc được.
-- =============================================================================
SET client_encoding = 'UTF8';

BEGIN;

CREATE FUNCTION raise_rule(p_rule text, p_message text) RETURNS void
LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION USING ERRCODE = 'check_violation', CONSTRAINT = p_rule,
        MESSAGE = format('[%s] %s', p_rule, p_message), DETAIL = 'rule=' || p_rule;
END $$;

-- -----------------------------------------------------------------------------
-- R0. Hàm dùng chung: cột bất biến, cấm xóa, bảng chỉ ghi thêm, thu hồi quyền một lần
-- -----------------------------------------------------------------------------
CREATE FUNCTION trg_immutable_columns() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
    v_col text;
BEGIN
    FOREACH v_col IN ARRAY TG_ARGV LOOP
        IF to_jsonb(NEW) -> v_col IS DISTINCT FROM to_jsonb(OLD) -> v_col THEN
            PERFORM raise_rule(TG_TABLE_NAME || '_immutable',
                format('Không được sửa %s.%s sau khi tạo; hãy tạo dòng mới', TG_TABLE_NAME, v_col));
        END IF;
    END LOOP;
    RETURN NEW;
END $$;

CREATE FUNCTION trg_no_delete() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    PERFORM raise_rule(TG_TABLE_NAME || '_no_delete',
        format('Không xóa dòng %s; dùng trạng thái hoặc thời điểm kết thúc để giữ lịch sử', TG_TABLE_NAME));
    RETURN NULL;
END $$;

CREATE FUNCTION trg_append_only() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    PERFORM raise_rule(TG_TABLE_NAME || '_append_only',
        format('%s chỉ cho phép ghi thêm (%s bị chặn)', TG_TABLE_NAME, TG_OP));
    RETURN NULL;
END $$;

-- Dòng cấp quyền (vai trò, quyền ngân hàng) chỉ thu hồi một lần, không thu hồi ở tương lai;
-- đã thu hồi thì revoked_at/revoked_by không sửa, không xóa về NULL. Cấp lại = thêm dòng mới.
CREATE FUNCTION trg_revoke_once() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    IF (NEW.revoked_at, NEW.revoked_by) IS DISTINCT FROM (OLD.revoked_at, OLD.revoked_by)
       AND (OLD.revoked_at IS NOT NULL OR NEW.revoked_at > statement_timestamp()) THEN
        PERFORM raise_rule(TG_TABLE_NAME || '_revoked_once',
            format('%s: chỉ thu hồi một lần, tại thời điểm hiện tại hoặc trước đó; muốn cấp lại hãy tạo dòng mới', TG_TABLE_NAME));
    END IF;
    RETURN NEW;
END $$;

CREATE TRIGGER classes_immutable BEFORE UPDATE ON classes
    FOR EACH ROW EXECUTE FUNCTION trg_immutable_columns('course_id', 'term_id');
CREATE TRIGGER user_roles_immutable BEFORE UPDATE ON user_roles
    FOR EACH ROW EXECUTE FUNCTION trg_immutable_columns('user_id', 'role_code', 'granted_by', 'granted_at');
CREATE TRIGGER enrollments_immutable BEFORE UPDATE ON enrollments
    FOR EACH ROW EXECUTE FUNCTION trg_immutable_columns('class_id', 'student_id', 'approved_by', 'enrolled_at');
CREATE TRIGGER teaching_assignments_immutable BEFORE UPDATE ON teaching_assignments
    FOR EACH ROW EXECUTE FUNCTION trg_immutable_columns('class_id', 'lecturer_id', 'teaching_role',
                                                        'can_manage_roster', 'assigned_by', 'valid_from');
CREATE TRIGGER materials_immutable BEFORE UPDATE ON materials
    FOR EACH ROW EXECUTE FUNCTION trg_immutable_columns('course_id');
CREATE TRIGGER material_versions_immutable BEFORE UPDATE ON material_versions
    FOR EACH ROW EXECUTE FUNCTION trg_immutable_columns('material_id', 'version_no', 'storage_key', 'file_name',
                                                        'mime_type', 'size_bytes', 'external_url', 'created_by', 'created_at');
CREATE TRIGGER material_publications_immutable BEFORE UPDATE ON material_publications
    FOR EACH ROW EXECUTE FUNCTION trg_immutable_columns('class_id', 'material_id');
CREATE TRIGGER question_banks_immutable BEFORE UPDATE ON question_banks
    FOR EACH ROW EXECUTE FUNCTION trg_immutable_columns('course_id');
CREATE TRIGGER question_bank_grants_immutable BEFORE UPDATE ON question_bank_grants
    FOR EACH ROW EXECUTE FUNCTION trg_immutable_columns('bank_id', 'lecturer_id', 'permission', 'granted_by', 'granted_at');
CREATE TRIGGER questions_immutable BEFORE UPDATE ON questions
    FOR EACH ROW EXECUTE FUNCTION trg_immutable_columns('bank_id');
CREATE TRIGGER assessment_approvals_immutable BEFORE UPDATE ON assessment_approvals
    FOR EACH ROW EXECUTE FUNCTION trg_immutable_columns('assessment_id', 'requested_by', 'requested_at');
CREATE TRIGGER assessment_exceptions_immutable BEFORE UPDATE ON assessment_exceptions
    FOR EACH ROW EXECUTE FUNCTION trg_immutable_columns('assessment_id', 'enrollment_id', 'exception_type', 'reason', 'extra_minutes',
                                                        'score_policy', 'effective_from', 'effective_until',
                                                        'approved_by', 'approved_at');
CREATE TRIGGER review_requests_immutable BEFORE UPDATE ON review_requests
    FOR EACH ROW EXECUTE FUNCTION trg_immutable_columns('attempt_id', 'assessment_item_id', 'reason', 'submitted_at');
CREATE TRIGGER results_immutable BEFORE UPDATE ON results
    FOR EACH ROW EXECUTE FUNCTION trg_immutable_columns('attempt_id', 'version_no', 'status', 'total_marks', 'basis',
                                                        'regrade_decision_id', 'review_request_id', 'change_reason',
                                                        'created_by', 'created_at');
CREATE TRIGGER announcements_immutable BEFORE UPDATE ON announcements
    FOR EACH ROW EXECUTE FUNCTION trg_immutable_columns('class_id', 'author_id');
CREATE TRIGGER notifications_immutable BEFORE UPDATE ON notifications
    FOR EACH ROW EXECUTE FUNCTION trg_immutable_columns('recipient_id', 'announcement_id', 'event_id', 'created_at');

CREATE TRIGGER user_roles_revoke_once BEFORE UPDATE ON user_roles
    FOR EACH ROW EXECUTE FUNCTION trg_revoke_once();
CREATE TRIGGER question_bank_grants_revoke_once BEFORE UPDATE ON question_bank_grants
    FOR EACH ROW EXECUTE FUNCTION trg_revoke_once();

-- Lịch sử thành viên, quyền và điểm không bị xóa
CREATE TRIGGER user_roles_no_delete           BEFORE DELETE ON user_roles           FOR EACH ROW EXECUTE FUNCTION trg_no_delete();
CREATE TRIGGER enrollments_no_delete          BEFORE DELETE ON enrollments          FOR EACH ROW EXECUTE FUNCTION trg_no_delete();
CREATE TRIGGER teaching_assignments_no_delete BEFORE DELETE ON teaching_assignments FOR EACH ROW EXECUTE FUNCTION trg_no_delete();
CREATE TRIGGER question_bank_grants_no_delete BEFORE DELETE ON question_bank_grants FOR EACH ROW EXECUTE FUNCTION trg_no_delete();
CREATE TRIGGER results_no_delete              BEFORE DELETE ON results              FOR EACH ROW EXECUTE FUNCTION trg_no_delete();

-- Bản ghi học vụ và quyết định không bị xóa kể cả khi chưa có dòng con (ER11, BP4):
-- FK RESTRICT chỉ chặn khi đã có dòng con, nên lượt chưa có câu trả lời, ngoại lệ chưa gắn lượt,
-- lần trình duyệt, yêu cầu xem xét... vẫn xóa được. Muốn bỏ: đề → cancelled, publication → hidden,
-- lượt → cancelled, yêu cầu xem xét → withdrawn.
CREATE TRIGGER attempts_no_delete              BEFORE DELETE ON attempts              FOR EACH ROW EXECUTE FUNCTION trg_no_delete();
CREATE TRIGGER assessment_exceptions_no_delete BEFORE DELETE ON assessment_exceptions FOR EACH ROW EXECUTE FUNCTION trg_no_delete();
CREATE TRIGGER assessment_approvals_no_delete  BEFORE DELETE ON assessment_approvals  FOR EACH ROW EXECUTE FUNCTION trg_no_delete();
CREATE TRIGGER review_requests_no_delete       BEFORE DELETE ON review_requests       FOR EACH ROW EXECUTE FUNCTION trg_no_delete();
CREATE TRIGGER assessments_no_delete           BEFORE DELETE ON assessments           FOR EACH ROW EXECUTE FUNCTION trg_no_delete();
CREATE TRIGGER material_publications_no_delete BEFORE DELETE ON material_publications FOR EACH ROW EXECUTE FUNCTION trg_no_delete();

-- Bảng nhật ký / quyết định chỉ ghi thêm (BP7, ER3, ER9, ER11)
CREATE TRIGGER audit_logs_append_only BEFORE UPDATE OR DELETE ON audit_logs
    FOR EACH ROW EXECUTE FUNCTION trg_append_only();
CREATE TRIGGER enrollment_status_history_append_only BEFORE UPDATE OR DELETE ON enrollment_status_history
    FOR EACH ROW EXECUTE FUNCTION trg_append_only();
CREATE TRIGGER regrade_decisions_append_only BEFORE UPDATE OR DELETE ON regrade_decisions
    FOR EACH ROW EXECUTE FUNCTION trg_append_only();
CREATE TRIGGER exception_attempts_append_only BEFORE UPDATE OR DELETE ON exception_attempts
    FOR EACH ROW EXECUTE FUNCTION trg_append_only();
CREATE TRIGGER result_item_marks_append_only BEFORE UPDATE OR DELETE ON result_item_marks
    FOR EACH ROW EXECUTE FUNCTION trg_append_only();
CREATE TRIGGER audit_logs_no_truncate BEFORE TRUNCATE ON audit_logs
    FOR EACH STATEMENT EXECUTE FUNCTION trg_append_only();
CREATE TRIGGER results_no_truncate BEFORE TRUNCATE ON results
    FOR EACH STATEMENT EXECUTE FUNCTION trg_append_only();
CREATE TRIGGER result_item_marks_no_truncate BEFORE TRUNCATE ON result_item_marks
    FOR EACH STATEMENT EXECUTE FUNCTION trg_append_only();

-- -----------------------------------------------------------------------------
-- R1. Lớp đang active phải có đúng 1 giảng viên phụ trách (ER2).
--     Index unique một phần chặn "nhiều hơn 1"; trigger hoãn tới COMMIT kiểm
--     "ít nhất 1", nên đổi người phụ trách trong cùng giao dịch vẫn hợp lệ.
--     Khóa dòng lớp để "kích hoạt lớp" và "bỏ người phụ trách" chạy song song
--     không cùng lọt qua kiểm tra.
-- -----------------------------------------------------------------------------
CREATE FUNCTION trg_class_has_responsible() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
    v_class  uuid;
    v_status class_status;
BEGIN
    IF TG_TABLE_NAME = 'classes' THEN
        v_class := NEW.id;
    ELSE
        v_class := NEW.class_id;
    END IF;

    SELECT status INTO v_status FROM classes WHERE id = v_class FOR NO KEY UPDATE;
    IF v_status = 'active' AND NOT EXISTS (
        SELECT 1 FROM teaching_assignments
        WHERE class_id = v_class AND teaching_role = 'responsible' AND valid_to IS NULL) THEN
        PERFORM raise_rule('classes_active_has_responsible',
            'Lớp đang hoạt động phải có đúng một giảng viên phụ trách');
    END IF;
    RETURN NULL;
END $$;

CREATE CONSTRAINT TRIGGER classes_active_has_responsible
    AFTER INSERT OR UPDATE OF status ON classes
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW EXECUTE FUNCTION trg_class_has_responsible();

CREATE CONSTRAINT TRIGGER teaching_assignments_keep_responsible
    AFTER INSERT OR UPDATE ON teaching_assignments
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW EXECUTE FUNCTION trg_class_has_responsible();

-- -----------------------------------------------------------------------------
-- R2. Thành viên lớp (ER3, mục 3 Business Description):
--     ghi danh active và phân công đang hiệu lực trong cùng lớp loại trừ nhau;
--     phân công mới phải đang hiệu lực, chỉ đóng một lần và không đóng ở tương lai;
--     trạng thái ghi danh luôn khớp dòng lịch sử mới nhất (kiểm tại COMMIT).
-- -----------------------------------------------------------------------------
CREATE FUNCTION trg_enrollments_exclusive() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    PERFORM 1 FROM classes WHERE id = NEW.class_id FOR NO KEY UPDATE;
    IF NEW.status = 'active' AND EXISTS (
        SELECT 1 FROM teaching_assignments
        WHERE class_id = NEW.class_id AND lecturer_id = NEW.student_id AND valid_to IS NULL) THEN
        PERFORM raise_rule('membership_exclusive',
            'Người này đang được phân công giảng dạy lớp, không thể ghi danh như sinh viên');
    END IF;
    RETURN NEW;
END $$;

CREATE TRIGGER enrollments_exclusive
    BEFORE INSERT OR UPDATE OF status ON enrollments
    FOR EACH ROW EXECUTE FUNCTION trg_enrollments_exclusive();

CREATE FUNCTION trg_teaching_assignments_guard() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    IF TG_OP = 'INSERT' AND NEW.valid_to IS NOT NULL THEN
        PERFORM raise_rule('teaching_assignments_period', 'Phân công mới phải đang hiệu lực (valid_to để trống)');
    END IF;
    IF TG_OP = 'UPDATE' AND NEW.valid_to IS DISTINCT FROM OLD.valid_to
       AND (OLD.valid_to IS NOT NULL OR NEW.valid_to > statement_timestamp()) THEN
        PERFORM raise_rule('teaching_assignments_period',
            'Chỉ đóng phân công đang hiệu lực, tại thời điểm hiện tại hoặc trước đó');
    END IF;

    PERFORM 1 FROM classes WHERE id = NEW.class_id FOR NO KEY UPDATE;
    IF NEW.valid_to IS NULL AND EXISTS (
        SELECT 1 FROM enrollments
        WHERE class_id = NEW.class_id AND student_id = NEW.lecturer_id AND status = 'active') THEN
        PERFORM raise_rule('membership_exclusive',
            'Người này đang là sinh viên active của lớp, không thể phân công giảng dạy');
    END IF;
    RETURN NEW;
END $$;

CREATE TRIGGER teaching_assignments_guard
    BEFORE INSERT OR UPDATE ON teaching_assignments
    FOR EACH ROW EXECUTE FUNCTION trg_teaching_assignments_guard();

CREATE FUNCTION trg_enrollment_history_server_time() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    NEW.changed_at := statement_timestamp();
    RETURN NEW;
END $$;

CREATE TRIGGER enrollment_status_history_server_time
    BEFORE INSERT ON enrollment_status_history
    FOR EACH ROW EXECUTE FUNCTION trg_enrollment_history_server_time();

CREATE FUNCTION trg_enrollment_history_in_sync() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
    v_enrollment uuid;
BEGIN
    IF TG_TABLE_NAME = 'enrollments' THEN
        v_enrollment := NEW.id;
    ELSE
        v_enrollment := NEW.enrollment_id;
    END IF;
    IF (SELECT status FROM enrollments WHERE id = v_enrollment) IS DISTINCT FROM
       (SELECT status FROM enrollment_status_history WHERE enrollment_id = v_enrollment
         ORDER BY changed_at DESC, id DESC LIMIT 1) THEN
        PERFORM raise_rule('enrollments_history_in_sync',
            'Mỗi lần tạo/đổi trạng thái ghi danh phải ghi một dòng enrollment_status_history trong cùng giao dịch');
    END IF;
    RETURN NULL;
END $$;

CREATE CONSTRAINT TRIGGER enrollments_history_in_sync
    AFTER INSERT OR UPDATE OF status ON enrollments
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW EXECUTE FUNCTION trg_enrollment_history_in_sync();

CREATE CONSTRAINT TRIGGER enrollment_status_history_in_sync
    AFTER INSERT ON enrollment_status_history
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW EXECUTE FUNCTION trg_enrollment_history_in_sync();

-- -----------------------------------------------------------------------------
-- R3. Học liệu công bố cho lớp phải thuộc cùng học phần với lớp (ER4).
--     (class_id, material_id) bất biến nên chỉ cần kiểm khi INSERT.
--     Lớp đã đóng chỉ đọc: publication không được chuyển sang published (tạo mới hay cập nhật).
--     Khóa FOR SHARE dòng lớp như R7, nên đóng lớp chạy song song không lọt.
--     Mỗi lần gán/đổi phiên bản công bố phải ghi một dòng material_publication_versions;
--     phiên bản đang công bố luôn khớp dòng lịch sử mới nhất (kiểm tại COMMIT).
-- -----------------------------------------------------------------------------
CREATE FUNCTION trg_material_publications_guard() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
    v_class_status class_status;
BEGIN
    IF TG_OP = 'INSERT' AND NOT EXISTS (
        SELECT 1 FROM classes c JOIN materials m ON m.course_id = c.course_id
        WHERE c.id = NEW.class_id AND m.id = NEW.material_id) THEN
        PERFORM raise_rule('material_publications_same_course',
            'Học liệu phải thuộc cùng học phần với lớp được công bố');
    END IF;
    IF NEW.status = 'published' AND (TG_OP = 'INSERT' OR OLD.status <> 'published') THEN
        SELECT status INTO v_class_status FROM classes WHERE id = NEW.class_id FOR SHARE;
        IF v_class_status = 'closed' THEN
            PERFORM raise_rule('material_publications_class_closed',
                'Lớp đã đóng chỉ đọc: không công bố thêm học liệu');
        END IF;
    END IF;
    RETURN NEW;
END $$;

CREATE TRIGGER material_publications_guard
    BEFORE INSERT OR UPDATE OF status ON material_publications
    FOR EACH ROW EXECUTE FUNCTION trg_material_publications_guard();

-- Lịch sử phiên bản công bố (ER4): giờ đổi do server gán; phiên bản phải thuộc đúng học liệu
-- của publication; bảng chỉ ghi thêm; phiên bản đang công bố luôn khớp dòng lịch sử mới nhất
-- (kiểm tại COMMIT, cùng kiểu với enrollment_status_history).
CREATE FUNCTION trg_material_publication_versions_guard() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    NEW.changed_at := statement_timestamp();
    -- Không thấy publication hoặc phiên bản: để FK báo lỗi
    IF (SELECT material_id FROM material_publications WHERE id = NEW.publication_id)
       <> (SELECT material_id FROM material_versions WHERE id = NEW.material_version_id) THEN
        PERFORM raise_rule('material_publication_versions_same_material',
            'Phiên bản ghi trong lịch sử phải thuộc đúng học liệu của publication');
    END IF;
    RETURN NEW;
END $$;

CREATE TRIGGER material_publication_versions_guard
    BEFORE INSERT ON material_publication_versions
    FOR EACH ROW EXECUTE FUNCTION trg_material_publication_versions_guard();

CREATE TRIGGER material_publication_versions_append_only BEFORE UPDATE OR DELETE ON material_publication_versions
    FOR EACH ROW EXECUTE FUNCTION trg_append_only();

CREATE FUNCTION trg_material_publication_history_in_sync() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
    v_publication uuid;
BEGIN
    IF TG_TABLE_NAME = 'material_publications' THEN
        v_publication := NEW.id;
    ELSE
        v_publication := NEW.publication_id;
    END IF;
    IF (SELECT material_version_id FROM material_publications WHERE id = v_publication) IS DISTINCT FROM
       (SELECT material_version_id FROM material_publication_versions WHERE publication_id = v_publication
         ORDER BY changed_at DESC, id DESC LIMIT 1) THEN
        PERFORM raise_rule('material_publications_history_in_sync',
            'Mỗi lần gán/đổi phiên bản công bố phải ghi một dòng material_publication_versions trong cùng giao dịch');
    END IF;
    RETURN NULL;
END $$;

CREATE CONSTRAINT TRIGGER material_publications_history_in_sync
    AFTER INSERT OR UPDATE OF material_version_id ON material_publications
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW EXECUTE FUNCTION trg_material_publication_history_in_sync();

CREATE CONSTRAINT TRIGGER material_publication_versions_in_sync
    AFTER INSERT ON material_publication_versions
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW EXECUTE FUNCTION trg_material_publication_history_in_sync();

-- -----------------------------------------------------------------------------
-- R4. Phiên bản câu hỏi (ER5, ER7): sinh ra ở draft; khi duyệt phải có đáp án
--     hợp lệ với dạng câu; đã duyệt thì bất biến (chỉ được approved → retired).
-- -----------------------------------------------------------------------------
CREATE FUNCTION trg_question_versions_guard() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
    v_options integer;
    v_correct integer;
    v_answers integer;
BEGIN
    IF TG_OP = 'INSERT' THEN
        IF NEW.status <> 'draft' THEN
            PERFORM raise_rule('question_versions_initial_status', 'Phiên bản câu hỏi mới phải ở trạng thái draft');
        END IF;
        RETURN NEW;
    END IF;
    IF TG_OP = 'DELETE' THEN
        IF OLD.status <> 'draft' THEN
            PERFORM raise_rule('question_versions_immutable',
                'Chỉ xóa được phiên bản câu hỏi đang ở trạng thái draft');
        END IF;
        RETURN OLD;
    END IF;

    IF OLD.status <> 'draft' THEN
        IF (NEW.question_id, NEW.version_no, NEW.question_type, NEW.prompt, NEW.feedback,
            NEW.case_sensitive, NEW.normalize_whitespace, NEW.created_by, NEW.reviewed_by, NEW.reviewed_at)
           IS DISTINCT FROM
           (OLD.question_id, OLD.version_no, OLD.question_type, OLD.prompt, OLD.feedback,
            OLD.case_sensitive, OLD.normalize_whitespace, OLD.created_by, OLD.reviewed_by, OLD.reviewed_at) THEN
            PERFORM raise_rule('question_versions_immutable',
                'Phiên bản câu hỏi đã duyệt không được sửa; hãy tạo phiên bản mới');
        END IF;
        IF NEW.status <> OLD.status AND NOT (OLD.status = 'approved' AND NEW.status = 'retired') THEN
            PERFORM raise_rule('question_versions_status_transition',
                format('Không cho phép chuyển %s → %s', OLD.status, NEW.status));
        END IF;
        RETURN NEW;
    END IF;

    -- BR17: người soạn là bất biến ngay từ draft; nếu không, có thể gán người soạn khác rồi tự duyệt
    IF NEW.created_by IS DISTINCT FROM OLD.created_by THEN
        PERFORM raise_rule('question_versions_author_immutable',
            'Không được đổi người soạn của phiên bản câu hỏi');
    END IF;

    IF NEW.status = 'approved' THEN
        SELECT count(*), count(*) FILTER (WHERE is_correct)
          INTO v_options, v_correct
          FROM question_options WHERE question_version_id = NEW.id;
        SELECT count(*) INTO v_answers
          FROM question_accepted_answers WHERE question_version_id = NEW.id;
        IF (NEW.question_type = 'single_choice'   AND (v_options < 2 OR v_correct <> 1 OR v_answers > 0))
        OR (NEW.question_type = 'multiple_choice' AND (v_options < 2 OR v_correct < 1 OR v_answers > 0))
        OR (NEW.question_type = 'true_false'      AND (v_options <> 2 OR v_correct <> 1 OR v_answers > 0))
        OR (NEW.question_type = 'fill_blank'      AND (v_answers < 1 OR v_options > 0)) THEN
            PERFORM raise_rule('question_versions_answer_key',
                'Phương án/đáp án chưa hợp lệ với dạng câu hỏi nên chưa thể duyệt');
        END IF;
    END IF;
    RETURN NEW;
END $$;

CREATE TRIGGER question_versions_guard
    BEFORE INSERT OR UPDATE OR DELETE ON question_versions
    FOR EACH ROW EXECUTE FUNCTION trg_question_versions_guard();

-- Phương án / đáp án chấp nhận chỉ sửa được khi phiên bản còn draft.
-- FOR SHARE dòng phiên bản: việc duyệt chạy song song phải chờ, rồi đếm lại đáp án.
CREATE FUNCTION trg_answer_key_lock() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
    v_version uuid;
    v_status  question_version_status;
BEGIN
    FOREACH v_version IN ARRAY CASE TG_OP
        WHEN 'INSERT' THEN ARRAY[NEW.question_version_id]
        WHEN 'DELETE' THEN ARRAY[OLD.question_version_id]
        ELSE ARRAY[OLD.question_version_id, NEW.question_version_id] END
    LOOP
        -- Không thấy dòng cha: phiên bản draft đang bị xóa dây chuyền → cho qua
        SELECT status INTO v_status FROM question_versions WHERE id = v_version FOR SHARE;
        IF v_status <> 'draft' THEN
            PERFORM raise_rule('question_versions_immutable',
                'Đáp án của phiên bản câu hỏi đã duyệt không được sửa');
        END IF;
    END LOOP;
    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    END IF;
    RETURN NEW;
END $$;

CREATE TRIGGER question_options_lock
    BEFORE INSERT OR UPDATE OR DELETE ON question_options
    FOR EACH ROW EXECUTE FUNCTION trg_answer_key_lock();

CREATE TRIGGER question_accepted_answers_lock
    BEFORE INSERT OR UPDATE OR DELETE ON question_accepted_answers
    FOR EACH ROW EXECUTE FUNCTION trg_answer_key_lock();

-- -----------------------------------------------------------------------------
-- R5. Vòng đời đề kiểm tra (ER6, ER7, tab Notes)
--     Đề GK/CK (purpose midterm, final): draft → pending_approval → approved → published,
--       do trưởng bộ môn duyệt (BR21).
--     Đề khác (quiz tuần, luyện tập, other): draft → published, không qua bước duyệt.
--     published → cancelled;  không quay ngược sau công bố.
--     Lớp đã đóng chỉ đọc: không công bố đề (khóa FOR SHARE dòng lớp như R7).
--     Mỗi lần vào pending_approval phải có yêu cầu duyệt đang chờ; quyết định chỉ
--     được đưa ra khi đề đang chờ duyệt → không thể dùng lại một lần duyệt cũ.
--     Giờ trình duyệt do server gán và tăng dần theo từng đề; yêu cầu duyệt không xóa được (R0).
--     Đang chờ duyệt/đã duyệt: khóa tiêu đề, hướng dẫn, giờ mở/đóng, thời lượng.
--     published_by/published_at gán một lần lúc công bố. Đề thay thế: cùng lớp, không tạo vòng.
--     Mở đáp án đề tính điểm: không còn lượt đang làm, không còn khung thi bù (extra_attempt)
--     chưa hết hạn.
-- -----------------------------------------------------------------------------
CREATE FUNCTION trg_assessments_guard() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
    v_transition   text;
    v_latest       approval_status;
    v_class        uuid;
    v_class_status class_status;
    v_next         uuid;
    v_hops         integer := 0;
BEGIN
    -- Đề thay thế (ER7) phải cùng lớp với đề gốc và chuỗi thay thế không tạo vòng
    IF NEW.replaces_assessment_id IS NOT NULL
       AND (TG_OP = 'INSERT' OR NEW.replaces_assessment_id IS DISTINCT FROM OLD.replaces_assessment_id) THEN
        SELECT class_id INTO v_class FROM assessments WHERE id = NEW.replaces_assessment_id;
        IF FOUND AND v_class <> NEW.class_id THEN   -- không thấy đề gốc: để FK báo lỗi
            PERFORM raise_rule('assessments_replaces_same_class', 'Đề thay thế phải thuộc cùng lớp với đề gốc');
        END IF;
        v_next := NEW.replaces_assessment_id;
        WHILE v_next IS NOT NULL LOOP
            v_hops := v_hops + 1;
            IF v_next = NEW.id OR v_hops > 1000 THEN
                PERFORM raise_rule('assessments_replaces_cycle', 'Quan hệ thay thế đề không được tạo vòng');
            END IF;
            SELECT replaces_assessment_id INTO v_next FROM assessments WHERE id = v_next;
        END LOOP;
    END IF;

    IF TG_OP = 'INSERT' THEN
        IF NEW.status <> 'draft' THEN
            PERFORM raise_rule('assessments_initial_status', 'Đề mới tạo phải ở trạng thái draft');
        END IF;
        IF NEW.published_at IS NOT NULL OR NEW.published_by IS NOT NULL THEN
            PERFORM raise_rule('assessments_published_once', 'published_by/published_at chỉ được gán đúng lúc công bố đề');
        END IF;
        RETURN NEW;
    END IF;

    IF NEW.class_id <> OLD.class_id THEN
        PERFORM raise_rule('assessments_class_immutable', 'Không được chuyển đề sang lớp khác');
    END IF;
    -- Người/giờ công bố: gán đúng một lần, ngay trong câu lệnh chuyển sang published; sau đó không sửa
    IF (OLD.published_at IS NOT NULL
        AND (NEW.published_at, NEW.published_by) IS DISTINCT FROM (OLD.published_at, OLD.published_by))
       OR (OLD.published_at IS NULL
           AND (NEW.published_at IS NOT NULL OR NEW.published_by IS NOT NULL)
           AND NOT (NEW.status = 'published' AND OLD.status <> 'published')) THEN
        PERFORM raise_rule('assessments_published_once',
            'published_by/published_at chỉ được gán một lần, đúng lúc công bố đề');
    END IF;
    IF OLD.status <> 'draft'
       AND (NEW.kind, NEW.purpose, NEW.max_attempts, NEW.score_policy)
           IS DISTINCT FROM (OLD.kind, OLD.purpose, OLD.max_attempts, OLD.score_policy) THEN
        PERFORM raise_rule('assessments_config_locked',
            'Đề đã trình duyệt/công bố: thay đổi cấu hình phải qua đề thay thế hoặc ngoại lệ');
    END IF;
    -- Đang chờ duyệt / đã duyệt: nội dung trưởng bộ môn xem phải giữ nguyên tới khi công bố
    -- (kể cả ngay trong câu lệnh công bố). Muốn sửa: đưa đề về draft rồi trình duyệt lại.
    IF OLD.status IN ('pending_approval', 'approved')
       AND (NEW.title, NEW.instructions, NEW.open_at, NEW.close_at, NEW.duration_minutes)
           IS DISTINCT FROM (OLD.title, OLD.instructions, OLD.open_at, OLD.close_at, OLD.duration_minutes) THEN
        PERFORM raise_rule('assessments_under_approval_locked',
            'Đề đang chờ duyệt/đã duyệt: không sửa tiêu đề, hướng dẫn, giờ mở/đóng, thời lượng; hãy đưa về draft và trình duyệt lại');
    END IF;
    -- Mở đáp án đề tính điểm (ER7): mọi lượt phải đã chốt và không còn khung thi bù chưa hết hạn.
    -- CHECK chỉ so với close_at, trong khi gia hạn/thi bù đẩy deadline của lượt qua giờ đóng.
    -- Chỉ extra_attempt mở được khung thi bù (BR18); time_extension không cho bắt đầu lượt sau
    -- giờ đóng, còn lượt đang được gia hạn thì đã tính ở điều kiện "còn lượt đang làm".
    -- UPDATE này giữ khóa dòng đề; lượt mới bắt đầu song song (FOR SHARE dòng đề trong R7) phải chờ,
    -- rồi bị chặn bởi luật attempts_answers_released.
    IF NEW.kind = 'assessed' AND NEW.answers_released_at IS NOT NULL
       AND NEW.answers_released_at IS DISTINCT FROM OLD.answers_released_at
       AND (EXISTS (SELECT 1 FROM attempts WHERE assessment_id = NEW.id AND status = 'in_progress')
            OR EXISTS (SELECT 1 FROM assessment_exceptions
                        WHERE assessment_id = NEW.id
                          AND exception_type = 'extra_attempt'
                          AND effective_until > statement_timestamp())) THEN
        PERFORM raise_rule('assessments_answers_sittings_open',
            'Chưa mở đáp án được: còn lượt đang làm hoặc còn khung thi bù chưa hết hạn');
    END IF;

    IF NEW.status <> OLD.status THEN
        v_transition := OLD.status::text || '>' || NEW.status::text;
        IF v_transition NOT IN (
            'draft>pending_approval', 'draft>published', 'draft>cancelled',
            'pending_approval>draft', 'pending_approval>approved',
            'approved>draft', 'approved>published', 'approved>cancelled',
            'published>cancelled') THEN
            PERFORM raise_rule('assessments_status_transition',
                format('Không cho phép chuyển trạng thái đề %s', v_transition));
        END IF;
        IF NEW.status IN ('pending_approval', 'published')
           AND NOT EXISTS (SELECT 1 FROM assessment_items WHERE assessment_id = NEW.id) THEN
            PERFORM raise_rule('assessments_have_items', 'Đề trình duyệt/công bố phải có ít nhất một câu');
        END IF;
        IF NEW.status = 'pending_approval' AND NOT EXISTS (
            SELECT 1 FROM assessment_approvals WHERE assessment_id = NEW.id AND status = 'pending') THEN
            PERFORM raise_rule('assessments_need_request',
                'Phải tạo yêu cầu duyệt (assessment_approvals, pending) trước khi chuyển sang chờ duyệt');
        END IF;
        IF NEW.status = 'approved' THEN
            SELECT status INTO v_latest
              FROM assessment_approvals WHERE assessment_id = NEW.id
             ORDER BY requested_at DESC, id DESC LIMIT 1;
            IF v_latest IS DISTINCT FROM 'approved' THEN
                PERFORM raise_rule('assessments_need_approval', 'Lần trình duyệt gần nhất chưa được duyệt');
            END IF;
        END IF;
        IF NEW.status = 'published' THEN
            IF NEW.purpose IN ('midterm', 'final') AND OLD.status <> 'approved' THEN
                PERFORM raise_rule('assessments_need_approval',
                    'Đề giữa kỳ/cuối kỳ phải được trưởng bộ môn duyệt trước khi công bố');
            END IF;
            -- Lớp đã đóng chỉ đọc: không công bố thêm đề. FOR SHARE dòng lớp: đóng lớp chạy song song
            -- phải chờ (hoặc câu lệnh này chờ rồi đọc trạng thái mới nhất).
            SELECT status INTO v_class_status FROM classes WHERE id = NEW.class_id FOR SHARE;
            IF v_class_status = 'closed' THEN
                PERFORM raise_rule('assessments_class_closed', 'Lớp đã đóng chỉ đọc: không công bố thêm đề');
            END IF;
            NEW.published_at := statement_timestamp();
        END IF;
    END IF;
    RETURN NEW;
END $$;

CREATE TRIGGER assessments_guard
    BEFORE INSERT OR UPDATE ON assessments
    FOR EACH ROW EXECUTE FUNCTION trg_assessments_guard();

-- Yêu cầu duyệt sinh ra ở pending khi đề còn draft/chờ duyệt và chỉ cho đề GK/CK (BR21); chỉ trưởng
-- bộ môn quản lý học phần được quyết định, và chỉ khi đề đang chờ duyệt; quyết định đã chốt là bất biến.
CREATE FUNCTION trg_assessment_approvals_guard() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
    v_status  assessment_status;
    v_purpose assessment_purpose;
    v_leader  uuid;
BEGIN
    SELECT a.status, a.purpose, d.leader_id INTO v_status, v_purpose, v_leader
      FROM assessments a
      JOIN classes c     ON c.id = a.class_id
      JOIN courses co    ON co.id = c.course_id
      JOIN departments d ON d.id = co.department_id
     WHERE a.id = NEW.assessment_id
       FOR SHARE OF a;

    IF TG_OP = 'INSERT' THEN
        IF NEW.status <> 'pending' THEN
            PERFORM raise_rule('assessment_approvals_initial_status', 'Yêu cầu duyệt mới phải ở trạng thái pending');
        END IF;
        IF v_purpose NOT IN ('midterm', 'final') THEN
            PERFORM raise_rule('assessment_approvals_exam_only',
                'Chỉ đề giữa kỳ/cuối kỳ mới trình trưởng bộ môn duyệt; đề khác công bố thẳng');
        END IF;
        IF v_status NOT IN ('draft', 'pending_approval') THEN
            PERFORM raise_rule('assessment_approvals_state', 'Chỉ trình duyệt đề đang draft hoặc đang chờ duyệt');
        END IF;
        -- Giờ trình do server gán và phải sau mọi yêu cầu trước của đề: "lần trình duyệt gần nhất"
        -- (R5) luôn xác định duy nhất, client không ghi lùi ngày để dùng lại một lần duyệt cũ.
        NEW.requested_at := statement_timestamp();
        IF EXISTS (SELECT 1 FROM assessment_approvals
                    WHERE assessment_id = NEW.assessment_id AND requested_at >= NEW.requested_at) THEN
            PERFORM raise_rule('assessment_approvals_order',
                'Yêu cầu duyệt mới phải được tạo ở một câu lệnh riêng, sau mọi yêu cầu trước của đề');
        END IF;
        RETURN NEW;
    END IF;

    IF OLD.status <> 'pending' THEN
        PERFORM raise_rule('assessment_approvals_final', 'Quyết định duyệt đề đã chốt, không sửa được');
    END IF;
    IF NEW.status <> 'pending' THEN
        IF v_status <> 'pending_approval' THEN
            PERFORM raise_rule('assessment_approvals_state', 'Chỉ quyết định duyệt khi đề đang ở trạng thái chờ duyệt');
        END IF;
        IF v_leader IS DISTINCT FROM NEW.decided_by THEN
            PERFORM raise_rule('assessment_approvals_leader',
                'Chỉ trưởng bộ môn quản lý học phần được duyệt/từ chối đề');
        END IF;
    END IF;
    RETURN NEW;
END $$;

CREATE TRIGGER assessment_approvals_guard
    BEFORE INSERT OR UPDATE ON assessment_approvals
    FOR EACH ROW EXECUTE FUNCTION trg_assessment_approvals_guard();

-- -----------------------------------------------------------------------------
-- R6. Câu trong đề: chỉ sửa khi đề còn draft (khóa FOR SHARE dòng đề để không lọt
--     khi công bố song song); phiên bản phải đã duyệt và cùng học phần (ER6, ER7).
-- -----------------------------------------------------------------------------
CREATE FUNCTION trg_assessment_items_guard() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
    v_assessment uuid;
    v_status     assessment_status;
    v_course     uuid;
BEGIN
    FOREACH v_assessment IN ARRAY CASE TG_OP
        WHEN 'INSERT' THEN ARRAY[NEW.assessment_id]
        WHEN 'DELETE' THEN ARRAY[OLD.assessment_id]
        ELSE ARRAY[OLD.assessment_id, NEW.assessment_id] END
    LOOP
        SELECT status INTO v_status FROM assessments WHERE id = v_assessment FOR SHARE;
        IF v_status <> 'draft' THEN
            PERFORM raise_rule('assessment_items_locked',
                'Bộ câu hỏi đã cố định khi trình duyệt/công bố; muốn đổi phải tạo đề thay thế');
        END IF;
    END LOOP;
    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    END IF;

    SELECT c.course_id INTO v_course
      FROM assessments a JOIN classes c ON c.id = a.class_id
     WHERE a.id = NEW.assessment_id;
    IF NOT EXISTS (
        SELECT 1
          FROM question_versions qv
          JOIN questions q       ON q.id = qv.question_id
          JOIN question_banks qb ON qb.id = q.bank_id
         WHERE qv.id = NEW.question_version_id
           AND qv.status = 'approved'
           AND qb.course_id = v_course) THEN
        PERFORM raise_rule('assessment_items_version',
            'Câu hỏi phải là phiên bản đã duyệt, thuộc ngân hàng của cùng học phần');
    END IF;
    RETURN NEW;
END $$;

CREATE TRIGGER assessment_items_guard
    BEFORE INSERT OR UPDATE OR DELETE ON assessment_items
    FOR EACH ROW EXECUTE FUNCTION trg_assessment_items_guard();

-- -----------------------------------------------------------------------------
-- R7. Lượt làm bài (ER8, ER11, BR5, BR6, mục 5 tài liệu pipeline). Server giữ đồng hồ:
--     started_at = giờ server; deadline = min(bắt đầu + thời lượng, giờ đóng hoặc hạn
--     của khung thi bù), sau đó cộng các ngoại lệ gia hạn (qua exception_attempts).
--     Khung thi bù chỉ đến từ ngoại lệ extra_attempt (BR18); time_extension không mở lượt ngoài giờ.
--     Deadline chỉ đổi qua ngoại lệ; lượt đã chốt thì finalized_at không đổi nữa.
--     Khi bắt đầu lượt: khóa FOR SHARE dòng ghi danh, dòng lớp và dòng đề; đề tính điểm
--     đã mở đáp án thì không bắt đầu lượt mới.
-- -----------------------------------------------------------------------------
CREATE FUNCTION trg_attempts_guard() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
    v_enr_class    uuid;
    v_enr_status   enrollment_status;
    v_class_status class_status;
    v_class        uuid;
    v_status       assessment_status;
    v_max          smallint;
    v_duration     integer;
    v_open         timestamptz;
    v_close        timestamptz;
    v_bound        timestamptz;
    v_extra        integer;
    v_transition   text;
    v_kind         assessment_kind;
    v_answers_released timestamptz;
BEGIN
    IF TG_OP = 'UPDATE' THEN
        IF (NEW.enrollment_id, NEW.assessment_id, NEW.attempt_no, NEW.started_at)
           IS DISTINCT FROM (OLD.enrollment_id, OLD.assessment_id, OLD.attempt_no, OLD.started_at) THEN
            PERFORM raise_rule('attempts_identity_immutable',
                'Không được đổi enrollment, đề, số thứ tự hoặc giờ bắt đầu của lượt làm');
        END IF;
        IF NEW.deadline_at <> OLD.deadline_at
           AND (pg_trigger_depth() < 2 OR OLD.status <> 'in_progress') THEN
            PERFORM raise_rule('attempts_deadline_locked',
                'Deadline chỉ đổi qua ngoại lệ gia hạn gắn vào lượt đang làm');
        END IF;
        IF OLD.status <> 'in_progress' AND NEW.finalized_at IS DISTINCT FROM OLD.finalized_at THEN
            PERFORM raise_rule('attempts_finalized_once', 'Lượt đã chốt: không ghi lại thời điểm chốt');
        END IF;
        IF NEW.status <> OLD.status THEN
            v_transition := OLD.status::text || '>' || NEW.status::text;
            IF v_transition NOT IN (
                'in_progress>submitted', 'in_progress>auto_submitted', 'in_progress>cancelled',
                'submitted>cancelled', 'auto_submitted>cancelled') THEN
                PERFORM raise_rule('attempts_status_transition',
                    format('Không cho phép chuyển trạng thái lượt làm %s', v_transition));
            END IF;
            IF NEW.status = 'auto_submitted' AND statement_timestamp() < OLD.deadline_at THEN
                PERFORM raise_rule('attempts_status_transition', 'Chỉ tự nộp lượt đã quá deadline');
            END IF;
            IF OLD.status = 'in_progress' THEN
                NEW.finalized_at := statement_timestamp();
            END IF;
        END IF;
        RETURN NEW;
    END IF;

    NEW.started_at := statement_timestamp();
    -- FOR SHARE cả dòng ghi danh và dòng lớp: đình chỉ ghi danh / đóng lớp chạy song song phải chờ
    -- (hoặc lượt này chờ rồi đọc trạng thái mới nhất), không lọt lượt bắt đầu sau quyết định đó.
    SELECT e.class_id, e.status, c.status INTO v_enr_class, v_enr_status, v_class_status
      FROM enrollments e JOIN classes c ON c.id = e.class_id
     WHERE e.id = NEW.enrollment_id
       FOR SHARE OF e, c;
    SELECT class_id, status, max_attempts, duration_minutes, open_at, close_at, kind, answers_released_at
      INTO v_class, v_status, v_max, v_duration, v_open, v_close, v_kind, v_answers_released
      FROM assessments WHERE id = NEW.assessment_id FOR SHARE;

    IF v_enr_class IS DISTINCT FROM v_class THEN
        PERFORM raise_rule('attempts_same_class', 'Enrollment và đề kiểm tra phải thuộc cùng một lớp');
    END IF;
    IF v_class_status IS DISTINCT FROM 'active' THEN
        PERFORM raise_rule('attempts_class_active', 'Lớp không còn hoạt động');
    END IF;
    IF v_enr_status IS DISTINCT FROM 'active' THEN
        PERFORM raise_rule('attempts_active_enrollment', 'Chỉ ghi danh đang active mới được bắt đầu lượt mới');
    END IF;
    IF v_status IS DISTINCT FROM 'published' THEN
        PERFORM raise_rule('attempts_published_assessment', 'Đề chưa công bố hoặc đã hủy');
    END IF;
    IF v_kind = 'assessed' AND v_answers_released IS NOT NULL THEN
        PERFORM raise_rule('attempts_answers_released', 'Đề tính điểm đã mở đáp án: không bắt đầu lượt mới');
    END IF;
    IF NEW.status <> 'in_progress' OR NEW.finalized_at IS NOT NULL THEN
        PERFORM raise_rule('attempts_initial_status', 'Lượt làm mới phải ở trạng thái in_progress');
    END IF;

    SELECT count(*) INTO v_extra
      FROM assessment_exceptions
     WHERE assessment_id = NEW.assessment_id AND enrollment_id = NEW.enrollment_id
       AND exception_type = 'extra_attempt';
    IF NEW.attempt_no > v_max + v_extra THEN
        PERFORM raise_rule('attempts_limit', 'Đã dùng hết số lượt làm được phép');
    END IF;

    IF NEW.started_at >= v_open AND NEW.started_at < v_close THEN
        v_bound := v_close;
    ELSE
        -- Ngoài giờ mở đề: chỉ được bắt đầu trong khung thi bù có thời hạn rõ ràng. Thi bù chỉ cấp
        -- bằng ngoại lệ extra_attempt (BR18); time_extension chỉ cộng phút cho lượt bắt đầu trong giờ mở đề.
        SELECT max(effective_until) INTO v_bound
          FROM assessment_exceptions
         WHERE assessment_id = NEW.assessment_id AND enrollment_id = NEW.enrollment_id
           AND exception_type = 'extra_attempt'
           AND effective_from <= NEW.started_at AND effective_until > NEW.started_at;
        IF v_bound IS NULL THEN
            PERFORM raise_rule('attempts_window', 'Ngoài thời gian mở đề và không có khung thi bù hiệu lực');
        END IF;
    END IF;
    NEW.deadline_at := LEAST(NEW.started_at + make_interval(mins => v_duration), v_bound);
    RETURN NEW;
END $$;

CREATE TRIGGER attempts_guard
    BEFORE INSERT OR UPDATE ON attempts
    FOR EACH ROW EXECUTE FUNCTION trg_attempts_guard();

-- Áp tự động các ngoại lệ gia hạn chưa dùng, đang hiệu lực lúc bắt đầu lượt
CREATE FUNCTION trg_attempts_apply_extensions() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    INSERT INTO exception_attempts (exception_id, attempt_id)
    SELECT x.id, NEW.id
      FROM assessment_exceptions x
     WHERE x.assessment_id = NEW.assessment_id AND x.enrollment_id = NEW.enrollment_id
       AND x.exception_type = 'time_extension'
       AND (x.effective_from IS NULL OR x.effective_from <= NEW.started_at)
       AND (x.effective_until IS NULL OR x.effective_until > NEW.started_at)
       AND NOT EXISTS (SELECT 1 FROM exception_attempts ea WHERE ea.exception_id = x.id);
    RETURN NULL;
END $$;

CREATE TRIGGER attempts_apply_extensions
    AFTER INSERT ON attempts
    FOR EACH ROW EXECUTE FUNCTION trg_attempts_apply_extensions();

-- -----------------------------------------------------------------------------
-- R8. Autosave câu trả lời (ER8 + mục 5 tài liệu pipeline):
--     chỉ ghi khi lượt còn in_progress và chưa quá deadline theo giờ server;
--     item thuộc đúng đề của lượt; phương án thuộc đúng phiên bản câu hỏi;
--     câu multiple_choice không dùng selected_option_id mà dùng bảng response_options;
--     revision không tăng = request cũ/gửi lặp → bỏ qua (không ghi đè, không lỗi);
--     không xóa (xóa câu trả lời = đặt NULL với revision mới), nên request cũ không
--     thể "hồi sinh" sau khi xóa. FOR SHARE: nếu nộp bài/job đang chốt lượt thì
--     chờ, rồi đọc trạng thái mới nhất.
-- -----------------------------------------------------------------------------
CREATE FUNCTION trg_responses_guard() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
    v_status      attempt_status;
    v_deadline    timestamptz;
    v_assessment  uuid;
    v_item_assess uuid;
    v_version     uuid;
    v_type        question_type;
BEGIN
    IF TG_OP = 'DELETE' THEN
        PERFORM raise_rule('responses_no_delete', 'Không xóa câu trả lời; muốn bỏ chọn hãy lưu NULL với revision mới');
    END IF;

    SELECT status, deadline_at, assessment_id INTO v_status, v_deadline, v_assessment
      FROM attempts WHERE id = NEW.attempt_id FOR SHARE;
    IF v_status IS DISTINCT FROM 'in_progress' OR statement_timestamp() > v_deadline THEN
        PERFORM raise_rule('responses_attempt_open', 'Lượt làm đã chốt hoặc đã quá deadline');
    END IF;

    IF TG_OP = 'UPDATE' THEN
        IF (NEW.attempt_id, NEW.assessment_item_id) IS DISTINCT FROM (OLD.attempt_id, OLD.assessment_item_id) THEN
            PERFORM raise_rule('responses_identity_immutable', 'Không được chuyển câu trả lời sang lượt/câu khác');
        END IF;
        IF NEW.revision <= OLD.revision THEN
            RETURN NULL;
        END IF;
    END IF;

    SELECT ai.assessment_id, ai.question_version_id, qv.question_type
      INTO v_item_assess, v_version, v_type
      FROM assessment_items ai JOIN question_versions qv ON qv.id = ai.question_version_id
     WHERE ai.id = NEW.assessment_item_id;
    IF v_item_assess IS DISTINCT FROM v_assessment THEN
        PERFORM raise_rule('responses_item_in_assessment', 'Câu hỏi không thuộc đề của lượt làm này');
    END IF;
    IF NEW.selected_option_id IS NOT NULL AND (v_type IN ('fill_blank', 'multiple_choice') OR NOT EXISTS (
        SELECT 1 FROM question_options
         WHERE id = NEW.selected_option_id AND question_version_id = v_version)) THEN
        PERFORM raise_rule('responses_option_in_version',
            'Phương án không thuộc phiên bản câu hỏi của item, hoặc dạng câu không nhận một phương án đơn');
    END IF;
    IF NEW.text_answer IS NOT NULL AND v_type <> 'fill_blank' THEN
        PERFORM raise_rule('responses_text_for_fill_blank', 'Chỉ câu điền khuyết mới nhận câu trả lời dạng chữ');
    END IF;

    NEW.saved_at := statement_timestamp();   -- "Đã lưu" theo giờ server
    RETURN NEW;
END $$;

CREATE TRIGGER responses_guard
    BEFORE INSERT OR UPDATE OR DELETE ON responses
    FOR EACH ROW EXECUTE FUNCTION trg_responses_guard();

-- Phương án đã chọn của câu multiple_choice: chỉ thêm hoặc xóa khi lượt còn in_progress và
-- chưa quá deadline (khóa FOR SHARE như responses); item phải là câu multiple_choice và
-- phương án thuộc đúng phiên bản câu hỏi của item. Dòng không được sửa: đổi lựa chọn = xóa + thêm.
-- Bảng này không có revision: ứng dụng chỉ thay tập phương án trong cùng giao dịch mà dòng
-- responses của câu đó thật sự được ghi (request cũ bị R8 bỏ qua thì không đụng tới bảng này).
CREATE FUNCTION trg_response_options_guard() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
    v_attempt  uuid;
    v_status   attempt_status;
    v_deadline timestamptz;
    v_version  uuid;
    v_type     question_type;
BEGIN
    IF TG_OP = 'UPDATE' THEN
        PERFORM raise_rule('response_options_no_update',
            'Không sửa dòng phương án đã chọn; đổi lựa chọn bằng cách xóa và thêm dòng');
    END IF;

    v_attempt := CASE WHEN TG_OP = 'DELETE' THEN OLD.attempt_id ELSE NEW.attempt_id END;
    SELECT status, deadline_at INTO v_status, v_deadline
      FROM attempts WHERE id = v_attempt FOR SHARE;
    IF v_status IS DISTINCT FROM 'in_progress' OR statement_timestamp() > v_deadline THEN
        PERFORM raise_rule('response_options_attempt_open', 'Lượt làm đã chốt hoặc đã quá deadline');
    END IF;
    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    END IF;

    SELECT ai.question_version_id, qv.question_type INTO v_version, v_type
      FROM assessment_items ai JOIN question_versions qv ON qv.id = ai.question_version_id
     WHERE ai.id = NEW.assessment_item_id;
    IF v_type IS DISTINCT FROM 'multiple_choice' THEN
        PERFORM raise_rule('response_options_multiple_choice_only',
            'Chỉ câu nhiều đáp án mới có các phương án đã chọn');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM question_options
                    WHERE id = NEW.option_id AND question_version_id = v_version) THEN
        PERFORM raise_rule('response_options_option_in_version',
            'Phương án không thuộc phiên bản câu hỏi của item');
    END IF;
    RETURN NEW;
END $$;

CREATE TRIGGER response_options_guard
    BEFORE INSERT OR UPDATE OR DELETE ON response_options
    FOR EACH ROW EXECUTE FUNCTION trg_response_options_guard();

-- -----------------------------------------------------------------------------
-- R9. Ngoại lệ (ER11). Liên kết exception_attempts có hiệu lực theo loại:
--       time_extension → cộng extra_minutes vào deadline của lượt đang làm (không mở khung thi bù);
--       cancellation   → hủy lượt (in_progress/đã nộp → cancelled);
--       extra_attempt  → lượt được liên kết là lượt bị thay thế (không tính điểm).
-- -----------------------------------------------------------------------------
CREATE FUNCTION trg_assessment_exceptions_guard() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM enrollments e JOIN assessments a ON a.class_id = e.class_id
         WHERE e.id = NEW.enrollment_id AND a.id = NEW.assessment_id) THEN
        PERFORM raise_rule('assessment_exceptions_same_class', 'Ngoại lệ phải cho một enrollment thuộc lớp của đề');
    END IF;
    RETURN NEW;
END $$;

CREATE TRIGGER assessment_exceptions_guard
    BEFORE INSERT ON assessment_exceptions
    FOR EACH ROW EXECUTE FUNCTION trg_assessment_exceptions_guard();

CREATE FUNCTION trg_exception_attempts_guard() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
    v_type   exception_type;
    v_status attempt_status;
BEGIN
    SELECT x.exception_type, t.status INTO v_type, v_status
      FROM assessment_exceptions x
      JOIN attempts t ON t.enrollment_id = x.enrollment_id AND t.assessment_id = x.assessment_id
     WHERE x.id = NEW.exception_id AND t.id = NEW.attempt_id
       FOR NO KEY UPDATE OF t;
    IF NOT FOUND THEN
        PERFORM raise_rule('exception_attempts_match', 'Lượt làm không thuộc enrollment/đề của ngoại lệ');
    END IF;
    IF (v_type = 'time_extension' AND v_status <> 'in_progress')
    OR (v_type = 'cancellation'   AND v_status =  'cancelled')
    OR (v_type = 'extra_attempt'  AND v_status NOT IN ('submitted', 'auto_submitted')) THEN
        PERFORM raise_rule('exception_attempts_state',
            format('Không áp ngoại lệ %s cho lượt đang ở trạng thái %s', v_type, v_status));
    END IF;
    RETURN NEW;
END $$;

CREATE TRIGGER exception_attempts_guard
    BEFORE INSERT ON exception_attempts
    FOR EACH ROW EXECUTE FUNCTION trg_exception_attempts_guard();

CREATE FUNCTION trg_exception_attempts_apply() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
    v_type    exception_type;
    v_minutes integer;
BEGIN
    SELECT exception_type, extra_minutes INTO v_type, v_minutes
      FROM assessment_exceptions WHERE id = NEW.exception_id;
    IF v_type = 'time_extension' THEN
        UPDATE attempts SET deadline_at = deadline_at + make_interval(mins => v_minutes)
         WHERE id = NEW.attempt_id;
    ELSIF v_type = 'cancellation' THEN
        UPDATE attempts SET status = 'cancelled' WHERE id = NEW.attempt_id;
    END IF;
    RETURN NULL;
END $$;

CREATE TRIGGER exception_attempts_apply
    AFTER INSERT ON exception_attempts
    FOR EACH ROW EXECUTE FUNCTION trg_exception_attempts_apply();

-- -----------------------------------------------------------------------------
-- R10. Chấm lại (ER7): phiên bản gốc và phiên bản sửa đều thuộc câu hỏi của item;
--      phiên bản sửa phải đã duyệt; phiên bản gốc là phiên bản đã giao trong đề hoặc
--      phiên bản sửa của quyết định chấm lại gần nhất cho item đó.
-- -----------------------------------------------------------------------------
CREATE FUNCTION trg_regrade_decisions_guard() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM assessment_items i
          JOIN question_versions f ON f.id = NEW.from_question_version_id AND f.question_id = i.question_id
          JOIN question_versions t ON t.id = NEW.to_question_version_id   AND t.question_id = i.question_id
         WHERE i.id = NEW.assessment_item_id AND t.status = 'approved') THEN
        PERFORM raise_rule('regrade_decisions_versions',
            'Hai phiên bản chấm phải thuộc câu hỏi của item và phiên bản sửa phải đã duyệt');
    END IF;
    -- Phiên bản gốc (from) phải là cơ sở chấm thật: phiên bản đã giao trong đề, hoặc phiên bản sửa
    -- của quyết định chấm lại gần nhất cho item này (chuỗi v1 → v2 → v3).
    IF NOT EXISTS (
        SELECT 1 FROM assessment_items i
         WHERE i.id = NEW.assessment_item_id AND i.question_version_id = NEW.from_question_version_id)
       AND NEW.from_question_version_id IS DISTINCT FROM (
        SELECT d.to_question_version_id FROM regrade_decisions d
         WHERE d.assessment_item_id = NEW.assessment_item_id
         ORDER BY d.decided_at DESC, d.id DESC LIMIT 1) THEN
        PERFORM raise_rule('regrade_decisions_from_version',
            'Phiên bản gốc phải là phiên bản đã giao trong đề hoặc phiên bản sửa của quyết định chấm lại gần nhất');
    END IF;
    RETURN NEW;
END $$;

CREATE TRIGGER regrade_decisions_guard
    BEFORE INSERT ON regrade_decisions
    FOR EACH ROW EXECUTE FUNCTION trg_regrade_decisions_guard();

-- -----------------------------------------------------------------------------
-- R11. Yêu cầu xem xét (ER10): lượt đã nộp và có kết quả đã công bố; câu được nêu
--      (nếu có) thuộc đề của lượt. Hạn 7 ngày là tham số cấu hình → kiểm ở service.
--      Sinh ra ở open; chỉ open → accepted / rejected / withdrawn, giờ đóng do server gán;
--      đã đóng thì cả dòng bất biến.
-- -----------------------------------------------------------------------------
CREATE FUNCTION trg_review_requests_guard() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    IF TG_OP = 'UPDATE' THEN
        -- Chỉ open → accepted / rejected / withdrawn; đã đóng thì cả dòng bất biến (ER10: giữ nguyên quyết định)
        IF OLD.status <> 'open' THEN
            IF NEW IS DISTINCT FROM OLD THEN
                PERFORM raise_rule('review_requests_final', 'Yêu cầu xem xét đã đóng: không sửa quyết định, không mở lại');
            END IF;
        ELSIF NEW.status <> 'open' THEN
            NEW.closed_at := statement_timestamp();   -- giờ đóng theo giờ server
        END IF;
        RETURN NEW;
    END IF;

    IF NEW.status <> 'open' THEN
        PERFORM raise_rule('review_requests_initial_status', 'Yêu cầu xem xét mới phải ở trạng thái open');
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM attempts t
         WHERE t.id = NEW.attempt_id AND t.status IN ('submitted', 'auto_submitted')
           AND EXISTS (SELECT 1 FROM results r WHERE r.attempt_id = t.id AND r.published_at IS NOT NULL)) THEN
        PERFORM raise_rule('review_requests_published_result', 'Chỉ yêu cầu xem xét lượt đã nộp và đã có kết quả công bố');
    END IF;
    IF NEW.assessment_item_id IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM attempts t JOIN assessment_items i ON i.assessment_id = t.assessment_id
         WHERE t.id = NEW.attempt_id AND i.id = NEW.assessment_item_id) THEN
        PERFORM raise_rule('review_requests_item_in_assessment', 'Câu được nêu không thuộc đề của lượt làm');
    END IF;
    RETURN NEW;
END $$;

CREATE TRIGGER review_requests_guard
    BEFORE INSERT OR UPDATE ON review_requests
    FOR EACH ROW EXECUTE FUNCTION trg_review_requests_guard();

-- -----------------------------------------------------------------------------
-- R12. Phiên bản kết quả (ER9, BR11): chỉ chấm lượt đã chốt; liên kết sửa điểm
--      phải cùng lượt/đề; mỗi phiên bản graded có điểm cho mọi câu trong đề và
--      total_marks bằng tổng các câu (kiểm tại COMMIT). Bất biến: xem R0.
--      Cơ sở chấm của từng câu: phiên bản đã giao trong đề hoặc phiên bản sửa của một
--      quyết định chấm lại. Rà soát/công bố: gán một lần, giờ server, không gỡ.
-- -----------------------------------------------------------------------------
CREATE FUNCTION trg_results_guard() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM attempts WHERE id = NEW.attempt_id AND status <> 'in_progress') THEN
        PERFORM raise_rule('results_attempt_finalized', 'Chỉ chấm lượt làm đã chốt');
    END IF;
    IF NEW.review_request_id IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM review_requests WHERE id = NEW.review_request_id AND attempt_id = NEW.attempt_id) THEN
        PERFORM raise_rule('results_review_same_attempt', 'Yêu cầu xem xét không thuộc lượt làm này');
    END IF;
    IF NEW.regrade_decision_id IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM regrade_decisions d
          JOIN assessment_items i ON i.id = d.assessment_item_id
          JOIN attempts t         ON t.assessment_id = i.assessment_id
         WHERE d.id = NEW.regrade_decision_id AND t.id = NEW.attempt_id) THEN
        PERFORM raise_rule('results_regrade_same_assessment', 'Quyết định chấm lại không thuộc đề của lượt làm');
    END IF;
    RETURN NEW;
END $$;

CREATE TRIGGER results_guard
    BEFORE INSERT ON results
    FOR EACH ROW EXECUTE FUNCTION trg_results_guard();

-- Rà soát và công bố kết quả (ER9, BR11): mỗi cặp (người, giờ) gán đúng một lần, giờ do server gán;
-- đã gán thì không gỡ, không ghi lùi ngày (hạn phúc khảo 7 ngày tính từ published_at).
CREATE FUNCTION trg_results_release_once() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    IF TG_OP = 'UPDATE' AND OLD.reviewed_at IS NOT NULL THEN
        IF (NEW.reviewed_at, NEW.reviewed_by) IS DISTINCT FROM (OLD.reviewed_at, OLD.reviewed_by) THEN
            PERFORM raise_rule('results_reviewed_once', 'Kết quả đã rà soát: không sửa người/giờ rà soát');
        END IF;
    ELSIF NEW.reviewed_by IS NOT NULL THEN
        NEW.reviewed_at := statement_timestamp();
    END IF;

    IF TG_OP = 'UPDATE' AND OLD.published_at IS NOT NULL THEN
        IF (NEW.published_at, NEW.published_by) IS DISTINCT FROM (OLD.published_at, OLD.published_by) THEN
            PERFORM raise_rule('results_published_once', 'Kết quả đã công bố: không gỡ công bố, không sửa người/giờ công bố');
        END IF;
    ELSIF NEW.published_by IS NOT NULL THEN
        NEW.published_at := statement_timestamp();
    END IF;
    RETURN NEW;
END $$;

CREATE TRIGGER results_release_once
    BEFORE INSERT OR UPDATE ON results
    FOR EACH ROW EXECUTE FUNCTION trg_results_release_once();

CREATE FUNCTION trg_result_item_marks_guard() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM results r
          JOIN attempts t          ON t.id = r.attempt_id
          JOIN assessment_items i  ON i.assessment_id = t.assessment_id
          JOIN question_versions v ON v.question_id = i.question_id
         WHERE r.id = NEW.result_id AND i.id = NEW.assessment_item_id
           AND v.id = NEW.marking_version_id AND NEW.awarded_mark <= i.max_mark) THEN
        PERFORM raise_rule('result_item_marks_valid',
            'Item phải thuộc đề của lượt, điểm không vượt tối đa, phiên bản chấm thuộc câu hỏi của item');
    END IF;
    -- Cơ sở chấm (ER7, ER9): phiên bản đã giao trong đề, hoặc phiên bản sửa (to) của một quyết định
    -- chấm lại cho chính item đó — không nhận phiên bản nháp hay phiên bản không liên quan.
    IF NOT EXISTS (
        SELECT 1 FROM assessment_items i
         WHERE i.id = NEW.assessment_item_id AND i.question_version_id = NEW.marking_version_id)
       AND NOT EXISTS (
        SELECT 1 FROM regrade_decisions d
         WHERE d.assessment_item_id = NEW.assessment_item_id AND d.to_question_version_id = NEW.marking_version_id) THEN
        PERFORM raise_rule('result_item_marks_marking_basis',
            'Cơ sở chấm phải là phiên bản đã giao trong đề hoặc phiên bản sửa của một quyết định chấm lại cho câu này');
    END IF;
    RETURN NEW;
END $$;

CREATE TRIGGER result_item_marks_guard
    BEFORE INSERT ON result_item_marks
    FOR EACH ROW EXECUTE FUNCTION trg_result_item_marks_guard();

CREATE FUNCTION trg_results_consistent() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
    v_result     uuid;
    v_status     result_status;
    v_total      numeric;
    v_assessment uuid;
    v_marks      integer;
    v_sum        numeric;
    v_items      integer;
BEGIN
    IF TG_TABLE_NAME = 'results' THEN
        v_result := NEW.id;
    ELSE
        v_result := NEW.result_id;
    END IF;
    SELECT r.status, r.total_marks, t.assessment_id INTO v_status, v_total, v_assessment
      FROM results r JOIN attempts t ON t.id = r.attempt_id
     WHERE r.id = v_result;
    IF v_status = 'graded' THEN
        SELECT count(*), coalesce(sum(awarded_mark), 0) INTO v_marks, v_sum
          FROM result_item_marks WHERE result_id = v_result;
        SELECT count(*) INTO v_items FROM assessment_items WHERE assessment_id = v_assessment;
        IF v_marks <> v_items OR v_sum <> v_total THEN
            PERFORM raise_rule('results_marks_consistent',
                format('Phiên bản graded cần điểm cho đủ %s câu và total_marks = tổng (%s câu, tổng %s, total %s)',
                       v_items, v_marks, v_sum, v_total));
        END IF;
    END IF;
    RETURN NULL;
END $$;

CREATE CONSTRAINT TRIGGER results_marks_consistent
    AFTER INSERT ON results
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW EXECUTE FUNCTION trg_results_consistent();

CREATE CONSTRAINT TRIGGER result_item_marks_consistent
    AFTER INSERT ON result_item_marks
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW EXECUTE FUNCTION trg_results_consistent();

COMMIT;
