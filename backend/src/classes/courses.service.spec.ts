import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import { ConfigService } from '@nestjs/config';
import { createCourse, createDepartment } from '../../test/helpers/factories.js';
import { DbClock } from '../prisma/db-clock.js';
import { ruleIdOf } from '../prisma/db-error.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CoursesService } from './courses.service.js';

describe('CoursesService', () => {
  const prisma = new PrismaService(new ConfigService({ DATABASE_URL: process.env.DATABASE_URL }));
  const courses = new CoursesService(prisma, new DbClock(prisma));

  beforeAll(() => prisma.$connect());
  afterAll(() => prisma.$disconnect());

  it('creates, updates, lists by search and archive flag, and deletes an unused course', async () => {
    const department = await createDepartment(prisma);
    const code = randomUUID().slice(0, 8);
    const course = await courses.create({
      code,
      title: 'Course catalog test',
      credits: 3,
      departmentId: department.id,
    });
    expect(course).toMatchObject({ code, department: { id: department.id }, archivedAt: null });
    await expect(courses.update(course.id, { credits: 5 })).resolves.toMatchObject({ credits: 5 });
    await expect(
      courses.list({ search: code.toUpperCase(), archived: 'false', page: 1, limit: 1 }),
    ).resolves.toMatchObject({ total: 1, page: 1, limit: 1, items: [{ id: course.id }] });
    await courses.remove(course.id);
    await expect(courses.remove(course.id)).rejects.toMatchObject({ code: 'not_found' });
  });

  it('uses the existing department and keeps the first archive timestamp', async () => {
    const row = await createCourse(prisma);
    await expect(
      courses.create({
        code: 'UNKNOWN-D',
        title: 'Invalid department',
        credits: 3,
        departmentId: randomUUID(),
      }),
    ).rejects.toMatchObject({ code: 'validation_failed' });
    await expect(courses.update(row.id, { departmentId: randomUUID() })).rejects.toMatchObject({
      code: 'validation_failed',
    });
    const first = await courses.archive(row.id);
    expect(first.archivedAt).toEqual(expect.any(Date));
    await expect(courses.archive(row.id)).resolves.toMatchObject({ archivedAt: first.archivedAt });
    await expect(courses.archive(randomUUID())).rejects.toMatchObject({ code: 'not_found' });
  });

  it('leaves uniqueness to the database', async () => {
    const row = await createCourse(prisma);
    const error = await courses
      .create({ code: row.code, title: 'Duplicate', credits: 3, departmentId: row.department_id })
      .catch((cause: unknown) => cause);
    expect(ruleIdOf(error)).toBe('uq_courses_code');
  });
});
