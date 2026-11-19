const courseInUse = 'The course is in use and cannot be deleted. Archive it instead.';

export const RULE_MESSAGES: Readonly<Record<string, string>> = {
  membership_exclusive: 'A person cannot teach a class and be an active student of it.',
  uq_users_email: 'This email address is already in use.',
  uq_student_profiles_code: 'This student code is already used.',
  uq_lecturer_profiles_code: 'This staff code is already used.',
  uq_user_roles_active: 'The account already holds this role.',
  user_roles_revoked_once: 'This role was already revoked.',
  enrollments_history_in_sync: 'An enrollment status change requires a matching history entry.',
  uq_courses_code: 'This course code is already used.',
  uq_academic_terms_code: 'This term code is already used.',
  ck_academic_terms_dates: 'The end date must be after the start date.',
  classes_course_id_fkey: courseInUse,
  materials_course_id_fkey: courseInUse,
  question_banks_course_id_fkey: courseInUse,
  classes_term_id_fkey: 'The term has classes and cannot be deleted.',
  uq_classes_term_code: 'This class code is already used in the term.',
  classes_active_has_responsible: 'An active class needs exactly one responsible lecturer.',
  uq_teaching_assignments_responsible:
    "The class already has a responsible lecturer. Use 'Replace responsible lecturer'.",
  uq_teaching_assignments_current: 'This lecturer is already assigned to the class.',
  teaching_assignments_period: 'This assignment has already ended.',
};
