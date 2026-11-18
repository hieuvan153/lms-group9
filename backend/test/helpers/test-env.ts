import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export function useSeedTestEnvironment() {
  const filesDir = mkdtempSync(join(tmpdir(), 'lms-test-files-'));
  process.once('exit', () => rmSync(filesDir, { recursive: true, force: true }));
  process.env.FILES_DIR = filesDir;
  process.env.SEED_DIR = fileURLToPath(new URL('../../../database/seed', import.meta.url));
  process.env.SEED_PASSWORD = randomUUID();
  process.env.SEED_TEMP_PASSWORD = randomUUID();
}
