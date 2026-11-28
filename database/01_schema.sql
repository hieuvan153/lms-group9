-- =============================================================================
-- LMS Nhóm 9 — Lược đồ CSDL quan hệ (PostgreSQL 18)
-- File 01: kiểu ENUM, bảng, khóa chính/ngoại, UNIQUE, CHECK, chỉ mục.
--
-- Quy ước
--   * Tên bảng/cột snake_case, bảng số nhiều.
--   * PK là uuid v7 (uuidv7() có sẵn từ PG 18): tăng dần theo thời gian nên chèn
--     vào B-tree gần như tuần tự, không đoán được khi lộ trên URL, Prisma ánh xạ
--     thành string (tránh lỗi serialize BigInt khi trả JSON).
--   * Thời điểm dùng timestamptz (lưu UTC); điểm dùng numeric (không dùng float).
--   * Dữ liệu học vụ không xóa cứng: dùng archived_at / valid_to / trạng thái.
--   * Luật liên bảng (không khai báo được bằng FK/CHECK mà vẫn giữ 3NF) nằm ở
--     02_business_rules.sql; thuộc tính dẫn xuất nằm ở 03_views.sql.
-- =============================================================================
SET client_encoding = 'UTF8';

-- Múi giờ của CSDL là UTC để mọi client (Prisma adapter-pg, psql, job) hiểu timestamp
-- như nhau; server cài theo múi giờ máy (vd. Asia/Bangkok) có thể làm lệch 7 giờ.
DO $$
BEGIN
    EXECUTE format('ALTER DATABASE %I SET timezone TO %L', current_database(), 'UTC');
END $$;
SET timezone TO 'UTC';

BEGIN;

-- -----------------------------------------------------------------------------
-- 0. Kiểu liệt kê (Prisma sinh enum TypeScript tương ứng)
-- -----------------------------------------------------------------------------
CREATE TYPE user_status             AS ENUM ('active', 'suspended', 'deactivated');
CREATE TYPE class_status            AS ENUM ('draft', 'active', 'closed');
CREATE TYPE enrollment_status       AS ENUM ('active', 'suspended', 'withdrawn', 'completed');
CREATE TYPE teaching_role           AS ENUM ('responsible', 'supporting');
CREATE TYPE material_category       AS ENUM ('syllabus', 'lecture', 'reading', 'exercise', 'other');
CREATE TYPE unit_type               AS ENUM ('chapter', 'week');
CREATE TYPE publication_status      AS ENUM ('draft', 'published', 'hidden');
CREATE TYPE bank_permission         AS ENUM ('use', 'author', 'manage');
CREATE TYPE question_type           AS ENUM ('single_choice', 'multiple_choice', 'true_false', 'fill_blank');
CREATE TYPE question_version_status AS ENUM ('draft', 'approved', 'retired');
CREATE TYPE assessment_kind         AS ENUM ('practice', 'assessed');
CREATE TYPE assessment_purpose      AS ENUM ('weekly_quiz', 'midterm', 'final', 'other');
CREATE TYPE assessment_status       AS ENUM ('draft', 'pending_approval', 'approved', 'published', 'cancelled');
CREATE TYPE score_policy            AS ENUM ('highest', 'latest');
CREATE TYPE approval_status         AS ENUM ('pending', 'approved', 'rejected');
CREATE TYPE exception_type          AS ENUM ('time_extension', 'extra_attempt', 'cancellation');
CREATE TYPE attempt_status          AS ENUM ('in_progress', 'submitted', 'auto_submitted', 'cancelled');
CREATE TYPE result_status           AS ENUM ('graded', 'cancelled');
CREATE TYPE result_basis            AS ENUM ('auto', 'manual', 'regrade', 'review');
CREATE TYPE review_status           AS ENUM ('open', 'accepted', 'rejected', 'withdrawn');
CREATE TYPE notification_event_type AS ENUM (
    'material_update', 'assessment_change', 'deadline_reminder', 'submission_confirmed',
    'result_published', 'result_corrected', 'review_decision', 'exception_decision');

-- -----------------------------------------------------------------------------
-- 1. Danh tính, vai trò, tổ chức (ER1 + tab Notes)
-- -----------------------------------------------------------------------------
-- Đăng nhập (BR22): sinh viên và giảng viên dùng tài khoản Microsoft của trường, khớp theo email,
-- nên không có mật khẩu cục bộ. Chỉ Admin và tài khoản thử có mật khẩu; mật khẩu cấp lúc tạo là
-- mật khẩu tạm, phải đổi ở lần đăng nhập đầu.
CREATE TABLE users (
    id                   uuid         PRIMARY KEY DEFAULT uuidv7(),
    email                varchar(254) NOT NULL,
    password_hash        text,                            -- chuỗi Argon2id; NULL = đăng nhập bằng Microsoft
    must_change_password boolean      NOT NULL DEFAULT false,   -- true = mật khẩu tạm, phải đổi khi đăng nhập
    full_name            varchar(150) NOT NULL,
    status               user_status  NOT NULL DEFAULT 'active',
    created_at           timestamptz  NOT NULL DEFAULT now(),
    updated_at           timestamptz  NOT NULL DEFAULT now(),
    CONSTRAINT uq_users_email UNIQUE (email),
    CONSTRAINT ck_users_email CHECK (email = lower(email) AND email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
    CONSTRAINT ck_users_must_change_password CHECK (NOT must_change_password OR password_hash IS NOT NULL)
);

CREATE TABLE roles (
    code        varchar(20) PRIMARY KEY,
    name        varchar(50) NOT NULL,
    description text,
    CONSTRAINT ck_roles_code CHECK (code ~ '^[A-Z_]+$')
);

INSERT INTO roles (code, name) VALUES
    ('STUDENT',  'Sinh viên'),
    ('LECTURER', 'Giảng viên'),
    ('ADMIN',    'Quản trị viên');

-- N-N users–roles, có lịch sử cấp/thu hồi
CREATE TABLE user_roles (
    id         uuid        PRIMARY KEY DEFAULT uuidv7(),
    user_id    uuid        NOT NULL REFERENCES users (id),
    role_code  varchar(20) NOT NULL REFERENCES roles (code),
    granted_by uuid        REFERENCES users (id),         -- NULL chỉ cho admin khởi tạo
    granted_at timestamptz NOT NULL DEFAULT now(),
    revoked_by uuid        REFERENCES users (id),
    revoked_at timestamptz,
    CONSTRAINT ck_user_roles_period  CHECK (revoked_at IS NULL OR revoked_at >= granted_at),
    CONSTRAINT ck_user_roles_revoker CHECK (revoked_by IS NULL OR revoked_at IS NOT NULL)
);
CREATE UNIQUE INDEX uq_user_roles_active ON user_roles (user_id, role_code) WHERE revoked_at IS NULL;
CREATE INDEX ix_user_roles_role ON user_roles (role_code) WHERE revoked_at IS NULL;

-- Bộ môn / nhóm chuyên môn: một giảng viên trưởng nhóm duyệt đề (tab Notes)
CREATE TABLE departments (
    id         uuid         PRIMARY KEY DEFAULT uuidv7(),
    code       varchar(20)  NOT NULL,
    name       varchar(150) NOT NULL,
    leader_id  uuid,                                      -- FK thêm sau lecturer_profiles
    created_at timestamptz  NOT NULL DEFAULT now(),
    CONSTRAINT uq_departments_code   UNIQUE (code),
    CONSTRAINT uq_departments_leader UNIQUE (leader_id),
    CONSTRAINT uq_departments_leader_dept UNIQUE (leader_id, id)   -- Prisma cần cho quan hệ 1-1 ghép
);

-- Chuyên biệt hóa 1-1 của users (ISA): chỉ chứa thuộc tính riêng của sinh viên
CREATE TABLE student_profiles (
    user_id      uuid        PRIMARY KEY REFERENCES users (id),
    student_code varchar(20) NOT NULL,                    -- MSSV
    intake_year  smallint,
    CONSTRAINT uq_student_profiles_code UNIQUE (student_code),
    CONSTRAINT ck_student_profiles_year CHECK (intake_year BETWEEN 1950 AND 2100)
);

-- Chuyên biệt hóa 1-1 của users (ISA) cho giảng viên
CREATE TABLE lecturer_profiles (
    user_id        uuid        PRIMARY KEY REFERENCES users (id),
    staff_code     varchar(20) NOT NULL,
    department_id  uuid        NOT NULL REFERENCES departments (id),
    academic_title varchar(50),
    CONSTRAINT uq_lecturer_profiles_code UNIQUE (staff_code),
    CONSTRAINT uq_lecturer_profiles_user_dept UNIQUE (user_id, department_id)  -- đích của FK trưởng nhóm
);
CREATE INDEX ix_lecturer_profiles_department ON lecturer_profiles (department_id);

-- Trưởng nhóm phải là thành viên của chính bộ môn đó (FK ghép, không thêm cột dư)
ALTER TABLE departments
    ADD CONSTRAINT fk_departments_leader
    FOREIGN KEY (leader_id, id) REFERENCES lecturer_profiles (user_id, department_id);

-- -----------------------------------------------------------------------------
-- 2. Cấu trúc học vụ, ghi danh, phân công (ER2, ER3)
-- -----------------------------------------------------------------------------
CREATE TABLE academic_terms (
    id         uuid         PRIMARY KEY DEFAULT uuidv7(),
    code       varchar(10)  NOT NULL,                     -- ví dụ 20261
    name       varchar(100) NOT NULL,
    start_date date         NOT NULL,
    end_date   date         NOT NULL,
    CONSTRAINT uq_academic_terms_code UNIQUE (code),
    CONSTRAINT ck_academic_terms_dates CHECK (end_date > start_date)
);

CREATE TABLE courses (
    id            uuid         PRIMARY KEY DEFAULT uuidv7(),
    code          varchar(20)  NOT NULL,                  -- ví dụ IT3090
    title         varchar(200) NOT NULL,
    credits       smallint,
    department_id uuid         NOT NULL REFERENCES departments (id),
    created_at    timestamptz  NOT NULL DEFAULT now(),
    archived_at   timestamptz,
    CONSTRAINT uq_courses_code UNIQUE (code),
    CONSTRAINT ck_courses_credits CHECK (credits BETWEEN 1 AND 20)
);
CREATE INDEX ix_courses_department ON courses (department_id);

-- Lớp = một lần mở đúng 1 học phần trong đúng 1 học kỳ
CREATE TABLE classes (
    id         uuid         PRIMARY KEY DEFAULT uuidv7(),
    course_id  uuid         NOT NULL REFERENCES courses (id),
    term_id    uuid         NOT NULL REFERENCES academic_terms (id),
    class_code varchar(20)  NOT NULL,
    status     class_status NOT NULL DEFAULT 'draft',
    created_by uuid         NOT NULL REFERENCES users (id),
    created_at timestamptz  NOT NULL DEFAULT now(),
    updated_at timestamptz  NOT NULL DEFAULT now(),
    CONSTRAINT uq_classes_term_code UNIQUE (term_id, class_code)
);
CREATE INDEX ix_classes_course ON classes (course_id);

-- N-N sinh viên–lớp; một danh tính cho mỗi cặp, trạng thái đổi tại chỗ + có lịch sử
CREATE TABLE enrollments (
    id          uuid              PRIMARY KEY DEFAULT uuidv7(),
    class_id    uuid              NOT NULL REFERENCES classes (id),
    student_id  uuid              NOT NULL REFERENCES student_profiles (user_id),
    status      enrollment_status NOT NULL DEFAULT 'active',
    approved_by uuid              NOT NULL REFERENCES users (id),
    enrolled_at timestamptz       NOT NULL DEFAULT now(),
    ended_at    timestamptz,
    CONSTRAINT uq_enrollments_class_student UNIQUE (class_id, student_id),
    CONSTRAINT ck_enrollments_period CHECK (ended_at IS NULL OR ended_at >= enrolled_at),
    CONSTRAINT ck_enrollments_ended  CHECK ((status IN ('active', 'suspended')) = (ended_at IS NULL))
);
CREATE INDEX ix_enrollments_student ON enrollments (student_id);

CREATE TABLE enrollment_status_history (
    id            uuid              PRIMARY KEY DEFAULT uuidv7(),
    enrollment_id uuid              NOT NULL REFERENCES enrollments (id),
    status        enrollment_status NOT NULL,             -- trạng thái mới tại thời điểm đổi
    changed_by    uuid              NOT NULL REFERENCES users (id),
    changed_at    timestamptz       NOT NULL DEFAULT now(),
    reason        text
);
CREATE INDEX ix_enrollment_history_enrollment ON enrollment_status_history (enrollment_id, changed_at);

-- N-N giảng viên–lớp; mỗi dòng là một khoảng hiệu lực (đổi vai trò/ủy quyền = đóng dòng cũ, mở dòng mới)
CREATE TABLE teaching_assignments (
    id                uuid          PRIMARY KEY DEFAULT uuidv7(),
    class_id          uuid          NOT NULL REFERENCES classes (id),
    lecturer_id       uuid          NOT NULL REFERENCES lecturer_profiles (user_id),
    teaching_role     teaching_role NOT NULL,
    can_manage_roster boolean       NOT NULL DEFAULT false,  -- ủy quyền xử lý danh sách lớp
    assigned_by       uuid          NOT NULL REFERENCES users (id),
    valid_from        timestamptz   NOT NULL DEFAULT now(),
    valid_to          timestamptz,                           -- NULL = đang hiệu lực
    end_reason        text,
    CONSTRAINT ck_teaching_assignments_period     CHECK (valid_to IS NULL OR valid_to >= valid_from),
    CONSTRAINT ck_teaching_assignments_delegation CHECK (NOT can_manage_roster OR teaching_role = 'responsible')
);
CREATE UNIQUE INDEX uq_teaching_assignments_current
    ON teaching_assignments (class_id, lecturer_id) WHERE valid_to IS NULL;
CREATE UNIQUE INDEX uq_teaching_assignments_responsible
    ON teaching_assignments (class_id) WHERE teaching_role = 'responsible' AND valid_to IS NULL;
CREATE INDEX ix_teaching_assignments_lecturer ON teaching_assignments (lecturer_id, valid_to);

-- -----------------------------------------------------------------------------
-- 3. Học liệu và công bố (ER4)
-- -----------------------------------------------------------------------------
CREATE TABLE materials (
    id          uuid              PRIMARY KEY DEFAULT uuidv7(),
    course_id   uuid              NOT NULL REFERENCES courses (id),
    title       varchar(200)      NOT NULL,
    category    material_category NOT NULL DEFAULT 'lecture',   -- 'syllabus' là một loại học liệu
    description text,
    created_by  uuid              NOT NULL REFERENCES users (id),
    created_at  timestamptz       NOT NULL DEFAULT now(),
    archived_at timestamptz
);
CREATE INDEX ix_materials_course ON materials (course_id);

-- Thực thể yếu của materials; nội dung là file trong volume hoặc liên kết ngoài
CREATE TABLE material_versions (
    id           uuid          PRIMARY KEY DEFAULT uuidv7(),
    material_id  uuid          NOT NULL REFERENCES materials (id),
    version_no   integer       NOT NULL,
    storage_key  varchar(500),                             -- đường dẫn trong Docker volume
    file_name    varchar(255),
    mime_type    varchar(100),
    size_bytes   integer,                                  -- ≤ 2 GB; integer để Prisma không trả BigInt
    external_url varchar(2048),
    change_note  text,
    created_by   uuid          NOT NULL REFERENCES users (id),
    created_at   timestamptz   NOT NULL DEFAULT now(),
    CONSTRAINT uq_material_versions_no          UNIQUE (material_id, version_no),
    CONSTRAINT uq_material_versions_id_material UNIQUE (id, material_id),   -- đích FK ghép
    CONSTRAINT uq_material_versions_storage     UNIQUE (storage_key),
    CONSTRAINT ck_material_versions_no      CHECK (version_no > 0),
    CONSTRAINT ck_material_versions_size    CHECK (size_bytes > 0),
    CONSTRAINT ck_material_versions_source  CHECK (num_nonnulls(storage_key, external_url) = 1),
    CONSTRAINT ck_material_versions_file    CHECK (
        (storage_key IS NOT NULL AND file_name IS NOT NULL AND mime_type IS NOT NULL AND size_bytes IS NOT NULL)
        OR (storage_key IS NULL AND file_name IS NULL AND mime_type IS NULL AND size_bytes IS NULL)),
    CONSTRAINT ck_material_versions_url     CHECK (external_url IS NULL OR external_url ~ '^https?://')
);

-- Liên kết lớp × học liệu: danh tính (class, material); trỏ phiên bản đang công bố.
-- material_id là thuộc tính khóa nên FK ghép tới (id, material_id) không phá 3NF.
CREATE TABLE material_publications (
    id                  uuid               PRIMARY KEY DEFAULT uuidv7(),
    class_id            uuid               NOT NULL REFERENCES classes (id),
    material_id         uuid               NOT NULL,
    material_version_id uuid               NOT NULL,
    unit_type           unit_type          NOT NULL,          -- chương hoặc tuần
    unit_no             smallint           NOT NULL,
    sort_order          smallint           NOT NULL DEFAULT 0,
    status              publication_status NOT NULL DEFAULT 'draft',
    release_at          timestamptz,                          -- NULL = mở ngay khi công bố
    available_until     timestamptz,
    allow_download      boolean            NOT NULL DEFAULT true,
    published_by        uuid               REFERENCES users (id),
    published_at        timestamptz,
    created_at          timestamptz        NOT NULL DEFAULT now(),
    updated_at          timestamptz        NOT NULL DEFAULT now(),
    CONSTRAINT uq_material_publications_class_material UNIQUE (class_id, material_id),
    CONSTRAINT fk_material_publications_version
        FOREIGN KEY (material_version_id, material_id) REFERENCES material_versions (id, material_id),
    CONSTRAINT ck_material_publications_unit_no   CHECK (unit_no > 0),
    CONSTRAINT ck_material_publications_window    CHECK (available_until IS NULL OR release_at IS NULL OR available_until > release_at),
    CONSTRAINT ck_material_publications_published CHECK (
        (published_by IS NULL) = (published_at IS NULL)
        AND (status = 'draft' OR published_at IS NOT NULL))
);
CREATE INDEX ix_material_publications_version ON material_publications (material_version_id);

-- Lịch sử các phiên bản đã công bố cho lớp của một material_publications; thực thể thường, khóa id
-- ((publication_id, changed_at) không duy nhất: changed_at là giờ bắt đầu câu lệnh)
-- (ER4: đổi sang phiên bản mới là thao tác tường minh và giữ lịch sử). Mỗi lần gán/đổi
-- material_publications.material_version_id phải thêm một dòng ở đây trong cùng giao dịch;
-- dòng mới nhất luôn khớp phiên bản đang công bố (trigger hoãn ở file 02). Chỉ ghi thêm.
-- Không lưu lặp material_id (publication_id → material_id sẽ là phụ thuộc bắc cầu):
-- "phiên bản thuộc đúng học liệu của publication" do trigger kiểm.
CREATE TABLE material_publication_versions (
    id                  uuid        PRIMARY KEY DEFAULT uuidv7(),
    publication_id      uuid        NOT NULL REFERENCES material_publications (id),
    material_version_id uuid        NOT NULL REFERENCES material_versions (id),
    changed_by          uuid        NOT NULL REFERENCES users (id),
    changed_at          timestamptz NOT NULL DEFAULT now(),   -- trigger luôn gán giờ server
    note                text
);
CREATE INDEX ix_material_publication_versions_publication
    ON material_publication_versions (publication_id, changed_at);

-- -----------------------------------------------------------------------------
-- 4. Ngân hàng câu hỏi (ER5)
-- -----------------------------------------------------------------------------
CREATE TABLE question_banks (
    id          uuid         PRIMARY KEY DEFAULT uuidv7(),
    course_id   uuid         NOT NULL REFERENCES courses (id),
    name        varchar(150) NOT NULL,
    description text,
    created_by  uuid         NOT NULL REFERENCES users (id),
    created_at  timestamptz  NOT NULL DEFAULT now(),
    archived_at timestamptz,
    CONSTRAINT uq_question_banks_course_name UNIQUE (course_id, name)
);

-- Quyền truy cập ngân hàng được cấp tường minh cho từng giảng viên
CREATE TABLE question_bank_grants (
    id          uuid            PRIMARY KEY DEFAULT uuidv7(),
    bank_id     uuid            NOT NULL REFERENCES question_banks (id),
    lecturer_id uuid            NOT NULL REFERENCES lecturer_profiles (user_id),
    permission  bank_permission NOT NULL,   -- use: chọn vào đề; author: soạn; manage: duyệt + cấp quyền
    granted_by  uuid            NOT NULL REFERENCES users (id),
    granted_at  timestamptz     NOT NULL DEFAULT now(),
    revoked_by  uuid            REFERENCES users (id),
    revoked_at  timestamptz,
    CONSTRAINT ck_question_bank_grants_period  CHECK (revoked_at IS NULL OR revoked_at >= granted_at),
    CONSTRAINT ck_question_bank_grants_revoker CHECK (revoked_by IS NULL OR revoked_at IS NOT NULL)
);
CREATE UNIQUE INDEX uq_question_bank_grants_active
    ON question_bank_grants (bank_id, lecturer_id) WHERE revoked_at IS NULL;
CREATE INDEX ix_question_bank_grants_lecturer
    ON question_bank_grants (lecturer_id) WHERE revoked_at IS NULL;

CREATE TABLE questions (
    id          uuid         PRIMARY KEY DEFAULT uuidv7(),
    bank_id     uuid         NOT NULL REFERENCES question_banks (id),
    topic       varchar(150),
    created_by  uuid         NOT NULL REFERENCES users (id),
    created_at  timestamptz  NOT NULL DEFAULT now(),
    archived_at timestamptz
);
CREATE INDEX ix_questions_bank ON questions (bank_id);

-- Thực thể yếu của questions: nội dung, dạng câu, đáp án thuộc về từng phiên bản
CREATE TABLE question_versions (
    id                   uuid                    PRIMARY KEY DEFAULT uuidv7(),
    question_id          uuid                    NOT NULL REFERENCES questions (id),
    version_no           integer                 NOT NULL,
    question_type        question_type           NOT NULL,
    prompt               text                    NOT NULL,
    feedback             text,                                  -- lời giải, chỉ hiện khi mở đáp án
    case_sensitive       boolean                 NOT NULL DEFAULT false,  -- luật so khớp điền khuyết
    normalize_whitespace boolean                 NOT NULL DEFAULT true,
    status               question_version_status NOT NULL DEFAULT 'draft',
    created_by           uuid                    NOT NULL REFERENCES users (id),
    created_at           timestamptz             NOT NULL DEFAULT now(),
    reviewed_by          uuid                    REFERENCES users (id),
    reviewed_at          timestamptz,
    CONSTRAINT uq_question_versions_no          UNIQUE (question_id, version_no),
    CONSTRAINT uq_question_versions_id_question UNIQUE (id, question_id),   -- đích FK ghép
    CONSTRAINT ck_question_versions_no       CHECK (version_no > 0),
    CONSTRAINT ck_question_versions_reviewer CHECK ((reviewed_by IS NULL) = (reviewed_at IS NULL)),
    CONSTRAINT ck_question_versions_approved CHECK (status = 'draft' OR reviewed_by IS NOT NULL),
    -- Người duyệt phải là giảng viên khác người soạn (BR17); reviewed_by NULL (chưa duyệt) thì qua
    CONSTRAINT ck_question_versions_reviewer_not_author CHECK (reviewed_by <> created_by)
);

-- Phương án cho single_choice, multiple_choice và true_false (đúng/sai = 2 phương án).
-- Số phương án đúng theo dạng câu (đúng 1, hoặc ít nhất 1 với multiple_choice) do luật
-- question_versions_answer_key kiểm khi duyệt; bản nháp chưa bị ràng buộc.
CREATE TABLE question_options (
    id                  uuid     PRIMARY KEY DEFAULT uuidv7(),
    question_version_id uuid     NOT NULL REFERENCES question_versions (id) ON DELETE CASCADE,
    position            smallint NOT NULL,
    content             text     NOT NULL,
    is_correct          boolean  NOT NULL DEFAULT false,
    CONSTRAINT uq_question_options_position UNIQUE (question_version_id, position),
    CONSTRAINT ck_question_options_position CHECK (position > 0)
);

-- Đáp án được chấp nhận cho fill_blank
CREATE TABLE question_accepted_answers (
    id                  uuid         PRIMARY KEY DEFAULT uuidv7(),
    question_version_id uuid         NOT NULL REFERENCES question_versions (id) ON DELETE CASCADE,
    answer_text         varchar(500) NOT NULL,
    CONSTRAINT uq_question_accepted_answers UNIQUE (question_version_id, answer_text)
);

-- -----------------------------------------------------------------------------
-- 5. Đề kiểm tra, duyệt đề, câu trong đề (ER6, ER7 + tab Notes)
-- -----------------------------------------------------------------------------
CREATE TABLE assessments (
    id                     uuid               PRIMARY KEY DEFAULT uuidv7(),
    class_id               uuid               NOT NULL REFERENCES classes (id),
    title                  varchar(200)       NOT NULL,
    instructions           text,
    kind                   assessment_kind    NOT NULL,
    purpose                assessment_purpose NOT NULL,
    status                 assessment_status  NOT NULL DEFAULT 'draft',
    open_at                timestamptz,
    close_at               timestamptz,
    duration_minutes       integer,
    max_attempts           smallint           NOT NULL DEFAULT 1,
    score_policy           score_policy       NOT NULL DEFAULT 'highest',
    window_starts_at       timestamptz,                         -- khung thi GK/CK do Admin ghi nhận
    window_ends_at         timestamptz,
    window_recorded_by     uuid               REFERENCES users (id),
    replaces_assessment_id uuid               REFERENCES assessments (id),   -- quan hệ đệ quy 1-1
    created_by             uuid               NOT NULL REFERENCES users (id),
    created_at             timestamptz        NOT NULL DEFAULT now(),
    updated_at             timestamptz        NOT NULL DEFAULT now(),
    published_by           uuid               REFERENCES users (id),
    published_at           timestamptz,
    responses_released_by  uuid               REFERENCES users (id),   -- cho SV xem lại bài làm
    responses_released_at  timestamptz,
    answers_released_by    uuid               REFERENCES users (id),   -- mở đáp án + lời giải
    answers_released_at    timestamptz,
    CONSTRAINT uq_assessments_replaces UNIQUE (replaces_assessment_id),
    CONSTRAINT ck_assessments_not_self_replace CHECK (replaces_assessment_id <> id),
    CONSTRAINT ck_assessments_exam_is_assessed CHECK (purpose NOT IN ('midterm', 'final') OR kind = 'assessed'),
    CONSTRAINT ck_assessments_duration     CHECK (duration_minutes BETWEEN 1 AND 600),
    CONSTRAINT ck_assessments_max_attempts CHECK (max_attempts BETWEEN 1 AND 100),
    CONSTRAINT ck_assessments_open_close   CHECK (close_at IS NULL OR open_at IS NULL OR close_at > open_at),
    CONSTRAINT ck_assessments_window_pair  CHECK (
        (window_starts_at IS NULL) = (window_ends_at IS NULL)
        AND (window_starts_at IS NULL) = (window_recorded_by IS NULL)),
    CONSTRAINT ck_assessments_window_order CHECK (window_ends_at IS NULL OR window_ends_at > window_starts_at),
    CONSTRAINT ck_assessments_in_window    CHECK (
        window_starts_at IS NULL OR open_at IS NULL OR close_at IS NULL
        OR (open_at >= window_starts_at AND close_at <= window_ends_at)),
    CONSTRAINT ck_assessments_publish_ready CHECK (
        status <> 'published'
        OR (open_at IS NOT NULL AND close_at IS NOT NULL AND duration_minutes IS NOT NULL)),
    CONSTRAINT ck_assessments_exam_window  CHECK (
        status <> 'published' OR purpose NOT IN ('midterm', 'final') OR window_starts_at IS NOT NULL),
    CONSTRAINT ck_assessments_approval_scope CHECK (          -- chỉ đề GK/CK qua bước duyệt (BR21)
        purpose IN ('midterm', 'final') OR status NOT IN ('pending_approval', 'approved')),
    CONSTRAINT ck_assessments_published_by CHECK (
        (published_by IS NULL) = (published_at IS NULL)
        AND (status <> 'published' OR published_at IS NOT NULL)),
    CONSTRAINT ck_assessments_responses_release CHECK ((responses_released_by IS NULL) = (responses_released_at IS NULL)),
    CONSTRAINT ck_assessments_answers_release   CHECK ((answers_released_by IS NULL) = (answers_released_at IS NULL)),
    CONSTRAINT ck_assessments_answers_after_close CHECK (     -- đề tính điểm: chỉ mở đáp án sau giờ đóng
        kind = 'practice' OR answers_released_at IS NULL OR answers_released_at >= close_at)
);
CREATE INDEX ix_assessments_class ON assessments (class_id, open_at);

-- Mỗi lần trình duyệt đề GK/CK cho trưởng bộ môn là một dòng (giữ lịch sử từ chối/duyệt)
CREATE TABLE assessment_approvals (
    id            uuid            PRIMARY KEY DEFAULT uuidv7(),
    assessment_id uuid            NOT NULL REFERENCES assessments (id),
    requested_by  uuid            NOT NULL REFERENCES users (id),
    requested_at  timestamptz     NOT NULL DEFAULT now(),   -- trigger luôn gán giờ server, tăng dần theo đề
    status        approval_status NOT NULL DEFAULT 'pending',
    decided_by    uuid            REFERENCES users (id),
    decided_at    timestamptz,
    decision_note text,
    CONSTRAINT ck_assessment_approvals_decision CHECK (
        (status = 'pending') = (decided_by IS NULL) AND (decided_by IS NULL) = (decided_at IS NULL)),
    CONSTRAINT ck_assessment_approvals_reject_note CHECK (status <> 'rejected' OR decision_note IS NOT NULL)
);
CREATE UNIQUE INDEX uq_assessment_approvals_pending
    ON assessment_approvals (assessment_id) WHERE status = 'pending';
CREATE INDEX ix_assessment_approvals_assessment ON assessment_approvals (assessment_id, requested_at);

-- Liên kết đề × phiên bản câu hỏi. question_id là thuộc tính khóa của
-- (assessment_id, question_id) nên FK ghép không phá 3NF, đồng thời chặn
-- việc một câu hỏi xuất hiện hai lần trong cùng đề (kể cả khác phiên bản).
CREATE TABLE assessment_items (
    id                  uuid         PRIMARY KEY DEFAULT uuidv7(),
    assessment_id       uuid         NOT NULL REFERENCES assessments (id),
    question_id         uuid         NOT NULL,
    question_version_id uuid         NOT NULL,
    position            smallint     NOT NULL,
    max_mark            numeric(6,2) NOT NULL,
    CONSTRAINT fk_assessment_items_version
        FOREIGN KEY (question_version_id, question_id) REFERENCES question_versions (id, question_id),
    CONSTRAINT uq_assessment_items_position UNIQUE (assessment_id, position),
    CONSTRAINT uq_assessment_items_question UNIQUE (assessment_id, question_id),
    CONSTRAINT ck_assessment_items_position CHECK (position > 0),
    CONSTRAINT ck_assessment_items_max_mark CHECK (max_mark > 0)
);
CREATE INDEX ix_assessment_items_version ON assessment_items (question_version_id);

-- -----------------------------------------------------------------------------
-- 6. Lượt làm bài và câu trả lời (ER8)
-- -----------------------------------------------------------------------------
CREATE TABLE attempts (
    id            uuid           PRIMARY KEY DEFAULT uuidv7(),
    enrollment_id uuid           NOT NULL REFERENCES enrollments (id),
    assessment_id uuid           NOT NULL REFERENCES assessments (id),
    attempt_no    smallint       NOT NULL,
    status        attempt_status NOT NULL DEFAULT 'in_progress',
    started_at    timestamptz    NOT NULL DEFAULT now(),   -- trigger luôn gán giờ server
    deadline_at   timestamptz    NOT NULL DEFAULT now(),   -- giá trị tạm; trigger luôn tính lại, chỉ đổi qua ngoại lệ
    finalized_at  timestamptz,                             -- trigger gán khi nộp tay / tự nộp / hủy
    CONSTRAINT uq_attempts_no UNIQUE (enrollment_id, assessment_id, attempt_no),
    CONSTRAINT ck_attempts_no        CHECK (attempt_no > 0),
    CONSTRAINT ck_attempts_deadline  CHECK (deadline_at > started_at),
    CONSTRAINT ck_attempts_finalized CHECK ((status = 'in_progress') = (finalized_at IS NULL)),
    CONSTRAINT ck_attempts_final_order CHECK (finalized_at IS NULL OR finalized_at >= started_at)
);
-- Tối đa một lượt đang làm cho mỗi cặp (enrollment, assessment)
CREATE UNIQUE INDEX uq_attempts_one_active
    ON attempts (enrollment_id, assessment_id) WHERE status = 'in_progress';
CREATE INDEX ix_attempts_assessment ON attempts (assessment_id, status);
-- Job 30 giây tìm lượt quá hạn chưa chốt
CREATE INDEX ix_attempts_due ON attempts (deadline_at) WHERE status = 'in_progress';

-- Thực thể yếu của attempts: tối đa 1 câu trả lời hiện hành cho mỗi (attempt, item).
-- Chỉ đánh index tối thiểu để autosave được HOT update; fillfactor chừa chỗ cho HOT.
CREATE TABLE responses (
    attempt_id         uuid          NOT NULL REFERENCES attempts (id),
    assessment_item_id uuid          NOT NULL REFERENCES assessment_items (id),
    selected_option_id uuid          REFERENCES question_options (id),
    text_answer        varchar(1000),
    revision           integer       NOT NULL DEFAULT 1,   -- số thứ tự từ client, chống ghi đè bởi request cũ
    saved_at           timestamptz   NOT NULL DEFAULT now(),
    PRIMARY KEY (attempt_id, assessment_item_id),
    CONSTRAINT ck_responses_revision    CHECK (revision > 0),
    CONSTRAINT ck_responses_single_form CHECK (num_nonnulls(selected_option_id, text_answer) <= 1)
) WITH (fillfactor = 80);
CREATE INDEX ix_responses_item ON responses (assessment_item_id);

-- Các phương án đã chọn của một câu trả lời dạng multiple_choice. Dòng responses của câu đó
-- giữ revision và saved_at, hai cột trả lời để NULL; bỏ chọn một phương án = xóa dòng ở đây.
CREATE TABLE response_options (
    attempt_id         uuid NOT NULL,
    assessment_item_id uuid NOT NULL,
    option_id          uuid NOT NULL REFERENCES question_options (id),
    PRIMARY KEY (attempt_id, assessment_item_id, option_id),
    CONSTRAINT fk_response_options_response
        FOREIGN KEY (attempt_id, assessment_item_id) REFERENCES responses (attempt_id, assessment_item_id)
);

-- Ngoại lệ: gia hạn, thêm lượt, hủy bài cho một enrollment trong một đề.
-- Thi bù (BR18) chỉ cấp bằng extra_attempt có khung giờ riêng (effective_from/effective_until);
-- time_extension chỉ cộng phút cho lượt bắt đầu trong giờ mở/đóng bình thường của đề.
CREATE TABLE assessment_exceptions (
    id              uuid           PRIMARY KEY DEFAULT uuidv7(),
    assessment_id   uuid           NOT NULL REFERENCES assessments (id),
    enrollment_id   uuid           NOT NULL REFERENCES enrollments (id),
    exception_type  exception_type NOT NULL,
    reason          text           NOT NULL,
    extra_minutes   integer,                 -- chỉ cho time_extension
    score_policy    score_policy,            -- chỉ cho extra_attempt: luật chọn điểm áp dụng
    effective_from  timestamptz,             -- điều kiện hiệu lực
    effective_until timestamptz,
    approved_by     uuid           NOT NULL REFERENCES users (id),
    approved_at     timestamptz    NOT NULL DEFAULT now(),
    CONSTRAINT ck_assessment_exceptions_minutes CHECK (extra_minutes > 0),
    CONSTRAINT ck_assessment_exceptions_extension CHECK ((exception_type = 'time_extension') = (extra_minutes IS NOT NULL)),
    CONSTRAINT ck_assessment_exceptions_policy    CHECK ((exception_type = 'extra_attempt') = (score_policy IS NOT NULL)),
    CONSTRAINT ck_assessment_exceptions_period    CHECK (
        effective_until IS NULL OR effective_from IS NULL OR effective_until > effective_from)
);
CREATE INDEX ix_assessment_exceptions_target ON assessment_exceptions (assessment_id, enrollment_id);
CREATE INDEX ix_assessment_exceptions_enrollment ON assessment_exceptions (enrollment_id);

-- Liên kết tùy chọn ngoại lệ → lượt làm (lượt được gia hạn / bị hủy / bị thay thế).
-- Tách bảng thay vì cột NULL để không lưu lặp (enrollment, assessment) → giữ 3NF.
CREATE TABLE exception_attempts (
    exception_id uuid PRIMARY KEY REFERENCES assessment_exceptions (id),
    attempt_id   uuid NOT NULL REFERENCES attempts (id)
);
CREATE INDEX ix_exception_attempts_attempt ON exception_attempts (attempt_id);

-- -----------------------------------------------------------------------------
-- 7. Chấm điểm, phiên bản kết quả, chấm lại, phúc khảo (ER9, ER10, BP5)
-- -----------------------------------------------------------------------------
-- Quyết định chấm lại khi phát hiện đáp án sai: nối phiên bản chấm gốc và phiên bản sửa
CREATE TABLE regrade_decisions (
    id                       uuid        PRIMARY KEY DEFAULT uuidv7(),
    assessment_item_id       uuid        NOT NULL REFERENCES assessment_items (id),
    from_question_version_id uuid        NOT NULL REFERENCES question_versions (id),
    to_question_version_id   uuid        NOT NULL REFERENCES question_versions (id),
    reason                   text        NOT NULL,
    decided_by               uuid        NOT NULL REFERENCES users (id),
    decided_at               timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT ck_regrade_decisions_versions CHECK (from_question_version_id <> to_question_version_id)
);
CREATE INDEX ix_regrade_decisions_item ON regrade_decisions (assessment_item_id);

-- Yêu cầu xem xét kết quả; người yêu cầu suy ra từ attempt → enrollment → student
CREATE TABLE review_requests (
    id                 uuid          PRIMARY KEY DEFAULT uuidv7(),
    attempt_id         uuid          NOT NULL REFERENCES attempts (id),
    assessment_item_id uuid          REFERENCES assessment_items (id),  -- NULL = xem xét toàn bài
    reason             text          NOT NULL,
    status             review_status NOT NULL DEFAULT 'open',
    assigned_to        uuid          REFERENCES users (id),             -- giảng viên phụ trách xử lý
    submitted_at       timestamptz   NOT NULL DEFAULT now(),
    closed_at          timestamptz,                                     -- trigger gán giờ server khi rời open
    decided_by         uuid          REFERENCES users (id),
    decision_note      text,
    CONSTRAINT ck_review_requests_closed  CHECK ((status = 'open') = (closed_at IS NULL)),
    CONSTRAINT ck_review_requests_decider CHECK ((status IN ('accepted', 'rejected')) = (decided_by IS NOT NULL)),
    CONSTRAINT ck_review_requests_note    CHECK (status NOT IN ('accepted', 'rejected') OR decision_note IS NOT NULL)
);
-- Tối đa 1 yêu cầu đang mở cho mỗi mục tiêu (toàn bài hoặc một câu); NULL coi như bằng nhau
CREATE UNIQUE INDEX uq_review_requests_open
    ON review_requests (attempt_id, assessment_item_id) NULLS NOT DISTINCT WHERE status = 'open';
CREATE INDEX ix_review_requests_assignee ON review_requests (assigned_to) WHERE status = 'open';
-- Lịch sử yêu cầu của một lượt (kể cả đã đóng): index một phần ở trên chỉ phủ yêu cầu đang mở
CREATE INDEX ix_review_requests_attempt ON review_requests (attempt_id);

-- Mỗi lần chấm / sửa điểm tạo một phiên bản mới, không ghi đè phiên bản cũ
CREATE TABLE results (
    id                  uuid          PRIMARY KEY DEFAULT uuidv7(),
    attempt_id          uuid          NOT NULL REFERENCES attempts (id),
    version_no          smallint      NOT NULL,
    status              result_status NOT NULL DEFAULT 'graded',
    total_marks         numeric(7,2),        -- ảnh chụp tổng điểm của phiên bản (bất biến)
    basis               result_basis  NOT NULL DEFAULT 'auto',
    regrade_decision_id uuid          REFERENCES regrade_decisions (id),
    review_request_id   uuid          REFERENCES review_requests (id),
    change_reason       text,
    created_by          uuid          REFERENCES users (id),   -- NULL = hệ thống chấm tự động
    created_at          timestamptz   NOT NULL DEFAULT now(),
    reviewed_by         uuid          REFERENCES users (id),   -- rà soát và công bố: gán một lần,
    reviewed_at         timestamptz,                           -- giờ do trigger gán theo giờ server
    published_by        uuid          REFERENCES users (id),
    published_at        timestamptz,
    CONSTRAINT uq_results_version UNIQUE (attempt_id, version_no),
    CONSTRAINT ck_results_version   CHECK (version_no > 0),
    CONSTRAINT ck_results_total     CHECK ((status = 'graded') = (total_marks IS NOT NULL) AND (total_marks IS NULL OR total_marks >= 0)),
    CONSTRAINT ck_results_reason    CHECK (version_no = 1 OR change_reason IS NOT NULL),
    CONSTRAINT ck_results_actor     CHECK (basis = 'auto' OR created_by IS NOT NULL),
    CONSTRAINT ck_results_regrade   CHECK ((basis = 'regrade') = (regrade_decision_id IS NOT NULL)),
    CONSTRAINT ck_results_review    CHECK (basis <> 'review' OR review_request_id IS NOT NULL),
    CONSTRAINT ck_results_reviewed  CHECK ((reviewed_by IS NULL) = (reviewed_at IS NULL)),
    CONSTRAINT ck_results_published CHECK ((published_by IS NULL) = (published_at IS NULL))
);
CREATE INDEX ix_results_regrade ON results (regrade_decision_id) WHERE regrade_decision_id IS NOT NULL;
CREATE INDEX ix_results_review  ON results (review_request_id)   WHERE review_request_id IS NOT NULL;

-- Điểm từng câu của một phiên bản kết quả + cơ sở chấm (phiên bản đáp án đã dùng)
CREATE TABLE result_item_marks (
    result_id          uuid         NOT NULL REFERENCES results (id),
    assessment_item_id uuid         NOT NULL REFERENCES assessment_items (id),
    awarded_mark       numeric(6,2) NOT NULL,
    marking_version_id uuid         NOT NULL REFERENCES question_versions (id),
    PRIMARY KEY (result_id, assessment_item_id),
    CONSTRAINT ck_result_item_marks_mark CHECK (awarded_mark >= 0)
);
CREATE INDEX ix_result_item_marks_item    ON result_item_marks (assessment_item_id);
CREATE INDEX ix_result_item_marks_version ON result_item_marks (marking_version_id);

-- -----------------------------------------------------------------------------
-- 8. Thông báo lớp, thông báo cá nhân (ER12)
-- -----------------------------------------------------------------------------
CREATE TABLE announcements (
    id           uuid         PRIMARY KEY DEFAULT uuidv7(),
    class_id     uuid         NOT NULL REFERENCES classes (id),
    author_id    uuid         NOT NULL REFERENCES users (id),
    title        varchar(200) NOT NULL,
    body         text         NOT NULL,
    published_at timestamptz,
    created_at   timestamptz  NOT NULL DEFAULT now(),
    updated_at   timestamptz  NOT NULL DEFAULT now()
);
CREATE INDEX ix_announcements_class ON announcements (class_id, published_at DESC);

-- Sự kiện nghiệp vụ dùng chung cho nhiều người nhận; actor NULL = hệ thống
CREATE TABLE notification_events (
    id          uuid                    PRIMARY KEY DEFAULT uuidv7(),
    event_type  notification_event_type NOT NULL,
    entity_type varchar(50)             NOT NULL,   -- ví dụ 'assessment', 'result'
    entity_id   uuid                    NOT NULL,
    payload     jsonb                   NOT NULL DEFAULT '{}'::jsonb,
    actor_id    uuid                    REFERENCES users (id),
    created_at  timestamptz             NOT NULL DEFAULT now()
);
CREATE INDEX ix_notification_events_entity ON notification_events (entity_type, entity_id);

-- Thông báo cá nhân: đúng 1 người nhận và đúng 1 nguồn (announcement hoặc event)
CREATE TABLE notifications (
    id              uuid        PRIMARY KEY DEFAULT uuidv7(),
    recipient_id    uuid        NOT NULL REFERENCES users (id),
    announcement_id uuid        REFERENCES announcements (id),
    event_id        uuid        REFERENCES notification_events (id),
    created_at      timestamptz NOT NULL DEFAULT now(),
    delivered_at    timestamptz,                   -- gửi qua kênh ngoài (email) nếu bật
    read_at         timestamptz,
    CONSTRAINT uq_notifications_announcement UNIQUE (recipient_id, announcement_id),
    CONSTRAINT uq_notifications_event        UNIQUE (recipient_id, event_id),
    CONSTRAINT ck_notifications_source CHECK (num_nonnulls(announcement_id, event_id) = 1),
    CONSTRAINT ck_notifications_read   CHECK (read_at IS NULL OR read_at >= created_at)
);
CREATE INDEX ix_notifications_recipient ON notifications (recipient_id, created_at DESC);
CREATE INDEX ix_notifications_unread    ON notifications (recipient_id) WHERE read_at IS NULL;
-- Tra theo nguồn (ai đã nhận/đã đọc một thông báo lớp hay sự kiện) và kiểm FK phía cha;
-- hai UNIQUE ở trên bắt đầu bằng recipient_id nên không dùng được cho truy vấn này.
CREATE INDEX ix_notifications_announcement ON notifications (announcement_id) WHERE announcement_id IS NOT NULL;
CREATE INDEX ix_notifications_event        ON notifications (event_id)        WHERE event_id IS NOT NULL;

-- -----------------------------------------------------------------------------
-- 9. Nhật ký kiểm toán (BP7) — chỉ ghi thêm
-- -----------------------------------------------------------------------------
CREATE TABLE audit_logs (
    id          uuid         PRIMARY KEY DEFAULT uuidv7(),
    actor_id    uuid         REFERENCES users (id),   -- NULL = hệ thống / job
    action      varchar(100) NOT NULL,                -- ví dụ 'result.publish', 'enrollment.suspend'
    entity_type varchar(50)  NOT NULL,
    entity_id   uuid,
    old_data    jsonb,
    new_data    jsonb,
    reason      text,
    ip_address  inet,
    occurred_at timestamptz  NOT NULL DEFAULT now()
);
CREATE INDEX ix_audit_logs_entity ON audit_logs (entity_type, entity_id, occurred_at DESC);
CREATE INDEX ix_audit_logs_actor  ON audit_logs (actor_id, occurred_at DESC);

-- -----------------------------------------------------------------------------
-- 10. Hạ tầng: bảng session của connect-pg-simple (không thuộc ERD nghiệp vụ)
-- -----------------------------------------------------------------------------
CREATE TABLE "session" (
    sid    varchar      NOT NULL PRIMARY KEY,
    sess   json         NOT NULL,
    expire timestamp(6) NOT NULL
);
CREATE INDEX "IDX_session_expire" ON "session" (expire);

COMMIT;
