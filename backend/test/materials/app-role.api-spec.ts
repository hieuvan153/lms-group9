import { describe, expect, it } from '@jest/globals';
import pg from 'pg';

describe('materials database role restrictions', () => {
  it('cannot erase or rewrite history/audit data, or truncate application tables', async () => {
    const url = new URL(process.env.DATABASE_URL!);
    url.username = process.env.APP_DB_USER!;
    url.password = process.env.APP_DB_PASSWORD!;
    const client = new pg.Client({ connectionString: url.href });
    try {
      await client.connect();
      for (const sql of [
        "UPDATE audit_logs SET action = 'forbidden'",
        'DELETE FROM material_publication_versions',
        'TRUNCATE users CASCADE',
      ]) {
        await expect(client.query(sql)).rejects.toMatchObject({ code: '42501' });
      }
    } finally {
      await client.end();
    }
  });
});
