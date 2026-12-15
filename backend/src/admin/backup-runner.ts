import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

const run = promisify(execFile);

@Injectable()
export class BackupRunner {
  constructor(private readonly config: ConfigService) {}

  async dumpDatabase(targetFile: string): Promise<void> {
    const url = new URL(this.config.getOrThrow<string>('DATABASE_URL'));
    await run('pg_dump', ['--format=custom', '--file', targetFile], {
      env: {
        ...process.env,
        PGHOST: url.hostname.replace(/^\[|\]$/g, ''),
        PGPORT: url.port || '5432',
        PGDATABASE: decodeURIComponent(url.pathname.slice(1)),
        PGUSER: url.username ? decodeURIComponent(url.username) : process.env.PGUSER,
        PGPASSWORD: url.password ? decodeURIComponent(url.password) : process.env.PGPASSWORD,
      },
    });
  }

  async archiveFiles(sourceDir: string, targetFile: string): Promise<void> {
    await run('tar', ['-czf', targetFile, '--exclude=./tmp', '-C', sourceDir, '.']);
  }
}
