const courseInUse = 'The course is in use and cannot be deleted. Archive it instead.';

export const RULE_MESSAGES: Readonly<Record<string, string>> = {
  membership_exclusive: 'A person cannot teach a class and be an active student of it.',
  material_publications_same_course:
    "Only materials of this class's course can be used in the class.",
  material_publications_class_closed: 'The class is closed. Nothing new can be published.',
  ck_material_publications_window: 'The end time must be after the release time.',
  uq_material_publications_class_material: 'This material already has an entry in the class.',
  fk_material_publications_version: 'The version does not belong to this material.',
  material_publication_versions_same_material: 'The version does not belong to this material.',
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
  uq_question_banks_course_name: 'This course already has a question bank with this name.',
  uq_question_bank_grants_active:
    'This lecturer already has a permission on the bank. Revoke it first.',
  question_bank_grants_revoked_once: 'This permission was already revoked.',
  uq_question_versions_no: 'Another version of this question was just saved. Reload and try again.',
  ck_question_versions_reviewer_not_author:
    'The author of a version cannot approve it. Another lecturer with the manage permission must review it.',
  question_versions_status_transition: 'This version is not in the right state for this action.',
  question_versions_answer_key:
    'The answer key does not fit the question type, so the version cannot be approved.',
  question_versions_immutable: 'An approved version cannot be changed. Save a new version instead.',
};
