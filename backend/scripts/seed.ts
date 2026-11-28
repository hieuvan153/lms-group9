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
  }[];
  assessments: {
    title: string;
    classCode: string;
    kind: assessment_kind;
    purpose: assessment_purpose;
    openInDays?: number;
    closeInDays?: number;
    durationMinutes?: number;
    maxAttempts: number;
    scorePolicy: score_policy;
    author: string;
    publisher?: string;
    items: { question: string; maxMark: number }[];
  }[];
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
        select: { id: true, status: true },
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
      const inDays = (days?: number) =>
        days === undefined ? null : new Date(now.getTime() + days * day);
      for (const assessment of data.assessments) {
        const { id: assessmentId } = await tx.assessments.create({
          data: {
            class_id: seedReference(classIds, assessment.classCode),
            title: assessment.title,
            kind: assessment.kind,
            purpose: assessment.purpose,
            open_at: inDays(assessment.openInDays),
            close_at: inDays(assessment.closeInDays),
            duration_minutes: assessment.durationMinutes,
            max_attempts: assessment.maxAttempts,
            score_policy: assessment.scorePolicy,
            created_by: seedReference(userIds, assessment.author),
          },
          select: { id: true },
        });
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
