/*
 * Fixture of the load test (specs/007-exam-taking, task T049, research.md R9)
 * --------------------------------------------------------------------------
 * Class LOAD-A of course SE101 (responsible lecturer l1@lms.test), 30 students
 * load01@lms.test … load30@lms.test with the local password SEED_PASSWORD, a bank of 20
 * approved single-choice questions and the published practice assessment "Load quiz"
 * (30 minutes, open for one day). Since Sprint 3 also five closed "Load result quiz" assessments
 * with a graded, unpublished result per student (loadResultQuizzes). Needs the seed and
 * ALLOW_TEST_ACCOUNTS=true (students sign in with a local password). Safe to run twice: what
 * exists is kept; a new "Load quiz" is published only when no open one exists.
 */
import { PrismaPg } from '@prisma/adapter-pg';
import { argon2id, hash } from 'argon2';
import { PrismaClient, type Prisma } from '../src/generated/prisma/client.js';

const CLASS_CODE = 'LOAD-A';
const COURSE_CODE = 'SE101';
const BANK_NAME = 'Load bank';
const QUIZ_TITLE = 'Load quiz';
const STUDENTS = 30;
const QUESTIONS = 20;
const DAY = 24 * 60 * 60 * 1000;

type Tx = Prisma.TransactionClient;

const byEmail = async (tx: Tx, email: string) =>
  (await tx.users.findUniqueOrThrow({ where: { email }, select: { id: true } })).id;

async function loadClass(tx: Tx, adminId: string, lecturerId: string) {
  const course = await tx.courses.findUniqueOrThrow({ where: { code: COURSE_CODE } });
  const term = await tx.academic_terms.findFirstOrThrow({ orderBy: { start_date: 'desc' } });
  const existing = await tx.classes.findFirst({
    where: { term_id: term.id, class_code: CLASS_CODE },
  });
  if (existing) return { klass: existing, courseId: course.id };
  const klass = await tx.classes.create({
    data: {
      course_id: course.id,
      term_id: term.id,
      class_code: CLASS_CODE,
      status: 'active',
      created_by: adminId,
      teaching_assignments: {
        create: { lecturer_id: lecturerId, teaching_role: 'responsible', assigned_by: adminId },
      },
    },
  });
  return { klass, courseId: course.id };
}

async function loadStudents(tx: Tx, classId: string, adminId: string, passwordHash: string) {
  for (let n = 1; n <= STUDENTS; n += 1) {
    const number = String(n).padStart(2, '0');
    const email = `load${number}@lms.test`;
    const user =
      (await tx.users.findUnique({ where: { email }, select: { id: true } })) ??
      (await tx.users.create({
        data: {
          email,
          full_name: `Load Student ${number}`,
          password_hash: passwordHash,
          user_roles_user_roles_user_idTousers: {
            create: { role_code: 'STUDENT', granted_by: adminId },
          },
          student_profiles: { create: { student_code: `LOAD${number}` } },
        },
        select: { id: true },
      }));
    const enrolled = await tx.enrollments.findFirst({
      where: { class_id: classId, student_id: user.id },
    });
    if (!enrolled) {
      await tx.enrollments.create({
        data: {
          class_id: classId,
          student_id: user.id,
          approved_by: adminId,
          enrollment_status_history: {
            create: { status: 'active', changed_by: adminId, reason: 'Load fixture' },
          },
        },
      });
    }
  }
}

/**
 * The approved versions of the bank, created with the bank the first time. L1 (the author) gets
 * the manage permission and L2 (the reviewer) the author permission, as in the seed bank, so
 * that a corrected version can be written and approved for a regrading (NFR1c).
 */
async function loadVersions(
  tx: Tx,
  courseId: string,
  adminId: string,
  authorId: string,
  reviewerId: string,
) {
  const bank =
    (await tx.question_banks.findFirst({ where: { course_id: courseId, name: BANK_NAME } })) ??
    (await tx.question_banks.create({
      data: { course_id: courseId, name: BANK_NAME, created_by: authorId },
    }));
  const grants = [
    { lecturer_id: authorId, permission: 'manage' as const },
    { lecturer_id: reviewerId, permission: 'author' as const },
  ];
  for (const grant of grants) {
    const active = await tx.question_bank_grants.findFirst({
      where: { bank_id: bank.id, lecturer_id: grant.lecturer_id, revoked_at: null },
    });
    if (!active) {
      await tx.question_bank_grants.create({
        data: { bank_id: bank.id, ...grant, granted_by: adminId },
      });
    }
  }
  const approved = { questions: { bank_id: bank.id }, status: 'approved' as const };
  if ((await tx.question_versions.count({ where: approved })) < QUESTIONS) {
    const [{ now }] = await tx.$queryRaw<{ now: Date }[]>`SELECT now()`;
    for (let n = 1; n <= QUESTIONS; n += 1) {
      const { question_versions } = await tx.questions.create({
        data: {
          bank_id: bank.id,
          topic: 'Load test',
          created_by: authorId,
          question_versions: {
            create: {
              version_no: 1,
              question_type: 'single_choice',
              prompt: `Load question ${n}: which option is A?`,
              created_by: authorId,
              question_options: {
                create: ['A', 'B', 'C', 'D'].map((content, index) => ({
                  position: index + 1,
                  content,
                  is_correct: index === 0,
                })),
              },
            },
          },
        },
        select: { question_versions: { select: { id: true } } },
      });
      await tx.question_versions.update({
        where: { id: question_versions[0].id },
        data: { status: 'approved', reviewed_by: reviewerId, reviewed_at: now },
      });
    }
  }
  return tx.question_versions.findMany({
    where: approved,
    select: { id: true, question_id: true },
    orderBy: { id: 'asc' },
    take: QUESTIONS,
  });
}

async function loadQuiz(
  tx: Tx,
  classId: string,
  authorId: string,
  versions: { id: string; question_id: string }[],
) {
  const [{ now }] = await tx.$queryRaw<{ now: Date }[]>`SELECT now()`;
  const open = await tx.assessments.findFirst({
    where: { class_id: classId, title: QUIZ_TITLE, status: 'published', close_at: { gt: now } },
  });
  if (open) return false;
  const { id } = await tx.assessments.create({
    data: {
      class_id: classId,
      title: QUIZ_TITLE,
      kind: 'practice',
      purpose: 'weekly_quiz',
      open_at: new Date(now.getTime() - 60_000),
      close_at: new Date(now.getTime() + DAY),
      duration_minutes: 30,
      max_attempts: 3,
      score_policy: 'highest',
      created_by: authorId,
    },
    select: { id: true },
  });
  await tx.assessment_items.createMany({
    data: versions.map((version, index) => ({
      assessment_id: id,
      question_id: version.question_id,
      question_version_id: version.id,
      position: index + 1,
      max_mark: 1,
    })),
  });
  await tx.assessments.update({
    where: { id },
    data: { status: 'published', published_by: authorId },
  });
  return true;
}

/**
 * Sprint 3 (test plan 3.10, NFR1a to NFR1c): five closed practice assessments "Load result quiz 1"
 * to "Load result quiz 5", each with four questions of 1 mark (the 20 of the bank) and one submitted, graded attempt
 * per student, results not published. Publishing one of them measures NFR1a (30 results), the
 * export of LOAD-A after publishing all five measures NFR1b, and a regrading of one of their
 * questions measures NFR1c. Made as the seed makes the attempts of "Week 2 test": inside the
 * window first, then the window moves into the past. Created once; a second run keeps them.
 */
const RESULT_QUIZZES = 5;
const RESULT_ITEMS = 4;
const resultQuizTitle = (n: number) => `Load result quiz ${n}`;

async function loadResultQuizzes(
  tx: Tx,
  classId: string,
  authorId: string,
  versions: { id: string; question_id: string }[],
) {
  if (await tx.assessments.findFirst({ where: { class_id: classId, title: resultQuizTitle(1) } })) {
    return false;
  }
  const [{ now }] = await tx.$queryRaw<{ now: Date }[]>`SELECT now()`;
  const enrollments = await tx.enrollments.findMany({
    where: { class_id: classId },
    select: { id: true },
    orderBy: { id: 'asc' },
  });
  for (let quiz = 1; quiz <= RESULT_QUIZZES; quiz += 1) {
    const { id } = await tx.assessments.create({
      data: {
        class_id: classId,
        title: resultQuizTitle(quiz),
        kind: 'practice',
        purpose: 'weekly_quiz',
        open_at: new Date(now.getTime() - 60 * 60_000),
        close_at: new Date(now.getTime() + 60 * 60_000),
        duration_minutes: 30,
        max_attempts: 1,
        score_policy: 'highest',
        created_by: authorId,
      },
      select: { id: true },
    });
    const picked = versions.slice((quiz - 1) * RESULT_ITEMS, quiz * RESULT_ITEMS);
    await tx.assessment_items.createMany({
      data: picked.map((version, index) => ({
        assessment_id: id,
        question_id: version.question_id,
        question_version_id: version.id,
        position: index + 1,
        max_mark: 1,
      })),
    });
    await tx.assessments.update({
      where: { id },
      data: { status: 'published', published_by: authorId },
    });
    const items = await tx.assessment_items.findMany({
      where: { assessment_id: id },
      orderBy: { position: 'asc' },
      include: { question_versions: { include: { question_options: true } } },
    });
    for (const [student, enrollment] of enrollments.entries()) {
      const attempt = await tx.attempts.create({
        data: { enrollment_id: enrollment.id, assessment_id: id, attempt_no: 1 },
        select: { id: true },
      });
      // A different but fixed mix of right ("A") and wrong ("B") answers per student and quiz.
      const marks = items.map((_, index): number => ((student + quiz + index) % 3 === 0 ? 0 : 1));
      for (const [index, item] of items.entries()) {
        const option = item.question_versions.question_options.find(
          ({ content }) => content === (marks[index] === 1 ? 'A' : 'B'),
        );
        await tx.responses.create({
          data: {
            attempt_id: attempt.id,
            assessment_item_id: item.id,
            selected_option_id: option?.id ?? null,
          },
        });
      }
      await tx.attempts.update({ where: { id: attempt.id }, data: { status: 'submitted' } });
      const result = await tx.results.create({
        data: {
          attempt_id: attempt.id,
          version_no: 1,
          status: 'graded',
          total_marks: marks.reduce((sum, mark) => sum + mark, 0),
          basis: 'auto',
        },
        select: { id: true },
      });
      await tx.result_item_marks.createMany({
        data: items.map((item, index) => ({
          result_id: result.id,
          assessment_item_id: item.id,
          awarded_mark: marks[index],
          marking_version_id: item.question_version_id,
        })),
      });
    }
    await tx.assessments.update({
      where: { id },
      data: {
        open_at: new Date(now.getTime() - 2 * DAY),
        close_at: new Date(now.getTime() - DAY),
      },
    });
  }
  return true;
}

export async function loadFixture(prisma: PrismaClient, seedPassword: string) {
  const passwordHash = await hash(seedPassword, { type: argon2id });
  return prisma.$transaction(
    async (tx) => {
      const adminId = await byEmail(tx, 'admin@lms.test');
      const lecturerId = await byEmail(tx, 'l1@lms.test');
      const reviewerId = await byEmail(tx, 'l2@lms.test');
      const { klass, courseId } = await loadClass(tx, adminId, lecturerId);
      await loadStudents(tx, klass.id, adminId, passwordHash);
      const versions = await loadVersions(tx, courseId, adminId, lecturerId, reviewerId);
      const published = await loadQuiz(tx, klass.id, lecturerId, versions);
      const results = await loadResultQuizzes(tx, klass.id, lecturerId, versions);
      return { published, results };
    },
    { timeout: 120_000 },
  );
}

if (import.meta.main) {
  const { DATABASE_URL, SEED_PASSWORD, ALLOW_TEST_ACCOUNTS } = process.env;
  try {
    if (!DATABASE_URL) throw new Error('DATABASE_URL is required.');
    if (!SEED_PASSWORD || SEED_PASSWORD.length < 10) {
      throw new Error('SEED_PASSWORD must be at least 10 characters.');
    }
    if (ALLOW_TEST_ACCOUNTS?.trim().toLowerCase() !== 'true') {
      throw new Error('ALLOW_TEST_ACCOUNTS must be true: the load students sign in locally.');
    }
    const prisma = new PrismaClient({
      adapter: new PrismaPg({ connectionString: DATABASE_URL }),
      errorFormat: 'minimal',
    });
    try {
      const { published, results } = await loadFixture(prisma, SEED_PASSWORD);
      console.log(
        `load fixture ready: class ${CLASS_CODE}, ${STUDENTS} students, ` +
          `"${QUIZ_TITLE}" ${published ? 'published' : 'already open'}, ` +
          `${RESULT_QUIZZES} result quizzes ${results ? 'created' : 'already there'}`,
      );
    } finally {
      await prisma.$disconnect();
    }
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}
