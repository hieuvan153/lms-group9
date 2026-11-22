import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp } from '../helpers/app.js';
import { loginAs } from '../helpers/auth.js';

describe('GET /api/departments', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp();
  });
  afterAll(() => app.close());

  it('lists the departments for an Admin, ordered by code', async () => {
    const admin = await loginAs(app, 'admin@lms.test');
    const response = await admin.get('/api/departments').expect(200);
    const rows = response.body.data as { id: string; code: string; name: string }[];
    expect(rows).toEqual(expect.arrayContaining([expect.objectContaining({ code: 'SE' })]));
    expect(Object.keys(rows[0]).sort()).toEqual(['code', 'id', 'name']);
    const codes = rows.map((row) => row.code);
    expect(codes).toEqual([...codes].sort());
  });

  it('AC-002-US3-11 is refused to a lecturer and without a session', async () => {
    const lecturer = await loginAs(app, 'l1@lms.test');
    await lecturer.get('/api/departments').expect(403);
    await request(app.getHttpServer()).get('/api/departments').expect(401);
  });
});
