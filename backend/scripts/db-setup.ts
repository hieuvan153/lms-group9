import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import pg from 'pg';

const schemaFiles = ['01_schema.sql', '02_business_rules.sql', '03_views.sql'];

async function createDatabaseIfMissing(url: URL, name: string) {
  const maintenanceUrl = new URL('/postgres', url);
  maintenanceUrl.search = url.search;
  const client = new pg.Client({ connectionString: maintenanceUrl.href });
  try {
    await client.connect();
    const { rows } = await client.query<{ command: string }>(
      "SELECT format('CREATE DATABASE %I', $1::text) AS command WHERE NOT EXISTS " +
        '(SELECT 1 FROM pg_database WHERE datname = $1)',
      [name],
    );
    if (rows[0]) {
      try {
        await client.query(rows[0].command);
      } catch (error) {
        if (!(error instanceof pg.DatabaseError) || error.code !== '42P04') throw error;
      }
    }
  } finally {
    await client.end();
  }
}

async function setupDatabase() {
  const { values } = parseArgs({
    options: {
      database: { type: 'string' },
      reset: { type: 'boolean' },
      yes: { type: 'boolean' },
    },
  });
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required.');
  const url = new URL(process.env.DATABASE_URL);
  const name = values.database ?? decodeURIComponent(url.pathname.slice(1));
  if (!name || Buffer.byteLength(name) > 63) {
    throw new Error('Choose a PostgreSQL database name of 1 to 63 bytes.');
  }
  if (values.reset && !name.endsWith('_test') && !values.yes) {
    throw new Error('Refusing to reset a database whose name does not end in _test without --yes.');
  }
  const appUser = process.env.APP_DB_USER ?? 'lms_app';
  const appPassword = process.env.APP_DB_PASSWORD;
  if (!appUser || Buffer.byteLength(appUser) > 63) throw new Error('APP_DB_USER is invalid.');
  if (!appPassword) throw new Error('APP_DB_PASSWORD is required.');

  if (values.database !== undefined) await createDatabaseIfMissing(url, name);
  url.pathname = '/' + encodeURIComponent(name);
  const directory = process.env.DATABASE_DIR ?? '../database';
  const client = new pg.Client({ connectionString: url.href });
  try {
    await client.connect();
    const target = await client.query<{ name: string }>('SELECT current_database() AS name');
    if (target.rows[0].name !== name) throw new Error('Connected to an unexpected database.');

    await client.query('BEGIN');
    // Keep reset and setup atomic, and serialize concurrent runs on this database.
    await client.query("SELECT pg_advisory_xact_lock(hashtext('lms.db-setup'))");
    if (values.reset) {
      await client.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public');
    }

    const { rows } = await client.query<{ ready: boolean }>(
      "SELECT to_regclass('public.users') IS NOT NULL AS ready",
    );
    const alreadyApplied = rows[0].ready;
    if (!alreadyApplied) {
      for (const file of schemaFiles) {
        try {
          const sql = await readFile(join(directory, file), 'utf8');
          // These files also run standalone with psql, so each has transaction markers.
          await client.query(sql.replace(/^BEGIN;\r?$/m, '').replace(/\r?\nCOMMIT;\s*$/, ''));
        } catch (error) {
          throw new Error(
            `Could not apply ${file}: ${error instanceof Error ? error.message : error}`,
            { cause: error },
          );
        }
      }
    }

    await client.query(
      "SELECT set_config('lms.setup_app_user', $1, true), set_config('lms.setup_app_password', $2, true)",
      [appUser, appPassword],
    );
    await client.query(await readFile(join(directory, 'setup/app_role.sql'), 'utf8'));
    await client.query('COMMIT');

    if (alreadyApplied) console.log('schema already applied');
    else for (const file of schemaFiles) console.log(`applied ${file}`);
    console.log(`role ${appUser} ready`);
  } finally {
    await client.end();
  }
}

try {
  await setupDatabase();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
