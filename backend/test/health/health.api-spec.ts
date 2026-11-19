import { describe, it } from '@jest/globals';
import request from 'supertest';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { createTestApp } from '../helpers/app.js';

describe('GET /api/health', () => {
  it('reports that the database is up', async () => {
    const app = await createTestApp();
    try {
      await request(app.getHttpServer())
        .get('/api/health')
        .expect(200, {
          success: true,
          data: { status: 'ok', database: 'up' },
          error: null,
        });
    } finally {
      await app.close();
    }
  });

  it('returns a safe 503 when PostgreSQL is unavailable', async () => {
    const app = await createTestApp((builder) => {
      builder.overrideProvider(PrismaService).useValue({
        $queryRaw: async () => {
          throw new Error('Internal database connection details');
        },
      });
    });
    try {
      await request(app.getHttpServer())
        .get('/api/health')
        .expect(503, {
          success: false,
          data: null,
          error: { code: 'database_unavailable', message: 'The database is not reachable.' },
        });
    } finally {
      await app.close();
    }
  });
});
