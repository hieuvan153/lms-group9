import { randomBytes } from 'node:crypto';
import type {
  Prisma,
  assessment_kind,
  assessment_purpose,
  bank_permission,
  class_status,
  enrollment_status,
  notification_event_type,
  question_type,
  score_policy,
  teaching_role,
  user_status,
  users,
} from '../../src/generated/prisma/client.js';

type Db = Prisma.TransactionClient;
type RoleCode = 'ADMIN' | 'LECTURER' | 'STUDENT';

const code = (prefix: string) => prefix + randomBytes(4).toString('hex');

export function createDepartment(db: Db) {
  return db.departments.create({ data: { code: code('D'), name: 'Test department' } });
}

export async function createUser(
  db: Db,
  options: {
    roles?: RoleCode[];
    studentCode?: string;
    staffCode?: string;
    departmentId?: string;
    grantedBy?: string;
    email?: string;
    fullName?: string;
    passwordHash?: string;
    mustChangePassword?: boolean;
    status?: user_status;
  } = {},
): Promise<users> {
  const roles = options.roles ?? [];
  const grantedBy = roles.some((role) => role !== 'ADMIN')
    ? (options.grantedBy ?? (await createUser(db, { roles: ['ADMIN'] })).id)
    : options.grantedBy;
  const departmentId = roles.includes('LECTURER')
    ? (options.departmentId ?? (await createDepartment(db)).id)
    : undefined;

  return db.users.create({
    data: {
      email: options.email ?? `${code('u')}@example.test`,
      full_name: options.fullName ?? 'Test user',
      password_hash: options.passwordHash,
      must_change_password: options.mustChangePassword,
      status: options.status,
      user_roles_user_roles_user_idTousers: {
        create: roles.map((role_code) => ({ role_code, granted_by: grantedBy })),
      },
      student_profiles: roles.includes('STUDENT')
        ? { create: { student_code: options.studentCode ?? code('S') } }
        : undefined,
      lecturer_profiles: departmentId
        ? { create: { staff_code: options.staffCode ?? code('L'), department_id: departmentId } }
        : undefined,
    },
  });
}

export function createAuditRow(
  db: Db,
  options: {
    actorId?: string;
    action: string;
    entityType: string;
    entityId?: string;
    oldData?: Prisma.InputJsonValue;
    newData?: Prisma.InputJsonValue;
    reason?: string;
    ipAddress?: string;
    occurredAt?: Date;
  },
) {
  return db.audit_logs.create({
    data: {
      actor_id: options.actorId,
      action: options.action,
      entity_type: options.entityType,
      entity_id: options.entityId,
      old_data: options.oldData,
      new_data: options.newData,
      reason: options.reason,
      ip_address: options.ipAddress,
      occurred_at: options.occurredAt,
    },
  });
}

export function createTerm(db: Db) {
  return db.academic_terms.create({
    data: {
      code: code('T'),
      name: 'Test term',
      start_date: new Date('2026-01-01'),
      end_date: new Date('2026-06-30'),
    },
  });
}

export async function createCourse(db: Db, departmentId?: string) {
  return db.courses.create({
    data: {
      code: code('C'),
      title: 'Test course',
      credits: 3,
      department_id: departmentId ?? (await createDepartment(db)).id,
    },
  });
}

export async function createClass(
  db: Db,
  options: {
    courseId?: string;
    termId?: string;
    createdBy?: string;
    status?: class_status;
    responsibleLecturerId?: string;
  } = {},
) {
  const createdBy = options.createdBy ?? (await createUser(db, { roles: ['ADMIN'] })).id;
  const lecturerId =
    options.status === 'active'
      ? (options.responsibleLecturerId ??
        (await createUser(db, { roles: ['LECTURER'], grantedBy: createdBy })).id)
      : undefined;

  return db.classes.create({
    data: {
      course_id: options.courseId ?? (await createCourse(db)).id,
      term_id: options.termId ?? (await createTerm(db)).id,
      class_code: code('CL'),
      status: options.status ?? 'draft',
      created_by: createdBy,
      teaching_assignments: lecturerId
        ? {
            create: {
              lecturer_id: lecturerId,
              teaching_role: 'responsible',
              assigned_by: createdBy,
            },
          }
        : undefined,
    },
  });
}

export function createTeachingAssignment(
  db: Db,
  options: { classId: string; lecturerId: string; assignedBy: string; role?: teaching_role },
) {
  return db.teaching_assignments.create({
    data: {
      class_id: options.classId,
      lecturer_id: options.lecturerId,
      teaching_role: options.role ?? 'supporting',
      assigned_by: options.assignedBy,
    },
  });
}

export function createEnrollment(
  db: Db,
  options: { classId: string; studentId: string; approvedBy: string },
) {
  return db.enrollments.create({
    data: {
      class_id: options.classId,
      student_id: options.studentId,
      approved_by: options.approvedBy,
      enrollment_status_history: {
        create: { status: 'active', changed_by: options.approvedBy, reason: 'Test fixture' },
      },
    },
  });
}

export function createMaterial(db: Db, options: { courseId: string; createdBy: string }) {
  return db.materials.create({
    data: {
      course_id: options.courseId,
      title: 'Test material',
      created_by: options.createdBy,
      material_versions: {
        create: {
          version_no: 1,
          external_url: `https://example.test/${code('material-')}`,
          created_by: options.createdBy,
        },
      },
    },
    include: { material_versions: true },
  });
}

export function createPublication(
  db: Db,
  options: { classId: string; materialId: string; versionId: string; changedBy: string },
) {
  return db.material_publications.create({
    data: {
      class_id: options.classId,
      material_id: options.materialId,
      material_version_id: options.versionId,
      unit_type: 'week',
      unit_no: 1,
      material_publication_versions: {
        create: { material_version_id: options.versionId, changed_by: options.changedBy },
      },
    },
  });
}

export function createQuestionBank(
  db: Db,
  options: { courseId: string; createdBy: string; name?: string },
) {
  return db.question_banks.create({
    data: {
      course_id: options.courseId,
      name: options.name ?? code('Bank '),
      created_by: options.createdBy,
    },
  });
}

export function createBankGrant(
  db: Db,
  options: { bankId: string; lecturerId: string; permission: bank_permission; grantedBy: string },
) {
  return db.question_bank_grants.create({
    data: {
      bank_id: options.bankId,
      lecturer_id: options.lecturerId,
      permission: options.permission,
      granted_by: options.grantedBy,
    },
  });
}

/**
 * Inserts a question with version 1 as a draft and a valid answer key for the type, then
 * approves it when `approvedBy` is given. For the two option types the caller may give the
 * option texts and the positions (1-based) of the correct ones.
 */
export async function createQuestionVersion(
  db: Db,
  options: {
    bankId: string;
    authorId: string;
    type: question_type;
    approvedBy?: string;
    options?: string[];
    correctPositions?: number[];
  },
) {
  const { type } = options;
  const texts = options.options ?? ['Option A', 'Option B', 'Option C', 'Option D'];
  const correct = new Set(options.correctPositions ?? (type === 'multiple_choice' ? [1, 3] : [1]));
  const keyOptions =
    type === 'single_choice' || type === 'multiple_choice'
      ? texts.map((content, index) => ({
          position: index + 1,
          content,
          is_correct: correct.has(index + 1),
        }))
      : type === 'true_false'
        ? [
            { position: 1, content: 'True', is_correct: true },
            { position: 2, content: 'False', is_correct: false },
          ]
        : [];
  const question = await db.questions.create({
    data: {
      bank_id: options.bankId,
      topic: code('Topic '),
      created_by: options.authorId,
      question_versions: {
        create: {
          version_no: 1,
          question_type: type,
          prompt: code('Prompt '),
          created_by: options.authorId,
          question_options: { create: keyOptions },
          question_accepted_answers: {
            create: type === 'fill_blank' ? [{ answer_text: 'answer' }] : [],
          },
        },
      },
    },
    include: { question_versions: { select: { id: true } } },
  });
  const [{ id }] = question.question_versions;
  if (options.approvedBy) {
    await db.$executeRaw`
      UPDATE question_versions
         SET status = 'approved', reviewed_by = ${options.approvedBy}::uuid,
             reviewed_at = statement_timestamp()
       WHERE id = ${id}::uuid`;
  }
  return db.question_versions.findUniqueOrThrow({
    where: { id },
    include: {
      questions: true,
      question_options: { orderBy: { position: 'asc' } },
      question_accepted_answers: { orderBy: { id: 'asc' } },
    },
  });
}

/** Feature 006: the lead lecturer of a subject group (the lecturer must belong to it). */
export function setDepartmentLeader(db: Db, options: { departmentId: string; lecturerId: string }) {
  return db.departments.update({
    where: { id: options.departmentId },
    data: { leader_id: options.lecturerId },
  });
}

export interface AssessmentOptions {
  title?: string;
  instructions?: string | null;
  kind?: assessment_kind;
  purpose?: assessment_purpose;
  openAt?: Date | null;
  closeAt?: Date | null;
  durationMinutes?: number | null;
  maxAttempts?: number;
  scorePolicy?: score_policy;
  /** Records an exam window; by default one hour before the opening to one after the closing. */
  window?: { recordedBy: string; startsAt?: Date; endsAt?: Date };
}

const HOUR = 60 * 60 * 1000;

/**
 * Inserts a draft. By default a practice weekly quiz that opened an hour ago (database clock),
 * closes in seven days and lasts 20 minutes; a midterm or final exam is of kind assessed.
 */
export async function createAssessment(
  db: Db,
  options: { classId: string; createdBy: string } & AssessmentOptions,
) {
  const [{ now }] = await db.$queryRaw<{ now: Date }[]>`SELECT now()`;
  const purpose = options.purpose ?? 'weekly_quiz';
  const exam = purpose === 'midterm' || purpose === 'final';
  const openAt = options.openAt === undefined ? new Date(now.getTime() - HOUR) : options.openAt;
  const closeAt =
    options.closeAt === undefined ? new Date(now.getTime() + 7 * 24 * HOUR) : options.closeAt;
  const window = options.window;
  return db.assessments.create({
    data: {
      class_id: options.classId,
      title: options.title ?? code('Assessment '),
      instructions: options.instructions,
      kind: options.kind ?? (exam ? 'assessed' : 'practice'),
      purpose,
      open_at: openAt,
      close_at: closeAt,
      duration_minutes: options.durationMinutes === undefined ? 20 : options.durationMinutes,
      max_attempts: options.maxAttempts,
      score_policy: options.scorePolicy,
      window_starts_at: window
        ? (window.startsAt ?? new Date((openAt ?? now).getTime() - HOUR))
        : undefined,
      window_ends_at: window
        ? (window.endsAt ?? new Date((closeAt ?? openAt ?? now).getTime() + HOUR))
        : undefined,
      window_recorded_by: window?.recordedBy,
      created_by: options.createdBy,
    },
  });
}

/** Appends an item after the existing ones (the assessment must be a draft). */
export async function addAssessmentItem(
  db: Db,
  options: { assessmentId: string; questionVersionId: string; maxMark: number },
) {
  const version = await db.question_versions.findUniqueOrThrow({
    where: { id: options.questionVersionId },
    select: { question_id: true },
  });
  const { _max } = await db.assessment_items.aggregate({
    where: { assessment_id: options.assessmentId },
    _max: { position: true },
  });
  return db.assessment_items.create({
    data: {
      assessment_id: options.assessmentId,
      question_id: version.question_id,
      question_version_id: options.questionVersionId,
      position: (_max.position ?? 0) + 1,
      max_mark: options.maxMark,
    },
  });
}

/** Sets `status` and `published_by` only; the trigger sets `published_at`. */
export function publishAssessment(db: Db, options: { assessmentId: string; publishedBy: string }) {
  return db.assessments.update({
    where: { id: options.assessmentId },
    data: { status: 'published', published_by: options.publishedBy },
  });
}

/**
 * A midterm (by default) with one item, submitted by `lecturerId` and approved by `leaderId`,
 * who must lead the subject group of the class's course (`setDepartmentLeader`). The item is a
 * single-choice version of a new bank of that course, written by the lecturer and approved
 * by the leader.
 */
export async function createApprovedExam(
  db: Db,
  options: { classId: string; lecturerId: string; leaderId: string } & AssessmentOptions,
) {
  const { classId, lecturerId, leaderId, ...settings } = options;
  const { course_id } = await db.classes.findUniqueOrThrow({
    where: { id: classId },
    select: { course_id: true },
  });
  const bank = await createQuestionBank(db, { courseId: course_id, createdBy: lecturerId });
  const version = await createQuestionVersion(db, {
    bankId: bank.id,
    authorId: lecturerId,
    type: 'single_choice',
    approvedBy: leaderId,
  });
  const exam = await createAssessment(db, {
    purpose: 'midterm',
    ...settings,
    classId,
    createdBy: lecturerId,
  });
  await addAssessmentItem(db, {
    assessmentId: exam.id,
    questionVersionId: version.id,
    maxMark: 10,
  });
  const request = await db.assessment_approvals.create({
    data: { assessment_id: exam.id, requested_by: lecturerId },
  });
  await db.assessments.update({ where: { id: exam.id }, data: { status: 'pending_approval' } });
  await db.$executeRaw`
    UPDATE assessment_approvals
       SET status = 'approved', decided_by = ${leaderId}::uuid, decided_at = statement_timestamp()
     WHERE id = ${request.id}::uuid`;
  return db.assessments.update({ where: { id: exam.id }, data: { status: 'approved' } });
}

/**
 * Feature 007: changes the status of an enrollment and writes its history row in one statement
 * (rule `enrollments_history_in_sync`). `withdrawn` and `completed` also set `ended_at`.
 */
export function setEnrollmentStatus(
  db: Db,
  options: { enrollmentId: string; status: enrollment_status; changedBy: string },
) {
  const ended = options.status === 'withdrawn' || options.status === 'completed';
  return db.$executeRaw`
    WITH changed AS (
        UPDATE enrollments
           SET status = ${options.status}::enrollment_status,
               ended_at = CASE WHEN ${ended} THEN statement_timestamp() END
         WHERE id = ${options.enrollmentId}::uuid
        RETURNING id)
    INSERT INTO enrollment_status_history (enrollment_id, status, changed_by, reason)
    SELECT id, ${options.status}::enrollment_status, ${options.changedBy}::uuid, 'Test fixture'
      FROM changed`;
}

export const publishedAssessmentInclude = {
  assessment_items: {
    orderBy: { position: 'asc' },
    include: {
      question_versions: { include: { question_options: { orderBy: { position: 'asc' } } } },
    },
  },
} as const satisfies Prisma.assessmentsInclude;

/**
 * Feature 007: a published assessment of the class with its items, in the lecturer's order.
 * By default a practice weekly quiz that opened an hour ago and closes in seven days (database
 * clock), 20 minutes, three items worth 2 marks: single choice (four options), true/false and
 * fill in the blank. `singleChoiceItems: n` builds n single-choice items of four options
 * instead; `multipleChoiceItem` adds a multiple-answers item with four options, two of them
 * correct. The questions go into the first bank of the course (a new one when it has none);
 * their author is the responsible lecturer of the class (a new lecturer when the class has
 * none) and a second lecturer approves the versions. Not for a midterm or final exam:
 * those need an approval, see `createApprovedExam`.
 */
export async function createPublishedAssessment(
  db: Db,
  options: {
    classId: string;
    openInSeconds?: number;
    closeInSeconds?: number;
    durationMinutes?: number;
    maxAttempts?: number;
    kind?: assessment_kind;
    purpose?: assessment_purpose;
    scorePolicy?: score_policy;
    title?: string;
    singleChoiceItems?: number;
    multipleChoiceItem?: boolean;
  },
) {
  const klass = await db.classes.findUniqueOrThrow({
    where: { id: options.classId },
    select: { course_id: true },
  });
  const responsible = await db.teaching_assignments.findFirst({
    where: { class_id: options.classId, teaching_role: 'responsible', valid_to: null },
    select: { lecturer_id: true },
  });
  const authorId = responsible?.lecturer_id ?? (await createUser(db, { roles: ['LECTURER'] })).id;
  const reviewerId = (await createUser(db, { roles: ['LECTURER'] })).id;
  // One bank per course, so that many assessments do not add many banks to the lists of 005.
  const bank =
    (await db.question_banks.findFirst({
      where: { course_id: klass.course_id },
      orderBy: { id: 'asc' },
    })) ?? (await createQuestionBank(db, { courseId: klass.course_id, createdBy: authorId }));
  const types: question_type[] = options.singleChoiceItems
    ? Array.from({ length: options.singleChoiceItems }, () => 'single_choice')
    : ['single_choice', 'true_false', 'fill_blank'];
  if (options.multipleChoiceItem) types.push('multiple_choice');

  const [{ now }] = await db.$queryRaw<{ now: Date }[]>`SELECT now()`;
  const at = (seconds: number) => new Date(now.getTime() + seconds * 1000);
  const assessment = await createAssessment(db, {
    classId: options.classId,
    createdBy: authorId,
    title: options.title,
    kind: options.kind,
    purpose: options.purpose,
    openAt: at(options.openInSeconds ?? -3600),
    closeAt: at(options.closeInSeconds ?? 7 * 24 * 3600),
    durationMinutes: options.durationMinutes,
    maxAttempts: options.maxAttempts,
    scorePolicy: options.scorePolicy,
  });
  for (const type of types) {
    const version = await createQuestionVersion(db, {
      bankId: bank.id,
      authorId,
      type,
      approvedBy: reviewerId,
    });
    await addAssessmentItem(db, {
      assessmentId: assessment.id,
      questionVersionId: version.id,
      maxMark: 2,
    });
  }
  await publishAssessment(db, { assessmentId: assessment.id, publishedBy: authorId });
  return db.assessments.findUniqueOrThrow({
    where: { id: assessment.id },
    include: publishedAssessmentInclude,
  });
}

/** Feature 007: starts an attempt with statement S1 of plan.md D3 (the trigger sets the times). */
export async function createAttempt(
  db: Db,
  options: { enrollmentId: string; assessmentId: string },
) {
  const [{ id }] = await db.$queryRaw<{ id: string }[]>`
    INSERT INTO attempts (enrollment_id, assessment_id, attempt_no)
    SELECT ${options.enrollmentId}::uuid, ${options.assessmentId}::uuid, coalesce(max(attempt_no), 0) + 1
      FROM attempts
     WHERE enrollment_id = ${options.enrollmentId}::uuid AND assessment_id = ${options.assessmentId}::uuid
    RETURNING id`;
  return db.attempts.findUniqueOrThrow({ where: { id } });
}

/**
 * Feature 007: stores one answer with statement S2 of plan.md D4 (revision 1 by default).
 * `selectedOptionIds` (a multiple-answers item) writes the `responses` row with both answer
 * columns NULL and then its ticked options.
 */
export async function createResponse(
  db: Db,
  options: {
    attemptId: string;
    itemId: string;
    answer: { selectedOptionId?: string; textAnswer?: string; selectedOptionIds?: string[] };
    revision?: number;
  },
) {
  const { attemptId, itemId, answer } = options;
  await db.$executeRaw`
    INSERT INTO responses (attempt_id, assessment_item_id, selected_option_id, text_answer, revision)
    VALUES (${attemptId}::uuid, ${itemId}::uuid, ${answer.selectedOptionId ?? null}::uuid,
            ${answer.textAnswer ?? null}, ${options.revision ?? 1})
    ON CONFLICT (attempt_id, assessment_item_id) DO UPDATE
       SET selected_option_id = EXCLUDED.selected_option_id,
           text_answer        = EXCLUDED.text_answer,
           revision           = EXCLUDED.revision
     WHERE responses.revision < EXCLUDED.revision`;
  if (answer.selectedOptionIds?.length) {
    await db.response_options.createMany({
      data: answer.selectedOptionIds.map((option_id) => ({
        attempt_id: attemptId,
        assessment_item_id: itemId,
        option_id,
      })),
    });
  }
  return db.responses.findUniqueOrThrow({
    where: { attempt_id_assessment_item_id: { attempt_id: attemptId, assessment_item_id: itemId } },
    include: { response_options: true },
  });
}

/*
 * Feature 008: finalized attempts for grading. The versions are written here because the
 * factories of 005 do not take a key, accepted answers or the two matching flags.
 */

/** Positions (1-based) of the correct options, or the accepted answers of a fill-in version. */
export type GradingKey =
  | { correct: number[] }
  | { accepted: string[]; caseSensitive?: boolean; normalizeWhitespace?: boolean };

/**
 * The answer to one item: undefined = no response row; null = a row with both fields null;
 * `options` = the positions ticked in a multiple-answer item (an empty list ticks none).
 */
export type GradingAnswer =
  { option: number } | { text: string } | { options: number[] } | null | undefined;

export interface GradingItem {
  type: question_type;
  maxMark: number;
  key?: GradingKey;
  /** After publication an approved version 2 with this key is added and version 1 retired. */
  newerKey?: GradingKey;
  answer?: GradingAnswer;
}

export interface GradingAssessment {
  id: string;
  classId: string;
  adminId: string;
  items: { id: string; versionId: string; optionIds: string[]; newerVersionId?: string }[];
}

const GRADING_OPTIONS: Partial<Record<question_type, string[]>> = {
  single_choice: ['Option A', 'Option B', 'Option C', 'Option D'],
  multiple_choice: ['Option A', 'Option B', 'Option C', 'Option D'],
  true_false: ['True', 'False'],
};
const GRADING_KEYS: Record<question_type, GradingKey> = {
  single_choice: { correct: [1] },
  multiple_choice: { correct: [1, 3] },
  true_false: { correct: [1] },
  fill_blank: { accepted: ['answer'] },
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** The option texts of a version: the usual list of the type, or `count` generic ones. */
function gradingOptionTexts(type: question_type, count?: number): string[] {
  const usual = GRADING_OPTIONS[type] ?? [];
  if (count === undefined || usual.length === 0) return usual;
  return Array.from({ length: count }, (_, index) => `Option ${index + 1}`);
}

async function addGradingVersion(
  db: Db,
  options: {
    questionId: string;
    versionNo: number;
    type: question_type;
    key: GradingKey;
    authorId: string;
    reviewerId: string;
    /** Another number of options than the type's usual list (feature 010). */
    optionCount?: number;
  },
) {
  const { key } = options;
  const correct = new Set('correct' in key ? key.correct : []);
  const version = await db.question_versions.create({
    data: {
      question_id: options.questionId,
      version_no: options.versionNo,
      question_type: options.type,
      prompt: code('Prompt '),
      case_sensitive: 'accepted' in key ? key.caseSensitive : undefined,
      normalize_whitespace: 'accepted' in key ? key.normalizeWhitespace : undefined,
      created_by: options.authorId,
      question_options: {
        create: gradingOptionTexts(options.type, options.optionCount).map((content, index) => ({
          position: index + 1,
          content,
          is_correct: correct.has(index + 1),
        })),
      },
      question_accepted_answers: {
        create: ('accepted' in key ? key.accepted : []).map((answer_text) => ({ answer_text })),
      },
    },
    include: { question_options: { orderBy: { position: 'asc' } } },
  });
  await db.$executeRaw`
    UPDATE question_versions
       SET status = 'approved', reviewed_by = ${options.reviewerId}::uuid,
           reviewed_at = statement_timestamp()
     WHERE id = ${version.id}::uuid`;
  return version;
}

/**
 * A published weekly quiz with the given items in a new active class. With `closeInSeconds`
 * the assessment closes that many seconds after it is created (for automatic submission).
 */
export async function createGradingAssessment(
  db: Db,
  options: { items: GradingItem[]; closeInSeconds?: number },
): Promise<GradingAssessment> {
  const adminId = (await createUser(db, { roles: ['ADMIN'] })).id;
  const lecturerId = (await createUser(db, { roles: ['LECTURER'], grantedBy: adminId })).id;
  const reviewerId = (await createUser(db, { roles: ['LECTURER'], grantedBy: adminId })).id;
  const klass = await createClass(db, {
    status: 'active',
    createdBy: adminId,
    responsibleLecturerId: lecturerId,
  });
  const bank = await createQuestionBank(db, { courseId: klass.course_id, createdBy: lecturerId });
  const versions = [];
  for (const item of options.items) {
    const question = await db.questions.create({
      data: { bank_id: bank.id, topic: code('Topic '), created_by: lecturerId },
    });
    versions.push(
      await addGradingVersion(db, {
        questionId: question.id,
        versionNo: 1,
        type: item.type,
        key: item.key ?? GRADING_KEYS[item.type],
        authorId: lecturerId,
        reviewerId,
      }),
    );
  }
  const [{ now }] = await db.$queryRaw<{ now: Date }[]>`SELECT clock_timestamp() AS now`;
  const assessment = await createAssessment(db, {
    classId: klass.id,
    createdBy: lecturerId,
    closeAt:
      options.closeInSeconds === undefined
        ? undefined
        : new Date(now.getTime() + options.closeInSeconds * 1000),
  });
  const items = [];
  for (const [index, version] of versions.entries()) {
    const item = await addAssessmentItem(db, {
      assessmentId: assessment.id,
      questionVersionId: version.id,
      maxMark: options.items[index].maxMark,
    });
    items.push({
      id: item.id,
      versionId: version.id,
      optionIds: version.question_options.map((option) => option.id),
    });
  }
  await publishAssessment(db, { assessmentId: assessment.id, publishedBy: lecturerId });

  for (const [index, { type, newerKey }] of options.items.entries()) {
    if (!newerKey) continue;
    const newer = await addGradingVersion(db, {
      questionId: versions[index].question_id,
      versionNo: 2,
      type,
      key: newerKey,
      authorId: lecturerId,
      reviewerId,
    });
    await db.question_versions.update({
      where: { id: versions[index].id },
      data: { status: 'retired' },
    });
    items[index] = { ...items[index], newerVersionId: newer.id };
  }
  return { id: assessment.id, classId: klass.id, adminId, items };
}

/**
 * Finalizes an attempt by a direct update. `auto_submitted` waits for the deadline of the
 * attempt first: the database refuses it earlier, and the deadline cannot be moved.
 */
export async function finalizeAttemptRow(
  db: Db,
  options: { attemptId: string; status: 'submitted' | 'auto_submitted' | 'cancelled' },
) {
  if (options.status === 'auto_submitted') {
    const [{ ms }] = await db.$queryRaw<{ ms: number }[]>`
      SELECT (extract(epoch FROM deadline_at - clock_timestamp()) * 1000)::float8 AS ms
        FROM attempts WHERE id = ${options.attemptId}::uuid`;
    if (ms > 0) await sleep(ms + 50);
  }
  return db.attempts.update({
    where: { id: options.attemptId },
    data: { status: options.status },
  });
}

/** A new student of the class starts an attempt, answers (by item index) and finalizes it. */
export async function addGradingAttempt(
  db: Db,
  options: {
    assessment: GradingAssessment;
    answers: GradingAnswer[];
    status?: 'in_progress' | 'submitted' | 'auto_submitted' | 'cancelled';
  },
) {
  const { assessment } = options;
  const student = await createUser(db, { roles: ['STUDENT'], grantedBy: assessment.adminId });
  const enrollment = await createEnrollment(db, {
    classId: assessment.classId,
    studentId: student.id,
    approvedBy: assessment.adminId,
  });
  const attempt = await db.attempts.create({
    data: { enrollment_id: enrollment.id, assessment_id: assessment.id, attempt_no: 1 },
  });
  for (const [index, answer] of options.answers.entries()) {
    if (answer === undefined) continue;
    const item = assessment.items[index];
    const optionAt = (position: number) => {
      const id = item.optionIds[position - 1];
      if (!id) throw new Error(`Item ${index + 1} has no option at position ${position}.`);
      return id;
    };
    await db.responses.create({
      data: {
        attempt_id: attempt.id,
        assessment_item_id: item.id,
        selected_option_id: answer && 'option' in answer ? optionAt(answer.option) : null,
        text_answer: answer && 'text' in answer ? answer.text : null,
      },
    });
    if (answer && 'options' in answer && answer.options.length > 0) {
      await db.response_options.createMany({
        data: answer.options.map((position) => ({
          attempt_id: attempt.id,
          assessment_item_id: item.id,
          option_id: optionAt(position),
        })),
      });
    }
  }
  const status = options.status ?? 'submitted';
  return status === 'in_progress'
    ? attempt
    : finalizeAttemptRow(db, { attemptId: attempt.id, status });
}

/** One assessment with the given items and one attempt with the items' answers, finalized. */
export async function createFinalizedAttempt(
  db: Db,
  options: {
    items: GradingItem[];
    status?: 'in_progress' | 'submitted' | 'auto_submitted' | 'cancelled';
  },
) {
  const assessment = await createGradingAssessment(db, {
    items: options.items,
    closeInSeconds: options.status === 'auto_submitted' ? 3 : undefined,
  });
  const attempt = await addGradingAttempt(db, {
    assessment,
    answers: options.items.map((item) => item.answer),
    status: options.status,
  });
  return { attempt, assessment };
}

/*
 * Feature 009: submitted attempts with answers and results, built by direct inserts in the
 * order the triggers need, so that a test does not depend on the endpoints of 007 and 008.
 */

/**
 * One answer by item position (1-based) and, for the options, by option position (1-based) of
 * the version delivered in the item: `optionPosition` (single choice, true/false),
 * `optionPositions` (multiple answers) or `text` (fill in the blank).
 */
export type SubmittedAnswer =
  | { position: number; optionPosition: number }
  | { position: number; optionPositions: number[] }
  | { position: number; text: string };

/**
 * Starts an attempt of the enrollment while the assessment window contains the database time,
 * stores one response per given answer, then sets `status`: `submitted` (default),
 * `auto_submitted` (waits for the deadline of the attempt) or `cancelled`; with `in_progress`
 * it stops before that. A second attempt of the same enrollment needs the first one finalized
 * and `max_attempts` of 2 or more.
 */
export async function createSubmittedAttempt(
  db: Db,
  options: {
    assessmentId: string;
    enrollmentId: string;
    answers?: SubmittedAnswer[];
    status?: 'in_progress' | 'submitted' | 'auto_submitted' | 'cancelled';
  },
) {
  const attempt = await createAttempt(db, {
    enrollmentId: options.enrollmentId,
    assessmentId: options.assessmentId,
  });
  if (options.answers?.length) {
    const items = await db.assessment_items.findMany({
      where: { assessment_id: options.assessmentId },
      include: {
        question_versions: { include: { question_options: { orderBy: { position: 'asc' } } } },
      },
    });
    for (const answer of options.answers) {
      const item = items.find(({ position }) => position === answer.position);
      if (!item) throw new Error(`The assessment has no item at position ${answer.position}.`);
      const optionAt = (position: number) => {
        const option = item.question_versions.question_options.find((o) => o.position === position);
        if (!option)
          throw new Error(`Item ${answer.position} has no option at position ${position}.`);
        return option.id;
      };
      await createResponse(db, {
        attemptId: attempt.id,
        itemId: item.id,
        answer:
          'text' in answer
            ? { textAnswer: answer.text }
            : 'optionPositions' in answer
              ? { selectedOptionIds: answer.optionPositions.map(optionAt) }
              : { selectedOptionId: optionAt(answer.optionPosition) },
      });
    }
  }
  const status = options.status ?? 'submitted';
  return status === 'in_progress'
    ? attempt
    : finalizeAttemptRow(db, { attemptId: attempt.id, status });
}

/** Runs `work` in a transaction when `db` is a client, or directly when it already is one. */
function inTransaction<T>(db: Db, work: (tx: Db) => Promise<T>): Promise<T> {
  const client = db as { $transaction?: (run: (tx: Db) => Promise<T>) => Promise<T> };
  return client.$transaction ? client.$transaction(work) : work(db);
}

/**
 * Inserts the next result version of an attempt with one `result_item_marks` row per item
 * (`marking_version_id` = the delivered version of the item) and `total_marks` = their sum, in
 * one transaction (the database checks them at COMMIT). `marksByPosition[0]` is the mark of the
 * item at position 1. Version 1 has `basis` `auto` and no author; a later version defaults to
 * `basis: 'manual'` and needs `createdBy` and `changeReason` (the bases `regrade` and `review`
 * need rows of feature 010). With `publishedBy` the row is published afterwards (the trigger
 * sets `published_at`).
 */
export async function createResult(
  db: Db,
  options: {
    attemptId: string;
    marksByPosition: number[];
    basis?: 'auto' | 'manual';
    changeReason?: string;
    createdBy?: string;
    publishedBy?: string;
  },
) {
  const created = await inTransaction(db, async (tx) => {
    const attempt = await tx.attempts.findUniqueOrThrow({
      where: { id: options.attemptId },
      select: { assessment_id: true },
    });
    const items = await tx.assessment_items.findMany({
      where: { assessment_id: attempt.assessment_id },
      orderBy: { position: 'asc' },
    });
    if (items.length !== options.marksByPosition.length) {
      throw new Error(
        `The assessment has ${items.length} items, not ${options.marksByPosition.length}.`,
      );
    }
    const { _max } = await tx.results.aggregate({
      where: { attempt_id: options.attemptId },
      _max: { version_no: true },
    });
    const versionNo = (_max.version_no ?? 0) + 1;
    if (versionNo > 1 && (!options.createdBy || !options.changeReason)) {
      throw new Error('A result version after the first needs createdBy and changeReason.');
    }
    const total = options.marksByPosition.reduce((sum, mark) => sum + mark, 0);
    const result = await tx.results.create({
      data: {
        attempt_id: options.attemptId,
        version_no: versionNo,
        status: 'graded',
        total_marks: total,
        basis: options.basis ?? (versionNo === 1 ? 'auto' : 'manual'),
        change_reason: versionNo === 1 ? null : options.changeReason,
        created_by: versionNo === 1 ? null : options.createdBy,
      },
    });
    await tx.result_item_marks.createMany({
      data: items.map((item, index) => ({
        result_id: result.id,
        assessment_item_id: item.id,
        awarded_mark: options.marksByPosition[index],
        marking_version_id: item.question_version_id,
      })),
    });
    return result;
  });
  if (!options.publishedBy) return created;
  return db.results.update({
    where: { id: created.id },
    data: { published_by: options.publishedBy },
  });
}

/** Moves `open_at` and `close_at` of an assessment two days into the past (after its attempts exist). */
export async function closeAssessmentWindow(db: Db, options: { assessmentId: string }) {
  await db.$executeRaw`
    UPDATE assessments
       SET open_at = now() - interval '3 days', close_at = now() - interval '2 days'
     WHERE id = ${options.assessmentId}::uuid`;
  return db.assessments.findUniqueOrThrow({ where: { id: options.assessmentId } });
}

/** Feature 011: an announcement of a class, already published (`published_at` is the database's now). */
export function createAnnouncement(
  db: Db,
  options: { classId: string; authorId: string; title: string; body?: string },
) {
  return db.announcements.create({
    data: {
      class_id: options.classId,
      author_id: options.authorId,
      title: options.title,
      body: options.body ?? 'Test announcement body',
      published_at: new Date(),
    },
  });
}

/**
 * Feature 011: one notification for one recipient. With `announcementId` it points to that
 * announcement. Otherwise it points to the event row of the same `eventType`, `entityType` and
 * `entityId`, which is inserted when none exists yet, so two recipients of one event are two calls
 * with the same entity. `readAt` is stored as given, raised to `created_at` when it would be earlier
 * (`ck_notifications_read`).
 */
export async function createNotification(
  db: Db,
  options: { recipientId: string; readAt?: Date } & (
    | {
        eventType: notification_event_type;
        entityType: string;
        entityId: string;
        payload: Prisma.InputJsonObject;
      }
    | { announcementId: string }
  ),
) {
  let source: { announcement_id: string } | { event_id: string };
  if ('announcementId' in options) {
    source = { announcement_id: options.announcementId };
  } else {
    const where = {
      event_type: options.eventType,
      entity_type: options.entityType,
      entity_id: options.entityId,
    };
    const event =
      (await db.notification_events.findFirst({ where, orderBy: { id: 'asc' } })) ??
      (await db.notification_events.create({ data: { ...where, payload: options.payload } }));
    source = { event_id: event.id };
  }
  const notification = await db.notifications.create({
    data: { recipient_id: options.recipientId, ...source },
  });
  if (!options.readAt) return notification;
  await db.$executeRaw`
    UPDATE notifications SET read_at = greatest(${options.readAt}::timestamptz, created_at)
     WHERE id = ${notification.id}::uuid`;
  return db.notifications.findUniqueOrThrow({ where: { id: notification.id } });
}

/*
 * Feature 010: review requests and further versions of a question, built by direct inserts.
 */

/**
 * Inserts an open review request of the attempt (`assessmentItemId` omitted = the whole result).
 * The attempt must be submitted with a published result version (rule
 * `review_requests_published_result`). `assignedTo` defaults to the current responsible
 * lecturer of the attempt's class, as the service sets it.
 */
export async function createReviewRequest(
  db: Db,
  options: {
    attemptId: string;
    assessmentItemId?: string;
    reason?: string;
    assignedTo?: string | null;
  },
) {
  let assignedTo = options.assignedTo;
  if (assignedTo === undefined) {
    const attempt = await db.attempts.findUniqueOrThrow({
      where: { id: options.attemptId },
      select: { assessments: { select: { class_id: true } } },
    });
    const responsible = await db.teaching_assignments.findFirst({
      where: {
        class_id: attempt.assessments.class_id,
        teaching_role: 'responsible',
        valid_to: null,
      },
      select: { lecturer_id: true },
    });
    assignedTo = responsible?.lecturer_id ?? null;
  }
  return db.review_requests.create({
    data: {
      attempt_id: options.attemptId,
      assessment_item_id: options.assessmentItemId,
      reason: options.reason ?? 'Please check my answer.',
      assigned_to: assignedTo,
    },
  });
}

/**
 * Inserts the next `version_no` of an existing question as a draft and approves it, the earlier
 * versions staying `approved` (unlike `newerKey` of `createGradingAssessment`, which retires
 * version 1). The version has the type of version 1 and the key of `key`; `type` gives it
 * another type and `options` another number of options than the usual list of the type. Both
 * are inserted directly, without the checks of the API of feature 005, for the cases
 * `regrade_version_mismatch` of feature 010.
 */
export async function createQuestionVersionOf(
  db: Db,
  options: {
    questionId: string;
    authorId: string;
    approvedBy: string;
    key: GradingKey;
    type?: question_type;
    options?: number;
  },
) {
  const versions = await db.question_versions.findMany({
    where: { question_id: options.questionId },
    orderBy: { version_no: 'asc' },
    select: { version_no: true, question_type: true },
  });
  if (versions.length === 0) throw new Error('The question has no version yet.');
  return addGradingVersion(db, {
    questionId: options.questionId,
    versionNo: versions[versions.length - 1].version_no + 1,
    type: options.type ?? versions[0].question_type,
    key: options.key,
    authorId: options.authorId,
    reviewerId: options.approvedBy,
    optionCount: options.options,
  });
}
