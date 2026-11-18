import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createReadStream } from 'node:fs';
import { lstat, mkdir, rename, rm, stat } from 'node:fs/promises';
import { dirname, isAbsolute, relative, resolve } from 'node:path';
import type { FileStorage } from './file-storage.js';

@Injectable()
export class LocalVolumeStorage implements FileStorage {
  readonly rootDir: string;
  constructor(config: ConfigService) {
    this.rootDir = resolve(config.getOrThrow<string>('FILES_DIR'));
  }
  private path(key: string) {
    if (key.includes('..') || key.includes('\\') || isAbsolute(key) || /^[a-z]:/i.test(key)) {
      throw new Error('Invalid storage key');
    }
    const target = resolve(this.rootDir, key);
    if (!relative(this.rootDir, target) || relative(this.rootDir, target).startsWith('..'))
      throw new Error('Invalid storage key');
    return target;
  }
  async save(key: string, temporaryPath: string) {
    const target = this.path(key);
    await mkdir(dirname(target), { recursive: true });
    // Generated keys are never reused; refuse to overwrite an existing version.
    try {
      await lstat(target);
      throw new Error('Storage key already exists');
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
    await rename(temporaryPath, target);
    return { key, sizeBytes: (await stat(target)).size };
  }
  read(key: string) {
    return createReadStream(this.path(key));
  }
  async delete(key: string) {
    await rm(this.path(key), { force: true });
  }
}
