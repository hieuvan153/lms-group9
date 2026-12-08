# Từ điển dữ liệu

Tài liệu sinh từ catalog PostgreSQL của schema hiện tại. Lịch sử task 3.5 và đối chiếu yêu cầu Sprint 3 nằm trong [bản đối chiếu ERD v3](erd-v3-review.md); thông tin tác giả, ngày review và trạng thái task không được suy ra từ catalog.

Nguồn cấu trúc: [01_schema.sql](../../database/01_schema.sql), [02_business_rules.sql](../../database/02_business_rules.sql), [03_views.sql](../../database/03_views.sql). Xem [ERD v3](erd.md) và [đối chiếu Sprint 3](erd-v3-review.md) cho ý nghĩa quan hệ và phần service chịu trách nhiệm.

Có **38 bảng nghiệp vụ, 291 cột (86 cột cho phép NULL), 21 ENUM, 91 FK nghiệp vụ, 108 index nghiệp vụ và 69 trigger nghiệp vụ**. Có 6 view tính khi đọc.

Bảng kỹ thuật `session`: 3 cột, 0 FK, 2 index, 0 trigger; ghi riêng, không tính vào các tổng nghiệp vụ trên.

## Quy ước

- `PK`, `FK`, `UQ` đánh dấu cột thuộc khóa; khóa ghép và UNIQUE có điều kiện phải đọc đầy đủ định nghĩa bên dưới bảng.
- NULL = Có nghĩa là cột không có NOT NULL; CHECK hoặc trigger vẫn có thể yêu cầu giá trị theo trạng thái. Mặc định “—” là không khai báo DEFAULT, không có nghĩa tự sinh giá trị.
- `timestamp with time zone` lưu thời điểm; database dùng UTC. `numeric` lưu điểm chính xác. `uuidv7()` sinh khóa tại PostgreSQL 18.
- Danh sách dưới mỗi bảng giữ nguyên tên và biểu thức từ catalog. Index hỗ trợ PK/UNIQUE không lặp lại trong danh sách index; trigger nội bộ của FK không liệt kê.
- Mô tả là ý nghĩa dữ liệu. Quyền, giới hạn đầu vào và luồng chưa triển khai đọc trong spec; ENUM có giá trị không được API hiện tại sử dụng vẫn được giữ nguyên.

## ENUM

| Kiểu | Giá trị theo thứ tự |
|---|---|
| `approval_status` | `pending`, `approved`, `rejected` |
| `assessment_kind` | `practice`, `assessed` |
| `assessment_purpose` | `weekly_quiz`, `midterm`, `final`, `other` |
| `assessment_status` | `draft`, `pending_approval`, `approved`, `published`, `cancelled` |
| `attempt_status` | `in_progress`, `submitted`, `auto_submitted`, `cancelled` |
| `bank_permission` | `use`, `author`, `manage` |
| `class_status` | `draft`, `active`, `closed` |
| `enrollment_status` | `active`, `suspended`, `withdrawn`, `completed` |
| `exception_type` | `time_extension`, `extra_attempt`, `cancellation` |
| `material_category` | `syllabus`, `lecture`, `reading`, `exercise`, `other` |
| `notification_event_type` | `material_update`, `assessment_change`, `deadline_reminder`, `submission_confirmed`, `result_published`, `result_corrected`, `review_decision`, `exception_decision` |
| `publication_status` | `draft`, `published`, `hidden` |
| `question_type` | `single_choice`, `multiple_choice`, `true_false`, `fill_blank` |
| `question_version_status` | `draft`, `approved`, `retired` |
| `result_basis` | `auto`, `manual`, `regrade`, `review` |
| `result_status` | `graded`, `cancelled` |
| `review_status` | `open`, `accepted`, `rejected`, `withdrawn` |
| `score_policy` | `highest`, `latest` |
| `teaching_role` | `responsible`, `supporting` |
| `unit_type` | `chapter`, `week` |
| `user_status` | `active`, `suspended`, `deactivated` |

## Bảng

- [users](#users)
- [roles](#roles)
- [user_roles](#user_roles)
- [departments](#departments)
- [student_profiles](#student_profiles)
- [lecturer_profiles](#lecturer_profiles)
- [academic_terms](#academic_terms)
- [courses](#courses)
- [classes](#classes)
- [enrollments](#enrollments)
- [enrollment_status_history](#enrollment_status_history)
- [teaching_assignments](#teaching_assignments)
- [materials](#materials)
- [material_versions](#material_versions)
- [material_publications](#material_publications)
- [material_publication_versions](#material_publication_versions)
- [question_banks](#question_banks)
- [question_bank_grants](#question_bank_grants)
- [questions](#questions)
- [question_versions](#question_versions)
- [question_options](#question_options)
- [question_accepted_answers](#question_accepted_answers)
- [assessments](#assessments)
- [assessment_approvals](#assessment_approvals)
- [assessment_items](#assessment_items)
- [attempts](#attempts)
- [responses](#responses)
- [response_options](#response_options)
- [assessment_exceptions](#assessment_exceptions)
- [exception_attempts](#exception_attempts)
- [regrade_decisions](#regrade_decisions)
- [review_requests](#review_requests)
- [results](#results)
- [result_item_marks](#result_item_marks)
- [announcements](#announcements)
- [notification_events](#notification_events)
- [notifications](#notifications)
- [audit_logs](#audit_logs)
- [session](#session)

### users

Tài khoản dùng chung; đăng nhập Microsoft hoặc mật khẩu cục bộ theo BR22.

| Cột | Kiểu PostgreSQL | NULL | Mặc định | Khóa | Ý nghĩa |
|---|---|---|---|---|---|
| `id` | `uuid` | Không | `uuidv7()` | PK | Định danh bản ghi. |
| `email` | `character varying(254)` | Không | — | UQ | Email đăng nhập, lưu dạng chữ thường. |
| `password_hash` | `text` | Có | — | — | Mật khẩu băm; NULL khi dùng Microsoft. |
| `must_change_password` | `boolean` | Không | `false` | — | Bắt buộc đổi mật khẩu cục bộ tạm. |
| `full_name` | `character varying(150)` | Không | — | — | Họ tên. |
| `status` | `user_status` | Không | `'active'::user_status` | — | Trạng thái; xem ENUM và CHECK của bảng. |
| `created_at` | `timestamp with time zone` | Không | `now()` | — | Thời điểm tạo. |
| `updated_at` | `timestamp with time zone` | Không | `now()` | — | Thời điểm cập nhật. |

Ràng buộc:

- `ck_users_email`: `CHECK (email::text = lower(email::text) AND email::text ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'::text)`
- `ck_users_must_change_password`: `CHECK (NOT must_change_password OR password_hash IS NOT NULL)`
- `uq_users_email`: `UNIQUE (email)`
- `users_pkey`: `PRIMARY KEY (id)`

### roles

Danh mục ba vai trò STUDENT, LECTURER, ADMIN.

| Cột | Kiểu PostgreSQL | NULL | Mặc định | Khóa | Ý nghĩa |
|---|---|---|---|---|---|
| `code` | `character varying(20)` | Không | — | PK | Mã định danh nghiệp vụ. |
| `name` | `character varying(50)` | Không | — | — | Tên hiển thị. |
| `description` | `text` | Có | — | — | Mô tả. |

Ràng buộc:

- `ck_roles_code`: `CHECK (code::text ~ '^[A-Z_]+$'::text)`
- `roles_pkey`: `PRIMARY KEY (code)`

### user_roles

Lịch sử cấp và thu hồi vai trò của tài khoản.

| Cột | Kiểu PostgreSQL | NULL | Mặc định | Khóa | Ý nghĩa |
|---|---|---|---|---|---|
| `id` | `uuid` | Không | `uuidv7()` | PK | Định danh bản ghi. |
| `user_id` | `uuid` | Không | — | FK | Tài khoản liên quan. |
| `role_code` | `character varying(20)` | Không | — | FK | Mã vai trò được cấp. |
| `granted_by` | `uuid` | Có | — | FK | Tài khoản cấp quyền. |
| `granted_at` | `timestamp with time zone` | Không | `now()` | — | Thời điểm cấp quyền. |
| `revoked_by` | `uuid` | Có | — | FK | Tài khoản thu hồi quyền. |
| `revoked_at` | `timestamp with time zone` | Có | — | — | Thời điểm thu hồi; NULL khi còn hiệu lực. |

Ràng buộc:

- `ck_user_roles_period`: `CHECK (revoked_at IS NULL OR revoked_at >= granted_at)`
- `ck_user_roles_revoker`: `CHECK (revoked_by IS NULL OR revoked_at IS NOT NULL)`
- `user_roles_granted_by_fkey`: `FOREIGN KEY (granted_by) REFERENCES users(id)`
- `user_roles_pkey`: `PRIMARY KEY (id)`
- `user_roles_revoked_by_fkey`: `FOREIGN KEY (revoked_by) REFERENCES users(id)`
- `user_roles_role_code_fkey`: `FOREIGN KEY (role_code) REFERENCES roles(code)`
- `user_roles_user_id_fkey`: `FOREIGN KEY (user_id) REFERENCES users(id)`

Index bổ sung:

- `ix_user_roles_role`: `CREATE INDEX ix_user_roles_role ON public.user_roles USING btree (role_code) WHERE (revoked_at IS NULL)`
- `uq_user_roles_active`: `CREATE UNIQUE INDEX uq_user_roles_active ON public.user_roles USING btree (user_id, role_code) WHERE (revoked_at IS NULL)`

Trigger nghiệp vụ:

- `user_roles_immutable`: `CREATE TRIGGER user_roles_immutable BEFORE UPDATE ON user_roles FOR EACH ROW EXECUTE FUNCTION trg_immutable_columns('user_id', 'role_code', 'granted_by', 'granted_at')`
- `user_roles_no_delete`: `CREATE TRIGGER user_roles_no_delete BEFORE DELETE ON user_roles FOR EACH ROW EXECUTE FUNCTION trg_no_delete()`
- `user_roles_revoke_once`: `CREATE TRIGGER user_roles_revoke_once BEFORE UPDATE ON user_roles FOR EACH ROW EXECUTE FUNCTION trg_revoke_once()`

### departments

Bộ môn và giảng viên trưởng bộ môn.

| Cột | Kiểu PostgreSQL | NULL | Mặc định | Khóa | Ý nghĩa |
|---|---|---|---|---|---|
| `id` | `uuid` | Không | `uuidv7()` | PK, FK, UQ | Định danh bản ghi. |
| `code` | `character varying(20)` | Không | — | UQ | Mã định danh nghiệp vụ. |
| `name` | `character varying(150)` | Không | — | — | Tên hiển thị. |
| `leader_id` | `uuid` | Có | — | FK, UQ | Giảng viên trưởng bộ môn, phải thuộc chính bộ môn đó. |
| `created_at` | `timestamp with time zone` | Không | `now()` | — | Thời điểm tạo. |

Ràng buộc:

- `departments_pkey`: `PRIMARY KEY (id)`
- `fk_departments_leader`: `FOREIGN KEY (leader_id, id) REFERENCES lecturer_profiles(user_id, department_id)`
- `uq_departments_code`: `UNIQUE (code)`
- `uq_departments_leader`: `UNIQUE (leader_id)`
- `uq_departments_leader_dept`: `UNIQUE (leader_id, id)`

### student_profiles

Hồ sơ sinh viên; khóa chính đồng thời tham chiếu tài khoản.

| Cột | Kiểu PostgreSQL | NULL | Mặc định | Khóa | Ý nghĩa |
|---|---|---|---|---|---|
| `user_id` | `uuid` | Không | — | PK, FK | Tài khoản liên quan. |
| `student_code` | `character varying(20)` | Không | — | UQ | Mã sinh viên. |
| `intake_year` | `smallint` | Có | — | — | Năm nhập học. |

Ràng buộc:

- `ck_student_profiles_year`: `CHECK (intake_year >= 1950 AND intake_year <= 2100)`
- `student_profiles_pkey`: `PRIMARY KEY (user_id)`
- `student_profiles_user_id_fkey`: `FOREIGN KEY (user_id) REFERENCES users(id)`
- `uq_student_profiles_code`: `UNIQUE (student_code)`

### lecturer_profiles

Hồ sơ giảng viên và bộ môn; khóa chính đồng thời tham chiếu tài khoản.

| Cột | Kiểu PostgreSQL | NULL | Mặc định | Khóa | Ý nghĩa |
|---|---|---|---|---|---|
| `user_id` | `uuid` | Không | — | PK, FK, UQ | Tài khoản liên quan. |
| `staff_code` | `character varying(20)` | Không | — | UQ | Mã giảng viên. |
| `department_id` | `uuid` | Không | — | FK, UQ | Bộ môn quản lý. |
| `academic_title` | `character varying(50)` | Có | — | — | Học hàm hoặc học vị. |

Ràng buộc:

- `lecturer_profiles_department_id_fkey`: `FOREIGN KEY (department_id) REFERENCES departments(id)`
- `lecturer_profiles_pkey`: `PRIMARY KEY (user_id)`
- `lecturer_profiles_user_id_fkey`: `FOREIGN KEY (user_id) REFERENCES users(id)`
- `uq_lecturer_profiles_code`: `UNIQUE (staff_code)`
- `uq_lecturer_profiles_user_dept`: `UNIQUE (user_id, department_id)`

Index bổ sung:

- `ix_lecturer_profiles_department`: `CREATE INDEX ix_lecturer_profiles_department ON public.lecturer_profiles USING btree (department_id)`

### academic_terms

Học kỳ và khoảng ngày của học kỳ.

| Cột | Kiểu PostgreSQL | NULL | Mặc định | Khóa | Ý nghĩa |
|---|---|---|---|---|---|
| `id` | `uuid` | Không | `uuidv7()` | PK | Định danh bản ghi. |
| `code` | `character varying(10)` | Không | — | UQ | Mã định danh nghiệp vụ. |
| `name` | `character varying(100)` | Không | — | — | Tên hiển thị. |
| `start_date` | `date` | Không | — | — | Ngày bắt đầu học kỳ. |
| `end_date` | `date` | Không | — | — | Ngày kết thúc học kỳ. |

Ràng buộc:

- `academic_terms_pkey`: `PRIMARY KEY (id)`
- `ck_academic_terms_dates`: `CHECK (end_date > start_date)`
- `uq_academic_terms_code`: `UNIQUE (code)`

### courses

Học phần do bộ môn quản lý.

| Cột | Kiểu PostgreSQL | NULL | Mặc định | Khóa | Ý nghĩa |
|---|---|---|---|---|---|
| `id` | `uuid` | Không | `uuidv7()` | PK | Định danh bản ghi. |
| `code` | `character varying(20)` | Không | — | UQ | Mã định danh nghiệp vụ. |
| `title` | `character varying(200)` | Không | — | — | Tiêu đề. |
| `credits` | `smallint` | Có | — | — | Số tín chỉ. |
| `department_id` | `uuid` | Không | — | FK | Bộ môn quản lý. |
| `created_at` | `timestamp with time zone` | Không | `now()` | — | Thời điểm tạo. |
| `archived_at` | `timestamp with time zone` | Có | — | — | Thời điểm lưu trữ; NULL khi chưa lưu trữ. |

Ràng buộc:

- `ck_courses_credits`: `CHECK (credits >= 1 AND credits <= 20)`
- `courses_department_id_fkey`: `FOREIGN KEY (department_id) REFERENCES departments(id)`
- `courses_pkey`: `PRIMARY KEY (id)`
- `uq_courses_code`: `UNIQUE (code)`

Index bổ sung:

- `ix_courses_department`: `CREATE INDEX ix_courses_department ON public.courses USING btree (department_id)`

### classes

Lớp mở của một học phần trong một học kỳ.

| Cột | Kiểu PostgreSQL | NULL | Mặc định | Khóa | Ý nghĩa |
|---|---|---|---|---|---|
| `id` | `uuid` | Không | `uuidv7()` | PK | Định danh bản ghi. |
| `course_id` | `uuid` | Không | — | FK | Học phần liên quan. |
| `term_id` | `uuid` | Không | — | FK, UQ | Học kỳ mở lớp. |
| `class_code` | `character varying(20)` | Không | — | UQ | Mã lớp trong học kỳ. |
| `status` | `class_status` | Không | `'draft'::class_status` | — | Trạng thái; xem ENUM và CHECK của bảng. |
| `created_by` | `uuid` | Không | — | FK | Tài khoản tạo bản ghi. |
| `created_at` | `timestamp with time zone` | Không | `now()` | — | Thời điểm tạo. |
| `updated_at` | `timestamp with time zone` | Không | `now()` | — | Thời điểm cập nhật. |

Ràng buộc:

- `classes_course_id_fkey`: `FOREIGN KEY (course_id) REFERENCES courses(id)`
- `classes_created_by_fkey`: `FOREIGN KEY (created_by) REFERENCES users(id)`
- `classes_pkey`: `PRIMARY KEY (id)`
- `classes_term_id_fkey`: `FOREIGN KEY (term_id) REFERENCES academic_terms(id)`
- `uq_classes_term_code`: `UNIQUE (term_id, class_code)`

Index bổ sung:

- `ix_classes_course`: `CREATE INDEX ix_classes_course ON public.classes USING btree (course_id)`

Trigger nghiệp vụ:

- `classes_active_has_responsible`: `CREATE CONSTRAINT TRIGGER classes_active_has_responsible AFTER INSERT OR UPDATE OF status ON classes DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION trg_class_has_responsible()`
- `classes_immutable`: `CREATE TRIGGER classes_immutable BEFORE UPDATE ON classes FOR EACH ROW EXECUTE FUNCTION trg_immutable_columns('course_id', 'term_id')`

### enrollments

Danh tính ghi danh duy nhất của sinh viên trong một lớp.

| Cột | Kiểu PostgreSQL | NULL | Mặc định | Khóa | Ý nghĩa |
|---|---|---|---|---|---|
| `id` | `uuid` | Không | `uuidv7()` | PK | Định danh bản ghi. |
| `class_id` | `uuid` | Không | — | FK, UQ | Lớp học liên quan. |
| `student_id` | `uuid` | Không | — | FK, UQ | Sinh viên của ghi danh. |
| `status` | `enrollment_status` | Không | `'active'::enrollment_status` | — | Trạng thái; xem ENUM và CHECK của bảng. |
| `approved_by` | `uuid` | Không | — | FK | Tài khoản phê duyệt ghi danh sinh viên vào lớp. |
| `enrolled_at` | `timestamp with time zone` | Không | `now()` | — | Thời điểm ghi danh. |
| `ended_at` | `timestamp with time zone` | Có | — | — | Thời điểm kết thúc ghi danh. |

Ràng buộc:

- `ck_enrollments_ended`: `CHECK ((status = ANY (ARRAY['active'::enrollment_status, 'suspended'::enrollment_status])) = (ended_at IS NULL))`
- `ck_enrollments_period`: `CHECK (ended_at IS NULL OR ended_at >= enrolled_at)`
- `enrollments_approved_by_fkey`: `FOREIGN KEY (approved_by) REFERENCES users(id)`
- `enrollments_class_id_fkey`: `FOREIGN KEY (class_id) REFERENCES classes(id)`
- `enrollments_pkey`: `PRIMARY KEY (id)`
- `enrollments_student_id_fkey`: `FOREIGN KEY (student_id) REFERENCES student_profiles(user_id)`
- `uq_enrollments_class_student`: `UNIQUE (class_id, student_id)`

Index bổ sung:

- `ix_enrollments_student`: `CREATE INDEX ix_enrollments_student ON public.enrollments USING btree (student_id)`

Trigger nghiệp vụ:

- `enrollments_exclusive`: `CREATE TRIGGER enrollments_exclusive BEFORE INSERT OR UPDATE OF status ON enrollments FOR EACH ROW EXECUTE FUNCTION trg_enrollments_exclusive()`
- `enrollments_history_in_sync`: `CREATE CONSTRAINT TRIGGER enrollments_history_in_sync AFTER INSERT OR UPDATE OF status ON enrollments DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION trg_enrollment_history_in_sync()`
- `enrollments_immutable`: `CREATE TRIGGER enrollments_immutable BEFORE UPDATE ON enrollments FOR EACH ROW EXECUTE FUNCTION trg_immutable_columns('class_id', 'student_id', 'approved_by', 'enrolled_at')`
- `enrollments_no_delete`: `CREATE TRIGGER enrollments_no_delete BEFORE DELETE ON enrollments FOR EACH ROW EXECUTE FUNCTION trg_no_delete()`

### enrollment_status_history

Lịch sử thay đổi trạng thái ghi danh, chỉ ghi thêm.

| Cột | Kiểu PostgreSQL | NULL | Mặc định | Khóa | Ý nghĩa |
|---|---|---|---|---|---|
| `id` | `uuid` | Không | `uuidv7()` | PK | Định danh bản ghi. |
| `enrollment_id` | `uuid` | Không | — | FK | Ghi danh của sinh viên trong lớp. |
| `status` | `enrollment_status` | Không | — | — | Trạng thái; xem ENUM và CHECK của bảng. |
| `changed_by` | `uuid` | Không | — | FK | Tài khoản thực hiện thay đổi lịch sử. |
| `changed_at` | `timestamp with time zone` | Không | `now()` | — | Thời điểm thay đổi do server gán; không bảo đảm duy nhất. |
| `reason` | `text` | Có | — | — | Lý do nghiệp vụ. |

Ràng buộc:

- `enrollment_status_history_changed_by_fkey`: `FOREIGN KEY (changed_by) REFERENCES users(id)`
- `enrollment_status_history_enrollment_id_fkey`: `FOREIGN KEY (enrollment_id) REFERENCES enrollments(id)`
- `enrollment_status_history_pkey`: `PRIMARY KEY (id)`

Index bổ sung:

- `ix_enrollment_history_enrollment`: `CREATE INDEX ix_enrollment_history_enrollment ON public.enrollment_status_history USING btree (enrollment_id, changed_at)`

Trigger nghiệp vụ:

- `enrollment_status_history_append_only`: `CREATE TRIGGER enrollment_status_history_append_only BEFORE DELETE OR UPDATE ON enrollment_status_history FOR EACH ROW EXECUTE FUNCTION trg_append_only()`
- `enrollment_status_history_in_sync`: `CREATE CONSTRAINT TRIGGER enrollment_status_history_in_sync AFTER INSERT ON enrollment_status_history DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION trg_enrollment_history_in_sync()`
- `enrollment_status_history_server_time`: `CREATE TRIGGER enrollment_status_history_server_time BEFORE INSERT ON enrollment_status_history FOR EACH ROW EXECUTE FUNCTION trg_enrollment_history_server_time()`

### teaching_assignments

Khoảng hiệu lực của phân công giảng dạy và quyền quản lý danh sách lớp.

| Cột | Kiểu PostgreSQL | NULL | Mặc định | Khóa | Ý nghĩa |
|---|---|---|---|---|---|
| `id` | `uuid` | Không | `uuidv7()` | PK | Định danh bản ghi. |
| `class_id` | `uuid` | Không | — | FK | Lớp học liên quan. |
| `lecturer_id` | `uuid` | Không | — | FK | Giảng viên được phân công hoặc cấp quyền. |
| `teaching_role` | `teaching_role` | Không | — | — | Vai trò phụ trách hoặc hỗ trợ. |
| `can_manage_roster` | `boolean` | Không | `false` | — | Được ủy quyền quản lý danh sách lớp. |
| `assigned_by` | `uuid` | Không | — | FK | Tài khoản ghi nhận phân công giảng dạy. |
| `valid_from` | `timestamp with time zone` | Không | `now()` | — | Bắt đầu hiệu lực. |
| `valid_to` | `timestamp with time zone` | Có | — | — | Kết thúc hiệu lực; NULL khi còn hiệu lực. |
| `end_reason` | `text` | Có | — | — | Lý do kết thúc ghi danh. |

Ràng buộc:

- `ck_teaching_assignments_delegation`: `CHECK (NOT can_manage_roster OR teaching_role = 'responsible'::teaching_role)`
- `ck_teaching_assignments_period`: `CHECK (valid_to IS NULL OR valid_to >= valid_from)`
- `teaching_assignments_assigned_by_fkey`: `FOREIGN KEY (assigned_by) REFERENCES users(id)`
- `teaching_assignments_class_id_fkey`: `FOREIGN KEY (class_id) REFERENCES classes(id)`
- `teaching_assignments_lecturer_id_fkey`: `FOREIGN KEY (lecturer_id) REFERENCES lecturer_profiles(user_id)`
- `teaching_assignments_pkey`: `PRIMARY KEY (id)`

Index bổ sung:

- `ix_teaching_assignments_lecturer`: `CREATE INDEX ix_teaching_assignments_lecturer ON public.teaching_assignments USING btree (lecturer_id, valid_to)`
- `uq_teaching_assignments_current`: `CREATE UNIQUE INDEX uq_teaching_assignments_current ON public.teaching_assignments USING btree (class_id, lecturer_id) WHERE (valid_to IS NULL)`
- `uq_teaching_assignments_responsible`: `CREATE UNIQUE INDEX uq_teaching_assignments_responsible ON public.teaching_assignments USING btree (class_id) WHERE ((teaching_role = 'responsible'::teaching_role) AND (valid_to IS NULL))`

Trigger nghiệp vụ:

- `teaching_assignments_guard`: `CREATE TRIGGER teaching_assignments_guard BEFORE INSERT OR UPDATE ON teaching_assignments FOR EACH ROW EXECUTE FUNCTION trg_teaching_assignments_guard()`
- `teaching_assignments_immutable`: `CREATE TRIGGER teaching_assignments_immutable BEFORE UPDATE ON teaching_assignments FOR EACH ROW EXECUTE FUNCTION trg_immutable_columns('class_id', 'lecturer_id', 'teaching_role', 'can_manage_roster', 'assigned_by', 'valid_from')`
- `teaching_assignments_keep_responsible`: `CREATE CONSTRAINT TRIGGER teaching_assignments_keep_responsible AFTER INSERT OR UPDATE ON teaching_assignments DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION trg_class_has_responsible()`
- `teaching_assignments_no_delete`: `CREATE TRIGGER teaching_assignments_no_delete BEFORE DELETE ON teaching_assignments FOR EACH ROW EXECUTE FUNCTION trg_no_delete()`

### materials

Danh tính học liệu của học phần; nội dung nằm trong các phiên bản.

| Cột | Kiểu PostgreSQL | NULL | Mặc định | Khóa | Ý nghĩa |
|---|---|---|---|---|---|
| `id` | `uuid` | Không | `uuidv7()` | PK | Định danh bản ghi. |
| `course_id` | `uuid` | Không | — | FK | Học phần liên quan. |
| `title` | `character varying(200)` | Không | — | — | Tiêu đề. |
| `category` | `material_category` | Không | `'lecture'::material_category` | — | Nhóm học liệu. |
| `description` | `text` | Có | — | — | Mô tả. |
| `created_by` | `uuid` | Không | — | FK | Tài khoản tạo bản ghi. |
| `created_at` | `timestamp with time zone` | Không | `now()` | — | Thời điểm tạo. |
| `archived_at` | `timestamp with time zone` | Có | — | — | Thời điểm lưu trữ; NULL khi chưa lưu trữ. |

Ràng buộc:

- `materials_course_id_fkey`: `FOREIGN KEY (course_id) REFERENCES courses(id)`
- `materials_created_by_fkey`: `FOREIGN KEY (created_by) REFERENCES users(id)`
- `materials_pkey`: `PRIMARY KEY (id)`

Index bổ sung:

- `ix_materials_course`: `CREATE INDEX ix_materials_course ON public.materials USING btree (course_id)`

Trigger nghiệp vụ:

- `materials_immutable`: `CREATE TRIGGER materials_immutable BEFORE UPDATE ON materials FOR EACH ROW EXECUTE FUNCTION trg_immutable_columns('course_id')`

### material_versions

Phiên bản học liệu bất biến: một tệp hoặc một liên kết ngoài.

| Cột | Kiểu PostgreSQL | NULL | Mặc định | Khóa | Ý nghĩa |
|---|---|---|---|---|---|
| `id` | `uuid` | Không | `uuidv7()` | PK, UQ | Định danh bản ghi. |
| `material_id` | `uuid` | Không | — | FK, UQ | Danh tính học liệu. |
| `version_no` | `integer` | Không | — | UQ | Số phiên bản trong phạm vi thực thể chủ. |
| `storage_key` | `character varying(500)` | Có | — | UQ | Khóa tệp nội bộ do server sinh. |
| `file_name` | `character varying(255)` | Có | — | — | Tên tệp gốc. |
| `mime_type` | `character varying(100)` | Có | — | — | Kiểu MIME của tệp. |
| `size_bytes` | `integer` | Có | — | — | Kích thước tệp theo byte. |
| `external_url` | `character varying(2048)` | Có | — | — | URL liên kết ngoài thay cho tệp. |
| `change_note` | `text` | Có | — | — | Ghi chú thay đổi phiên bản. |
| `created_by` | `uuid` | Không | — | FK | Tài khoản tạo bản ghi. |
| `created_at` | `timestamp with time zone` | Không | `now()` | — | Thời điểm tạo. |

Ràng buộc:

- `ck_material_versions_file`: `CHECK (storage_key IS NOT NULL AND file_name IS NOT NULL AND mime_type IS NOT NULL AND size_bytes IS NOT NULL OR storage_key IS NULL AND file_name IS NULL AND mime_type IS NULL AND size_bytes IS NULL)`
- `ck_material_versions_no`: `CHECK (version_no > 0)`
- `ck_material_versions_size`: `CHECK (size_bytes > 0)`
- `ck_material_versions_source`: `CHECK (num_nonnulls(storage_key, external_url) = 1)`
- `ck_material_versions_url`: `CHECK (external_url IS NULL OR external_url::text ~ '^https?://'::text)`
- `material_versions_created_by_fkey`: `FOREIGN KEY (created_by) REFERENCES users(id)`
- `material_versions_material_id_fkey`: `FOREIGN KEY (material_id) REFERENCES materials(id)`
- `material_versions_pkey`: `PRIMARY KEY (id)`
- `uq_material_versions_id_material`: `UNIQUE (id, material_id)`
- `uq_material_versions_no`: `UNIQUE (material_id, version_no)`
- `uq_material_versions_storage`: `UNIQUE (storage_key)`

Trigger nghiệp vụ:

- `material_versions_immutable`: `CREATE TRIGGER material_versions_immutable BEFORE UPDATE ON material_versions FOR EACH ROW EXECUTE FUNCTION trg_immutable_columns('material_id', 'version_no', 'storage_key', 'file_name', 'mime_type', 'size_bytes', 'external_url', 'created_by', 'created_at')`

### material_publications

Vị trí và điều kiện công bố một học liệu trong một lớp.

| Cột | Kiểu PostgreSQL | NULL | Mặc định | Khóa | Ý nghĩa |
|---|---|---|---|---|---|
| `id` | `uuid` | Không | `uuidv7()` | PK | Định danh bản ghi. |
| `class_id` | `uuid` | Không | — | FK, UQ | Lớp học liên quan. |
| `material_id` | `uuid` | Không | — | FK, UQ | Danh tính học liệu. |
| `material_version_id` | `uuid` | Không | — | FK | Phiên bản học liệu được công bố hoặc ghi vào lịch sử. |
| `unit_type` | `unit_type` | Không | — | — | Phân theo chương hoặc tuần. |
| `unit_no` | `smallint` | Không | — | — | Số chương hoặc tuần. |
| `sort_order` | `smallint` | Không | `0` | — | Thứ tự hiển thị. |
| `status` | `publication_status` | Không | `'draft'::publication_status` | — | Trạng thái; xem ENUM và CHECK của bảng. |
| `release_at` | `timestamp with time zone` | Có | — | — | Bắt đầu được truy cập. |
| `available_until` | `timestamp with time zone` | Có | — | — | Hết hạn truy cập; NULL khi không đặt hạn. |
| `allow_download` | `boolean` | Không | `true` | — | Cho phép tải xuống. |
| `published_by` | `uuid` | Có | — | FK | Tài khoản công bố. |
| `published_at` | `timestamp with time zone` | Có | — | — | Thời điểm công bố; xem quy tắc riêng của bảng. |
| `created_at` | `timestamp with time zone` | Không | `now()` | — | Thời điểm tạo. |
| `updated_at` | `timestamp with time zone` | Không | `now()` | — | Thời điểm cập nhật. |

Ràng buộc:

- `ck_material_publications_published`: `CHECK ((published_by IS NULL) = (published_at IS NULL) AND (status = 'draft'::publication_status OR published_at IS NOT NULL))`
- `ck_material_publications_unit_no`: `CHECK (unit_no > 0)`
- `ck_material_publications_window`: `CHECK (available_until IS NULL OR release_at IS NULL OR available_until > release_at)`
- `fk_material_publications_version`: `FOREIGN KEY (material_version_id, material_id) REFERENCES material_versions(id, material_id)`
- `material_publications_class_id_fkey`: `FOREIGN KEY (class_id) REFERENCES classes(id)`
- `material_publications_pkey`: `PRIMARY KEY (id)`
- `material_publications_published_by_fkey`: `FOREIGN KEY (published_by) REFERENCES users(id)`
- `uq_material_publications_class_material`: `UNIQUE (class_id, material_id)`

Index bổ sung:

- `ix_material_publications_version`: `CREATE INDEX ix_material_publications_version ON public.material_publications USING btree (material_version_id)`

Trigger nghiệp vụ:

- `material_publications_guard`: `CREATE TRIGGER material_publications_guard BEFORE INSERT OR UPDATE OF status ON material_publications FOR EACH ROW EXECUTE FUNCTION trg_material_publications_guard()`
- `material_publications_history_in_sync`: `CREATE CONSTRAINT TRIGGER material_publications_history_in_sync AFTER INSERT OR UPDATE OF material_version_id ON material_publications DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION trg_material_publication_history_in_sync()`
- `material_publications_immutable`: `CREATE TRIGGER material_publications_immutable BEFORE UPDATE ON material_publications FOR EACH ROW EXECUTE FUNCTION trg_immutable_columns('class_id', 'material_id')`
- `material_publications_no_delete`: `CREATE TRIGGER material_publications_no_delete BEFORE DELETE ON material_publications FOR EACH ROW EXECUTE FUNCTION trg_no_delete()`

### material_publication_versions

Lịch sử đổi phiên bản công bố. Khóa là id, không phải changed_at.

| Cột | Kiểu PostgreSQL | NULL | Mặc định | Khóa | Ý nghĩa |
|---|---|---|---|---|---|
| `id` | `uuid` | Không | `uuidv7()` | PK | Định danh bản ghi. |
| `publication_id` | `uuid` | Không | — | FK | Danh tính công bố học liệu trong lớp. |
| `material_version_id` | `uuid` | Không | — | FK | Phiên bản học liệu được công bố hoặc ghi vào lịch sử. |
| `changed_by` | `uuid` | Không | — | FK | Tài khoản thực hiện thay đổi lịch sử. |
| `changed_at` | `timestamp with time zone` | Không | `now()` | — | Thời điểm thay đổi do server gán; không bảo đảm duy nhất. |
| `note` | `text` | Có | — | — | Ghi chú lịch sử. |

Ràng buộc:

- `material_publication_versions_changed_by_fkey`: `FOREIGN KEY (changed_by) REFERENCES users(id)`
- `material_publication_versions_material_version_id_fkey`: `FOREIGN KEY (material_version_id) REFERENCES material_versions(id)`
- `material_publication_versions_pkey`: `PRIMARY KEY (id)`
- `material_publication_versions_publication_id_fkey`: `FOREIGN KEY (publication_id) REFERENCES material_publications(id)`

Index bổ sung:

- `ix_material_publication_versions_publication`: `CREATE INDEX ix_material_publication_versions_publication ON public.material_publication_versions USING btree (publication_id, changed_at)`

Trigger nghiệp vụ:

- `material_publication_versions_append_only`: `CREATE TRIGGER material_publication_versions_append_only BEFORE DELETE OR UPDATE ON material_publication_versions FOR EACH ROW EXECUTE FUNCTION trg_append_only()`
- `material_publication_versions_guard`: `CREATE TRIGGER material_publication_versions_guard BEFORE INSERT ON material_publication_versions FOR EACH ROW EXECUTE FUNCTION trg_material_publication_versions_guard()`
- `material_publication_versions_in_sync`: `CREATE CONSTRAINT TRIGGER material_publication_versions_in_sync AFTER INSERT ON material_publication_versions DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION trg_material_publication_history_in_sync()`

### question_banks

Ngân hàng câu hỏi của học phần.

| Cột | Kiểu PostgreSQL | NULL | Mặc định | Khóa | Ý nghĩa |
|---|---|---|---|---|---|
| `id` | `uuid` | Không | `uuidv7()` | PK | Định danh bản ghi. |
| `course_id` | `uuid` | Không | — | FK, UQ | Học phần liên quan. |
| `name` | `character varying(150)` | Không | — | UQ | Tên hiển thị. |
| `description` | `text` | Có | — | — | Mô tả. |
| `created_by` | `uuid` | Không | — | FK | Tài khoản tạo bản ghi. |
| `created_at` | `timestamp with time zone` | Không | `now()` | — | Thời điểm tạo. |
| `archived_at` | `timestamp with time zone` | Có | — | — | Thời điểm lưu trữ; NULL khi chưa lưu trữ. |

Ràng buộc:

- `question_banks_course_id_fkey`: `FOREIGN KEY (course_id) REFERENCES courses(id)`
- `question_banks_created_by_fkey`: `FOREIGN KEY (created_by) REFERENCES users(id)`
- `question_banks_pkey`: `PRIMARY KEY (id)`
- `uq_question_banks_course_name`: `UNIQUE (course_id, name)`

Trigger nghiệp vụ:

- `question_banks_immutable`: `CREATE TRIGGER question_banks_immutable BEFORE UPDATE ON question_banks FOR EACH ROW EXECUTE FUNCTION trg_immutable_columns('course_id')`

### question_bank_grants

Quyền use, author hoặc manage được cấp riêng cho giảng viên.

| Cột | Kiểu PostgreSQL | NULL | Mặc định | Khóa | Ý nghĩa |
|---|---|---|---|---|---|
| `id` | `uuid` | Không | `uuidv7()` | PK | Định danh bản ghi. |
| `bank_id` | `uuid` | Không | — | FK | Ngân hàng chứa câu hỏi hoặc quyền truy cập. |
| `lecturer_id` | `uuid` | Không | — | FK | Giảng viên được phân công hoặc cấp quyền. |
| `permission` | `bank_permission` | Không | — | — | Mức quyền trên ngân hàng câu hỏi. |
| `granted_by` | `uuid` | Không | — | FK | Tài khoản cấp quyền. |
| `granted_at` | `timestamp with time zone` | Không | `now()` | — | Thời điểm cấp quyền. |
| `revoked_by` | `uuid` | Có | — | FK | Tài khoản thu hồi quyền. |
| `revoked_at` | `timestamp with time zone` | Có | — | — | Thời điểm thu hồi; NULL khi còn hiệu lực. |

Ràng buộc:

- `ck_question_bank_grants_period`: `CHECK (revoked_at IS NULL OR revoked_at >= granted_at)`
- `ck_question_bank_grants_revoker`: `CHECK (revoked_by IS NULL OR revoked_at IS NOT NULL)`
- `question_bank_grants_bank_id_fkey`: `FOREIGN KEY (bank_id) REFERENCES question_banks(id)`
- `question_bank_grants_granted_by_fkey`: `FOREIGN KEY (granted_by) REFERENCES users(id)`
- `question_bank_grants_lecturer_id_fkey`: `FOREIGN KEY (lecturer_id) REFERENCES lecturer_profiles(user_id)`
- `question_bank_grants_pkey`: `PRIMARY KEY (id)`
- `question_bank_grants_revoked_by_fkey`: `FOREIGN KEY (revoked_by) REFERENCES users(id)`

Index bổ sung:

- `ix_question_bank_grants_lecturer`: `CREATE INDEX ix_question_bank_grants_lecturer ON public.question_bank_grants USING btree (lecturer_id) WHERE (revoked_at IS NULL)`
- `uq_question_bank_grants_active`: `CREATE UNIQUE INDEX uq_question_bank_grants_active ON public.question_bank_grants USING btree (bank_id, lecturer_id) WHERE (revoked_at IS NULL)`

Trigger nghiệp vụ:

- `question_bank_grants_immutable`: `CREATE TRIGGER question_bank_grants_immutable BEFORE UPDATE ON question_bank_grants FOR EACH ROW EXECUTE FUNCTION trg_immutable_columns('bank_id', 'lecturer_id', 'permission', 'granted_by', 'granted_at')`
- `question_bank_grants_no_delete`: `CREATE TRIGGER question_bank_grants_no_delete BEFORE DELETE ON question_bank_grants FOR EACH ROW EXECUTE FUNCTION trg_no_delete()`
- `question_bank_grants_revoke_once`: `CREATE TRIGGER question_bank_grants_revoke_once BEFORE UPDATE ON question_bank_grants FOR EACH ROW EXECUTE FUNCTION trg_revoke_once()`

### questions

Danh tính câu hỏi; lưu trữ bằng archived_at, không xóa lịch sử.

| Cột | Kiểu PostgreSQL | NULL | Mặc định | Khóa | Ý nghĩa |
|---|---|---|---|---|---|
| `id` | `uuid` | Không | `uuidv7()` | PK | Định danh bản ghi. |
| `bank_id` | `uuid` | Không | — | FK | Ngân hàng chứa câu hỏi hoặc quyền truy cập. |
| `topic` | `character varying(150)` | Có | — | — | Chủ đề câu hỏi. |
| `created_by` | `uuid` | Không | — | FK | Tài khoản tạo bản ghi. |
| `created_at` | `timestamp with time zone` | Không | `now()` | — | Thời điểm tạo. |
| `archived_at` | `timestamp with time zone` | Có | — | — | Thời điểm lưu trữ; NULL khi chưa lưu trữ. |

Ràng buộc:

- `questions_bank_id_fkey`: `FOREIGN KEY (bank_id) REFERENCES question_banks(id)`
- `questions_created_by_fkey`: `FOREIGN KEY (created_by) REFERENCES users(id)`
- `questions_pkey`: `PRIMARY KEY (id)`

Index bổ sung:

- `ix_questions_bank`: `CREATE INDEX ix_questions_bank ON public.questions USING btree (bank_id)`

Trigger nghiệp vụ:

- `questions_immutable`: `CREATE TRIGGER questions_immutable BEFORE UPDATE ON questions FOR EACH ROW EXECUTE FUNCTION trg_immutable_columns('bank_id')`

### question_versions

Nội dung, dạng câu, đáp án và trạng thái duyệt theo từng phiên bản.

| Cột | Kiểu PostgreSQL | NULL | Mặc định | Khóa | Ý nghĩa |
|---|---|---|---|---|---|
| `id` | `uuid` | Không | `uuidv7()` | PK, UQ | Định danh bản ghi. |
| `question_id` | `uuid` | Không | — | FK, UQ | Danh tính câu hỏi. |
| `version_no` | `integer` | Không | — | UQ | Số phiên bản trong phạm vi thực thể chủ. |
| `question_type` | `question_type` | Không | — | — | Dạng câu hỏi; multiple_choice là câu nhiều đáp án. |
| `prompt` | `text` | Không | — | — | Nội dung câu hỏi. |
| `feedback` | `text` | Có | — | — | Phản hồi hoặc giải thích đáp án. |
| `case_sensitive` | `boolean` | Không | `false` | — | So khớp phân biệt hoa thường. |
| `normalize_whitespace` | `boolean` | Không | `true` | — | Chuẩn hóa khoảng trắng khi so khớp đáp án điền khuyết. |
| `status` | `question_version_status` | Không | `'draft'::question_version_status` | — | Trạng thái; xem ENUM và CHECK của bảng. |
| `created_by` | `uuid` | Không | — | FK | Tài khoản tạo bản ghi. |
| `created_at` | `timestamp with time zone` | Không | `now()` | — | Thời điểm tạo. |
| `reviewed_by` | `uuid` | Có | — | FK | Giảng viên duyệt phiên bản câu hỏi, khác người soạn. |
| `reviewed_at` | `timestamp with time zone` | Có | — | — | Thời điểm duyệt phiên bản câu hỏi. |

Ràng buộc:

- `ck_question_versions_approved`: `CHECK (status = 'draft'::question_version_status OR reviewed_by IS NOT NULL)`
- `ck_question_versions_no`: `CHECK (version_no > 0)`
- `ck_question_versions_reviewer`: `CHECK ((reviewed_by IS NULL) = (reviewed_at IS NULL))`
- `ck_question_versions_reviewer_not_author`: `CHECK (reviewed_by <> created_by)`
- `question_versions_created_by_fkey`: `FOREIGN KEY (created_by) REFERENCES users(id)`
- `question_versions_pkey`: `PRIMARY KEY (id)`
- `question_versions_question_id_fkey`: `FOREIGN KEY (question_id) REFERENCES questions(id)`
- `question_versions_reviewed_by_fkey`: `FOREIGN KEY (reviewed_by) REFERENCES users(id)`
- `uq_question_versions_id_question`: `UNIQUE (id, question_id)`
- `uq_question_versions_no`: `UNIQUE (question_id, version_no)`

Trigger nghiệp vụ:

- `question_versions_guard`: `CREATE TRIGGER question_versions_guard BEFORE INSERT OR DELETE OR UPDATE ON question_versions FOR EACH ROW EXECUTE FUNCTION trg_question_versions_guard()`

### question_options

Phương án có thứ tự của câu hỏi lựa chọn hoặc đúng/sai.

| Cột | Kiểu PostgreSQL | NULL | Mặc định | Khóa | Ý nghĩa |
|---|---|---|---|---|---|
| `id` | `uuid` | Không | `uuidv7()` | PK | Định danh bản ghi. |
| `question_version_id` | `uuid` | Không | — | FK, UQ | Phiên bản câu hỏi được tham chiếu. |
| `position` | `smallint` | Không | — | UQ | Vị trí trong danh sách thuộc thực thể chủ. |
| `content` | `text` | Không | — | — | Nội dung phương án. |
| `is_correct` | `boolean` | Không | `false` | — | Phương án thuộc đáp án đúng. |

Ràng buộc:

- `ck_question_options_position`: `CHECK ("position" > 0)`
- `question_options_pkey`: `PRIMARY KEY (id)`
- `question_options_question_version_id_fkey`: `FOREIGN KEY (question_version_id) REFERENCES question_versions(id) ON DELETE CASCADE`
- `uq_question_options_position`: `UNIQUE (question_version_id, "position")`

Trigger nghiệp vụ:

- `question_options_lock`: `CREATE TRIGGER question_options_lock BEFORE INSERT OR DELETE OR UPDATE ON question_options FOR EACH ROW EXECUTE FUNCTION trg_answer_key_lock()`

### question_accepted_answers

Các đáp án văn bản được chấp nhận cho câu điền khuyết.

| Cột | Kiểu PostgreSQL | NULL | Mặc định | Khóa | Ý nghĩa |
|---|---|---|---|---|---|
| `id` | `uuid` | Không | `uuidv7()` | PK | Định danh bản ghi. |
| `question_version_id` | `uuid` | Không | — | FK, UQ | Phiên bản câu hỏi được tham chiếu. |
| `answer_text` | `character varying(500)` | Không | — | UQ | Văn bản đáp án được chấp nhận. |

Ràng buộc:

- `question_accepted_answers_pkey`: `PRIMARY KEY (id)`
- `question_accepted_answers_question_version_id_fkey`: `FOREIGN KEY (question_version_id) REFERENCES question_versions(id) ON DELETE CASCADE`
- `uq_question_accepted_answers`: `UNIQUE (question_version_id, answer_text)`

Trigger nghiệp vụ:

- `question_accepted_answers_lock`: `CREATE TRIGGER question_accepted_answers_lock BEFORE INSERT OR DELETE OR UPDATE ON question_accepted_answers FOR EACH ROW EXECUTE FUNCTION trg_answer_key_lock()`

### assessments

Cấu hình đề, lịch mở, khung thi, chính sách lượt làm và liên kết đề thay thế.

| Cột | Kiểu PostgreSQL | NULL | Mặc định | Khóa | Ý nghĩa |
|---|---|---|---|---|---|
| `id` | `uuid` | Không | `uuidv7()` | PK | Định danh bản ghi. |
| `class_id` | `uuid` | Không | — | FK | Lớp học liên quan. |
| `title` | `character varying(200)` | Không | — | — | Tiêu đề. |
| `instructions` | `text` | Có | — | — | Hướng dẫn làm bài. |
| `kind` | `assessment_kind` | Không | — | — | Đề luyện tập hoặc tính điểm. |
| `purpose` | `assessment_purpose` | Không | — | — | Mục đích đề: quiz tuần, giữa kỳ, cuối kỳ hoặc khác. |
| `status` | `assessment_status` | Không | `'draft'::assessment_status` | — | Trạng thái; xem ENUM và CHECK của bảng. |
| `open_at` | `timestamp with time zone` | Có | — | — | Thời điểm mở đề. |
| `close_at` | `timestamp with time zone` | Có | — | — | Thời điểm đóng đề. |
| `duration_minutes` | `integer` | Có | — | — | Thời lượng theo phút. |
| `max_attempts` | `smallint` | Không | `1` | — | Số lượt làm tối đa theo cấu hình đề. |
| `score_policy` | `score_policy` | Không | `'highest'::score_policy` | — | Chọn điểm cao nhất hoặc lượt mới nhất. |
| `window_starts_at` | `timestamp with time zone` | Có | — | — | Bắt đầu khung thi được Admin ghi nhận. |
| `window_ends_at` | `timestamp with time zone` | Có | — | — | Kết thúc khung thi. |
| `window_recorded_by` | `uuid` | Có | — | FK | Admin ghi nhận khung thi. |
| `replaces_assessment_id` | `uuid` | Có | — | FK, UQ | Đề gốc mà đề này thay thế; tối đa một đề thay thế mỗi đề gốc. |
| `created_by` | `uuid` | Không | — | FK | Tài khoản tạo bản ghi. |
| `created_at` | `timestamp with time zone` | Không | `now()` | — | Thời điểm tạo. |
| `updated_at` | `timestamp with time zone` | Không | `now()` | — | Thời điểm cập nhật. |
| `published_by` | `uuid` | Có | — | FK | Tài khoản công bố. |
| `published_at` | `timestamp with time zone` | Có | — | — | Thời điểm công bố; xem quy tắc riêng của bảng. |
| `responses_released_by` | `uuid` | Có | — | FK | Tài khoản mở bài làm. |
| `responses_released_at` | `timestamp with time zone` | Có | — | — | Thời điểm mở phần bài làm cho sinh viên. |
| `answers_released_by` | `uuid` | Có | — | FK | Tài khoản mở đáp án. |
| `answers_released_at` | `timestamp with time zone` | Có | — | — | Thời điểm mở đáp án và điểm từng câu. |

Ràng buộc:

- `assessments_answers_released_by_fkey`: `FOREIGN KEY (answers_released_by) REFERENCES users(id)`
- `assessments_class_id_fkey`: `FOREIGN KEY (class_id) REFERENCES classes(id)`
- `assessments_created_by_fkey`: `FOREIGN KEY (created_by) REFERENCES users(id)`
- `assessments_pkey`: `PRIMARY KEY (id)`
- `assessments_published_by_fkey`: `FOREIGN KEY (published_by) REFERENCES users(id)`
- `assessments_replaces_assessment_id_fkey`: `FOREIGN KEY (replaces_assessment_id) REFERENCES assessments(id)`
- `assessments_responses_released_by_fkey`: `FOREIGN KEY (responses_released_by) REFERENCES users(id)`
- `assessments_window_recorded_by_fkey`: `FOREIGN KEY (window_recorded_by) REFERENCES users(id)`
- `ck_assessments_answers_after_close`: `CHECK (kind = 'practice'::assessment_kind OR answers_released_at IS NULL OR answers_released_at >= close_at)`
- `ck_assessments_answers_release`: `CHECK ((answers_released_by IS NULL) = (answers_released_at IS NULL))`
- `ck_assessments_approval_scope`: `CHECK ((purpose = ANY (ARRAY['midterm'::assessment_purpose, 'final'::assessment_purpose])) OR (status <> ALL (ARRAY['pending_approval'::assessment_status, 'approved'::assessment_status])))`
- `ck_assessments_duration`: `CHECK (duration_minutes >= 1 AND duration_minutes <= 600)`
- `ck_assessments_exam_is_assessed`: `CHECK ((purpose <> ALL (ARRAY['midterm'::assessment_purpose, 'final'::assessment_purpose])) OR kind = 'assessed'::assessment_kind)`
- `ck_assessments_exam_window`: `CHECK (status <> 'published'::assessment_status OR (purpose <> ALL (ARRAY['midterm'::assessment_purpose, 'final'::assessment_purpose])) OR window_starts_at IS NOT NULL)`
- `ck_assessments_in_window`: `CHECK (window_starts_at IS NULL OR open_at IS NULL OR close_at IS NULL OR open_at >= window_starts_at AND close_at <= window_ends_at)`
- `ck_assessments_max_attempts`: `CHECK (max_attempts >= 1 AND max_attempts <= 100)`
- `ck_assessments_not_self_replace`: `CHECK (replaces_assessment_id <> id)`
- `ck_assessments_open_close`: `CHECK (close_at IS NULL OR open_at IS NULL OR close_at > open_at)`
- `ck_assessments_publish_ready`: `CHECK (status <> 'published'::assessment_status OR open_at IS NOT NULL AND close_at IS NOT NULL AND duration_minutes IS NOT NULL)`
- `ck_assessments_published_by`: `CHECK ((published_by IS NULL) = (published_at IS NULL) AND (status <> 'published'::assessment_status OR published_at IS NOT NULL))`
- `ck_assessments_responses_release`: `CHECK ((responses_released_by IS NULL) = (responses_released_at IS NULL))`
- `ck_assessments_window_order`: `CHECK (window_ends_at IS NULL OR window_ends_at > window_starts_at)`
- `ck_assessments_window_pair`: `CHECK ((window_starts_at IS NULL) = (window_ends_at IS NULL) AND (window_starts_at IS NULL) = (window_recorded_by IS NULL))`
- `uq_assessments_replaces`: `UNIQUE (replaces_assessment_id)`

Index bổ sung:

- `ix_assessments_class`: `CREATE INDEX ix_assessments_class ON public.assessments USING btree (class_id, open_at)`

Trigger nghiệp vụ:

- `assessments_guard`: `CREATE TRIGGER assessments_guard BEFORE INSERT OR UPDATE ON assessments FOR EACH ROW EXECUTE FUNCTION trg_assessments_guard()`
- `assessments_no_delete`: `CREATE TRIGGER assessments_no_delete BEFORE DELETE ON assessments FOR EACH ROW EXECUTE FUNCTION trg_no_delete()`

### assessment_approvals

Lịch sử từng lần trình duyệt đề giữa kỳ hoặc cuối kỳ.

| Cột | Kiểu PostgreSQL | NULL | Mặc định | Khóa | Ý nghĩa |
|---|---|---|---|---|---|
| `id` | `uuid` | Không | `uuidv7()` | PK | Định danh bản ghi. |
| `assessment_id` | `uuid` | Không | — | FK | Đề kiểm tra liên quan. |
| `requested_by` | `uuid` | Không | — | FK | Tài khoản trình duyệt đề. |
| `requested_at` | `timestamp with time zone` | Không | `now()` | — | Thời điểm trình duyệt do server gán. |
| `status` | `approval_status` | Không | `'pending'::approval_status` | — | Trạng thái; xem ENUM và CHECK của bảng. |
| `decided_by` | `uuid` | Có | — | FK | Tài khoản ra quyết định. |
| `decided_at` | `timestamp with time zone` | Có | — | — | Thời điểm ra quyết định. |
| `decision_note` | `text` | Có | — | — | Nội dung quyết định. |

Ràng buộc:

- `assessment_approvals_assessment_id_fkey`: `FOREIGN KEY (assessment_id) REFERENCES assessments(id)`
- `assessment_approvals_decided_by_fkey`: `FOREIGN KEY (decided_by) REFERENCES users(id)`
- `assessment_approvals_pkey`: `PRIMARY KEY (id)`
- `assessment_approvals_requested_by_fkey`: `FOREIGN KEY (requested_by) REFERENCES users(id)`
- `ck_assessment_approvals_decision`: `CHECK ((status = 'pending'::approval_status) = (decided_by IS NULL) AND (decided_by IS NULL) = (decided_at IS NULL))`
- `ck_assessment_approvals_reject_note`: `CHECK (status <> 'rejected'::approval_status OR decision_note IS NOT NULL)`

Index bổ sung:

- `ix_assessment_approvals_assessment`: `CREATE INDEX ix_assessment_approvals_assessment ON public.assessment_approvals USING btree (assessment_id, requested_at)`
- `uq_assessment_approvals_pending`: `CREATE UNIQUE INDEX uq_assessment_approvals_pending ON public.assessment_approvals USING btree (assessment_id) WHERE (status = 'pending'::approval_status)`

Trigger nghiệp vụ:

- `assessment_approvals_guard`: `CREATE TRIGGER assessment_approvals_guard BEFORE INSERT OR UPDATE ON assessment_approvals FOR EACH ROW EXECUTE FUNCTION trg_assessment_approvals_guard()`
- `assessment_approvals_immutable`: `CREATE TRIGGER assessment_approvals_immutable BEFORE UPDATE ON assessment_approvals FOR EACH ROW EXECUTE FUNCTION trg_immutable_columns('assessment_id', 'requested_by', 'requested_at')`
- `assessment_approvals_no_delete`: `CREATE TRIGGER assessment_approvals_no_delete BEFORE DELETE ON assessment_approvals FOR EACH ROW EXECUTE FUNCTION trg_no_delete()`

### assessment_items

Câu trong đề, trỏ đến phiên bản câu hỏi đã giao và điểm tối đa.

| Cột | Kiểu PostgreSQL | NULL | Mặc định | Khóa | Ý nghĩa |
|---|---|---|---|---|---|
| `id` | `uuid` | Không | `uuidv7()` | PK | Định danh bản ghi. |
| `assessment_id` | `uuid` | Không | — | FK, UQ | Đề kiểm tra liên quan. |
| `question_id` | `uuid` | Không | — | FK, UQ | Danh tính câu hỏi. |
| `question_version_id` | `uuid` | Không | — | FK | Phiên bản câu hỏi được tham chiếu. |
| `position` | `smallint` | Không | — | UQ | Vị trí trong danh sách thuộc thực thể chủ. |
| `max_mark` | `numeric(6,2)` | Không | — | — | Điểm tối đa của câu trong đề. |

Ràng buộc:

- `assessment_items_assessment_id_fkey`: `FOREIGN KEY (assessment_id) REFERENCES assessments(id)`
- `assessment_items_pkey`: `PRIMARY KEY (id)`
- `ck_assessment_items_max_mark`: `CHECK (max_mark > 0::numeric)`
- `ck_assessment_items_position`: `CHECK ("position" > 0)`
- `fk_assessment_items_version`: `FOREIGN KEY (question_version_id, question_id) REFERENCES question_versions(id, question_id)`
- `uq_assessment_items_position`: `UNIQUE (assessment_id, "position")`
- `uq_assessment_items_question`: `UNIQUE (assessment_id, question_id)`

Index bổ sung:

- `ix_assessment_items_version`: `CREATE INDEX ix_assessment_items_version ON public.assessment_items USING btree (question_version_id)`

Trigger nghiệp vụ:

- `assessment_items_guard`: `CREATE TRIGGER assessment_items_guard BEFORE INSERT OR DELETE OR UPDATE ON assessment_items FOR EACH ROW EXECUTE FUNCTION trg_assessment_items_guard()`

### attempts

Lượt làm của một ghi danh trên một đề, với deadline do server quyết định.

| Cột | Kiểu PostgreSQL | NULL | Mặc định | Khóa | Ý nghĩa |
|---|---|---|---|---|---|
| `id` | `uuid` | Không | `uuidv7()` | PK | Định danh bản ghi. |
| `enrollment_id` | `uuid` | Không | — | FK, UQ | Ghi danh của sinh viên trong lớp. |
| `assessment_id` | `uuid` | Không | — | FK, UQ | Đề kiểm tra liên quan. |
| `attempt_no` | `smallint` | Không | — | UQ | Số thứ tự lượt làm, bất biến. |
| `status` | `attempt_status` | Không | `'in_progress'::attempt_status` | — | Trạng thái; xem ENUM và CHECK của bảng. |
| `started_at` | `timestamp with time zone` | Không | `now()` | — | Thời điểm bắt đầu do server gán. |
| `deadline_at` | `timestamp with time zone` | Không | `now()` | — | Hạn nộp hiện hành; ngoại lệ thêm giờ có thể gia hạn. |
| `finalized_at` | `timestamp with time zone` | Có | — | — | Thời điểm chốt lượt do server gán. |

Ràng buộc:

- `attempts_assessment_id_fkey`: `FOREIGN KEY (assessment_id) REFERENCES assessments(id)`
- `attempts_enrollment_id_fkey`: `FOREIGN KEY (enrollment_id) REFERENCES enrollments(id)`
- `attempts_pkey`: `PRIMARY KEY (id)`
- `ck_attempts_deadline`: `CHECK (deadline_at > started_at)`
- `ck_attempts_final_order`: `CHECK (finalized_at IS NULL OR finalized_at >= started_at)`
- `ck_attempts_finalized`: `CHECK ((status = 'in_progress'::attempt_status) = (finalized_at IS NULL))`
- `ck_attempts_no`: `CHECK (attempt_no > 0)`
- `uq_attempts_no`: `UNIQUE (enrollment_id, assessment_id, attempt_no)`

Index bổ sung:

- `ix_attempts_assessment`: `CREATE INDEX ix_attempts_assessment ON public.attempts USING btree (assessment_id, status)`
- `ix_attempts_due`: `CREATE INDEX ix_attempts_due ON public.attempts USING btree (deadline_at) WHERE (status = 'in_progress'::attempt_status)`
- `uq_attempts_one_active`: `CREATE UNIQUE INDEX uq_attempts_one_active ON public.attempts USING btree (enrollment_id, assessment_id) WHERE (status = 'in_progress'::attempt_status)`

Trigger nghiệp vụ:

- `attempts_apply_extensions`: `CREATE TRIGGER attempts_apply_extensions AFTER INSERT ON attempts FOR EACH ROW EXECUTE FUNCTION trg_attempts_apply_extensions()`
- `attempts_guard`: `CREATE TRIGGER attempts_guard BEFORE INSERT OR UPDATE ON attempts FOR EACH ROW EXECUTE FUNCTION trg_attempts_guard()`
- `attempts_no_delete`: `CREATE TRIGGER attempts_no_delete BEFORE DELETE ON attempts FOR EACH ROW EXECUTE FUNCTION trg_no_delete()`

### responses

Câu trả lời hiện hành của một lượt cho một câu trong đề; khóa ghép.

| Cột | Kiểu PostgreSQL | NULL | Mặc định | Khóa | Ý nghĩa |
|---|---|---|---|---|---|
| `attempt_id` | `uuid` | Không | — | PK, FK | Lượt làm bài liên quan. |
| `assessment_item_id` | `uuid` | Không | — | PK, FK | Câu của đề; NULL trong phúc khảo nghĩa là xem xét toàn lượt. |
| `selected_option_id` | `uuid` | Có | — | FK | Phương án chọn của câu một đáp án hoặc đúng/sai; không dùng cho nhiều đáp án. |
| `text_answer` | `character varying(1000)` | Có | — | — | Câu trả lời văn bản. |
| `revision` | `integer` | Không | `1` | — | Số revision tăng dần, chống ghi đè bởi yêu cầu cũ. |
| `saved_at` | `timestamp with time zone` | Không | `now()` | — | Thời điểm autosave do server gán. |

Ràng buộc:

- `ck_responses_revision`: `CHECK (revision > 0)`
- `ck_responses_single_form`: `CHECK (num_nonnulls(selected_option_id, text_answer) <= 1)`
- `responses_assessment_item_id_fkey`: `FOREIGN KEY (assessment_item_id) REFERENCES assessment_items(id)`
- `responses_attempt_id_fkey`: `FOREIGN KEY (attempt_id) REFERENCES attempts(id)`
- `responses_pkey`: `PRIMARY KEY (attempt_id, assessment_item_id)`
- `responses_selected_option_id_fkey`: `FOREIGN KEY (selected_option_id) REFERENCES question_options(id)`

Index bổ sung:

- `ix_responses_item`: `CREATE INDEX ix_responses_item ON public.responses USING btree (assessment_item_id)`

Trigger nghiệp vụ:

- `responses_guard`: `CREATE TRIGGER responses_guard BEFORE INSERT OR DELETE OR UPDATE ON responses FOR EACH ROW EXECUTE FUNCTION trg_responses_guard()`

### response_options

Các phương án được tick của câu nhiều đáp án, ánh xạ quan hệ N:M ticks.

| Cột | Kiểu PostgreSQL | NULL | Mặc định | Khóa | Ý nghĩa |
|---|---|---|---|---|---|
| `attempt_id` | `uuid` | Không | — | PK, FK | Lượt làm bài liên quan. |
| `assessment_item_id` | `uuid` | Không | — | PK, FK | Câu của đề; NULL trong phúc khảo nghĩa là xem xét toàn lượt. |
| `option_id` | `uuid` | Không | — | PK, FK | Phương án được tick trong câu nhiều đáp án. |

Ràng buộc:

- `fk_response_options_response`: `FOREIGN KEY (attempt_id, assessment_item_id) REFERENCES responses(attempt_id, assessment_item_id)`
- `response_options_option_id_fkey`: `FOREIGN KEY (option_id) REFERENCES question_options(id)`
- `response_options_pkey`: `PRIMARY KEY (attempt_id, assessment_item_id, option_id)`

Trigger nghiệp vụ:

- `response_options_guard`: `CREATE TRIGGER response_options_guard BEFORE INSERT OR DELETE OR UPDATE ON response_options FOR EACH ROW EXECUTE FUNCTION trg_response_options_guard()`

### assessment_exceptions

Quyết định thêm giờ, thêm lượt hoặc hủy lượt của một ghi danh trên một đề.

| Cột | Kiểu PostgreSQL | NULL | Mặc định | Khóa | Ý nghĩa |
|---|---|---|---|---|---|
| `id` | `uuid` | Không | `uuidv7()` | PK | Định danh bản ghi. |
| `assessment_id` | `uuid` | Không | — | FK | Đề kiểm tra liên quan. |
| `enrollment_id` | `uuid` | Không | — | FK | Ghi danh của sinh viên trong lớp. |
| `exception_type` | `exception_type` | Không | — | — | Loại ngoại lệ: thêm giờ, thêm lượt hoặc hủy lượt. |
| `reason` | `text` | Không | — | — | Lý do nghiệp vụ. |
| `extra_minutes` | `integer` | Có | — | — | Số phút gia hạn. |
| `score_policy` | `score_policy` | Có | — | — | Chọn điểm cao nhất hoặc lượt mới nhất. |
| `effective_from` | `timestamp with time zone` | Có | — | — | Mở khung thi bù của ngoại lệ thêm lượt. |
| `effective_until` | `timestamp with time zone` | Có | — | — | Đóng khung thi bù. |
| `approved_by` | `uuid` | Không | — | FK | Tài khoản phê duyệt bản ghi. |
| `approved_at` | `timestamp with time zone` | Không | `now()` | — | Thời điểm duyệt. |

Ràng buộc:

- `assessment_exceptions_approved_by_fkey`: `FOREIGN KEY (approved_by) REFERENCES users(id)`
- `assessment_exceptions_assessment_id_fkey`: `FOREIGN KEY (assessment_id) REFERENCES assessments(id)`
- `assessment_exceptions_enrollment_id_fkey`: `FOREIGN KEY (enrollment_id) REFERENCES enrollments(id)`
- `assessment_exceptions_pkey`: `PRIMARY KEY (id)`
- `ck_assessment_exceptions_extension`: `CHECK ((exception_type = 'time_extension'::exception_type) = (extra_minutes IS NOT NULL))`
- `ck_assessment_exceptions_minutes`: `CHECK (extra_minutes > 0)`
- `ck_assessment_exceptions_period`: `CHECK (effective_until IS NULL OR effective_from IS NULL OR effective_until > effective_from)`
- `ck_assessment_exceptions_policy`: `CHECK ((exception_type = 'extra_attempt'::exception_type) = (score_policy IS NOT NULL))`

Index bổ sung:

- `ix_assessment_exceptions_enrollment`: `CREATE INDEX ix_assessment_exceptions_enrollment ON public.assessment_exceptions USING btree (enrollment_id)`
- `ix_assessment_exceptions_target`: `CREATE INDEX ix_assessment_exceptions_target ON public.assessment_exceptions USING btree (assessment_id, enrollment_id)`

Trigger nghiệp vụ:

- `assessment_exceptions_guard`: `CREATE TRIGGER assessment_exceptions_guard BEFORE INSERT ON assessment_exceptions FOR EACH ROW EXECUTE FUNCTION trg_assessment_exceptions_guard()`
- `assessment_exceptions_immutable`: `CREATE TRIGGER assessment_exceptions_immutable BEFORE UPDATE ON assessment_exceptions FOR EACH ROW EXECUTE FUNCTION trg_immutable_columns('assessment_id', 'enrollment_id', 'exception_type', 'reason', 'extra_minutes', 'score_policy', 'effective_from', 'effective_until', 'approved_by', 'approved_at')`
- `assessment_exceptions_no_delete`: `CREATE TRIGGER assessment_exceptions_no_delete BEFORE DELETE ON assessment_exceptions FOR EACH ROW EXECUTE FUNCTION trg_no_delete()`

### exception_attempts

Liên kết tùy chọn từ một ngoại lệ tới lượt được gia hạn, hủy hoặc thay thế.

| Cột | Kiểu PostgreSQL | NULL | Mặc định | Khóa | Ý nghĩa |
|---|---|---|---|---|---|
| `exception_id` | `uuid` | Không | — | PK, FK | Quyết định ngoại lệ áp dụng cho lượt. |
| `attempt_id` | `uuid` | Không | — | FK | Lượt làm bài liên quan. |

Ràng buộc:

- `exception_attempts_attempt_id_fkey`: `FOREIGN KEY (attempt_id) REFERENCES attempts(id)`
- `exception_attempts_exception_id_fkey`: `FOREIGN KEY (exception_id) REFERENCES assessment_exceptions(id)`
- `exception_attempts_pkey`: `PRIMARY KEY (exception_id)`

Index bổ sung:

- `ix_exception_attempts_attempt`: `CREATE INDEX ix_exception_attempts_attempt ON public.exception_attempts USING btree (attempt_id)`

Trigger nghiệp vụ:

- `exception_attempts_append_only`: `CREATE TRIGGER exception_attempts_append_only BEFORE DELETE OR UPDATE ON exception_attempts FOR EACH ROW EXECUTE FUNCTION trg_append_only()`
- `exception_attempts_apply`: `CREATE TRIGGER exception_attempts_apply AFTER INSERT ON exception_attempts FOR EACH ROW EXECUTE FUNCTION trg_exception_attempts_apply()`
- `exception_attempts_guard`: `CREATE TRIGGER exception_attempts_guard BEFORE INSERT ON exception_attempts FOR EACH ROW EXECUTE FUNCTION trg_exception_attempts_guard()`

### regrade_decisions

Chuỗi quyết định đổi phiên bản đáp án chấm cho một câu của một đề.

| Cột | Kiểu PostgreSQL | NULL | Mặc định | Khóa | Ý nghĩa |
|---|---|---|---|---|---|
| `id` | `uuid` | Không | `uuidv7()` | PK | Định danh bản ghi. |
| `assessment_item_id` | `uuid` | Không | — | FK | Câu của đề; NULL trong phúc khảo nghĩa là xem xét toàn lượt. |
| `from_question_version_id` | `uuid` | Không | — | FK | Phiên bản đáp án đang có hiệu lực trước quyết định chấm lại. |
| `to_question_version_id` | `uuid` | Không | — | FK | Phiên bản đáp án đã duyệt được chọn thay thế khi chấm lại. |
| `reason` | `text` | Không | — | — | Lý do nghiệp vụ. |
| `decided_by` | `uuid` | Không | — | FK | Tài khoản ra quyết định. |
| `decided_at` | `timestamp with time zone` | Không | `now()` | — | Thời điểm ra quyết định. |

Ràng buộc:

- `ck_regrade_decisions_versions`: `CHECK (from_question_version_id <> to_question_version_id)`
- `regrade_decisions_assessment_item_id_fkey`: `FOREIGN KEY (assessment_item_id) REFERENCES assessment_items(id)`
- `regrade_decisions_decided_by_fkey`: `FOREIGN KEY (decided_by) REFERENCES users(id)`
- `regrade_decisions_from_question_version_id_fkey`: `FOREIGN KEY (from_question_version_id) REFERENCES question_versions(id)`
- `regrade_decisions_pkey`: `PRIMARY KEY (id)`
- `regrade_decisions_to_question_version_id_fkey`: `FOREIGN KEY (to_question_version_id) REFERENCES question_versions(id)`

Index bổ sung:

- `ix_regrade_decisions_item`: `CREATE INDEX ix_regrade_decisions_item ON public.regrade_decisions USING btree (assessment_item_id)`

Trigger nghiệp vụ:

- `regrade_decisions_append_only`: `CREATE TRIGGER regrade_decisions_append_only BEFORE DELETE OR UPDATE ON regrade_decisions FOR EACH ROW EXECUTE FUNCTION trg_append_only()`
- `regrade_decisions_guard`: `CREATE TRIGGER regrade_decisions_guard BEFORE INSERT ON regrade_decisions FOR EACH ROW EXECUTE FUNCTION trg_regrade_decisions_guard()`

### review_requests

Yêu cầu phúc khảo toàn lượt hoặc một câu, cùng quyết định xử lý.

| Cột | Kiểu PostgreSQL | NULL | Mặc định | Khóa | Ý nghĩa |
|---|---|---|---|---|---|
| `id` | `uuid` | Không | `uuidv7()` | PK | Định danh bản ghi. |
| `attempt_id` | `uuid` | Không | — | FK | Lượt làm bài liên quan. |
| `assessment_item_id` | `uuid` | Có | — | FK | Câu của đề; NULL trong phúc khảo nghĩa là xem xét toàn lượt. |
| `reason` | `text` | Không | — | — | Lý do nghiệp vụ. |
| `status` | `review_status` | Không | `'open'::review_status` | — | Trạng thái; xem ENUM và CHECK của bảng. |
| `assigned_to` | `uuid` | Có | — | FK | Giảng viên được giao xử lý phúc khảo. |
| `submitted_at` | `timestamp with time zone` | Không | `now()` | — | Thời điểm gửi yêu cầu. |
| `closed_at` | `timestamp with time zone` | Có | — | — | Thời điểm chốt yêu cầu do server gán. |
| `decided_by` | `uuid` | Có | — | FK | Tài khoản ra quyết định. |
| `decision_note` | `text` | Có | — | — | Nội dung quyết định. |

Ràng buộc:

- `ck_review_requests_closed`: `CHECK ((status = 'open'::review_status) = (closed_at IS NULL))`
- `ck_review_requests_decider`: `CHECK ((status = ANY (ARRAY['accepted'::review_status, 'rejected'::review_status])) = (decided_by IS NOT NULL))`
- `ck_review_requests_note`: `CHECK ((status <> ALL (ARRAY['accepted'::review_status, 'rejected'::review_status])) OR decision_note IS NOT NULL)`
- `review_requests_assessment_item_id_fkey`: `FOREIGN KEY (assessment_item_id) REFERENCES assessment_items(id)`
- `review_requests_assigned_to_fkey`: `FOREIGN KEY (assigned_to) REFERENCES users(id)`
- `review_requests_attempt_id_fkey`: `FOREIGN KEY (attempt_id) REFERENCES attempts(id)`
- `review_requests_decided_by_fkey`: `FOREIGN KEY (decided_by) REFERENCES users(id)`
- `review_requests_pkey`: `PRIMARY KEY (id)`

Index bổ sung:

- `ix_review_requests_assignee`: `CREATE INDEX ix_review_requests_assignee ON public.review_requests USING btree (assigned_to) WHERE (status = 'open'::review_status)`
- `ix_review_requests_attempt`: `CREATE INDEX ix_review_requests_attempt ON public.review_requests USING btree (attempt_id)`
- `uq_review_requests_open`: `CREATE UNIQUE INDEX uq_review_requests_open ON public.review_requests USING btree (attempt_id, assessment_item_id) NULLS NOT DISTINCT WHERE (status = 'open'::review_status)`

Trigger nghiệp vụ:

- `review_requests_guard`: `CREATE TRIGGER review_requests_guard BEFORE INSERT OR UPDATE ON review_requests FOR EACH ROW EXECUTE FUNCTION trg_review_requests_guard()`
- `review_requests_immutable`: `CREATE TRIGGER review_requests_immutable BEFORE UPDATE ON review_requests FOR EACH ROW EXECUTE FUNCTION trg_immutable_columns('attempt_id', 'assessment_item_id', 'reason', 'submitted_at')`
- `review_requests_no_delete`: `CREATE TRIGGER review_requests_no_delete BEFORE DELETE ON review_requests FOR EACH ROW EXECUTE FUNCTION trg_no_delete()`

### results

Phiên bản kết quả của lượt làm; sửa điểm tạo dòng mới, giữ nguyên phiên bản cũ.

| Cột | Kiểu PostgreSQL | NULL | Mặc định | Khóa | Ý nghĩa |
|---|---|---|---|---|---|
| `id` | `uuid` | Không | `uuidv7()` | PK | Định danh bản ghi. |
| `attempt_id` | `uuid` | Không | — | FK, UQ | Lượt làm bài liên quan. |
| `version_no` | `smallint` | Không | — | UQ | Số phiên bản trong phạm vi thực thể chủ. |
| `status` | `result_status` | Không | `'graded'::result_status` | — | Trạng thái; xem ENUM và CHECK của bảng. |
| `total_marks` | `numeric(7,2)` | Có | — | — | Ảnh chụp tổng điểm của phiên bản kết quả, không ghi đè. |
| `basis` | `result_basis` | Không | `'auto'::result_basis` | — | Nguồn hình thành kết quả: tự động, thủ công, chấm lại hoặc phúc khảo. |
| `regrade_decision_id` | `uuid` | Có | — | FK | Quyết định chấm lại dẫn tới phiên bản kết quả. |
| `review_request_id` | `uuid` | Có | — | FK | Yêu cầu phúc khảo dẫn tới phiên bản kết quả. |
| `change_reason` | `text` | Có | — | — | Lý do tạo phiên bản kết quả mới. |
| `created_by` | `uuid` | Có | — | FK | Tài khoản tạo phiên bản kết quả; NULL khi hệ thống chấm tự động. |
| `created_at` | `timestamp with time zone` | Không | `now()` | — | Thời điểm tạo. |
| `reviewed_by` | `uuid` | Có | — | FK | Tài khoản rà soát kết quả nếu có; feature 009 không ghi cột này. |
| `reviewed_at` | `timestamp with time zone` | Có | — | — | Thời điểm rà soát kết quả nếu có; feature 009 không ghi cột này. |
| `published_by` | `uuid` | Có | — | FK | Tài khoản công bố. |
| `published_at` | `timestamp with time zone` | Có | — | — | Thời điểm công bố; xem quy tắc riêng của bảng. |

Ràng buộc:

- `ck_results_actor`: `CHECK (basis = 'auto'::result_basis OR created_by IS NOT NULL)`
- `ck_results_published`: `CHECK ((published_by IS NULL) = (published_at IS NULL))`
- `ck_results_reason`: `CHECK (version_no = 1 OR change_reason IS NOT NULL)`
- `ck_results_regrade`: `CHECK ((basis = 'regrade'::result_basis) = (regrade_decision_id IS NOT NULL))`
- `ck_results_review`: `CHECK (basis <> 'review'::result_basis OR review_request_id IS NOT NULL)`
- `ck_results_reviewed`: `CHECK ((reviewed_by IS NULL) = (reviewed_at IS NULL))`
- `ck_results_total`: `CHECK ((status = 'graded'::result_status) = (total_marks IS NOT NULL) AND (total_marks IS NULL OR total_marks >= 0::numeric))`
- `ck_results_version`: `CHECK (version_no > 0)`
- `results_attempt_id_fkey`: `FOREIGN KEY (attempt_id) REFERENCES attempts(id)`
- `results_created_by_fkey`: `FOREIGN KEY (created_by) REFERENCES users(id)`
- `results_pkey`: `PRIMARY KEY (id)`
- `results_published_by_fkey`: `FOREIGN KEY (published_by) REFERENCES users(id)`
- `results_regrade_decision_id_fkey`: `FOREIGN KEY (regrade_decision_id) REFERENCES regrade_decisions(id)`
- `results_review_request_id_fkey`: `FOREIGN KEY (review_request_id) REFERENCES review_requests(id)`
- `results_reviewed_by_fkey`: `FOREIGN KEY (reviewed_by) REFERENCES users(id)`
- `uq_results_version`: `UNIQUE (attempt_id, version_no)`

Index bổ sung:

- `ix_results_regrade`: `CREATE INDEX ix_results_regrade ON public.results USING btree (regrade_decision_id) WHERE (regrade_decision_id IS NOT NULL)`
- `ix_results_review`: `CREATE INDEX ix_results_review ON public.results USING btree (review_request_id) WHERE (review_request_id IS NOT NULL)`

Trigger nghiệp vụ:

- `results_guard`: `CREATE TRIGGER results_guard BEFORE INSERT ON results FOR EACH ROW EXECUTE FUNCTION trg_results_guard()`
- `results_immutable`: `CREATE TRIGGER results_immutable BEFORE UPDATE ON results FOR EACH ROW EXECUTE FUNCTION trg_immutable_columns('attempt_id', 'version_no', 'status', 'total_marks', 'basis', 'regrade_decision_id', 'review_request_id', 'change_reason', 'created_by', 'created_at')`
- `results_marks_consistent`: `CREATE CONSTRAINT TRIGGER results_marks_consistent AFTER INSERT ON results DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION trg_results_consistent()`
- `results_no_delete`: `CREATE TRIGGER results_no_delete BEFORE DELETE ON results FOR EACH ROW EXECUTE FUNCTION trg_no_delete()`
- `results_no_truncate`: `CREATE TRIGGER results_no_truncate BEFORE TRUNCATE ON results FOR EACH STATEMENT EXECUTE FUNCTION trg_append_only()`
- `results_release_once`: `CREATE TRIGGER results_release_once BEFORE INSERT OR UPDATE ON results FOR EACH ROW EXECUTE FUNCTION trg_results_release_once()`

### result_item_marks

Ảnh chụp điểm từng câu và phiên bản đáp án dùng chấm trong một kết quả.

| Cột | Kiểu PostgreSQL | NULL | Mặc định | Khóa | Ý nghĩa |
|---|---|---|---|---|---|
| `result_id` | `uuid` | Không | — | PK, FK | Phiên bản kết quả chứa điểm từng câu. |
| `assessment_item_id` | `uuid` | Không | — | PK, FK | Câu của đề; NULL trong phúc khảo nghĩa là xem xét toàn lượt. |
| `awarded_mark` | `numeric(6,2)` | Không | — | — | Điểm được cho ở câu này. |
| `marking_version_id` | `uuid` | Không | — | FK | Phiên bản đáp án thực tế dùng để chấm câu. |

Ràng buộc:

- `ck_result_item_marks_mark`: `CHECK (awarded_mark >= 0::numeric)`
- `result_item_marks_assessment_item_id_fkey`: `FOREIGN KEY (assessment_item_id) REFERENCES assessment_items(id)`
- `result_item_marks_marking_version_id_fkey`: `FOREIGN KEY (marking_version_id) REFERENCES question_versions(id)`
- `result_item_marks_pkey`: `PRIMARY KEY (result_id, assessment_item_id)`
- `result_item_marks_result_id_fkey`: `FOREIGN KEY (result_id) REFERENCES results(id)`

Index bổ sung:

- `ix_result_item_marks_item`: `CREATE INDEX ix_result_item_marks_item ON public.result_item_marks USING btree (assessment_item_id)`
- `ix_result_item_marks_version`: `CREATE INDEX ix_result_item_marks_version ON public.result_item_marks USING btree (marking_version_id)`

Trigger nghiệp vụ:

- `result_item_marks_append_only`: `CREATE TRIGGER result_item_marks_append_only BEFORE DELETE OR UPDATE ON result_item_marks FOR EACH ROW EXECUTE FUNCTION trg_append_only()`
- `result_item_marks_consistent`: `CREATE CONSTRAINT TRIGGER result_item_marks_consistent AFTER INSERT ON result_item_marks DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION trg_results_consistent()`
- `result_item_marks_guard`: `CREATE TRIGGER result_item_marks_guard BEFORE INSERT ON result_item_marks FOR EACH ROW EXECUTE FUNCTION trg_result_item_marks_guard()`
- `result_item_marks_no_truncate`: `CREATE TRIGGER result_item_marks_no_truncate BEFORE TRUNCATE ON result_item_marks FOR EACH STATEMENT EXECUTE FUNCTION trg_append_only()`

### announcements

Thông báo lớp do giảng viên đăng, là một nguồn của thông báo cá nhân.

| Cột | Kiểu PostgreSQL | NULL | Mặc định | Khóa | Ý nghĩa |
|---|---|---|---|---|---|
| `id` | `uuid` | Không | `uuidv7()` | PK | Định danh bản ghi. |
| `class_id` | `uuid` | Không | — | FK | Lớp học liên quan. |
| `author_id` | `uuid` | Không | — | FK | Tài khoản tác giả thông báo lớp. |
| `title` | `character varying(200)` | Không | — | — | Tiêu đề. |
| `body` | `text` | Không | — | — | Nội dung thông báo lớp. |
| `published_at` | `timestamp with time zone` | Có | — | — | Thời điểm công bố; xem quy tắc riêng của bảng. |
| `created_at` | `timestamp with time zone` | Không | `now()` | — | Thời điểm tạo. |
| `updated_at` | `timestamp with time zone` | Không | `now()` | — | Thời điểm cập nhật. |

Ràng buộc:

- `announcements_author_id_fkey`: `FOREIGN KEY (author_id) REFERENCES users(id)`
- `announcements_class_id_fkey`: `FOREIGN KEY (class_id) REFERENCES classes(id)`
- `announcements_pkey`: `PRIMARY KEY (id)`

Index bổ sung:

- `ix_announcements_class`: `CREATE INDEX ix_announcements_class ON public.announcements USING btree (class_id, published_at DESC)`

Trigger nghiệp vụ:

- `announcements_immutable`: `CREATE TRIGGER announcements_immutable BEFORE UPDATE ON announcements FOR EACH ROW EXECUTE FUNCTION trg_immutable_columns('class_id', 'author_id')`

### notification_events

Sự kiện nghiệp vụ dùng chung cho nhiều người nhận; actor có thể là hệ thống.

| Cột | Kiểu PostgreSQL | NULL | Mặc định | Khóa | Ý nghĩa |
|---|---|---|---|---|---|
| `id` | `uuid` | Không | `uuidv7()` | PK | Định danh bản ghi. |
| `event_type` | `notification_event_type` | Không | — | — | Loại sự kiện thông báo. |
| `entity_type` | `character varying(50)` | Không | — | — | Loại đối tượng nghiệp vụ, không phải khóa ngoại SQL. |
| `entity_id` | `uuid` | Không | — | — | Định danh đối tượng theo entity_type, không phải khóa ngoại SQL. |
| `payload` | `jsonb` | Không | `'{}'::jsonb` | — | Dữ liệu hiển thị/điều hướng của sự kiện; không chứa điểm hoặc đáp án. |
| `actor_id` | `uuid` | Có | — | FK | Tài khoản gây ra sự kiện; NULL khi hệ thống thực hiện. |
| `created_at` | `timestamp with time zone` | Không | `now()` | — | Thời điểm tạo. |

Ràng buộc:

- `notification_events_actor_id_fkey`: `FOREIGN KEY (actor_id) REFERENCES users(id)`
- `notification_events_pkey`: `PRIMARY KEY (id)`

Index bổ sung:

- `ix_notification_events_entity`: `CREATE INDEX ix_notification_events_entity ON public.notification_events USING btree (entity_type, entity_id)`

### notifications

Một thông báo cho một người nhận và đúng một nguồn; lưu trạng thái đọc riêng.

| Cột | Kiểu PostgreSQL | NULL | Mặc định | Khóa | Ý nghĩa |
|---|---|---|---|---|---|
| `id` | `uuid` | Không | `uuidv7()` | PK | Định danh bản ghi. |
| `recipient_id` | `uuid` | Không | — | FK, UQ | Tài khoản nhận thông báo. |
| `announcement_id` | `uuid` | Có | — | FK, UQ | Thông báo lớp làm nguồn; loại trừ event_id. |
| `event_id` | `uuid` | Có | — | FK, UQ | Sự kiện làm nguồn; loại trừ announcement_id. |
| `created_at` | `timestamp with time zone` | Không | `now()` | — | Thời điểm tạo. |
| `delivered_at` | `timestamp with time zone` | Có | — | — | Mốc gửi qua kênh ngoài; Sprint 3 không sử dụng. |
| `read_at` | `timestamp with time zone` | Có | — | — | Thời điểm đánh dấu đã đọc. |

Ràng buộc:

- `ck_notifications_read`: `CHECK (read_at IS NULL OR read_at >= created_at)`
- `ck_notifications_source`: `CHECK (num_nonnulls(announcement_id, event_id) = 1)`
- `notifications_announcement_id_fkey`: `FOREIGN KEY (announcement_id) REFERENCES announcements(id)`
- `notifications_event_id_fkey`: `FOREIGN KEY (event_id) REFERENCES notification_events(id)`
- `notifications_pkey`: `PRIMARY KEY (id)`
- `notifications_recipient_id_fkey`: `FOREIGN KEY (recipient_id) REFERENCES users(id)`
- `uq_notifications_announcement`: `UNIQUE (recipient_id, announcement_id)`
- `uq_notifications_event`: `UNIQUE (recipient_id, event_id)`

Index bổ sung:

- `ix_notifications_announcement`: `CREATE INDEX ix_notifications_announcement ON public.notifications USING btree (announcement_id) WHERE (announcement_id IS NOT NULL)`
- `ix_notifications_event`: `CREATE INDEX ix_notifications_event ON public.notifications USING btree (event_id) WHERE (event_id IS NOT NULL)`
- `ix_notifications_recipient`: `CREATE INDEX ix_notifications_recipient ON public.notifications USING btree (recipient_id, created_at DESC)`
- `ix_notifications_unread`: `CREATE INDEX ix_notifications_unread ON public.notifications USING btree (recipient_id) WHERE (read_at IS NULL)`

Trigger nghiệp vụ:

- `notifications_immutable`: `CREATE TRIGGER notifications_immutable BEFORE UPDATE ON notifications FOR EACH ROW EXECUTE FUNCTION trg_immutable_columns('recipient_id', 'announcement_id', 'event_id', 'created_at')`

### audit_logs

Nhật ký kiểm toán chỉ ghi thêm. Payload có cấu trúc không chứa điểm, bài làm hoặc đáp án; reason được lưu nguyên văn theo G17.

| Cột | Kiểu PostgreSQL | NULL | Mặc định | Khóa | Ý nghĩa |
|---|---|---|---|---|---|
| `id` | `uuid` | Không | `uuidv7()` | PK | Định danh bản ghi. |
| `actor_id` | `uuid` | Có | — | FK | Tài khoản gây ra sự kiện; NULL khi hệ thống thực hiện. |
| `action` | `character varying(100)` | Không | — | — | Tên hành động kiểm toán dạng đối_tượng.hành_động. |
| `entity_type` | `character varying(50)` | Không | — | — | Loại đối tượng nghiệp vụ, không phải khóa ngoại SQL. |
| `entity_id` | `uuid` | Có | — | — | Định danh đối tượng theo entity_type, không phải khóa ngoại SQL. |
| `old_data` | `jsonb` | Có | — | — | Dữ liệu trước thay đổi đã lọc. |
| `new_data` | `jsonb` | Có | — | — | Dữ liệu sau thay đổi đã lọc. |
| `reason` | `text` | Có | — | — | Lý do nghiệp vụ. |
| `ip_address` | `inet` | Có | — | — | IP của yêu cầu nếu có. |
| `occurred_at` | `timestamp with time zone` | Không | `now()` | — | Thời điểm phát sinh nhật ký. |

Ràng buộc:

- `audit_logs_actor_id_fkey`: `FOREIGN KEY (actor_id) REFERENCES users(id)`
- `audit_logs_pkey`: `PRIMARY KEY (id)`

Index bổ sung:

- `ix_audit_logs_actor`: `CREATE INDEX ix_audit_logs_actor ON public.audit_logs USING btree (actor_id, occurred_at DESC)`
- `ix_audit_logs_entity`: `CREATE INDEX ix_audit_logs_entity ON public.audit_logs USING btree (entity_type, entity_id, occurred_at DESC)`

Trigger nghiệp vụ:

- `audit_logs_append_only`: `CREATE TRIGGER audit_logs_append_only BEFORE DELETE OR UPDATE ON audit_logs FOR EACH ROW EXECUTE FUNCTION trg_append_only()`
- `audit_logs_no_truncate`: `CREATE TRIGGER audit_logs_no_truncate BEFORE TRUNCATE ON audit_logs FOR EACH STATEMENT EXECUTE FUNCTION trg_append_only()`

### session

Bảng kỹ thuật của connect-pg-simple, nằm ngoài ERD nghiệp vụ.

| Cột | Kiểu PostgreSQL | NULL | Mặc định | Khóa | Ý nghĩa |
|---|---|---|---|---|---|
| `sid` | `character varying` | Không | — | PK | Định danh session. |
| `sess` | `json` | Không | — | — | Nội dung session dạng JSON; không dùng làm dữ liệu nghiệp vụ. |
| `expire` | `timestamp(6) without time zone` | Không | — | — | Hạn hết hiệu lực session. |

Ràng buộc:

- `session_pkey`: `PRIMARY KEY (sid)`

Index bổ sung:

- `IDX_session_expire`: `CREATE INDEX "IDX_session_expire" ON public.session USING btree (expire)`

## View và dữ liệu dẫn xuất

View không lưu bản ghi riêng, không có PK/FK/DEFAULT riêng; khả năng NULL của đầu ra phụ thuộc phép join và dữ liệu nguồn, không suy từ `pg_attribute.attnotnull` của view. Công thức đầy đủ nằm trong `03_views.sql`. Không dùng view nội bộ của giảng viên để trả điểm cho sinh viên.

### v_assessment_scores

Điểm được chọn từ kết quả hiện hành của các lượt đã nộp; loại lượt bị thay thế bằng extra_attempt.

| Cột đầu ra | Kiểu PostgreSQL | Ý nghĩa |
|---|---|---|
| `enrollment_id` | `uuid` | Ghi danh của sinh viên trong lớp. |
| `assessment_id` | `uuid` | Đề kiểm tra liên quan. |
| `attempt_id` | `uuid` | Lượt làm bài liên quan. |
| `selected_marks` | `numeric(7,2)` | Điểm được chọn theo chính sách từ các lượt đủ điều kiện. |
| `policy` | `score_policy` | Chính sách chọn điểm có hiệu lực. |

### v_assessment_totals

Số câu và tổng điểm tối đa của đề.

| Cột đầu ra | Kiểu PostgreSQL | Ý nghĩa |
|---|---|---|
| `assessment_id` | `uuid` | Đề kiểm tra liên quan. |
| `item_count` | `bigint` | Số câu trong đề. |
| `max_total` | `numeric` | Tổng điểm tối đa, tính từ các câu trong đề. |

### v_current_results

Phiên bản kết quả mới nhất của mỗi lượt, kể cả chưa công bố; dành cho giảng viên.

| Cột đầu ra | Kiểu PostgreSQL | Ý nghĩa |
|---|---|---|
| `id` | `uuid` | Định danh bản ghi. |
| `attempt_id` | `uuid` | Lượt làm bài liên quan. |
| `version_no` | `smallint` | Số phiên bản trong phạm vi thực thể chủ. |
| `status` | `result_status` | Trạng thái; xem ENUM và CHECK của bảng. |
| `total_marks` | `numeric(7,2)` | Ảnh chụp tổng điểm của phiên bản kết quả, không ghi đè. |
| `basis` | `result_basis` | Nguồn hình thành kết quả: tự động, thủ công, chấm lại hoặc phúc khảo. |
| `regrade_decision_id` | `uuid` | Quyết định chấm lại dẫn tới phiên bản kết quả. |
| `review_request_id` | `uuid` | Yêu cầu phúc khảo dẫn tới phiên bản kết quả. |
| `change_reason` | `text` | Lý do tạo phiên bản kết quả mới. |
| `created_by` | `uuid` | Tài khoản tạo phiên bản kết quả; NULL khi hệ thống chấm tự động. |
| `created_at` | `timestamp with time zone` | Thời điểm tạo. |
| `reviewed_by` | `uuid` | Tài khoản rà soát kết quả nếu có; feature 009 không ghi cột này. |
| `reviewed_at` | `timestamp with time zone` | Thời điểm rà soát kết quả nếu có; feature 009 không ghi cột này. |
| `published_by` | `uuid` | Tài khoản công bố. |
| `published_at` | `timestamp with time zone` | Thời điểm công bố; xem quy tắc riêng của bảng. |

### v_enrollment_progress

Số đề công bố và số đề đã nộp theo ghi danh; không lưu thêm bảng tiến độ.

| Cột đầu ra | Kiểu PostgreSQL | Ý nghĩa |
|---|---|---|
| `enrollment_id` | `uuid` | Ghi danh của sinh viên trong lớp. |
| `class_id` | `uuid` | Lớp học liên quan. |
| `student_id` | `uuid` | Sinh viên của ghi danh. |
| `published_assessments` | `bigint` | Số đề đang công bố trong lớp. |
| `submitted_assessments` | `bigint` | Số đề có lượt đã nộp. |

### v_published_assessment_scores

Như v_assessment_scores nhưng chỉ dùng kết quả đã công bố.

| Cột đầu ra | Kiểu PostgreSQL | Ý nghĩa |
|---|---|---|
| `enrollment_id` | `uuid` | Ghi danh của sinh viên trong lớp. |
| `assessment_id` | `uuid` | Đề kiểm tra liên quan. |
| `attempt_id` | `uuid` | Lượt làm bài liên quan. |
| `selected_marks` | `numeric(7,2)` | Điểm được chọn theo chính sách từ các lượt đủ điều kiện. |
| `policy` | `score_policy` | Chính sách chọn điểm có hiệu lực. |

### v_published_results

Phiên bản đã công bố mới nhất của mỗi lượt; bản sửa chưa công bố không thay bản sinh viên thấy.

| Cột đầu ra | Kiểu PostgreSQL | Ý nghĩa |
|---|---|---|
| `id` | `uuid` | Định danh bản ghi. |
| `attempt_id` | `uuid` | Lượt làm bài liên quan. |
| `version_no` | `smallint` | Số phiên bản trong phạm vi thực thể chủ. |
| `status` | `result_status` | Trạng thái; xem ENUM và CHECK của bảng. |
| `total_marks` | `numeric(7,2)` | Ảnh chụp tổng điểm của phiên bản kết quả, không ghi đè. |
| `basis` | `result_basis` | Nguồn hình thành kết quả: tự động, thủ công, chấm lại hoặc phúc khảo. |
| `regrade_decision_id` | `uuid` | Quyết định chấm lại dẫn tới phiên bản kết quả. |
| `review_request_id` | `uuid` | Yêu cầu phúc khảo dẫn tới phiên bản kết quả. |
| `change_reason` | `text` | Lý do tạo phiên bản kết quả mới. |
| `created_by` | `uuid` | Tài khoản tạo phiên bản kết quả; NULL khi hệ thống chấm tự động. |
| `created_at` | `timestamp with time zone` | Thời điểm tạo. |
| `reviewed_by` | `uuid` | Tài khoản rà soát kết quả nếu có; feature 009 không ghi cột này. |
| `reviewed_at` | `timestamp with time zone` | Thời điểm rà soát kết quả nếu có; feature 009 không ghi cột này. |
| `published_by` | `uuid` | Tài khoản công bố. |
| `published_at` | `timestamp with time zone` | Thời điểm công bố; xem quy tắc riêng của bảng. |

## Dấu vân tay nguồn và quy tắc

SHA-256 chuẩn hóa CRLF thành LF, không ghi ngày giờ hoặc OID. Hash nguồn phát hiện thay đổi ba file SQL; hash catalog dùng toàn bộ `pg_get_viewdef` và `pg_get_functiondef`, gồm công thức view, thân hàm trigger và hàm hỗ trợ. `--check` vì vậy phát hiện cả thay đổi quy tắc không làm đổi cột hoặc chữ ký trigger. Nạp SQL từ checkout vào database riêng trước khi sinh hoặc kiểm tra.

| Nguồn SQL | SHA-256 |
|---|---|
| `01_schema.sql` | `3a9f59fefe2a3860acdb385f78fd759f5817f854af46453bd029e2ccf83006ab` |
| `02_business_rules.sql` | `e8ac22d6fecdd7924a3df917bb77b89ead541df51743c66eae4e2bf201edbd6c` |
| `03_views.sql` | `12646436b5fb689255070a3bc35b09748034abf2a64b693c32246351faafb021` |

| Đối tượng catalog | SHA-256 định nghĩa đầy đủ |
|---|---|
| View `v_assessment_scores` | `f4add01424aef980949fb4b6d01fb2845107fd1b15c28d0ff1ae7c9f006b88fe` |
| View `v_assessment_totals` | `dd0d7ba8a98cfdabce947692b2740300efd53c04eacccc39fc8bf8d69e77a4eb` |
| View `v_current_results` | `f3ac22e3daa0084a57f1b2589dccb6ecb273d57b6b07beb73a719110db6a4c56` |
| View `v_enrollment_progress` | `2da0f988be245d86de35ff3a0d4d11c13c6bd815fd8d1b2a426fb873aaa326a4` |
| View `v_published_assessment_scores` | `3d2bd19cfa152827d9687a5d130a4245d96b1371a198efb9f79366770ef2e85a` |
| View `v_published_results` | `9f096cbc6a17f0ee6de159d5ee542956dbf7ddc5f7f9cf0e966a631cf1f081d3` |
| Hàm `raise_rule(p_rule text, p_message text)` | `f1f388d4e9143f0d906f43a9ac7c2bbda9962e54e25863c705485d7ac03e16dc` |
| Hàm `trg_answer_key_lock()` | `7e67d1570016c7cb45d7ffd6ceea447627899f0b48021fca9bfef9924bb955d0` |
| Hàm `trg_append_only()` | `5dc391b5ef8c44209edf10cd21467f231048e3c13aa77f715be2b11da744dfd5` |
| Hàm `trg_assessment_approvals_guard()` | `cd388ce0226b1802c847e69071383e9f19d002a81ea7fea9cec3177fbce62f6f` |
| Hàm `trg_assessment_exceptions_guard()` | `d7d1f0d7365156da27cc8fe319b447361cd27fc3485e7283d8509235639a58c9` |
| Hàm `trg_assessment_items_guard()` | `5edb82f2b500f28a866b67c154f5a462c798d881dac4c6e238d3b4b469d2a57c` |
| Hàm `trg_assessments_guard()` | `a3d526bda87275d672a4b8ad7e89f2957614ccdc07d67884fcaaf33d1beb5154` |
| Hàm `trg_attempts_apply_extensions()` | `3d8b3f5aa241f02f5dd06d09f2dccc2681dff530ba400d0816fe91349b1813ab` |
| Hàm `trg_attempts_guard()` | `b798dbd6a72733574557ac77f29662c27fd8d9eceaa4b64efa5269fa04d0f881` |
| Hàm `trg_class_has_responsible()` | `bda2afb9b0f7f6035b8cdf2cf8d9243ff97daf4ddfe7225af06f4443228dc453` |
| Hàm `trg_enrollment_history_in_sync()` | `73d75949a54338cb584fae5bbbefcb4ae97c90f659676c95164e160681ac298f` |
| Hàm `trg_enrollment_history_server_time()` | `3e53ee502614a256d28c0b4ba9d57e4ab874d33d9de669663ea06ad56fa7600d` |
| Hàm `trg_enrollments_exclusive()` | `a5b9c2bec8adfd6e065c0b5e6a3952d3a960700f697ddb3972523d286c330d0d` |
| Hàm `trg_exception_attempts_apply()` | `69a19ac442548218e978eaa770db129e942ece5608a7a77a389ee6e9334dcd9f` |
| Hàm `trg_exception_attempts_guard()` | `eb7adb15f9f3b3a0b27b3b33750a06b37620892a1cdd6b63e7cd4210883d3bc3` |
| Hàm `trg_immutable_columns()` | `ba5471c62f00ec12077096bdc44719821f323320ec4cb5bd3445003d48d2d70f` |
| Hàm `trg_material_publication_history_in_sync()` | `82e543b9269f362d5cc06f623da95eebda6248236c0fb97747f7f6f59609cd00` |
| Hàm `trg_material_publication_versions_guard()` | `c33c9633266e2b36fbf1a10e7a24956f062c78b81508dd112df7e92f573c80fd` |
| Hàm `trg_material_publications_guard()` | `5ad3ea823c35788d4da57f6f729f2df25731646558375cb76d41f25aad83d91d` |
| Hàm `trg_no_delete()` | `7f7ce237860c62e89cf044404c7903c932d095b0678aa69765ecdb64491abad3` |
| Hàm `trg_question_versions_guard()` | `51a4376bee41e172cb0b26f746bedbcfef5ede1382f67e206ff36507a5c1d6c6` |
| Hàm `trg_regrade_decisions_guard()` | `9415db5a6c41da8684bba23d9fcca76a254321ecd716a3b9785a12e68d4e5261` |
| Hàm `trg_response_options_guard()` | `ebf158b098d2809c01dfc8f386618a6c543074667c7ec7d295830eb592d11cf6` |
| Hàm `trg_responses_guard()` | `52e4a80e41a81aaae477c21117fab3b1d15e001c30fe57b675d2702c991c60f7` |
| Hàm `trg_result_item_marks_guard()` | `3bb6348063637969a404f14fe8d7f09aa2cca6d5aa2a901304f29bfdb28ac044` |
| Hàm `trg_results_consistent()` | `8e68ba120b9305cd3f3d8326cfe2bee3813db713852c29417b708b96f8589c6c` |
| Hàm `trg_results_guard()` | `f9501d08fd4cb88ceb7ea2cd7b6b297320fa5d3228cb746f0223c295af650bce` |
| Hàm `trg_results_release_once()` | `e7027ab8e1b5f12f081f59d0bf4d32e330fe1aacfda54e7238227a3ca5299114` |
| Hàm `trg_review_requests_guard()` | `337dd767e6877bf6220ac0518e11295bbd1ea1dcbb3c01b0da1929c8926fdcc3` |
| Hàm `trg_revoke_once()` | `8e7f49c19ee66807449a09e4a7eba33a4ed7df83382fd5815fadfb2b0b0f263d` |
| Hàm `trg_teaching_assignments_guard()` | `1ceea6d2833cc29d256c8903e60103ef8c477f9e67c86e309a3ed878e0d03e4d` |

## Sinh lại và kiểm tra

Cài dependency backend, nạp ba file SQL theo thứ tự vào một database PostgreSQL 18 riêng, rồi chạy từ thư mục gốc repo với `DATABASE_URL` trỏ đến database đó:

```sh
node scripts/data-dictionary.mjs
node scripts/data-dictionary.mjs --check
```

Script chỉ đọc catalog trong transaction READ ONLY; không tạo/sửa bảng và không đọc dữ liệu người dùng. `--check` trả mã lỗi nếu tài liệu khác bản sinh từ catalog. `--output <path>` chọn file xuất hoặc file cần kiểm tra. Khi đổi schema, cập nhật mô tả theo bảng, danh sách bảng kỹ thuật, ERD và tài liệu liên quan trong cùng PR; CI chạy lại kiểm tra từ điển.
