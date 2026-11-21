import { describe, expect, it } from '@jest/globals';
import { ConfigService } from '@nestjs/config';
import { SessionPool } from './session-pool.js';

describe('SessionPool', () => {
  it('runs a query on DATABASE_URL and closes the attached store before the pool', async () => {
    const pool = new SessionPool(new ConfigService({ DATABASE_URL: process.env.DATABASE_URL }));
    const closed: string[] = [];
    pool.attachStore({
      close: () => {
        closed.push('store');
        return Promise.resolve();
      },
    });
    const { rows } = await pool.query<{ one: number }>('select 1 as one');
    expect(rows).toEqual([{ one: 1 }]);
    await pool.onModuleDestroy();
    expect(closed).toEqual(['store']);
    expect(pool.ended).toBe(true);
  });
});
