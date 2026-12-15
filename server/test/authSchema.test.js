import { getMigrations } from 'better-auth/db/migration';
import { sql } from 'kysely';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { authOptions } from '../src/modules/auth/auth.js';
import { createTestDatabase } from './testDatabase.js';

let database;

beforeAll(async () => {
  database = await createTestDatabase(inject('databaseUrl'));
});
afterAll(() => database?.drop());

const addUser = (id, change = {}) => {
  const user = {
    id,
    name: 'Maria Santos',
    email: `${id}@example.com`,
    emailVerified: false,
    accountType: 'aupair',
    firstName: 'Maria',
    lastName: 'Santos',
    language: 'en',
    adultConfirmedAt: new Date(),
    ...change,
  };
  return database.app.insertInto('user').values(user).execute();
};

it('has every table and column this Better Auth version expects', async () => {
  // The owner, because checking needs to see the schema as a migration would.
  const options = authOptions({ db: database.owner, secret: 'schema-test-secret-schema-test-secret-01', origin: 'https://example.com', production: true });
  const { toBeCreated, toBeAdded } = await getMigrations(options);
  expect(toBeCreated).toEqual([]);
  expect(toBeAdded).toEqual([]);
});

describe('the database refuses', () => {
  it.each([
    ['an unknown account type', { accountType: 'admin' }],
    ['an unknown language', { language: 'xx' }],
    ['an email with capitals', { email: 'Maria@example.com' }],
    ['a blank name', { firstName: '   ' }],
    ['an enormous name', { lastName: 'x'.repeat(81) }],
    ['an image', { image: 'https://evil.example/pixel.png' }],
  ])('%s', async (_name, change) => {
    await expect(addUser('refused', change)).rejects.toThrow(/violates check constraint/);
  });

  it('a user without the age confirmation', async () => {
    await expect(addUser('young', { adultConfirmedAt: null })).rejects.toThrow(/not-null/);
  });

  it('changing the account type', async () => {
    await addUser('fixed');
    const change = database.app.updateTable('user').set({ accountType: 'family' }).where('id', '=', 'fixed');
    await expect(change.execute()).rejects.toThrow('accountType cannot be changed');
  });

  it('the app switching that rule off', async () => {
    await expect(sql`alter table "user" disable trigger user_keep_account_type`.execute(database.app)).rejects.toThrow(/must be owner/);
  });
});
