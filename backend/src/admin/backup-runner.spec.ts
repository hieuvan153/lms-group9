import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { ConfigService } from '@nestjs/config';

const exec = jest.fn(
  (
    _command: string,
    _args: string[],
    _options: unknown,
    callback: (error: Error | null) => void,
  ) => {
    callback(null);
  },
);
jest.unstable_mockModule('node:child_process', () => ({ execFile: exec }));
const { BackupRunner } = await import('./backup-runner.js');

describe('BackupRunner', () => {
  beforeEach(() => {
    exec.mockClear();
  });

  it('AC-012-US3-01 passes connection details to pg_dump in the environment', async () => {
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

  it('AC-012-US3-01 keeps the Compose role and password if the URL omits them', async () => {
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

  it('AC-012-US3-01 archives files with an argument list that excludes temporary uploads', async () => {
    const runner = new BackupRunner(new ConfigService());
    await runner.archiveFiles('/data/files', '/test/files.tar.gz');
    expect(exec).toHaveBeenCalledWith(
      'tar',
      ['-czf', '/test/files.tar.gz', '--exclude=./tmp', '-C', '/data/files', '.'],
      { env: expect.objectContaining({ LC_ALL: 'C' }) },
      expect.any(Function),
    );
  });

  it('AC-012-US3-01 accepts only file-changed warnings from a concurrent upload', async () => {
    const runner = new BackupRunner(new ConfigService());
    const stderr =
      'tar: ./materials: file changed as we read it\n' + 'tar: .: file changed as we read it\n';
    const failure = Object.assign(new Error('tar exited with 1'), { code: 1, stderr });
    exec.mockImplementationOnce((_command, _args, _options, callback) => callback(failure));
    await expect(runner.archiveFiles('/data/files', '/test/files.tar.gz')).resolves.toBeUndefined();
  });

  it.each([
    [1, 'tar: ./materials: Cannot open: Permission denied\n'],
    [1, 'tar: ./materials: file changed as we read it\ntar: Write error\n'],
    [1, ''],
    [2, 'tar: ./materials: file changed as we read it\n'],
    ['ENOENT', ''],
  ])('AC-012-US3-03 propagates other tar failures (code %s, stderr %j)', async (code, stderr) => {
    const runner = new BackupRunner(new ConfigService());
    const failure = Object.assign(new Error('tar failed'), { code, stderr });
    exec.mockImplementationOnce((_command, _args, _options, callback) => callback(failure));
    await expect(runner.archiveFiles('/data/files', '/test/files.tar.gz')).rejects.toBe(failure);
  });
});
