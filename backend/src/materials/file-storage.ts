import type { ReadStream } from 'node:fs';
export const FILE_STORAGE = Symbol('FILE_STORAGE');
export interface StoredFile {
  key: string;
  sizeBytes: number;
}
export interface FileStorage {
  save(key: string, temporaryPath: string): Promise<StoredFile>;
  read(key: string): ReadStream;
  delete(key: string): Promise<void>;
}
