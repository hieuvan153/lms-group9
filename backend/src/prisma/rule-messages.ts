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
  // Feature 006 (plan.md "Database rules and API errors").
  assessment_items_locked:
    'The questions of this assessment are fixed. Create a replacement to change them.',
  assessment_items_version:
    'Only an approved question version from a bank of this course can be used. Remove a question whose version is no longer approved.',
  uq_assessment_items_question: 'This question is already in the assessment.',
  uq_assessment_items_position:
    'Another question was added at the same moment. Reload and try again.',
  assessments_have_items: 'The assessment needs at least one question.',
  ck_assessments_publish_ready:
    'The assessment needs an opening time, a closing time and a duration.',
  ck_assessments_exam_window: 'The exam window has not been recorded by an administrator.',
  ck_assessments_in_window: 'The opening and closing times must lie inside the exam window.',
  assessments_need_approval:
    'A midterm or final exam must be approved by the lead lecturer before it is published.',
  assessments_class_closed: 'The class is closed. Nothing new can be published in it.',
  assessments_status_transition: 'The assessment is not in the right state for this action.',
  assessment_approvals_exam_only:
    'Only midterm and final exams are submitted for approval. This assessment can be published directly.',
  uq_assessment_approvals_pending: 'This exam is already waiting for approval.',
  assessment_approvals_final: 'This request has already been decided.',
  assessment_approvals_state: 'The exam is not waiting for approval.',
  uq_assessments_replaces: 'This assessment already has a replacement.',
  ck_assessments_exam_is_assessed: 'A midterm or final exam must be of kind assessed.',
  ck_assessments_open_close: 'The closing time must be after the opening time.',
  ck_assessments_duration: 'The duration must be between 1 and 600 minutes.',
  ck_assessments_max_attempts: 'The number of attempts must be between 1 and 100.',
  ck_assessments_window_order: 'The end of the exam window must be after its start.',
  ck_assessment_items_max_mark: 'The marks must be greater than 0.',
  // Feature 007 (plan.md "Database rules and API errors").
  attempts_window: 'This assessment is not open now.',
  attempts_limit: 'You have no attempts left for this assessment.',
  attempts_active_enrollment:
    'Your enrollment in this class is not active, so you cannot start a new attempt.',
  attempts_class_active: 'This class is not active.',
  attempts_published_assessment: 'This assessment is no longer available.',
  attempts_answers_released:
    'The answers of this assessment have been released; it can no longer be taken.',
  responses_attempt_open: 'Not saved: the attempt is closed or its time is over.',
  responses_item_in_assessment: 'This question does not belong to the attempt.',
  responses_option_in_version: 'This option does not belong to the question.',
  responses_text_for_fill_blank: 'Only a fill-in-the-blank question takes a text answer.',
  response_options_attempt_open: 'Not saved: the attempt is closed or its time is over.',
  response_options_multiple_choice_only: 'Only a multiple-answers question takes several options.',
  response_options_option_in_version: 'This option does not belong to the question.',
  // Feature 009 (plan.md "Database rules and API errors").
  ck_assessments_answers_after_close:
    'The correct answers of an assessed assessment can be released only after its closing time.',
  assessments_answers_sittings_open:
    'The answers cannot be released yet: an attempt is still in progress or a make-up sitting has not ended.',
  // Feature 010 (plan.md "Database rules and API errors").
  uq_review_requests_open: 'A review request for this result or question is already open.',
  review_requests_published_result:
    'A review can be requested only for a submitted attempt whose result is published.',
  review_requests_item_in_assessment: 'The question does not belong to this assessment.',
  review_requests_final: 'This review request has already been decided.',
  result_item_marks_valid:
    'A mark must belong to a question of this assessment and cannot be higher than its maximum.',
  uq_results_version: 'The result was changed at the same moment. Reload and try again.',
  regrade_decisions_versions:
    'The corrected version must be an approved version of the same question.',
  ck_regrade_decisions_versions: 'This version is already used for marking.',
  regrade_decisions_from_version:
    'Another regrading of this question was recorded at the same moment. Reload and try again.',
  exception_attempts_state: 'The exception cannot be applied to the attempt in its present state.',
  exception_attempts_match: 'The attempt does not belong to this student and assessment.',
  ck_assessment_exceptions_period: 'The end of the time window must be after its start.',
  result_changed: 'The result was changed. Reload the page.',
  concurrent_change: 'Another change was saved at the same moment. Reload the page and try again.',
};
