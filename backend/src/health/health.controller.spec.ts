import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service.js';
import { HealthController } from './health.controller.js';

describe('HealthController', () => {
  const query = jest.fn<(...args: unknown[]) => Promise<unknown>>();
  let controller: HealthController;

  beforeEach(async () => {
    query.mockReset();
    const module = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [{ provide: PrismaService, useValue: { $queryRaw: query } }],
    }).compile();
    controller = module.get(HealthController);
  });

  it('checks PostgreSQL and returns the success payload', async () => {
    query.mockResolvedValue([{ result: 1 }]);

    await expect(controller.check()).resolves.toEqual({ status: 'ok', database: 'up' });
    expect(query).toHaveBeenCalledWith(expect.arrayContaining(['SELECT 1']));
  });

  it('reports an unavailable database without exposing the underlying error', async () => {
    query.mockRejectedValue(new Error('Internal database connection details'));

    await expect(controller.check()).rejects.toMatchObject({
      status: 503,
      code: 'database_unavailable',
      message: 'The database is not reachable.',
    });
  });
});
