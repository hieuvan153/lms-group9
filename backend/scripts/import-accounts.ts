/*
 * One-off import of accounts (spec 002: sign-in and access control).
 * -------------------------------------------------------------------
 * Reads a CSV list of people and loads them into `users`, together with the matching
 * `student_profiles` / `lecturer_profiles` row and the active `user_roles` row, so that they
 * can sign in with their university Microsoft account (password_hash stays NULL).
 *
 * Idempotent: someone who already exists is kept; only a missing profile or role is added.
 * Every row is validated first and the import runs in one transaction, so a bad row leaves the
 * database untouched.
 *
 * Usage (inside the api container, Node 24):
 *   node dist/scripts/import-accounts.js /seed/accounts.csv
 * The file defaults to ../database/seed/accounts.csv or the path in ACCOUNTS_FILE.
 */
import { readFile } from 'node:fs/promises';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';

type Role = 'STUDENT' | 'LECTURER' | 'ADMIN';

type Account =
  | {
      line: number;
      email: string;
      fullName: string;
      role: 'STUDENT';
      studentCode: string;
      intakeYear: number | null;
    }
  | {
      line: number;
      email: string;
      fullName: string;
      role: 'LECTURER';
      staffCode: string;
      departmentCode: string | null;
    }
  | { line: number; email: string; fullName: string; role: 'ADMIN' };

interface Change {
  email: string;
  role: Role;
  created: boolean;
  added: string[];
}

const COLUMNS = [
  'email',
  'full_name',
  'role',
  'student_code',
  'staff_code',
  'department_code',
  'intake_year',
];
const ROLES: Role[] = ['STUDENT', 'LECTURER', 'ADMIN'];
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/** Splits one CSV line, honouring double quotes and "" escapes. Quoted fields cannot span lines. */
function splitCsvLine(line: string): string[] {
  const cells: string[] = [];
  let field = '';
  let quoted = false;
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    if (quoted) {
      if (char === '"') {
        if (line[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          quoted = false;
        }
      } else {
        field += char;
      }
      continue;
    }
    if (char === '"') {
      quoted = true;
    } else if (char === ',') {
      cells.push(field);
      field = '';
    } else {
      field += char;
    }
  }
  cells.push(field);
  return cells;
}

function parseAccounts(text: string): Account[] {
  const accounts: Account[] = [];
  const problems: string[] = [];
  const seen = new Map<string, number>();
  let header: string[] | null = null;

  for (const [index, raw] of text.split(/\r?\n/).entries()) {
    const line = index + 1;
    if (raw.trim() === '' || raw.trim().startsWith('#')) continue;
    const cells = splitCsvLine(raw).map((cell) => cell.trim());
    if (header === null) {
      header = cells.map((cell) => cell.toLowerCase());
      if (header.join(',') !== COLUMNS.join(',')) {
        throw new Error(`Dòng ${line}: tiêu đề phải là "${COLUMNS.join(',')}".`);
      }
      continue;
    }
    const [email, fullName, role, studentCode, staffCode, departmentCode, intakeYear] = cells;
    const lower = email.toLowerCase();
    if (!EMAIL.test(lower)) problems.push(`Dòng ${line}: email không hợp lệ "${email}".`);
    if (!fullName) problems.push(`Dòng ${line}: thiếu full_name.`);
    if (seen.has(lower)) problems.push(`Dòng ${line}: email trùng với dòng ${seen.get(lower)}.`);
    else seen.set(lower, line);

    const upper = role.toUpperCase() as Role;
    if (!ROLES.includes(upper)) {
      problems.push(`Dòng ${line}: role phải là STUDENT, LECTURER hoặc ADMIN (nhận "${role}").`);
      continue;
    }
    if (upper === 'STUDENT') {
      if (!studentCode) {
        problems.push(`Dòng ${line}: sinh viên cần student_code (MSSV).`);
        continue;
      }
      const year = intakeYear === '' ? null : Number(intakeYear);
      if (year !== null && (!Number.isInteger(year) || year < 1950 || year > 2100)) {
        problems.push(`Dòng ${line}: intake_year phải từ 1950 đến 2100 (nhận "${intakeYear}").`);
        continue;
      }
      accounts.push({
        line,
        email: lower,
        fullName,
        role: 'STUDENT',
        studentCode,
        intakeYear: year,
      });
    } else if (upper === 'LECTURER') {
      if (!staffCode) {
        problems.push(`Dòng ${line}: giảng viên cần staff_code (mã GV).`);
        continue;
      }
      accounts.push({
        line,
        email: lower,
        fullName,
        role: 'LECTURER',
        staffCode,
        departmentCode: departmentCode === '' ? null : departmentCode,
      });
    } else {
      accounts.push({ line, email: lower, fullName, role: 'ADMIN' });
    }
  }

  if (header === null) throw new Error('Tệp danh sách trống hoặc thiếu dòng tiêu đề.');
  if (problems.length) throw new Error(`Danh sách không hợp lệ:\n- ${problems.join('\n- ')}`);
  if (accounts.length === 0) throw new Error('Không có dòng tài khoản nào để nạp.');
  return accounts;
}

async function importAccounts(prisma: PrismaClient, accounts: Account[]): Promise<Change[]> {
  const departments = await prisma.departments.findMany({ select: { id: true, code: true } });
  const byCode = new Map(departments.map(({ id, code }) => [code.toUpperCase(), id]));
  const sole = departments.length === 1 ? departments[0].id : null;

  const plan = accounts.map((account) => {
    if (account.role !== 'LECTURER') return { account, departmentId: null as string | null };
    const code = account.departmentCode?.toUpperCase() ?? null;
    const departmentId = code === null ? sole : (byCode.get(code) ?? null);
    if (departmentId === null) {
      throw new Error(
        `Dòng ${account.line}: không xác định được bộ môn` +
          (code === null
            ? ' (có nhiều bộ môn, hãy điền department_code).'
            : ` "${account.departmentCode}".`),
      );
    }
    return { account, departmentId };
  });

  return prisma.$transaction(
    async (tx) => {
      const [admin] = await tx.$queryRaw<{ id: string }[]>`
        SELECT u.id FROM public.users u
        JOIN public.user_roles r
          ON r.user_id = u.id AND r.role_code = 'ADMIN' AND r.revoked_at IS NULL
        ORDER BY u.created_at, u.id
        LIMIT 1`;
      if (!admin) {
        throw new Error('Chưa có tài khoản ADMIN nào (chạy seed trước) để ghi granted_by.');
      }

      const changes: Change[] = [];
      for (const { account, departmentId } of plan) {
        const existing = await tx.users.findUnique({
          where: { email: account.email },
          select: { id: true },
        });
        const user =
          existing ??
          (await tx.users.create({
            data: { email: account.email, full_name: account.fullName, status: 'active' },
            select: { id: true },
          }));
        const added: string[] = existing ? [] : ['người dùng'];

        const role = await tx.user_roles.findFirst({
          where: { user_id: user.id, role_code: account.role, revoked_at: null },
          select: { id: true },
        });
        if (!role) {
          await tx.user_roles.create({
            data: {
              user_id: user.id,
              role_code: account.role,
              granted_by: account.role === 'ADMIN' ? null : admin.id,
            },
          });
          added.push(`vai trò ${account.role}`);
        }

        if (account.role === 'STUDENT') {
          const profile = await tx.student_profiles.findUnique({
            where: { user_id: user.id },
            select: { user_id: true },
          });
          if (!profile) {
            await tx.student_profiles.create({
              data: {
                user_id: user.id,
                student_code: account.studentCode,
                intake_year: account.intakeYear,
              },
            });
            added.push(`hồ sơ SV ${account.studentCode}`);
          }
        } else if (account.role === 'LECTURER') {
          const profile = await tx.lecturer_profiles.findUnique({
            where: { user_id: user.id },
            select: { user_id: true },
          });
          if (!profile) {
            if (departmentId === null) {
              throw new Error(`Dòng ${account.line}: thiếu bộ môn.`);
            }
            await tx.lecturer_profiles.create({
              data: {
                user_id: user.id,
                staff_code: account.staffCode,
                department_id: departmentId,
              },
            });
            added.push(`hồ sơ GV ${account.staffCode}`);
          }
        }

        changes.push({ email: account.email, role: account.role, created: !existing, added });
      }
      return changes;
    },
    { timeout: 120_000 },
  );
}

async function main() {
  const { DATABASE_URL, ACCOUNTS_FILE } = process.env;
  const file = process.argv[2] ?? ACCOUNTS_FILE ?? '../database/seed/accounts.csv';
  if (!DATABASE_URL) throw new Error('DATABASE_URL là bắt buộc.');

  let text: string;
  try {
    text = await readFile(file, 'utf8');
  } catch {
    throw new Error(`Không đọc được tệp danh sách: ${file}`);
  }
  const accounts = parseAccounts(text);

  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: DATABASE_URL }),
    errorFormat: 'minimal',
  });
  try {
    const changes = await importAccounts(prisma, accounts);
    let created = 0;
    for (const change of changes) {
      if (change.created) created += 1;
      const verb = change.created ? '+ tạo' : '= giữ';
      const detail = change.added.length ? ` — ${change.added.join(', ')}` : ' — đã đủ';
      console.log(`${verb} ${change.email} [${change.role}]${detail}`);
    }
    console.log(
      `\nXong: ${created} mới, ${changes.length - created} đã có (tổng ${changes.length}).`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

try {
  await main();
} catch (error) {
  console.error(`\n✗ ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
}
