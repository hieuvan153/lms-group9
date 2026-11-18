import { afterEach, beforeEach, describe, expect, it } from '@jest/globals';
import { ConfigService } from '@nestjs/config';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { LocalVolumeStorage } from './local-volume-storage.js';

describe('LocalVolumeStorage', () => {
  let root: string;
  let storage: LocalVolumeStorage;
  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'lms-storage-'));
    storage = new LocalVolumeStorage(new ConfigService({ FILES_DIR: root }));
  });
  afterEach(async () => {
    await rm(root, { recursive: true, force: true });
  });
  it('moves, streams and deletes a file, allowing repeated deletion', async () => {
    const source = join(root, 'upload');
    await writeFile(source, 'content');
    expect(await storage.save('materials/a/file.pdf', source)).toEqual({
      key: 'materials/a/file.pdf',
      sizeBytes: 7,
    });
    await expect(readFile(source)).rejects.toThrow();
    const chunks: Buffer[] = [];
    for await (const chunk of storage.read('materials/a/file.pdf')) chunks.push(Buffer.from(chunk));
    expect(Buffer.concat(chunks).toString()).toBe('content');
    await storage.delete('materials/a/file.pdf');
    await storage.delete('materials/a/file.pdf');
  });
  it('refuses traversal and absolute keys', async () => {
    for (const key of [
      '../outside',
      'materials/../../outside',
      '/outside',
      'C:\\outside',
      'materials\\..\\outside',
    ]) {
      await expect(storage.delete(key)).rejects.toThrow('storage key');
    }
  });
});
