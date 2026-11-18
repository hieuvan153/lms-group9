import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const folder = new URL('./files/', import.meta.url);
await mkdir(folder, { recursive: true });
function pdfFixture() {
  const stream = 'BT /F1 18 Tf 40 100 Td (Fictional Week 1 version 3) Tj ET';
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 400 200] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
  ];
  let text = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((object, index) => {
    offsets.push(Buffer.byteLength(text));
    text += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xref = Buffer.byteLength(text);
  text += `xref\n0 6\n0000000000 65535 f \n${offsets
    .slice(1)
    .map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`)
    .join('')}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n`;
  const padding = '%'.padEnd(
    1_048_576 - Buffer.byteLength(text) - Buffer.byteLength('\n%%EOF\n'),
    ' ',
  );
  return Buffer.from(`${text}${padding}\n%%EOF\n`);
}
for (const [name, content] of [
  ['week1-v3.pdf', pdfFixture()],
  ['setup.exe', Buffer.alloc(1_048_576)],
  ['notes.docx', Buffer.from('Fictional Office upload fixture')],
])
  await writeFile(new URL(name, folder), content);
console.log(`Created fictional upload fixtures in ${fileURLToPath(folder)}`);
