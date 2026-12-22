import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, jest } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AnnouncementsService } from '../../src/notifications/announcements.service.js';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { createTestApp } from '../helpers/app.js';
import { loginAs, type SignedIn } from '../helpers/auth.js';
import {
  createClass,
  createEnrollment,
  createNotification,
  createTeachingAssignment,
  createUser,
  setEnrollmentStatus,
} from '../helpers/factories.js';
import { notificationTestLogin } from './helpers.js';

describe('notifications and announcements over HTTP', () => {
  let app: INestApplication;
  let db: PrismaService;
  let admin: SignedIn;
  let lecturer: SignedIn;
  let support: SignedIn;
  let student: SignedIn;
  let other: SignedIn;
  let lateStudent: SignedIn;

  beforeAll(async () => {
    app = await createTestApp();
    db = app.get(PrismaService);
    admin = await loginAs(app, 'admin@lms.test');
    const signIn = await notificationTestLogin(app, db, admin.user.id);
    [lecturer, support, student, other, lateStudent] = await Promise.all([
      signIn('LECTURER'),
      signIn('LECTURER'),
      signIn('STUDENT'),
      signIn('STUDENT'),
      signIn('STUDENT'),
    ]);
  });
  afterAll(() => app?.close());

  it('AC-011-US1-01 AC-011-US1-02 AC-011-US1-04 AC-011-US1-05 AC-011-US1-06 AC-011-US1-07 AC-011-US1-08 lists and counts only the recipient’s notifications and marks one read exactly once', async () => {
    const base = '/api/notifications';
    await request(app.getHttpServer()).get(base).expect(401);
    await request(app.getHttpServer()).get(`${base}/unread-count`).expect(401);
    await request(app.getHttpServer()).post(`${base}/${randomUUID()}/read`).expect(401);
    await student.get(`${base}?unread=maybe`).expect(400);
    const before = await student.get(`${base}/unread-count`).expect(200);
    const klass = await db.classes.findFirstOrThrow({ where: { class_code: 'SE101-A' } });
    const event = {
      eventType: 'assessment_change' as const,
      entityType: 'assessment',
      entityId: randomUUID(),
      payload: { title: 'New quiz', classId: klass.id },
    };
    const earlier = await createNotification(db, {
      eventType: 'assessment_change',
      entityType: 'assessment',
      entityId: randomUUID(),
      payload: { title: 'Earlier quiz', classId: klass.id },
      recipientId: student.user.id,
      readAt: new Date(),
    });
    const notice = await createNotification(db, { ...event, recipientId: student.user.id });
    const shared = await createNotification(db, { ...event, recipientId: other.user.id });
    const foreign = await other.post(`${base}/${notice.id}/read`).expect(403);
    expect(foreign.body).toEqual(
      (await other.post(`${base}/${randomUUID()}/read`).expect(403)).body,
    );
    const noCsrf = await student.agent.post(`${base}/${notice.id}/read`).expect(403);
    expect(noCsrf.body.error.code).toBe('csrf_token_invalid');
    const list = await student.get(`${base}?unread=true&limit=1`).expect(200);
    expect(list.body.data).toEqual([
      expect.objectContaining({
        id: notice.id,
        kind: 'event',
        eventType: event.eventType,
        title: event.payload.title,
        classId: klass.id,
        classCode: klass.class_code,
        payload: event.payload,
        readAt: null,
      }),
    ]);
    expect(list.body.meta).toEqual({ total: before.body.data.count + 1, page: 1, limit: 1 });
    const page = await student.get(`${base}?page=2&limit=1`).expect(200);
    expect(page.body.data).toEqual([expect.objectContaining({ id: earlier.id })]);
    const read = await student.post(`${base}/${notice.id}/read`).expect(200);
    expect(read.body.data.readAt).toEqual(expect.any(String));
    const again = await student.post(`${base}/${notice.id}/read`).expect(200);
    expect(again.body.data.readAt).toBe(read.body.data.readAt);
    expect((await student.get(`${base}/unread-count`).expect(200)).body.data).toEqual(
      before.body.data,
    );
    expect(
      (await db.notifications.findUniqueOrThrow({ where: { id: shared.id } })).read_at,
    ).toBeNull();
  });

  const classroom = () =>
    createClass(db, {
      status: 'active',
      createdBy: admin.user.id,
      responsibleLecturerId: lecturer.user.id,
    });
  const enroll = (classId: string, studentId: string) =>
    createEnrollment(db, { classId, studentId, approvedBy: admin.user.id });
  const announcementPath = (classId: string) => `/api/classes/${classId}/announcements`;

  it('AC-011-US3-01 AC-011-US3-02 AC-011-US3-03 AC-011-US3-04 AC-011-US3-05 AC-011-US3-06 AC-011-US3-07 AC-011-US3-08 AC-011-US3-09 allows a supporting lecturer to post and notifies only active members', async () => {
    const klass = await classroom();
    await createTeachingAssignment(db, {
      classId: klass.id,
      lecturerId: support.user.id,
      assignedBy: admin.user.id,
    });
    await enroll(klass.id, student.user.id);
    const suspended = await enroll(klass.id, other.user.id);
    await setEnrollmentStatus(db, {
      enrollmentId: suspended.id,
      status: 'suspended',
      changedBy: admin.user.id,
    });
    const path = announcementPath(klass.id);
    const body = { title: '  Class update  ', body: '  Read week 1.\nBring questions.  ' };
    await student.post(path, body).expect(403);
    await admin.post(path, body).expect(403);
    await other.get(path).expect(403);
    await admin.get(path).expect(403);
    await request(app.getHttpServer()).get(path).expect(401);
    const noCsrf = await support.agent.post(path).send(body).expect(403);
    expect(noCsrf.body.error.code).toBe('csrf_token_invalid');
    for (const invalid of [
      { ...body, title: ' ' },
      { ...body, body: ' ' },
      { ...body, title: 'a'.repeat(201) },
      { ...body, body: 'a'.repeat(5001) },
    ])
      await support.post(path, invalid).expect(400);
    const posted = await support.post(path, body).expect(201);
    expect(posted.body.data).toMatchObject({
      classId: klass.id,
      title: 'Class update',
      body: 'Read week 1.\nBring questions.',
      author: { id: support.user.id },
    });
    const notifications = await db.notifications.findMany({
      where: { announcement_id: posted.body.data.id },
      select: { recipient_id: true, event_id: true, read_at: true },
    });
    expect(notifications).toEqual([
      { recipient_id: student.user.id, event_id: null, read_at: null },
    ]);
    const list = await student.get(`${path}?page=1&limit=1`).expect(200);
    expect(list.body.data).toEqual([posted.body.data]);
    expect(list.body.meta).toEqual({ total: 1, page: 1, limit: 1 });
    await enroll(klass.id, lateStudent.user.id);
    expect((await lateStudent.get(path).expect(200)).body.data).toEqual([posted.body.data]);
    expect(
      await db.notifications.count({
        where: { announcement_id: posted.body.data.id, recipient_id: lateStudent.user.id },
      }),
    ).toBe(0);
    await support.patch(`${path}/${posted.body.data.id}`, body).expect(404);
    await support.delete(`${path}/${posted.body.data.id}`).expect(404);
    await db.classes.update({ where: { id: klass.id }, data: { status: 'closed' } });
    expect((await lecturer.post(path, body).expect(409)).body.error.code).toBe('class_closed');
    await support.get(path).expect(200);
    expect(await db.announcements.count({ where: { class_id: klass.id } })).toBe(1);
  });

  it('rolls back the announcement when writing its student notifications fails', async () => {
    const klass = await classroom();
    await enroll(klass.id, student.user.id);
    const transaction = db.transaction.bind(db);
    const failure = new Error('Notification insert failed');
    const mock = jest.spyOn(db, 'transaction').mockImplementationOnce((work) =>
      transaction(async (tx) => {
        const insert = jest.spyOn(tx.notifications, 'createMany').mockRejectedValueOnce(failure);
        try {
          return await work(tx);
        } finally {
          insert.mockRestore();
        }
      }),
    );
    try {
      await expect(
        app
          .get(AnnouncementsService)
          .post(klass.id, { title: 'Rollback', body: 'Do not keep this row' }, lecturer.user),
      ).rejects.toThrow(failure);
    } finally {
      mock.mockRestore();
    }
    expect(await db.announcements.count({ where: { class_id: klass.id } })).toBe(0);
  });

  it('SC-003 posts an announcement and gives 30 active students exactly one notification each', async () => {
    const klass = await classroom();
    const recipients: string[] = [];
    for (let i = 0; i < 30; i++) {
      const account = await createUser(db, { roles: ['STUDENT'], grantedBy: admin.user.id });
      await enroll(klass.id, account.id);
      recipients.push(account.id);
    }
    const started = performance.now();
    const posted = await lecturer
      .post(announcementPath(klass.id), {
        title: 'Classwide announcement',
        body: 'For everyone in this class.',
      })
      .expect(201);
    expect(performance.now() - started).toBeLessThan(3000);
    const notifications = await db.notifications.findMany({
      where: { announcement_id: posted.body.data.id },
      select: { recipient_id: true },
    });
    expect(notifications.map(({ recipient_id }) => recipient_id).sort()).toEqual(recipients.sort());
  });
});
