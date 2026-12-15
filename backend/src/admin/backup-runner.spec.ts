import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { ConfigService } from '@nestjs/config';

const exec = jest.fn(
  (
    _command: string,
    _args: string[],
    options: unknown,
    callback?: (error: Error | null) => void,
  ) => {
    const done = callback ?? (options as (error: Error | null) => void);
    done(null);
  },
);
jest.unstable_mockModule('node:child_process', () => ({ execFile: exec }));
const { BackupRunner } = await import('./backup-runner.js');

describe('BackupRunner', () => {
  beforeEach(() => {
    exec.mockClear();
  });

  it('passes connection details to pg_dump in the environment', async () => {
    const runner = new BackupRunner(
      new ConfigService({
        DATABASE_URL: 'postgresql://db-user:only%40env@db:5544/lms',
      }),
    );
    await runner.dumpDatabase('/test/database.dump');
    expect(exec).toHaveBeenCalledWith(
      'pg_dump',
      ['--format=custom', '--file', '/test/database.dump'],
      {
        env: expect.objectContaining({
          PGHOST: 'db',
          PGPORT: '5544',
          PGDATABASE: 'lms',
          PGUSER: 'db-user',
          PGPASSWORD: 'only@env',
        }),
      },
      expect.any(Function),
    );
  });

  it('keeps the Compose role and password if the URL omits them', async () => {
    const env = jest.replaceProperty(process, 'env', {
      ...process.env,
      PGUSER: 'lms_app',
      PGPASSWORD: 'compose-test-password',
    });
    try {
      const runner = new BackupRunner(new ConfigService({ DATABASE_URL: 'postgresql://db/lms' }));
      await runner.dumpDatabase('/test/database.dump');
      expect(exec.mock.calls[0][2]).toEqual({
        env: expect.objectContaining({
          PGHOST: 'db',
          PGPORT: '5432',
          PGDATABASE: 'lms',
          PGUSER: 'lms_app',
          PGPASSWORD: 'compose-test-password',
        }),
      });
    } finally {
      env.restore();
    }
  });

  it('archives files with an argument list that excludes temporary uploads', async () => {
    const runner = new BackupRunner(new ConfigService());
    await runner.archiveFiles('/data/files', '/test/files.tar.gz');
    expect(exec).toHaveBeenCalledWith(
      'tar',
      ['-czf', '/test/files.tar.gz', '--exclude=./tmp', '-C', '/data/files', '.'],
      expect.any(Function),
    );
  });
});
