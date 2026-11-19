import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const schema = readFileSync('prisma/schema.prisma', 'utf8');
const introspected = execFileSync(
  process.execPath,
  ['node_modules/prisma/build/index.js', 'db', 'pull', '--print'],
  { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] },
);

if (schema.replaceAll('\r\n', '\n').trimEnd() !== introspected.trimEnd().replaceAll('\r\n', '\n')) {
  console.error('schema.prisma is out of date: run npm run db:pull');
  process.exitCode = 1;
}
