import { randomUUID } from 'node:crypto';
import { mkdir, open, readFile, unlink } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';
import { PrismaPg } from '@prisma/adapter-pg';
import { argon2id, hash } from 'argon2';
import {
  PrismaClient,
  type assessment_kind,
  type assessment_purpose,
  type bank_permission,
  type class_status,
  type material_category,
  type question_type,
  type score_policy,
  type teaching_role,
} from '../src/generated/prisma/client.js';

interface SeedOptions {
  seedDir: string;
  filesDir: string;
  seedPassword?: string;
  seedTempPassword?: string;
}

interface SeedData {
  department: { code: string; name: string };
  departmentLeader: string;
  administrator: string;
  accounts: {
    email: string;
    name: string;
    role: 'ADMIN' | 'LECTURER' | 'STUDENT';
    temporary?: boolean;
    staffCode?: string;
    studentCode?: string;
  }[];
  intakeYear: number;
  term: { code: string; name: string; startDate: string; endDate: string };
  courses: { code: string; title: string; credits: number }[];
  classes: { code: string; course: string; status: class_status }[];
  assignments: { classCode: string; lecturer: string; role: teaching_role }[];
  enrollments: { classCode: string; student: string }[];
  materials: {
    title: string;
    course: string;
    category: material_category;
    author: string;
    versions: { number: number; file: string; changeNote?: string }[];
  }[];
  publication: { classCode: string; versionFile: string; week: number; publisher: string };
  questionBanks: { name: string; course: string }[];
  bankGrants: { bank: string; lecturer: string; permission: bank_permission }[];
  questions: {
    key: string;
    bank: string;
    topic: string;
    type: question_type;
    author: string;
    prompt: string;
    options?: { content: string; isCorrect: boolean }[];
    acceptedAnswers?: string[];
    caseSensitive?: boolean;
    normalizeWhitespace?: boolean;
    reviewer?: string;
    // Later versions of the same question (feature 010): inserted as drafts with their key after
    // version 1, then approved. `assessment_items` keep delivering the version they were given.
    furtherVersions?: {
      author: string;
      acceptedAnswers?: string[];
      options?: { content: string; isCorrect: boolean }[];
      caseSensitive?: boolean;
      normalizeWhitespace?: boolean;
      reviewer: string;
    }[];
  }[];
  assessments: {
    title: string;
    classCode: string;
    kind: assessment_kind;
    purpose: assessment_purpose;
    openInDays?: number;
    closeInDays?: number;
    /** Window while the attempts below are inserted; `openInDays` and `closeInDays` apply after. */
    sittingHours?: { open: number; close: number };
    durationMinutes?: number;
    maxAttempts: number;
    scorePolicy: score_policy;
    author: string;
    publisher?: string;
    items: { question: string; maxMark: number }[];
  }[];
  /** Feature 009: submitted attempts with their answers and a first, graded result version. */
  attempts: {
    assessment: string;
    student: string;
    answers: { item: number; option?: string; text?: string }[];
    marks: number[];
  }[];
  announcements: { classCode: string; author: string; title: string; body: string }[];
}

function seedReference<T>(values: Map<string, T>, key: string): T {
  const value = values.get(key);
  if (value === undefined) throw new Error(`Unknown seed reference: ${key}`);
  return value;
}

export async function seed(prisma: PrismaClient, options: SeedOptions) {
  const { seedDir, filesDir, seedPassword, seedTempPassword } = options;
  if (!seedPassword || seedPassword.length < 10) {
    throw new Error('SEED_PASSWORD must be at least 10 characters.');
  }
  if (!seedTempPassword || seedTempPassword.length < 10 || seedTempPassword === seedPassword) {
    throw new Error(
      'SEED_TEMP_PASSWORD must be at least 10 characters and differ from SEED_PASSWORD.',
    );
  }
  const data = JSON.parse(await readFile(join(seedDir, 'seed-data.json'), 'utf8')) as SeedData;
  const materials = await Promise.all(
    data.materials.map(async (material) => ({
      ...material,
      versions: await Promise.all(
        material.versions.map(async (version) => {
          if (basename(version.file) !== version.file || !version.file.endsWith('.pdf')) {
            throw new Error(`Invalid seed PDF name: ${version.file}`);
          }
          const bytes = await readFile(join(seedDir, 'files', version.file));
          return { ...version, bytes };
        }),
      ),
    })),
  );
  const accounts = await Promise.all(
    data.accounts.map(async (account) => ({
      ...account,
      passwordHash: await hash(account.temporary ? seedTempPassword : seedPassword, {
        type: argon2id,
      }),
    })),
  );

  const createdFiles: string[] = [];
  try {
    await prisma.$transaction(async (tx) => {
      // Serialize seeding and prevent an account write between the check and commit.
      await tx.$executeRaw`LOCK TABLE public.users IN SHARE ROW EXCLUSIVE MODE`;
      if ((await tx.users.count()) > 0) {
        throw new Error('The database already holds accounts: reset first.');
      }

      const department = await tx.departments.create({ data: data.department });
      const users = await tx.users.createManyAndReturn({
        data: accounts.map((account) => ({
          email: account.email,
          full_name: account.name,
          must_change_password: account.temporary ?? false,
          password_hash: account.passwordHash,
        })),
        select: { id: true, email: true },
      });
      const userIds = new Map(users.map(({ email, id }) => [email, id]));
      const adminId = seedReference(userIds, data.administrator);
      await tx.user_roles.createMany({
        data: accounts.map(({ email, role }) => ({
          user_id: seedReference(userIds, email),
          role_code: role,
          granted_by: role === 'ADMIN' ? null : adminId,
        })),
      });
      await tx.lecturer_profiles.createMany({
        data: accounts.flatMap(({ email, staffCode }) =>
          staffCode
            ? [
                {
                  user_id: seedReference(userIds, email),
                  staff_code: staffCode,
                  department_id: department.id,
                },
              ]
            : [],
        ),
      });
      await tx.student_profiles.createMany({
        data: accounts.flatMap(({ email, studentCode }) =>
          studentCode
            ? [
                {
                  user_id: seedReference(userIds, email),
                  student_code: studentCode,
                  intake_year: data.intakeYear,
                },
              ]
            : [],
        ),
      });

      const term = await tx.academic_terms.create({
        data: {
          code: data.term.code,
          name: data.term.name,
          start_date: new Date(data.term.startDate),
          end_date: new Date(data.term.endDate),
        },
      });
      const courses = await tx.courses.createManyAndReturn({
        data: data.courses.map((course) => ({ ...course, department_id: department.id })),
        select: { id: true, code: true },
      });
      const courseIds = new Map(courses.map(({ code, id }) => [code, id]));
      const classes = await tx.classes.createManyAndReturn({
        data: data.classes.map((classroom) => ({
          class_code: classroom.code,
          status: classroom.status,
          course_id: seedReference(courseIds, classroom.course),
          term_id: term.id,
          created_by: adminId,
        })),
        select: { id: true, class_code: true },
      });
      const classIds = new Map(classes.map(({ class_code, id }) => [class_code, id]));
      await tx.teaching_assignments.createMany({
        data: data.assignments.map((assignment) => ({
          class_id: seedReference(classIds, assignment.classCode),
          lecturer_id: seedReference(userIds, assignment.lecturer),
          teaching_role: assignment.role,
          assigned_by: adminId,
        })),
      });
      const enrollments = await tx.enrollments.createManyAndReturn({
        data: data.enrollments.map((enrollment) => ({
          class_id: seedReference(classIds, enrollment.classCode),
          student_id: seedReference(userIds, enrollment.student),
          approved_by: adminId,
        })),
        select: { id: true, status: true, class_id: true, student_id: true },
      });
      await tx.enrollment_status_history.createMany({
        data: enrollments.map(({ id, status }) => ({
          enrollment_id: id,
          status,
          changed_by: adminId,
          reason: 'Seed',
        })),
      });

      const versions = new Map<string, { id: string; materialId: string }>();
      for (const material of materials) {
        const authorId = seedReference(userIds, material.author);
        const { id: materialId } = await tx.materials.create({
          data: {
            course_id: seedReference(courseIds, material.course),
            title: material.title,
            category: material.category,
            created_by: authorId,
          },
        });
        for (const version of material.versions) {
          const storageKey = `materials/${materialId}/${randomUUID()}.pdf`;
          const { id } = await tx.material_versions.create({
            data: {
              material_id: materialId,
              version_no: version.number,
              storage_key: storageKey,
              file_name: version.file,
              mime_type: 'application/pdf',
              size_bytes: version.bytes.length,
              change_note: version.changeNote,
              created_by: authorId,
            },
          });
          versions.set(version.file, { id, materialId });
          const path = join(filesDir, storageKey);
          await mkdir(dirname(path), { recursive: true });
          const handle = await open(path, 'wx');
          createdFiles.push(path);
          try {
            await handle.writeFile(version.bytes);
          } finally {
            await handle.close();
          }
        }
      }
      const draft = data.publication;
      const version = seedReference(versions, draft.versionFile);
      const publisherId = seedReference(userIds, draft.publisher);
      const [{ now }] = await tx.$queryRaw<{ now: Date }[]>`SELECT now()`;
      const publication = await tx.material_publications.create({
        data: {
          class_id: seedReference(classIds, draft.classCode),
          material_id: version.materialId,
          material_version_id: version.id,
          unit_type: 'week',
          unit_no: draft.week,
          status: 'published',
          published_by: publisherId,
          published_at: now,
        },
      });
      await tx.material_publication_versions.create({
        data: {
          publication_id: publication.id,
          material_version_id: version.id,
          changed_by: publisherId,
          note: 'Seed',
        },
      });

      // Feature 005: versions are inserted as drafts with their key, then approved
      // (question_versions_initial_status, question_versions_answer_key).
      const banks = await tx.question_banks.createManyAndReturn({
        data: data.questionBanks.map((bank) => ({
          name: bank.name,
          course_id: seedReference(courseIds, bank.course),
          created_by: adminId,
        })),
        select: { id: true, name: true },
      });
      const bankIds = new Map(banks.map(({ name, id }) => [name, id]));
      await tx.question_bank_grants.createMany({
        data: data.bankGrants.map((grant) => ({
          bank_id: seedReference(bankIds, grant.bank),
          lecturer_id: seedReference(userIds, grant.lecturer),
          permission: grant.permission,
          granted_by: adminId,
        })),
      });
      const approvals: { versionId: string; reviewerId: string }[] = [];
      const questionVersions = new Map<string, { questionId: string; versionId: string }>();
      for (const question of data.questions) {
        const authorId = seedReference(userIds, question.author);
        const created = await tx.questions.create({
          data: {
            bank_id: seedReference(bankIds, question.bank),
            topic: question.topic,
            created_by: authorId,
            question_versions: {
              create: {
                version_no: 1,
                question_type: question.type,
                prompt: question.prompt,
                case_sensitive: question.caseSensitive,
                normalize_whitespace: question.normalizeWhitespace,
                created_by: authorId,
                question_options: {
                  create: (question.options ?? []).map((option, index) => ({
                    position: index + 1,
                    content: option.content,
                    is_correct: option.isCorrect,
                  })),
                },
                question_accepted_answers: {
                  create: (question.acceptedAnswers ?? []).map((answer_text) => ({ answer_text })),
                },
              },
            },
          },
          select: { id: true, question_versions: { select: { id: true } } },
        });
        questionVersions.set(question.key, {
          questionId: created.id,
          versionId: created.question_versions[0].id,
        });
        if (question.reviewer) {
          approvals.push({
            versionId: created.question_versions[0].id,
            reviewerId: seedReference(userIds, question.reviewer),
          });
        }
        let versionNo = 1;
        for (const further of question.furtherVersions ?? []) {
          versionNo += 1;
          const authorOfVersion = seedReference(userIds, further.author);
          const { id: furtherId } = await tx.question_versions.create({
            data: {
              question_id: created.id,
              version_no: versionNo,
              question_type: question.type,
              prompt: question.prompt,
              case_sensitive: further.caseSensitive ?? question.caseSensitive,
              normalize_whitespace: further.normalizeWhitespace ?? question.normalizeWhitespace,
              created_by: authorOfVersion,
              question_options: {
                create: (further.options ?? []).map((option, index) => ({
                  position: index + 1,
                  content: option.content,
                  is_correct: option.isCorrect,
                })),
              },
              question_accepted_answers: {
                create: (further.acceptedAnswers ?? []).map((answer_text) => ({ answer_text })),
              },
            },
            select: { id: true },
          });
          approvals.push({
            versionId: furtherId,
            reviewerId: seedReference(userIds, further.reviewer),
          });
        }
      }
      for (const { versionId, reviewerId } of approvals) {
        await tx.question_versions.update({
          where: { id: versionId },
          data: { status: 'approved', reviewed_by: reviewerId, reviewed_at: now },
        });
      }

      // Feature 006: the lead lecturer of the subject group; assessments inserted as drafts,
      // their items next, then published (assessments_initial_status, assessment_items_locked).
      await tx.departments.update({
        where: { id: department.id },
        data: { leader_id: seedReference(userIds, data.departmentLeader) },
      });
      const day = 24 * 60 * 60 * 1000;
      const hour = 60 * 60 * 1000;
      const inDays = (days?: number) =>
        days === undefined ? null : new Date(now.getTime() + days * day);
      const assessmentIds = new Map<string, string>();
      for (const assessment of data.assessments) {
        const { id: assessmentId } = await tx.assessments.create({
          data: {
            class_id: seedReference(classIds, assessment.classCode),
            title: assessment.title,
            kind: assessment.kind,
            purpose: assessment.purpose,
            open_at: assessment.sittingHours
              ? new Date(now.getTime() + assessment.sittingHours.open * hour)
              : inDays(assessment.openInDays),
            close_at: assessment.sittingHours
              ? new Date(now.getTime() + assessment.sittingHours.close * hour)
              : inDays(assessment.closeInDays),
            duration_minutes: assessment.durationMinutes,
            max_attempts: assessment.maxAttempts,
            score_policy: assessment.scorePolicy,
            created_by: seedReference(userIds, assessment.author),
          },
          select: { id: true },
        });
        assessmentIds.set(assessment.title, assessmentId);
        await tx.assessment_items.createMany({
          data: assessment.items.map((item, index) => {
            const version = seedReference(questionVersions, item.question);
            return {
              assessment_id: assessmentId,
              question_id: version.questionId,
              question_version_id: version.versionId,
              position: index + 1,
              max_mark: item.maxMark,
            };
          }),
        });
        if (assessment.publisher) {
          await tx.assessments.update({
            where: { id: assessmentId },
            data: {
              status: 'published',
              published_by: seedReference(userIds, assessment.publisher),
            },
          });
        }
      }

      // Feature 009: attempts while the window of the assessment contains the seed time
      // (attempts_window, attempts_active_enrollment); responses while they are in progress
      // (responses_attempt_open); results after the finalization (results_attempt_finalized),
      // with a mark per item that sums to the total (results_marks_consistent, checked at COMMIT).
      for (const entry of data.attempts) {
        const assessmentId = seedReference(assessmentIds, entry.assessment);
        const studentId = seedReference(userIds, entry.student);
        const assessment = seedReference(
          new Map(data.assessments.map((candidate) => [candidate.title, candidate])),
          entry.assessment,
        );
        const enrollment = enrollments.find(
          (candidate) =>
            candidate.student_id === studentId &&
            candidate.class_id === seedReference(classIds, assessment.classCode),
        );
        if (!enrollment) throw new Error(`No enrollment for the seed attempt of ${entry.student}`);
        const items = await tx.assessment_items.findMany({
          where: { assessment_id: assessmentId },
          orderBy: { position: 'asc' },
          include: { question_versions: { include: { question_options: true } } },
        });
        if (entry.marks.length !== items.length) {
          throw new Error(`The seed attempt of ${entry.student} needs ${items.length} marks.`);
        }
        const attempt = await tx.attempts.create({
          data: { enrollment_id: enrollment.id, assessment_id: assessmentId, attempt_no: 1 },
          select: { id: true },
        });
        for (const answer of entry.answers) {
          const item = items[answer.item - 1];
          if (!item) throw new Error(`The seed assessment has no item ${answer.item}.`);
          const option = answer.option
            ? item.question_versions.question_options.find(
                ({ content }) => content === answer.option,
              )
            : undefined;
          if (answer.option && !option) {
            throw new Error(`Item ${answer.item} has no option "${answer.option}".`);
          }
          await tx.responses.create({
            data: {
              attempt_id: attempt.id,
              assessment_item_id: item.id,
              selected_option_id: option?.id ?? null,
              text_answer: answer.text ?? null,
            },
          });
        }
        await tx.attempts.update({ where: { id: attempt.id }, data: { status: 'submitted' } });
        const result = await tx.results.create({
          data: {
            attempt_id: attempt.id,
            version_no: 1,
            status: 'graded',
            total_marks: entry.marks.reduce((sum, mark) => sum + mark, 0),
            basis: 'auto',
          },
          select: { id: true },
        });
        await tx.result_item_marks.createMany({
          data: items.map((item, index) => ({
            result_id: result.id,
            assessment_item_id: item.id,
            awarded_mark: entry.marks[index],
            marking_version_id: item.question_version_id,
          })),
        });
      }
      // The window moves into the past after the attempts exist, so that the answers can be released.
      for (const assessment of data.assessments) {
        if (!assessment.sittingHours) continue;
        await tx.assessments.update({
          where: { id: seedReference(assessmentIds, assessment.title) },
          data: {
            open_at: inDays(assessment.openInDays),
            close_at: inDays(assessment.closeInDays),
          },
        });
      }

      for (const entry of data.announcements) {
        const classId = seedReference(classIds, entry.classCode);
        const announcement = await tx.announcements.create({
          data: {
            class_id: classId,
            author_id: seedReference(userIds, entry.author),
            title: entry.title,
            body: entry.body,
            published_at: now,
          },
        });
        const enrollments = await tx.enrollments.findMany({
          where: { class_id: classId, status: 'active' },
          select: { student_id: true },
        });
        await tx.notifications.createMany({
          data: enrollments.map(({ student_id }) => ({
            recipient_id: student_id,
            announcement_id: announcement.id,
          })),
        });
      }
    });
  } catch (error) {
    const removals = await Promise.allSettled(createdFiles.map((path) => unlink(path)));
    const cleanupErrors = removals.flatMap((result) =>
      result.status === 'rejected' ? [result.reason as unknown] : [],
    );
    if (cleanupErrors.length) {
      throw new AggregateError(
        cleanupErrors,
        'Seed failed and some PDFs could not be cleaned up.',
        { cause: error },
      );
    }
    throw error;
  }

  return { accounts: accounts.length, classes: data.classes.length, materials: materials.length };
}

export async function seedFromEnvironment() {
  const {
    DATABASE_URL,
    SEED_DIR = '../database/seed',
    FILES_DIR,
    SEED_PASSWORD,
    SEED_TEMP_PASSWORD,
  } = process.env;
  if (!DATABASE_URL) throw new Error('DATABASE_URL is required.');
  if (!FILES_DIR) throw new Error('FILES_DIR is required.');
  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: DATABASE_URL }),
    errorFormat: 'minimal',
  });
  try {
    const { accounts, classes, materials } = await seed(prisma, {
      seedDir: SEED_DIR,
      filesDir: FILES_DIR,
      seedPassword: SEED_PASSWORD,
      seedTempPassword: SEED_TEMP_PASSWORD,
    });
    console.log(`seed loaded: ${accounts} accounts, ${classes} classes, ${materials} materials`);
  } finally {
    await prisma.$disconnect();
  }
}

if (import.meta.main) {
  try {
    await seedFromEnvironment();
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}
