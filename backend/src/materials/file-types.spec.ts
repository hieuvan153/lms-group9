import { describe, expect, it } from '@jest/globals';
import { extensionOf, isAllowed, isInline, mimeTypeOf, storageKey } from './file-types.js';
import { mkdtemp, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildUploadFiles } from '../../test/materials/upload-files.js';

describe('material file types', () => {
  it('uses the last extension, case insensitively, and respects configured types', () => {
    expect(extensionOf('Report.Final.PDF')).toBe('pdf');
    for (const name of ['setup.exe', 'README', 'archive.tar.gz']) {
      expect(isAllowed(name, ['pdf', 'docx'])).toBe(false);
    }
    expect(isAllowed('notes.docx', ['pdf'])).toBe(false);
    expect(isAllowed('notes.docx', ['docx'])).toBe(true);
  });
  it('defines browser types and generates storage names', () => {
    expect(mimeTypeOf('pdf')).toBe('application/pdf');
    expect(mimeTypeOf('docx')).toContain('wordprocessingml');
    expect(mimeTypeOf('custom')).toBe('application/octet-stream');
    for (const ext of ['pdf', 'png', 'jpg', 'jpeg', 'gif', 'webp'])
      expect(isInline(ext)).toBe(true);
    for (const ext of ['docx', 'zip', 'svg']) expect(isInline(ext)).toBe(false);
    expect(storageKey('material-id', 'pdf')).toMatch(/^materials\/material-id\/[a-f0-9-]+\.pdf$/);
  });
  it('builds reusable upload fixtures with exact boundary sizes', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'lms-upload-files-'));
    try {
      const files = await buildUploadFiles(directory);
      expect((await stat(files['exact.pdf'])).size).toBe(52_428_800);
      expect((await stat(files['over.pdf'])).size).toBe(52_428_801);
      expect((await stat(files['one-mb.pdf'])).size).toBe(1_048_576);
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });
});
