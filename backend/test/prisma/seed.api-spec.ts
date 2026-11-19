import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import { verify } from 'argon2';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { createTestApp } from '../helpers/app.js';

describe('Sprint 1 seed', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await app?.close();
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
});
