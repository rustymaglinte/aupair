import { randomBytes } from 'node:crypto';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { sql } from 'kysely';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { assertRestrictedRole, checkDatabase, createDatabase } from '../src/db/database.js';
import { migrateToLatest } from '../src/db/migrate.js';

// Each run gets its own empty database and login on the server at TEST_DATABASE_URL.
const id = randomBytes(6).toString('hex');
const database = `aupair_test_${id}`;
const login = `aupair_test_app_${id}`;
const password = randomBytes(16).toString('hex');
const adminUrl = inject('databaseUrl');

const urlFor = (change) => {
  const url = new URL(adminUrl);
  url.pathname = `/${database}`;
  change?.(url);
  return url.href;
};

let admin;
let owner;
let app;
let firstRun;

beforeAll(async () => {
  admin = createDatabase(adminUrl);
  await sql.raw(`create database ${database}`).execute(admin);
  owner = createDatabase(urlFor());
  firstRun = await migrateToLatest(owner);
  await sql.raw(`create role ${login} login password '${password}' in role aupair_app`).execute(admin);
  app = createDatabase(urlFor((url) => {
    url.username = login;
    url.password = password;
  }));
});

afterAll(async () => {
  await app?.destroy();
  await owner?.destroy();
  if (!admin) return;
  await sql.raw(`drop database if exists ${database} with (force)`).execute(admin);
  await sql.raw(`drop role if exists ${login}`).execute(admin);
  await admin.destroy();
});

async function withMigrations(files, run) {
  const directory = await mkdtemp(join(tmpdir(), 'aupair-migrations-'));
  try {
    await Promise.all(Object.entries(files).map(([name, text]) => writeFile(join(directory, name), text)));
    await run(pathToFileURL(`${directory}/`));
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

describe('migrations', () => {
  it('run from an empty database', () => {
    expect(firstRun).toContain('0001_app_role');
  });

  it('do nothing the second time', async () => {
    expect(await migrateToLatest(owner)).toEqual([]);
  });

  // Creating a database copies a template to disk: slow while other test files create theirs.
  it('apply nothing when one of them fails', async () => {
    const empty = `${database}_failing`;
    await sql.raw(`create database ${empty}`).execute(admin);
    const db = createDatabase(urlFor((url) => { url.pathname = `/${empty}`; }));
    try {
      await withMigrations({ '0001_good.sql': 'create table half_done (id int);', '0002_bad.sql': 'not sql;' }, async (directory) => {
        await expect(migrateToLatest(db, { directory })).rejects.toThrow(/syntax error/);
      });
      const { rows } = await sql`select to_regclass('public.half_done') as found`.execute(db);
      expect(rows[0].found).toBeNull();
    } finally {
      await db.destroy();
      await sql.raw(`drop database if exists ${empty} with (force)`).execute(admin);
    }
  }, 30000);

  it('refuse badly named files', async () => {
    await withMigrations({ 'oops.sql': 'select 1;' }, async (directory) => {
      await expect(migrateToLatest(owner, { directory })).rejects.toThrow('NNNN_name.sql');
    });
  });
});

it('survives losing a connection in the middle of a transaction', async () => {
  const lost = owner.transaction().execute(async (trx) => {
    const { rows } = await sql`select pg_backend_pid() as pid`.execute(trx);
    await sql`select pg_terminate_backend(${rows[0].pid})`.execute(admin);
    // Nothing is running on the connection when it drops: this used to crash the process.
    await new Promise((resolve) => { setTimeout(resolve, 200); });
    await sql`select 1`.execute(trx);
  });
  await expect(lost).rejects.toThrow();
  await expect(checkDatabase(owner)).resolves.toBeUndefined();
});

describe('the app role', () => {
  it('can connect', async () => {
    await expect(checkDatabase(app)).resolves.toBeUndefined();
  });

  it('reads and writes tables that later migrations create', async () => {
    await sql`create table probe (id int generated always as identity, note text)`.execute(owner);
    await sql`insert into probe (note) values ('a')`.execute(app);
    await sql`update probe set note = 'b'`.execute(app);
    expect((await sql`select note from probe`.execute(app)).rows).toEqual([{ note: 'b' }]);
    await sql`delete from probe`.execute(app);
  });

  it.each([
    'create table nope (id int)',
    'create temporary table t as select 1',
    'alter table probe add column extra int',
    'drop table probe',
    'truncate probe',
    'create role nope',
    "update kysely_migration set name = 'forged'",
  ])('cannot run: %s', async (statement) => {
    await expect(sql.raw(statement).execute(app)).rejects.toThrow(/permission denied|must be owner/);
  });

  it('is the only kind of role the server starts with', async () => {
    await expect(assertRestrictedRole(app)).resolves.toBeUndefined();
    await expect(assertRestrictedRole(owner)).rejects.toThrow('restricted app role');
  });
});
