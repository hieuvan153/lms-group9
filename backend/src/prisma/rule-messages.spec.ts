import { describe, expect, it } from '@jest/globals';
import { RULE_MESSAGES } from './rule-messages.js';

describe('BP1 rule messages', () => {
  it.each([
    'uq_courses_code',
    'uq_academic_terms_code',
    'ck_academic_terms_dates',
    'classes_course_id_fkey',
    'materials_course_id_fkey',
    'question_banks_course_id_fkey',
    'classes_term_id_fkey',
    'uq_classes_term_code',
    'classes_active_has_responsible',
    'uq_teaching_assignments_responsible',
    'uq_teaching_assignments_current',
    'membership_exclusive',
    'teaching_assignments_period',
  ])('has a message for %s', (ruleId) => {
    expect(RULE_MESSAGES[ruleId]).toEqual(expect.any(String));
  });

  it.each([
    'uq_users_email',
    'uq_student_profiles_code',
    'uq_lecturer_profiles_code',
    'uq_user_roles_active',
    'user_roles_revoked_once',
  ])('has a message for the account rule %s', (ruleId) => {
    expect(RULE_MESSAGES[ruleId]).toEqual(expect.any(String));
  });

  it.each([
    'uq_question_banks_course_name',
    'uq_question_bank_grants_active',
    'question_bank_grants_revoked_once',
    'uq_question_versions_no',
    'ck_question_versions_reviewer_not_author',
    'question_versions_status_transition',
    'question_versions_answer_key',
    'question_versions_immutable',
  ])('has a message for the question bank rule %s', (ruleId) => {
    expect(RULE_MESSAGES[ruleId]).toEqual(expect.any(String));
  });

  it.each([
    'assessment_items_locked',
    'assessment_items_version',
    'uq_assessment_items_question',
    'uq_assessment_items_position',
    'assessments_have_items',
    'ck_assessments_publish_ready',
    'ck_assessments_exam_window',
    'ck_assessments_in_window',
    'assessments_need_approval',
    'assessments_class_closed',
    'assessments_status_transition',
    'assessment_approvals_exam_only',
    'uq_assessment_approvals_pending',
    'assessment_approvals_final',
    'assessment_approvals_state',
    'uq_assessments_replaces',
    'ck_assessments_exam_is_assessed',
    'ck_assessments_open_close',
    'ck_assessments_duration',
    'ck_assessments_max_attempts',
    'ck_assessments_window_order',
    'ck_assessment_items_max_mark',
  ])('has a message for the assessment rule %s (feature 006)', (ruleId) => {
    expect(RULE_MESSAGES[ruleId]).toEqual(expect.any(String));
  });

  it.each([
    'attempts_window',
    'attempts_limit',
    'attempts_active_enrollment',
    'attempts_class_active',
    'attempts_published_assessment',
    'attempts_answers_released',
    'responses_attempt_open',
    'responses_item_in_assessment',
    'responses_option_in_version',
    'responses_text_for_fill_blank',
    'response_options_attempt_open',
    'response_options_multiple_choice_only',
    'response_options_option_in_version',
  ])('has a message for the exam taking rule %s (feature 007)', (ruleId) => {
    expect(RULE_MESSAGES[ruleId]).toEqual(expect.any(String));
  });

  it.each(['ck_assessments_answers_after_close', 'assessments_answers_sittings_open'])(
    'AC-009-US5-03 AC-009-US5-04 has a message for the release rule %s (feature 009)',
    (ruleId) => {
      expect(RULE_MESSAGES[ruleId]).toEqual(expect.any(String));
    },
  );

  it.each([
    [
      'ck_assessments_answers_after_close',
      'The correct answers of an assessed assessment can be released only after its closing time.',
    ],
    [
      'assessments_answers_sittings_open',
      'The answers cannot be released yet: an attempt is still in progress or a make-up sitting has not ended.',
    ],
  ])('AC-009-US5-03 AC-009-US5-04 words the message of %s as plan.md says', (ruleId, message) => {
    expect(RULE_MESSAGES[ruleId]).toBe(message);
  });

  it.each([
    ['uq_review_requests_open', 'A review request for this result or question is already open.'],
    [
      'review_requests_published_result',
      'A review can be requested only for a submitted attempt whose result is published.',
    ],
    ['review_requests_item_in_assessment', 'The question does not belong to this assessment.'],
    ['review_requests_final', 'This review request has already been decided.'],
    [
      'result_item_marks_valid',
      'A mark must belong to a question of this assessment and cannot be higher than its maximum.',
    ],
    ['uq_results_version', 'The result was changed at the same moment. Reload and try again.'],
    [
      'regrade_decisions_versions',
      'The corrected version must be an approved version of the same question.',
    ],
    ['ck_regrade_decisions_versions', 'This version is already used for marking.'],
    [
      'regrade_decisions_from_version',
      'Another regrading of this question was recorded at the same moment. Reload and try again.',
    ],
    [
      'exception_attempts_state',
      'The exception cannot be applied to the attempt in its present state.',
    ],
    ['exception_attempts_match', 'The attempt does not belong to this student and assessment.'],
    ['ck_assessment_exceptions_period', 'The end of the time window must be after its start.'],
    ['result_changed', 'The result was changed. Reload the page.'],
    [
      'concurrent_change',
      'Another change was saved at the same moment. Reload the page and try again.',
    ],
  ])('has the message of plan.md for the rule of feature 010 %s', (ruleId, message) => {
    expect(RULE_MESSAGES[ruleId]).toBe(message);
  });

  it('keeps the message that feature 007 gave attempts_answers_released', () => {
    expect(RULE_MESSAGES.attempts_answers_released).toBe(
      'The answers of this assessment have been released; it can no longer be taken.',
    );
  });

  it('gives the same archive advice regardless of what refers to a course', () => {
    const message = 'The course is in use and cannot be deleted. Archive it instead.';
    expect(RULE_MESSAGES.classes_course_id_fkey).toBe(message);
    expect(RULE_MESSAGES.materials_course_id_fkey).toBe(message);
    expect(RULE_MESSAGES.question_banks_course_id_fkey).toBe(message);
  });
});
