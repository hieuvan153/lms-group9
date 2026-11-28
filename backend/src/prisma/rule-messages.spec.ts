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

  it('gives the same archive advice regardless of what refers to a course', () => {
    const message = 'The course is in use and cannot be deleted. Archive it instead.';
    expect(RULE_MESSAGES.classes_course_id_fkey).toBe(message);
    expect(RULE_MESSAGES.materials_course_id_fkey).toBe(message);
    expect(RULE_MESSAGES.question_banks_course_id_fkey).toBe(message);
  });
});
