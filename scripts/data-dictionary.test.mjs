// The supplied database is never changed; every run creates and removes its own database.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const { Client } = createRequire(new URL('../backend/package.json', import.meta.url))('pg');
const generator = fileURLToPath(new URL('./data-dictionary.mjs', import.meta.url));

test('data dictionary detects structural and rule drift', { timeout: 120_000 }, async (t) => {
  assert.ok(process.env.DATABASE_URL, 'Set DATABASE_URL to a PostgreSQL 18 owner with CREATEDB.');
  const name = `lms_dictionary_${randomUUID().replaceAll('-', '').slice(0, 12)}_test`;
  assert.match(name, /^lms_dictionary_[a-f0-9]{12}_test$/);
  const maintenance = new URL(process.env.DATABASE_URL);
  maintenance.pathname = '/postgres';
  const url = new URL(maintenance);
  url.pathname = '/' + name;
  const admin = new Client({ connectionString: maintenance.href });
  const client = new Client({ connectionString: url.href });
  const directory = await fs.mkdtemp(join(tmpdir(), 'lms-dictionary-'));
  const baseline = join(directory, 'baseline.md');
  let created = false;
  function run(output = baseline, check = true) {
    const result = spawnSync(
      process.execPath,
      [generator, '--output', output, ...(check ? ['--check'] : [])],
      {
        env: { ...process.env, DATABASE_URL: url.href },
        encoding: 'utf8',
        timeout: 30_000,
      },
    );
    if (result.error) throw result.error;
    return result;
  }
  function fails() {
    const result = run();
    assert.equal(result.status, 1, result.stdout + result.stderr);
    return result.stderr;
  }
  async function changed(work, restore) {
    try {
      await work();
    } finally {
      await restore();
    }
  }
  try {
    await admin.connect();
    await admin.query(`CREATE DATABASE "${name}"`);
    created = true;
    await client.connect();
    for (const file of ['01_schema.sql', '02_business_rules.sql', '03_views.sql']) {
      await client.query(
        await fs.readFile(new URL('../database/' + file, import.meta.url), 'utf8'),
      );
    }
    await t.test('deterministic output and a clean catalog pass', async () => {
      const second = join(directory, 'second.md');
      assert.equal(run(baseline, false).status, 0);
      assert.equal(run(second, false).status, 0);
      assert.equal(await fs.readFile(baseline, 'utf8'), await fs.readFile(second, 'utf8'));
      assert.equal(run().status, 0);
    });
    await t.test('changed view formula with unchanged columns fails', async () => {
      const { rows } = await client.query(
        "SELECT pg_get_viewdef('v_assessment_totals'::regclass) AS definition",
      );
      await changed(
        async () => {
          await client.query(
            'CREATE OR REPLACE VIEW v_assessment_totals AS SELECT assessment_id, count(*) AS item_count, sum(max_mark) + 1 AS max_total FROM assessment_items GROUP BY assessment_id',
          );
          assert.match(fails(), /differs from catalog/);
        },
        () => client.query('CREATE OR REPLACE VIEW v_assessment_totals AS ' + rows[0].definition),
      );
    });
    await t.test('changed trigger function body with unchanged signature fails', async () => {
      const { rows } = await client.query(
        "SELECT pg_get_functiondef('trg_results_guard()'::regprocedure) AS definition",
      );
      await changed(
        async () => {
          await client.query(rows[0].definition.replace(/\bBEGIN\b/, 'BEGIN\n PERFORM 1;'));
          assert.match(fails(), /differs from catalog/);
        },
        () => client.query(rows[0].definition),
      );
    });
    await t.test('dropped NOT NULL fails', () =>
      changed(
        async () => {
          await client.query('ALTER TABLE classes ALTER COLUMN created_by DROP NOT NULL');
          assert.match(fails(), /differs from catalog/);
        },
        () => client.query('ALTER TABLE classes ALTER COLUMN created_by SET NOT NULL'),
      ),
    );
    await t.test('extra table fails', () =>
      changed(
        async () => {
          await client.query('CREATE TABLE dictionary_extra (id integer)');
          assert.match(fails(), /Catalog tables differ/);
        },
        () => client.query('DROP TABLE dictionary_extra'),
      ),
    );
    await t.test('missing view descriptions name the actual view', async () => {
      const { rows } = await client.query(
        "SELECT pg_get_viewdef('v_enrollment_progress'::regclass) AS definition",
      );
      await changed(
        async () => {
          await client.query(
            `CREATE OR REPLACE VIEW v_enrollment_progress AS SELECT original.*, 1 AS undocumented_metric FROM (${rows[0].definition.trim().replace(/;$/, '')}) original`,
          );
          assert.match(fails(), /Missing meaning for v_enrollment_progress\.undocumented_metric/);
        },
        async () => {
          await client.query('DROP VIEW v_enrollment_progress');
          await client.query('CREATE VIEW v_enrollment_progress AS ' + rows[0].definition);
        },
      );
    });
    await t.test('technical counts stay separate and descriptions retain table context', () =>
      changed(
        async () => {
          await client.query('ALTER TABLE session ADD COLUMN user_id uuid REFERENCES users(id)');
          await client.query(
            'CREATE TRIGGER dictionary_session_guard BEFORE DELETE ON session FOR EACH ROW EXECUTE FUNCTION trg_no_delete()',
          );
          const output = join(directory, 'technical.md');
          assert.match(fails(), /differs from catalog/);
          assert.equal(run(output, false).status, 0);
          const document = await fs.readFile(output, 'utf8');
          const original = await fs.readFile(baseline, 'utf8');
          assert.equal(document.match(/^Có \*\*.*$/m)[0], original.match(/^Có \*\*.*$/m)[0]);
          assert.notEqual(
            document.match(/^Bảng kỹ thuật `session`:.*$/m)[0],
            original.match(/^Bảng kỹ thuật `session`:.*$/m)[0],
          );
          assert.match(document, /Tài khoản phê duyệt ghi danh sinh viên vào lớp/);
          assert.doesNotMatch(
            document.split('### classes')[1].split('### enrollments')[0],
            /NULL khi hệ thống/,
          );
          const section = (table, next) =>
            document.split(`### ${table}`)[1].split(`### ${next}`)[0];
          assert.match(
            section('review_requests', 'results'),
            /NULL nghĩa là yêu cầu phúc khảo xem xét toàn lượt/,
          );
          for (const [table, next] of [
            ['responses', 'response_options'],
            ['regrade_decisions', 'review_requests'],
            ['result_item_marks', 'announcements'],
          ])
            assert.doesNotMatch(section(table, next), /xem xét toàn lượt/);
          assert.doesNotMatch(
            document,
            /7512218|Nguyễn Lê Minh Hoàng|Không thay đổi schema trong task này/,
          );
        },
        async () => {
          await client.query('DROP TRIGGER dictionary_session_guard ON session');
          await client.query('ALTER TABLE session DROP COLUMN user_id');
        },
      ),
    );
    // Enum values cannot be removed in place, so this is the last mutation before database cleanup.
    await t.test('additional enum value fails', async () => {
      await client.query("ALTER TYPE user_status ADD VALUE 'dictionary_test_only'");
      assert.match(fails(), /differs from catalog/);
    });
  } finally {
    await client.end();
    if (created) await admin.query(`DROP DATABASE "${name}"`);
    await admin.end();
    assert.equal(dirname(resolve(directory)), resolve(tmpdir()));
    assert.ok(basename(directory).startsWith('lms-dictionary-'));
    await fs.rm(directory, { recursive: true });
  }
});
