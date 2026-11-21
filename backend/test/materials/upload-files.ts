import { mkdir, open, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

export async function buildUploadFiles(directory: string, maxBytes = 52_428_800) {
  await mkdir(directory, { recursive: true });
  const sizes = {
    'one-mb.pdf': 1_048_576,
    'setup.exe': 1_048_576,
    'exact.pdf': maxBytes,
    'over.pdf': maxBytes + 1,
  };
  for (const [name, bytes] of Object.entries(sizes)) {
    const handle = await open(join(directory, name), 'w');
    try {
      await handle.truncate(bytes);
    } finally {
      await handle.close();
    }
  }
  await writeFile(join(directory, 'notes.docx'), 'Fictional Office test bytes');
  await writeFile(join(directory, 'image.png'), Buffer.from('89504e470d0a1a0a', 'hex'));
  return Object.fromEntries(
    [...Object.keys(sizes), 'notes.docx', 'image.png'].map((name) => [name, join(directory, name)]),
  );
}
