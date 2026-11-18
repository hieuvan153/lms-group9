export const RULE_MESSAGES: Readonly<Record<string, string>> = {
  membership_exclusive: 'A user cannot teach and be enrolled in the same class.',
  uq_users_email: 'This email address is already in use.',
  ck_academic_terms_dates: 'The term must end after it starts.',
  classes_course_id_fkey: 'A class refers to this course.',
  enrollments_history_in_sync: 'An enrollment status change requires a matching history entry.',
};
