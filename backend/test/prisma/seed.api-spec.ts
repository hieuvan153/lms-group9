import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import { verify } from 'argon2';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { createTestApp } from '../helpers/app.js';

describe('LMS seed', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await app?.close();
  });

  it('loads the closed Week 1 quiz and the opening announcement for both active students', async () => {
    const klass = await prisma.classes.findFirstOrThrow({ where: { class_code: 'SE101-A' } });
    const quiz = await prisma.assessments.findFirstOrThrow({
      where: { class_id: klass.id, title: 'Week 1 quiz' },
      include: { attempts: true, assessment_items: true },
    });
    expect(quiz.status).toBe('published');
    expect(quiz.close_at?.getTime()).toBeLessThan(Date.now());
    expect(quiz.assessment_items).toHaveLength(1);
    expect(quiz.attempts).toHaveLength(0);
    const announcement = await prisma.announcements.findFirstOrThrow({
      where: { title: 'Welcome to SE101-A', class_id: klass.id },
      include: { notifications: { include: { users: true } } },
    });
    expect(announcement.published_at).toBeInstanceOf(Date);
    expect(announcement.notifications.every((row) => row.read_at === null)).toBe(true);
    expect(announcement.notifications.map((row) => row.users.email).sort()).toEqual([
      's1@lms.test',
      's2@lms.test',
    ]);
  });

  it('loads all eight active accounts with their roles and codes', async () => {
    const users = await prisma.users.findMany({
      where: { email: { endsWith: '@lms.test' } },
      include: {
        user_roles_user_roles_user_idTousers: true,
        lecturer_profiles: true,
        student_profiles: true,
      },
    });
    const accounts = users.map((user) => [
      user.email,
      user.user_roles_user_roles_user_idTousers.map((role) => role.role_code),
      user.lecturer_profiles?.staff_code ?? user.student_profiles?.student_code,
      user.must_change_password,
    ]);
    expect(accounts).toHaveLength(8);
    expect(accounts).toEqual(
      expect.arrayContaining([
        ['admin2@lms.test', ['ADMIN'], undefined, true],
        ['admin@lms.test', ['ADMIN'], undefined, false],
        ['l1@lms.test', ['LECTURER'], 'GV001', false],
        ['l2@lms.test', ['LECTURER'], 'GV002', false],
        ['l3@lms.test', ['LECTURER'], 'GV003', false],
        ['s1@lms.test', ['STUDENT'], '20260001', false],
        ['s2@lms.test', ['STUDENT'], '20260002', false],
        ['s3@lms.test', ['STUDENT'], '20260003', false],
      ]),
    );
    for (const user of users) {
      expect(user.status).toBe('active');
      expect(user.password_hash).toMatch(/^\$argon2id\$/);
      const password = user.must_change_password
        ? process.env.SEED_TEMP_PASSWORD!
        : process.env.SEED_PASSWORD!;
      await expect(verify(user.password_hash!, password)).resolves.toBe(true);
    }
  });

  it('loads the term, courses, classes and their membership history', async () => {
    const term = await prisma.academic_terms.findUniqueOrThrow({ where: { code: '2026-1' } });
    expect(term).toMatchObject({
      start_date: new Date('2026-09-07'),
      end_date: new Date('2027-01-17'),
    });
    const courses = await prisma.courses.findMany({
      where: { code: { in: ['SE101', 'DB101'] } },
      orderBy: { code: 'asc' },
      select: { code: true, title: true, credits: true },
    });
    expect(courses).toEqual([
      { code: 'DB101', title: 'Databases', credits: 3 },
      { code: 'SE101', title: 'Software Engineering', credits: 3 },
    ]);
    const classes = await prisma.classes.findMany({
      where: { term_id: term.id },
      orderBy: { class_code: 'asc' },
      include: { courses: true },
    });
    expect(classes).toMatchObject([
      { class_code: 'SE101-A', status: 'active', courses: { code: 'SE101' } },
      { class_code: 'SE101-B', status: 'draft', courses: { code: 'SE101' } },
    ]);
    const assignments = await prisma.teaching_assignments.findMany({
      where: { class_id: { in: classes.map(({ id }) => id) } },
      orderBy: { lecturer_profiles: { staff_code: 'asc' } },
      include: { lecturer_profiles: true },
    });
    expect(assignments).toMatchObject([
      {
        class_id: classes[0].id,
        teaching_role: 'responsible',
        can_manage_roster: false,
        valid_to: null,
        lecturer_profiles: { staff_code: 'GV001' },
      },
      {
        class_id: classes[0].id,
        teaching_role: 'supporting',
        can_manage_roster: false,
        valid_to: null,
        lecturer_profiles: { staff_code: 'GV002' },
      },
    ]);
    const enrollments = await prisma.enrollments.findMany({
      where: { class_id: { in: classes.map(({ id }) => id) } },
      orderBy: { student_profiles: { student_code: 'asc' } },
      include: { student_profiles: true, enrollment_status_history: true },
    });
    expect(enrollments).toMatchObject(
      ['20260001', '20260002'].map((student_code) => ({
        class_id: classes[0].id,
        status: 'active',
        student_profiles: { student_code },
        enrollment_status_history: [{ status: 'active', reason: 'Seed' }],
      })),
    );
  });

  it('copies all four materials files and publishes only Week 1 version 1', async () => {
    const materials = await prisma.materials.findMany({
      where: { title: { in: ['DB syllabus', 'Week 1 slides', 'Week 2 slides'] } },
      orderBy: { title: 'asc' },
      include: { material_versions: { orderBy: { version_no: 'asc' } }, courses: true },
    });
    expect(materials).toMatchObject([
      {
        title: 'DB syllabus',
        category: 'syllabus',
        courses: { code: 'DB101' },
        material_versions: [{ version_no: 1, file_name: 'db-syllabus-v1.pdf' }],
      },
      {
        title: 'Week 1 slides',
        category: 'lecture',
        courses: { code: 'SE101' },
        material_versions: [
          { version_no: 1, file_name: 'week1-v1.pdf' },
          { version_no: 2, file_name: 'week1-v2.pdf', change_note: 'Second edition' },
        ],
      },
      {
        title: 'Week 2 slides',
        category: 'lecture',
        courses: { code: 'SE101' },
        material_versions: [{ version_no: 1, file_name: 'week2-v1.pdf' }],
      },
    ]);
    for (const material of materials) {
      for (const version of material.material_versions) {
        expect(version.storage_key).toMatch(/^materials\/[\da-f-]{36}\/[\da-f-]{36}\.pdf$/);
        expect(version.mime_type).toBe('application/pdf');
        const file = await readFile(join(process.env.FILES_DIR!, version.storage_key!));
        expect(file.subarray(0, 5).toString()).toBe('%PDF-');
        expect(file.length).toBe(version.size_bytes);
      }
    }
    const firstVersion = materials[1].material_versions[0];
    const publications = await prisma.material_publications.findMany({
      where: { material_id: { in: materials.map(({ id }) => id) } },
      include: { classes: true, material_publication_versions: true },
    });
    expect(publications).toMatchObject([
      {
        classes: { class_code: 'SE101-A' },
        material_version_id: firstVersion.id,
        status: 'published',
        unit_type: 'week',
        unit_no: 1,
        allow_download: true,
        sort_order: 0,
        published_at: expect.any(Date),
        material_publication_versions: [{ material_version_id: firstVersion.id, note: 'Seed' }],
      },
    ]);
  });
  it('loads the question bank QB1 with two grants, three approved and two draft questions (005 T007)', async () => {
    const bank = await prisma.question_banks.findFirstOrThrow({
      where: { name: 'SE101 question bank' },
      include: {
        courses: true,
        users: true,
        question_bank_grants: {
          include: { lecturer_profiles: true, users_question_bank_grants_granted_byTousers: true },
          orderBy: { permission: 'asc' },
        },
      },
    });
    expect(bank).toMatchObject({ courses: { code: 'SE101' }, users: { email: 'admin@lms.test' } });
    expect(
      bank.question_bank_grants.map((grant) => [
        grant.lecturer_profiles.staff_code,
        grant.permission,
        grant.users_question_bank_grants_granted_byTousers.email,
        grant.revoked_at,
      ]),
    ).toEqual([
      ['GV002', 'author', 'admin@lms.test', null],
      ['GV001', 'manage', 'admin@lms.test', null],
    ]);

    const questions = await prisma.questions.findMany({
      where: { bank_id: bank.id },
      // One seed transaction gives every row the same created_at; uuidv7 ids keep the order.
      orderBy: { id: 'asc' },
      include: {
        users: true,
        // Version 1 only: Q3 has a second approved version since feature 010 (see its own test).
        question_versions: {
          where: { version_no: 1 },
          include: {
            question_options: { orderBy: { position: 'asc' } },
            question_accepted_answers: { orderBy: { id: 'asc' } },
            users_question_versions_reviewed_byTousers: true,
          },
        },
      },
    });
    const summary = questions.map((question) => {
      const [version] = question.question_versions;
      return {
        topic: question.topic,
        author: question.users.email,
        versions: question.question_versions.length,
        type: version.question_type,
        status: version.status,
        reviewer: version.users_question_versions_reviewed_byTousers?.email ?? null,
        authorOfVersion: version.created_by === question.created_by,
        options: version.question_options.map((option) =>
          option.is_correct ? `*${option.content}` : option.content,
        ),
        answers: version.question_accepted_answers.map((answer) => answer.answer_text),
        rules: [version.case_sensitive, version.normalize_whitespace],
      };
    });
    expect(summary).toEqual([
      {
        topic: 'Process models',
        author: 'l2@lms.test',
        versions: 1,
        type: 'single_choice',
        status: 'approved',
        reviewer: 'l1@lms.test',
        authorOfVersion: true,
        options: ['Waterfall', '*Incremental development', 'Big-bang integration', 'Code-and-fix'],
        answers: [],
        rules: [false, true],
      },
      {
        topic: 'Scrum',
        author: 'l2@lms.test',
        versions: 1,
        type: 'true_false',
        status: 'approved',
        reviewer: 'l1@lms.test',
        authorOfVersion: true,
        options: ['*True', 'False'],
        answers: [],
        rules: [false, true],
      },
      {
        topic: 'Scrum',
        author: 'l2@lms.test',
        versions: 1,
        type: 'fill_blank',
        status: 'approved',
        reviewer: 'l1@lms.test',
        authorOfVersion: true,
        options: [],
        answers: ['scrum', 'stand-up', 'standup'],
        rules: [false, true],
      },
      {
        topic: 'UML',
        author: 'l2@lms.test',
        versions: 1,
        type: 'single_choice',
        status: 'draft',
        reviewer: null,
        authorOfVersion: true,
        options: ['*Sequence diagram', 'Class diagram', 'Use case diagram', 'Deployment diagram'],
        answers: [],
        rules: [false, true],
      },
      {
        topic: 'Testing',
        author: 'l1@lms.test',
        versions: 1,
        type: 'true_false',
        status: 'draft',
        reviewer: null,
        authorOfVersion: true,
        options: ['True', '*False'],
        answers: [],
        rules: [false, true],
      },
    ]);
    const prompts = questions.map((question) => question.question_versions[0].prompt);
    expect(prompts).toEqual([
      'Which process model delivers the system in a series of increments?',
      'In Scrum, the Product Owner orders the product backlog.',
      'The Scrum event held every working day is the daily ____.',
      'Which UML diagram shows the order of messages between objects?',
      'A unit test checks the whole system in a real browser.',
    ]);
  });
  it('sets L3 as lead lecturer of SE and loads AS1 published and AS2 as a draft (006 T010)', async () => {
    const department = await prisma.departments.findUniqueOrThrow({
      where: { code: 'SE' },
      include: { lecturer_profiles_departments_leader_id_idTolecturer_profiles: true },
    });
    expect(department.lecturer_profiles_departments_leader_id_idTolecturer_profiles).toMatchObject({
      staff_code: 'GV003',
    });

    const rows = await prisma.assessments.findMany({
      where: { title: { in: ['Week 3 quiz', 'Midterm exam'] } },
      orderBy: { title: 'desc' },
      include: {
        classes: true,
        users_assessments_created_byTousers: true,
        users_assessments_published_byTousers: true,
        assessment_items: {
          orderBy: { position: 'asc' },
          include: { question_versions: { include: { questions: true } } },
        },
      },
    });
    const [now] = await prisma.$queryRaw<{ now: Date }[]>`SELECT now()`;
    const days = (date: Date | null) =>
      date && Math.round((date.getTime() - now.now.getTime()) / (24 * 60 * 60 * 1000));
    const summary = rows.map((row) => ({
      title: row.title,
      classCode: row.classes.class_code,
      kind: row.kind,
      purpose: row.purpose,
      status: row.status,
      opensInDays: days(row.open_at),
      closesInDays: days(row.close_at),
      durationMinutes: row.duration_minutes,
      maxAttempts: row.max_attempts,
      scorePolicy: row.score_policy,
      window: row.window_starts_at,
      author: row.users_assessments_created_byTousers.email,
      publisher: row.users_assessments_published_byTousers?.email ?? null,
      publishedAt: row.published_at !== null,
      items: row.assessment_items.map((item) => [
        item.position,
        item.question_versions.questions.topic,
        item.question_versions.question_type,
        item.question_versions.version_no,
        item.max_mark.toNumber(),
      ]),
    }));
    expect(summary).toEqual([
      {
        title: 'Week 3 quiz',
        classCode: 'SE101-A',
        kind: 'practice',
        purpose: 'weekly_quiz',
        status: 'published',
        opensInDays: -1,
        closesInDays: 30,
        durationMinutes: 20,
        maxAttempts: 3,
        scorePolicy: 'highest',
        window: null,
        author: 'l2@lms.test',
        publisher: 'l1@lms.test',
        publishedAt: true,
        items: [
          [1, 'Process models', 'single_choice', 1, 2],
          [2, 'Scrum', 'true_false', 1, 1],
          [3, 'Scrum', 'fill_blank', 1, 2],
        ],
      },
      {
        title: 'Midterm exam',
        classCode: 'SE101-A',
        kind: 'assessed',
        purpose: 'midterm',
        status: 'draft',
        opensInDays: null,
        closesInDays: null,
        durationMinutes: null,
        maxAttempts: 1,
        scorePolicy: 'highest',
        window: null,
        author: 'l2@lms.test',
        publisher: null,
        publishedAt: false,
        items: [
          [1, 'Process models', 'single_choice', 1, 5],
          [2, 'Scrum', 'true_false', 1, 5],
        ],
      },
    ]);
    const seeded = rows.map(({ id }) => id);
    await expect(
      prisma.assessment_approvals.count({ where: { assessment_id: { in: seeded } } }),
    ).resolves.toBe(0);
    await expect(
      prisma.notification_events.count({ where: { entity_id: { in: seeded } } }),
    ).resolves.toBe(0);
  });
  it('AC-009-US1-05 loads AS3 "Week 2 test" published and closed with two submitted attempts and their unpublished results (009 T003)', async () => {
    const assessment = await prisma.assessments.findFirstOrThrow({
      where: { title: 'Week 2 test' },
      include: {
        classes: true,
        users_assessments_created_byTousers: true,
        users_assessments_published_byTousers: true,
        assessment_items: {
          orderBy: { position: 'asc' },
          include: { question_versions: { include: { questions: true } } },
        },
      },
    });
    const [{ now }] = await prisma.$queryRaw<{ now: Date }[]>`SELECT now()`;
    const days = (date: Date | null) =>
      date && Math.round((date.getTime() - now.getTime()) / (24 * 60 * 60 * 1000));
    expect({
      classCode: assessment.classes.class_code,
      kind: assessment.kind,
      purpose: assessment.purpose,
      status: assessment.status,
      closed: assessment.close_at !== null && assessment.close_at < now,
      opensInDays: days(assessment.open_at),
      closesInDays: days(assessment.close_at),
      durationMinutes: assessment.duration_minutes,
      maxAttempts: assessment.max_attempts,
      scorePolicy: assessment.score_policy,
      author: assessment.users_assessments_created_byTousers.email,
      publisher: assessment.users_assessments_published_byTousers?.email ?? null,
      publishedAt: assessment.published_at !== null,
      items: assessment.assessment_items.map((item) => [
        item.position,
        item.question_versions.questions.topic,
        item.question_versions.question_type,
        item.question_versions.version_no,
        item.max_mark.toNumber(),
      ]),
    }).toEqual({
      classCode: 'SE101-A',
      kind: 'assessed',
      purpose: 'weekly_quiz',
      status: 'published',
      closed: true,
      opensInDays: -3,
      closesInDays: -2,
      durationMinutes: 30,
      maxAttempts: 1,
      scorePolicy: 'highest',
      author: 'l2@lms.test',
      publisher: 'l1@lms.test',
      publishedAt: true,
      items: [
        [1, 'Process models', 'single_choice', 1, 4],
        [2, 'Scrum', 'true_false', 1, 3],
        [3, 'Scrum', 'fill_blank', 1, 3],
      ],
    });

    const attempts = await prisma.attempts.findMany({
      where: { assessment_id: assessment.id },
      orderBy: { enrollments: { student_profiles: { users: { email: 'asc' } } } },
      include: {
        enrollments: { include: { student_profiles: { include: { users: true } } } },
        responses: {
          orderBy: { assessment_items: { position: 'asc' } },
          include: { question_options: true },
        },
        results: {
          orderBy: { version_no: 'asc' },
          include: { result_item_marks: { orderBy: { assessment_items: { position: 'asc' } } } },
        },
      },
    });
    const items = assessment.assessment_items;
    expect(
      attempts.map((attempt) => ({
        student: attempt.enrollments.student_profiles.users.email,
        attemptNo: attempt.attempt_no,
        status: attempt.status,
        finalized: attempt.finalized_at !== null,
        answers: attempt.responses.map((response) => [
          response.question_options?.content ?? null,
          response.text_answer,
        ]),
        results: attempt.results.map((result) => ({
          versionNo: result.version_no,
          status: result.status,
          basis: result.basis,
          totalMarks: result.total_marks?.toFixed(2),
          createdBy: result.created_by,
          published: result.published_at !== null || result.published_by !== null,
          marks: result.result_item_marks.map((mark) => mark.awarded_mark.toFixed(2)),
          markingVersionsAreDelivered: result.result_item_marks.every(
            (mark, index) => mark.marking_version_id === items[index].question_version_id,
          ),
        })),
      })),
    ).toEqual([
      {
        student: 's1@lms.test',
        attemptNo: 1,
        status: 'submitted',
        finalized: true,
        answers: [
          ['Incremental development', null],
          ['False', null],
          [null, 'Scrum'],
        ],
        results: [
          {
            versionNo: 1,
            status: 'graded',
            basis: 'auto',
            totalMarks: '7.00',
            createdBy: null,
            published: false,
            marks: ['4.00', '0.00', '3.00'],
            markingVersionsAreDelivered: true,
          },
        ],
      },
      {
        student: 's2@lms.test',
        attemptNo: 1,
        status: 'submitted',
        finalized: true,
        answers: [
          ['Waterfall', null],
          ['True', null],
          [null, 'stand up'],
        ],
        results: [
          {
            versionNo: 1,
            status: 'graded',
            basis: 'auto',
            totalMarks: '3.00',
            createdBy: null,
            published: false,
            marks: ['0.00', '3.00', '0.00'],
            markingVersionsAreDelivered: true,
          },
        ],
      },
    ]);

    const seeded = [assessment.id];
    await expect(
      prisma.notification_events.count({ where: { entity_id: { in: seeded } } }),
    ).resolves.toBe(0);
  });
  it('loads Q3 version 2, approved with four accepted answers, and AS1 and AS3 still deliver version 1 (010 T003)', async () => {
    const question = await prisma.questions.findFirstOrThrow({
      where: {
        question_banks: { name: 'SE101 question bank' },
        question_versions: {
          some: { prompt: { startsWith: 'The Scrum event held every working day' } },
        },
      },
      include: {
        users: true,
        question_versions: {
          orderBy: { version_no: 'asc' },
          include: {
            question_accepted_answers: { orderBy: { id: 'asc' } },
            question_options: true,
            users_question_versions_created_byTousers: true,
            users_question_versions_reviewed_byTousers: true,
          },
        },
      },
    });
    expect(question.question_versions.map((version) => version.version_no)).toEqual([1, 2]);
    const [first, second] = question.question_versions;
    expect(first).toMatchObject({ status: 'approved', question_type: 'fill_blank' });
    expect(first.question_accepted_answers.map((answer) => answer.answer_text)).toEqual([
      'scrum',
      'stand-up',
      'standup',
    ]);
    expect(second).toMatchObject({
      status: 'approved',
      question_type: 'fill_blank',
      prompt: first.prompt,
      case_sensitive: false,
      normalize_whitespace: true,
      users_question_versions_created_byTousers: { email: 'l2@lms.test' },
      users_question_versions_reviewed_byTousers: { email: 'l1@lms.test' },
    });
    expect(second.reviewed_at).toBeInstanceOf(Date);
    expect(second.question_options).toEqual([]);
    expect(second.question_accepted_answers.map((answer) => answer.answer_text).sort()).toEqual(
      ['scrum', 'stand up', 'stand-up', 'standup'].sort(),
    );

    // The assessments of the seed keep delivering version 1 (assessment_items are frozen).
    const items = await prisma.assessment_items.findMany({
      where: {
        question_id: question.id,
        assessments: { title: { in: ['Week 3 quiz', 'Week 2 test'] } },
      },
      include: { assessments: true, question_versions: true },
    });
    expect(
      items.map((item) => [item.assessments.title, item.question_versions.version_no]).sort(),
    ).toEqual([
      ['Week 2 test', 1],
      ['Week 3 quiz', 1],
    ]);
    for (const item of items) expect(item.question_version_id).toBe(first.id);
  });
});
