import { afterAll, beforeAll, describe, expect, it, jest } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { validateEnv } from '../../src/config/env.js';
import { mkdir, mkdtemp, readdir, rm } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { request as httpRequest } from 'node:http';
import { setTimeout as delay } from 'node:timers/promises';
import request from 'supertest';
import { createTestApp } from '../helpers/app.js';
import { createScenario } from './helpers.js';
import { loginAs as signIn, seedPassword } from '../helpers/auth.js';
import { createEnrollment, createUser, setEnrollmentStatus } from '../helpers/factories.js';
import { hashPassword } from '../../src/auth/password.js';
import { MaterialUploadInterceptor } from '../../src/materials/upload.interceptor.js';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { DbClock } from '../../src/prisma/db-clock.js';

describe('Learning materials API (real PostgreSQL, shared sessions and ClassPolicy)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let root: string;
  let passwordHash: string;
  let clock = new Date('2026-11-19T10:00:00Z');
  beforeAll(async () => {
    root = await mkdtemp(join(tmpdir(), 'lms-materials-api-'));
    await Promise.all(['tmp', 'materials'].map((name) => mkdir(join(root, name))));
    process.env.FILES_DIR = root;
    passwordHash = await hashPassword(seedPassword());
    app = await createTestApp((builder) => {
      builder.overrideProvider(DbClock).useValue({ now: async () => clock });
      builder
        .overrideProvider(ConfigService)
        .useValue(new ConfigService(validateEnv({ ...process.env, FILES_DIR: root })));
    });
    prisma = app.get(PrismaService);
    await app.listen(0, '127.0.0.1');
  });
  afterAll(async () => {
    try {
      if (app) {
        expect(await readdir(join(root, 'tmp'))).toEqual([]);
        const versions = await prisma.material_versions.findMany({ select: { storage_key: true } });
        const keys = new Set(versions.map((version) => version.storage_key));
        for (const material of await readdir(join(root, 'materials'))) {
          for (const name of await readdir(join(root, 'materials', material)))
            expect(keys.has(`materials/${material}/${name}`)).toBe(true);
        }
      }
    } finally {
      await app?.close();
      if (root) await rm(root, { recursive: true, force: true });
    }
  });
  async function fixture() {
    clock = new Date('2026-11-19T10:00:00Z');
    const data = await createScenario(prisma, { passwordHash });
    const lead = await loginAs(data.responsible.id);
    const support = await loginAs(data.supporting.id);
    const student = await loginAs(data.student.id);
    const admin = await loginAs(data.admin.id);
    return { ...data, lead, support, learner: student, adminSession: admin };
  }
  async function loginAs(userId: string) {
    const user = await prisma.users.findUniqueOrThrow({ where: { id: userId } });
    const signedIn = await signIn(app, user.email);
    // Read the real rolling-session cookie for raw HTTP and tamper/expiry regressions.
    const response = await signedIn.get('/api/auth/me').expect(200);
    const cookie = response.headers['set-cookie']![0].split(';')[0];
    return { cookie, csrf: signedIn.csrfToken };
  }
  function call(
    method: 'get' | 'post' | 'patch' | 'put',
    path: string,
    session: { cookie: string; csrf: string },
  ) {
    const client = request(app.getHttpServer());
    return client[method](`/api${path}`)
      .set('Cookie', session.cookie)
      .set('X-CSRF-Token', session.csrf);
  }
  async function upload(f: Awaited<ReturnType<typeof fixture>>, name = 'slides.pdf') {
    const response = await call('post', `/courses/${f.course.id}/materials`, f.lead)
      .field('title', 'Slides')
      .attach('file', Buffer.from('version-one'), name)
      .expect(201);
    return response.body.data;
  }
  async function publish(
    f: Awaited<ReturnType<typeof fixture>>,
    material: { id: string; latestVersion: { id: string } },
    extra = {},
  ) {
    const response = await call('post', `/classes/${f.cls.id}/publications`, f.lead)
      .send({
        materialId: material.id,
        materialVersionId: material.latestVersion.id,
        unitType: 'week',
        unitNo: 1,
        ...extra,
      })
      .expect(201);
    return response.body.data;
  }
  it('refuses unauthorized uploads before the upload interceptor writes any bytes', async () => {
    const f = await fixture();
    const m = await upload(f);
    const intercept = jest.spyOn(app.get(MaterialUploadInterceptor), 'intercept');
    try {
      for (const user of [f.student, f.stranger, f.outsider]) {
        const session = await loginAs(user.id);
        await call('post', `/courses/${f.course.id}/materials`, session)
          .field('title', 'Refused')
          .attach('file', Buffer.alloc(1024), 'refused.pdf')
          .expect(403);
        await call('post', `/materials/${m.id}/versions`, session)
          .attach('file', Buffer.alloc(1024), 'refused.pdf')
          .expect(403);
      }
      await call('post', `/materials/${m.id}/versions`, f.adminSession)
        .attach('file', Buffer.alloc(1024), 'refused.pdf')
        .expect(403);
      expect(intercept).not.toHaveBeenCalled();
      expect(await readdir(join(root, 'tmp'))).toEqual([]);
      await call('post', `/materials/${m.id}/versions`, f.support)
        .attach('file', Buffer.from('allowed'), 'allowed.pdf')
        .expect(201);
      expect(intercept).toHaveBeenCalledTimes(1);
    } finally {
      intercept.mockRestore();
    }
  });
  it('returns already_published when two first publications race', async () => {
    const f = await fixture();
    const m = await upload(f);
    const body = {
      materialId: m.id,
      materialVersionId: m.latestVersion.id,
      unitType: 'week',
      unitNo: 1,
    };
    const responses = await Promise.all([
      call('post', `/classes/${f.cls.id}/publications`, f.lead).send(body),
      call('post', `/classes/${f.cls.id}/publications`, f.lead).send(body),
    ]);
    expect(responses.map((response) => response.status).sort()).toEqual([201, 409]);
    expect(responses.find((response) => response.status === 409)?.body.error.code).toBe(
      'already_published',
    );
    expect(await prisma.material_publications.count({ where: { class_id: f.cls.id } })).toBe(1);
  });
  it('returns not_found for missing stored files on both authorized file endpoints', async () => {
    const f = await fixture();
    const material = await upload(f);
    const publication = await publish(f, material);
    const version = await prisma.material_versions.findUniqueOrThrow({
      where: { id: material.latestVersion.id },
    });
    await rm(join(root, version.storage_key!));
    for (const [path, session] of [
      [`/material-versions/${version.id}/file`, f.lead],
      [`/publications/${publication.id}/file`, f.learner],
    ] as const) {
      const response = await call('get', path, session).expect(404);
      expect(response.body.error.code).toBe('not_found');
    }
  });
  it('accepts an Admin syllabus with the file part before category and cleans up refused categories', async () => {
    const f = await fixture();
    await call('post', `/courses/${f.course.id}/materials`, f.adminSession)
      .attach('file', Buffer.from('syllabus'), 'syllabus.pdf')
      .field('title', 'Syllabus')
      .field('category', 'syllabus')
      .expect(201);
    await call('post', `/courses/${f.course.id}/materials`, f.adminSession)
      .attach('file', Buffer.from('refused'), 'notes.pdf')
      .field('title', 'Notes')
      .field('category', 'lecture')
      .expect(403);
    expect(await prisma.materials.count({ where: { course_id: f.course.id } })).toBe(1);
    expect(await readdir(join(root, 'tmp'))).toEqual([]);
  });
  it('uses shared sign-in, session, ClassPolicy and logout through the normal AppModule', async () => {
    await request(app.getHttpServer()).get('/api/health').expect(200);
    const f = await fixture();
    await request(app.getHttpServer()).get(`/api/classes/${f.cls.id}/publications`).expect(401);
    const material = await upload(f);
    const publication = await publish(f, material);
    const list = await call('get', `/classes/${f.cls.id}/publications`, f.learner).expect(200);
    expect(list.body.data).toMatchObject([{ id: publication.id, title: 'Slides' }]);
    await call('get', `/publications/${publication.id}/file`, f.learner).expect(200);
    const refused = await request(app.getHttpServer())
      .post(`/api/publications/${publication.id}/hide`)
      .set('Cookie', f.lead.cookie)
      .expect(403);
    expect(refused.body.error.code).toBe('csrf_token_invalid');
    await call('post', '/auth/sign-out', f.lead).expect(204);
    await call('get', `/courses/${f.course.id}/materials`, f.lead).expect(401);
  });
  it('creates files and links, lists versions and paginates course materials', async () => {
    const f = await fixture();
    const m = await upload(f);
    expect(m.latestVersion).toMatchObject({
      versionNo: 1,
      kind: 'file',
      mimeType: 'application/pdf',
      sizeBytes: 11,
    });
    const version = await call('post', `/materials/${m.id}/versions`, f.support)
      .field('changeNote', 'Fix typo')
      .attach('file', Buffer.from('version-two'), 'slides.pdf')
      .expect(201);
    expect(version.body.data.versionNo).toBe(2);
    const link = await call('post', `/courses/${f.course.id}/materials`, f.lead)
      .field('title', 'Reading')
      .field('externalUrl', 'https://example.org/reading')
      .expect(201);
    expect(link.body.data.latestVersion.kind).toBe('link');
    const list = await call('get', `/courses/${f.course.id}/materials?limit=1`, f.lead).expect(200);
    expect(list.body.meta).toEqual({ total: 2, page: 1, limit: 1 });
    const detail = await call('get', `/materials/${m.id}`, f.lead).expect(200);
    expect(detail.body.data.versions.map((v: { versionNo: number }) => v.versionNo)).toEqual([
      2, 1,
    ]);
    await call('get', `/material-versions/${m.latestVersion.id}/file`, f.lead)
      .expect(200)
      .expect('Content-Type', /pdf/);
    await call('get', `/material-versions/${link.body.data.latestVersion.id}/file`, f.lead).expect(
      404,
    );
    await call('get', `/courses/${f.course.id}/materials?limit=101`, f.lead).expect(400);
  });
  it('refuses invalid uploads without rows or temporary files, including exact-size boundaries', async () => {
    const f = await fixture();
    for (const name of ['setup.exe', 'README', 'archive.tar.gz'])
      await call('post', `/courses/${f.course.id}/materials`, f.lead)
        .field('title', 'Bad')
        .attach('file', Buffer.from('x'), name)
        .expect(422);
    await call('post', `/courses/${f.course.id}/materials`, f.lead)
      .attach('file', Buffer.from('x'), 'x.pdf')
      .expect(400);
    await call('post', `/courses/${f.course.id}/materials`, f.lead)
      .field('title', 'Both')
      .field('externalUrl', 'https://example.org')
      .attach('file', Buffer.from('x'), 'x.pdf')
      .expect(400);
    for (const externalUrl of ['ftp://example.org/file', 'not a URL'])
      await call('post', `/courses/${f.course.id}/materials`, f.lead)
        .field('title', 'Bad link')
        .field('externalUrl', externalUrl)
        .expect(400);
    await call('post', `/courses/${f.course.id}/materials`, f.lead)
      .field('title', 'Neither')
      .expect(400);
    await call('post', `/courses/${f.course.id}/materials`, f.lead)
      .field('title', 'Empty')
      .attach('file', Buffer.alloc(0), 'empty.pdf')
      .expect(400);
    expect(await prisma.materials.count({ where: { course_id: f.course.id } })).toBe(0);
    const limit = 52_428_800;
    await call('post', `/courses/${f.course.id}/materials`, f.lead)
      .field('title', 'Too large')
      .attach('file', Buffer.alloc(limit + 1), 'large.pdf')
      .expect(413);
    await call('post', `/courses/${f.course.id}/materials`, f.lead)
      .field('title', 'Exact limit')
      .attach('file', Buffer.alloc(limit), 'exact.pdf')
      .expect(201);
    expect(await readdir(join(root, 'tmp'))).toEqual([]);
  });
  it('numbers simultaneous uploads consecutively and cleans a file after a database failure', async () => {
    const f = await fixture();
    const m = await upload(f);
    const uploads = await Promise.all(
      [1, 2].map((i) =>
        call('post', `/materials/${m.id}/versions`, f.lead)
          .field('changeNote', `change ${i}`)
          .attach('file', Buffer.from('new'), 'new.pdf')
          .expect(201),
      ),
    );
    expect(uploads.map((r) => r.body.data.versionNo).sort()).toEqual([2, 3]);
    await call('post', `/materials/${m.id}/versions`, f.lead)
      .attach('file', Buffer.from('bad'), `${'x'.repeat(256)}.pdf`)
      .expect(400);
    expect(await prisma.material_versions.count({ where: { material_id: m.id } })).toBe(3);
  });
  it('AC-011-US2-01 AC-011-US2-02 AC-011-US2-03 AC-011-US2-04 publishes, switches, hides, shows and audits while returning the smaller student shape', async () => {
    const f = await fixture();
    await createEnrollment(prisma, {
      classId: f.cls.id,
      studentId: f.stranger.id,
      approvedBy: f.admin.id,
    });
    const suspendedStudent = await createUser(prisma, {
      roles: ['STUDENT'],
      grantedBy: f.admin.id,
    });
    const suspended = await createEnrollment(prisma, {
      classId: f.cls.id,
      studentId: suspendedStudent.id,
      approvedBy: f.admin.id,
    });
    await setEnrollmentStatus(prisma, {
      enrollmentId: suspended.id,
      status: 'suspended',
      changedBy: f.admin.id,
    });
    const m = await upload(f);
    const p = await publish(f, m);
    expect(p).toMatchObject({ status: 'published', visibility: 'shown' });
    const list = await call('get', `/classes/${f.cls.id}/publications`, f.learner).expect(200);
    expect(list.body.data[0]).toMatchObject({
      id: p.id,
      title: 'Slides',
      kind: 'file',
      canOpenInBrowser: true,
    });
    expect(list.body.data[0]).not.toHaveProperty('version');
    expect(list.body.data[0]).not.toHaveProperty('status');
    await call('get', `/publications/${p.id}/file`, f.learner)
      .expect(200)
      .expect('Content-Disposition', /^inline/)
      .expect('Cache-Control', 'private, no-store')
      .expect('X-Content-Type-Options', 'nosniff');
    const v = await call('post', `/materials/${m.id}/versions`, f.support)
      .field('externalUrl', 'https://example.org/updated')
      .expect(201);
    await call('put', `/publications/${p.id}/version`, f.lead)
      .send({ materialVersionId: v.body.data.id, note: 'Updated' })
      .expect(200);
    const history = await call('get', `/publications/${p.id}/history`, f.support).expect(200);
    expect(history.body.data).toHaveLength(2);
    expect(history.body.data[0].note).toBe('Updated');
    await call('post', `/publications/${p.id}/hide`, f.lead).expect(200);
    await call('get', `/publications/${p.id}`, f.learner).expect(403);
    await call('post', `/publications/${p.id}/show`, f.lead).expect(200);
    await call('get', `/publications/${p.id}/file`, f.learner).expect(404);
    expect(await prisma.audit_logs.count({ where: { entity_id: p.id } })).toBe(4);
    const events = await prisma.notification_events.findMany({
      where: { entity_id: p.id, event_type: 'material_update' },
      orderBy: { id: 'asc' },
      include: { notifications: true },
    });
    expect(events.map((event) => event.payload)).toEqual(
      ['published', 'version_switched'].map((change) => ({
        change,
        title: 'Slides',
        classId: f.cls.id,
      })),
    );
    const expectedRecipients = [f.student.id, f.stranger.id].sort();
    expect(
      events.map((event) => event.notifications.map(({ recipient_id }) => recipient_id).sort()),
    ).toEqual([expectedRecipients, expectedRecipients]);
    expect(events.map(({ actor_id, entity_type }) => ({ actor_id, entity_type }))).toEqual([
      { actor_id: f.responsible.id, entity_type: 'material_publication' },
      { actor_id: f.responsible.id, entity_type: 'material_publication' },
    ]);
  });
  it('AC-011-US2-04 enforces release/expiry boundaries, hidden/draft states and staff access', async () => {
    const f = await fixture();
    const m = await upload(f);
    const p = await publish(f, m, { releaseAt: new Date(clock.getTime() + 1000).toISOString() });
    await call('get', `/publications/${p.id}/file`, f.learner).expect(403);
    expect((await call('get', `/classes/${f.cls.id}/publications`, f.learner)).body.data).toEqual(
      [],
    );
    await call('get', `/publications/${p.id}/file`, f.support).expect(200);
    clock = new Date(clock.getTime() + 1000);
    await call('get', `/publications/${p.id}/file`, f.learner).expect(200);
    await call('patch', `/publications/${p.id}`, f.lead)
      .send({ releaseAt: null, availableUntil: clock.toISOString() })
      .expect(200);
    await call('get', `/publications/${p.id}/file`, f.learner).expect(403);
    await call('patch', `/publications/${p.id}`, f.lead)
      .send({ releaseAt: null, availableUntil: null })
      .expect(200);
    await call('get', `/publications/${p.id}/file`, f.learner).expect(200);
    expect(await prisma.notification_events.count({ where: { entity_id: p.id } })).toBe(0);
  });
  it('enforces role, membership, CSRF and session checks and refuses unknown ids identically', async () => {
    const f = await fixture();
    const m = await upload(f);
    const p = await publish(f, m);
    for (const user of [f.stranger, f.outsider, f.admin]) {
      const session = await loginAs(user.id);
      for (const path of [
        `/classes/${f.cls.id}/publications`,
        `/publications/${p.id}`,
        `/publications/${p.id}/file`,
      ])
        await call('get', path, session).expect(403);
    }
    await request(app.getHttpServer()).get(`/api/publications/${p.id}`).expect(401);
    await request(app.getHttpServer())
      .post(`/api/publications/${p.id}/hide`)
      .set('Cookie', f.lead.cookie)
      .expect(403);
    for (const session of [f.support, f.learner, f.adminSession]) {
      await call('post', `/publications/${p.id}/hide`, session).expect(403);
      await call('put', `/publications/${p.id}/version`, session)
        .send({ materialVersionId: m.latestVersion.id })
        .expect(403);
      await call('post', `/classes/${f.cls.id}/publications`, session)
        .send({
          materialId: m.id,
          materialVersionId: m.latestVersion.id,
          unitType: 'week',
          unitNo: 1,
        })
        .expect(403);
    }
    await call('get', `/courses/${f.course.id}/materials`, f.learner).expect(403);
    await call('get', `/materials/${m.id}`, f.learner).expect(403);
    await call('get', `/material-versions/${m.latestVersion.id}/file`, f.learner).expect(403);
    await call('get', `/publications/${p.id}/history`, f.learner).expect(403);
    const missing = await call('get', `/publications/${randomUUID()}`, f.learner).expect(403);
    const foreign = await call('get', `/publications/${p.id}`, await loginAs(f.stranger.id)).expect(
      403,
    );
    expect(missing.body).toEqual(foreign.body);
    await prisma.user_roles.updateMany({
      where: { user_id: f.responsible.id },
      data: { revoked_at: new Date(), revoked_by: f.admin.id },
    });
    await call('get', `/materials/${m.id}`, f.lead).expect(403);
  });
  it('restricts admin to syllabi and keeps view-only downloads protected', async () => {
    const f = await fixture();
    const m = await upload(f);
    const p = await publish(f, m, { allowDownload: false });
    await call('get', `/publications/${p.id}/file`, f.learner).expect(200);
    await call('get', `/publications/${p.id}/file?download=1`, f.learner).expect(403);
    await call('get', `/publications/${p.id}/file?download=1`, f.support)
      .expect(200)
      .expect('Content-Disposition', /^attachment/);
    const word = await call('post', `/materials/${m.id}/versions`, f.lead)
      .attach('file', Buffer.from('word'), 'notes.docx')
      .expect(201);
    const refusedSwitch = await call('put', `/publications/${p.id}/version`, f.lead)
      .send({ materialVersionId: word.body.data.id })
      .expect(409);
    expect(refusedSwitch.body.error.code).toBe('download_required');
    await call('patch', `/publications/${p.id}`, f.lead).send({ allowDownload: true }).expect(200);
    await call('put', `/publications/${p.id}/version`, f.lead)
      .send({ materialVersionId: word.body.data.id })
      .expect(200);
    await call('get', `/publications/${p.id}/file`, f.learner)
      .expect(200)
      .expect('Content-Disposition', /^attachment/);
    await call('post', `/courses/${f.course.id}/materials`, f.adminSession)
      .field('title', 'Lecture')
      .attach('file', Buffer.from('x'), 'x.pdf')
      .expect(403);
    const syllabus = await call('post', `/courses/${f.course.id}/materials`, f.adminSession)
      .field('title', 'Syllabus')
      .field('category', 'syllabus')
      .field('externalUrl', 'https://example.org/syllabus')
      .expect(201);
    const list = await call('get', `/courses/${f.course.id}/materials`, f.adminSession).expect(200);
    expect(list.body.data.map((r: { id: string }) => r.id)).toEqual([syllabus.body.data.id]);
    await call('get', `/materials/${m.id}`, f.adminSession).expect(403);
  });
  it('AC-011-US2-01 AC-011-US2-04 AC-011-US2-06 places drafts, allows supporting placement updates and preserves closed-class reads', async () => {
    const f = await fixture();
    const m = await upload(f);
    const placement = await call('post', `/classes/${f.cls.id}/placements`, f.support)
      .send({ materialId: m.id, unitType: 'week', unitNo: 3 })
      .expect(201);
    const id = placement.body.data.id;
    await call('get', `/publications/${id}`, f.learner).expect(403);
    await call('patch', `/publications/${id}`, f.support).send({ unitNo: 4 }).expect(200);
    await call('patch', `/publications/${id}`, f.support)
      .send({ allowDownload: false })
      .expect(403);
    const path = `/classes/${f.cls.id}/publications`;
    const body = {
      materialId: m.id,
      materialVersionId: m.latestVersion.id,
      unitType: 'week',
      unitNo: 4,
    };
    const noticeCount = () =>
      prisma.notification_events.count({
        where: { entity_id: id, event_type: 'material_update' },
      });
    await call('post', path, f.support).send(body).expect(403);
    expect(await noticeCount()).toBe(0);
    await call('post', path, f.lead).send(body).expect(200);
    expect(await noticeCount()).toBe(1);
    await call('post', `/publications/${id}/hide`, f.lead).expect(200);
    await call('post', path, f.lead).send(body).expect(200);
    expect(await noticeCount()).toBe(1);
    await prisma.classes.update({ where: { id: f.cls.id }, data: { status: 'closed' } });
    await call('post', path, f.lead).send(body).expect(409);
    expect(await noticeCount()).toBe(1);
    await call('get', `/publications/${id}/file`, f.learner).expect(200);
    for (const action of ['hide', 'show'])
      await call('post', `/publications/${id}/${action}`, f.lead).expect(409);
    await call('patch', `/publications/${id}`, f.lead).send({ unitNo: 5 }).expect(409);
  });
  it('maps database refusals to named 409 responses and leaves history consistent', async () => {
    const f = await fixture();
    const m = await upload(f);
    const invalid = await call('post', `/classes/${f.cls.id}/publications`, f.lead)
      .send({
        materialId: m.id,
        materialVersionId: m.latestVersion.id,
        unitType: 'week',
        unitNo: 1,
        releaseAt: clock.toISOString(),
        availableUntil: clock.toISOString(),
      })
      .expect(409);
    expect(invalid.body.error.code).toBe('ck_material_publications_window');
    expect(await prisma.material_publications.count({ where: { class_id: f.cls.id } })).toBe(0);
    const p = await publish(f, m);
    await call('put', `/publications/${p.id}/version`, f.lead)
      .send({ materialVersionId: m.latestVersion.id })
      .expect(409);
    const duplicate = await call('post', `/classes/${f.cls.id}/placements`, f.lead)
      .send({ materialId: m.id, unitType: 'week', unitNo: 1 })
      .expect(409);
    expect(duplicate.body.error.code).toBe('uq_material_publications_class_material');
    expect(
      await prisma.material_publication_versions.count({ where: { publication_id: p.id } }),
    ).toBe(1);
  });
  it('checks all 15 endpoints for foreign membership and absent sessions, and every mutation for CSRF', async () => {
    const f = await fixture();
    const m = await upload(f);
    const p = await publish(f, m);
    const routes: ['get' | 'post' | 'patch' | 'put', string, object?][] = [
      ['get', `/courses/${f.course.id}/materials`],
      [
        'post',
        `/courses/${f.course.id}/materials`,
        { title: 'Refused', externalUrl: 'https://example.org' },
      ],
      ['get', `/materials/${m.id}`],
      ['post', `/materials/${m.id}/versions`, { externalUrl: 'https://example.org' }],
      ['get', `/material-versions/${m.latestVersion.id}/file`],
      ['get', `/classes/${f.cls.id}/publications`],
      [
        'post',
        `/classes/${f.cls.id}/placements`,
        { materialId: m.id, unitType: 'week', unitNo: 1 },
      ],
      [
        'post',
        `/classes/${f.cls.id}/publications`,
        { materialId: m.id, materialVersionId: m.latestVersion.id, unitType: 'week', unitNo: 1 },
      ],
      ['get', `/publications/${p.id}`],
      ['patch', `/publications/${p.id}`, { unitNo: 2 }],
      ['put', `/publications/${p.id}/version`, { materialVersionId: m.latestVersion.id }],
      ['post', `/publications/${p.id}/hide`],
      ['post', `/publications/${p.id}/show`],
      ['get', `/publications/${p.id}/history`],
      ['get', `/publications/${p.id}/file`],
    ];
    for (const user of [f.outsider, f.stranger]) {
      const session = await loginAs(user.id);
      for (const [method, path, body] of routes)
        await call(method, path, session).send(body).expect(403);
    }
    for (const [method, path, body] of routes) {
      await request(app.getHttpServer())[method](`/api${path}`).send(body).expect(401);
      if (method !== 'get')
        await call(method, path, { cookie: f.lead.cookie, csrf: '' })
          .set('Cookie', f.lead.cookie)
          .send(body)
          .expect(403);
    }
  });
  it('revokes student access on each enrollment change and refuses suspended/temporary-password accounts', async () => {
    const f = await fixture();
    const m = await upload(f);
    const p = await publish(f, m);
    for (const status of ['suspended', 'withdrawn', 'completed', 'active'] as const) {
      await prisma.transaction(async (tx) => {
        await tx.enrollments.update({
          where: { id: f.enrollment.id },
          data: {
            status,
            ended_at: ['withdrawn', 'completed'].includes(status) ? new Date() : null,
          },
        });
        await tx.enrollment_status_history.create({
          data: {
            enrollment_id: f.enrollment.id,
            status,
            reason: 'Test change',
            changed_by: f.admin.id,
          },
        });
      });
      await call('get', `/publications/${p.id}/file`, f.learner).expect(
        status === 'active' ? 200 : 403,
      );
    }
    await prisma.users.update({
      where: { id: f.student.id },
      data: { password_hash: 'test-only-placeholder', must_change_password: true },
    });
    const temporary = await call('get', `/publications/${p.id}`, f.learner).expect(403);
    expect(temporary.body.error.code).toBe('password_change_required');
    await prisma.users.update({ where: { id: f.student.id }, data: { status: 'suspended' } });
    await call('get', `/publications/${p.id}`, f.learner).expect(401);
  });
  it('streams PNG and Unicode filenames, grants admin old syllabus versions and never exposes storage directly', async () => {
    const f = await fixture();
    const m = await upload(f, 'Bài học.png');
    const p = await publish(f, m);
    await call('get', `/publications/${p.id}/file`, f.learner)
      .expect(200)
      .expect('Content-Type', /image\/png/)
      .expect('Content-Disposition', /filename\*=UTF-8''B%C3%A0i%20h%E1%BB%8Dc.png/);
    const syllabus = await call('post', `/courses/${f.course.id}/materials`, f.adminSession)
      .field('title', 'Syllabus')
      .field('category', 'syllabus')
      .attach('file', Buffer.from('syllabus'), 'syllabus.pdf')
      .expect(201);
    await call('post', `/materials/${syllabus.body.data.id}/versions`, f.adminSession)
      .field('changeNote', 'New syllabus')
      .attach('file', Buffer.from('new syllabus'), 'syllabus.pdf')
      .expect(201);
    await call(
      'get',
      `/material-versions/${syllabus.body.data.latestVersion.id}/file`,
      f.adminSession,
    ).expect(200);
    await call('get', `/courses/${randomUUID()}/materials`, f.adminSession).expect(404);
    const version = await prisma.material_versions.findUniqueOrThrow({
      where: { id: m.latestVersion.id },
    });
    await request(app.getHttpServer()).get(`/${version.storage_key}`).expect(404);
    await request(app.getHttpServer()).get(`/api/storage/${version.storage_key}`).expect(404);
  });
  it('rejects expired and tampered session cookies', async () => {
    const f = await fixture();
    const sid = decodeURIComponent(f.lead.cookie.split('=')[1]).slice(2).split('.')[0];
    await prisma.session.update({ where: { sid }, data: { expire: new Date(Date.now() - 1000) } });
    await call('get', `/classes/${f.cls.id}/publications`, f.lead).expect(401);
    await request(app.getHttpServer())
      .get(`/api/classes/${f.cls.id}/publications`)
      .set('Cookie', `lms.sid=${encodeURIComponent(`s:${sid}.tampered`)}`)
      .expect(401);
  });
  it('removes a partially uploaded file when the client disconnects', async () => {
    const f = await fixture();
    const boundary = 'lms-interrupted-upload';
    const header = `--${boundary}\r\nContent-Disposition: form-data; name="title"\r\n\r\nInterrupted\r\n--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="interrupted.pdf"\r\nContent-Type: application/pdf\r\n\r\n`;
    const uploadRequest = httpRequest(
      `${await app.getUrl()}/api/courses/${f.course.id}/materials`,
      {
        method: 'POST',
        headers: {
          Cookie: f.lead.cookie,
          'X-CSRF-Token': f.lead.csrf,
          'Content-Type': `multipart/form-data; boundary=${boundary}`,
          'Content-Length': 1_048_576,
        },
      },
    );
    uploadRequest.on('error', () => undefined);
    try {
      uploadRequest.write(header);
      uploadRequest.write(Buffer.alloc(65_536));
      const startedBy = Date.now() + 3000;
      while ((await readdir(join(root, 'tmp'))).length === 0 && Date.now() < startedBy)
        await delay(10);
      expect((await readdir(join(root, 'tmp'))).length).toBe(1);
      uploadRequest.destroy();
      const cleanedBy = Date.now() + 3000;
      while ((await readdir(join(root, 'tmp'))).length > 0 && Date.now() < cleanedBy)
        await delay(10);
      expect(await readdir(join(root, 'tmp'))).toEqual([]);
      expect(await prisma.materials.count({ where: { course_id: f.course.id } })).toBe(0);
    } finally {
      uploadRequest.destroy();
    }
  }, 10_000);
});
