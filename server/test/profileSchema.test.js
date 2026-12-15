import { randomUUID } from 'node:crypto';
import { sql } from 'kysely';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { createTestDatabase } from './testDatabase.js';

let database;
beforeAll(async () => {
  database = await createTestDatabase(inject('databaseUrl'));
});
afterAll(() => database?.drop());

async function addUser(accountType) {
  const id = randomUUID();
  await database.app.insertInto('user').values({
    id, name: 'Maria Santos', email: `${id}@example.com`, emailVerified: true, accountType,
    firstName: 'Maria', lastName: 'Santos', language: 'en', adultConfirmedAt: new Date(),
  }).execute();
  return id;
}

const auPair = (userId, change = {}) => ({
  user_id: userId, age: 24, region: 'visayas', province: 'Cebu', languages: ['tl', 'en'], experience_years: 2,
  age_groups: ['school'], skills: ['cooking'], education: 'college', available_from: '2027-03', duration_months: 12,
  preferred_countries: ['denmark'], bio: 'I love children and have cared for my cousins for years.', bio_lang: 'en', ...change,
});
const family = (userId, change = {}) => ({
  user_id: userId, name: 'The Jensen family', country: 'denmark', area: null, city: 'Aarhus', children_ages: [3, 7],
  languages: ['da', 'en'], looking_for: ['cooking'], pocket_amount: 600, pocket_currency: 'DKK', pocket_period: 'month',
  hours_per_week: 30, start_month: '2027-03', duration_months: 12, pets: false,
  bio: 'We are a family of four in Aarhus looking for a kind au pair.', bio_lang: 'en', ...change,
});
const insert = (table, row) => database.app.insertInto(table).values(row).execute();

describe('profiles in the database', () => {
  it('take valid rows, with a random public id', async () => {
    await insert('au_pair_profile', auPair(await addUser('aupair')));
    await insert('family_profile', family(await addUser('family')));
    const { rows } = await sql`select id from au_pair_profile union all select id from family_profile`.execute(database.app);
    expect(rows.every((row) => /^[0-9a-f-]{36}$/.test(row.id))).toBe(true);
  });

  it('refuse a profile of the other account type, even inserted directly', async () => {
    await expect(insert('au_pair_profile', auPair(await addUser('family')))).rejects.toThrow(/foreign key/);
    await expect(insert('family_profile', family(await addUser('aupair')))).rejects.toThrow(/foreign key/);
    const id = await addUser('family');
    await expect(insert('au_pair_profile', auPair(id, { account_type: 'family' }))).rejects.toThrow(/check/);
  });

  it.each([
    ['an au pair of 17', 'au_pair_profile', { age: 17 }],
    ['an unknown region', 'au_pair_profile', { region: 'manila' }],
    ['no language', 'au_pair_profile', { languages: [] }],
    ['an impossible month', 'au_pair_profile', { available_from: '2027-13' }],
    ['a stay of 25 months', 'au_pair_profile', { duration_months: 25 }],
    ['a short bio', 'au_pair_profile', { bio: 'Hi' }],
    ['a child of 18', 'family_profile', { children_ages: [3, 18] }],
    ['no children', 'family_profile', { children_ages: [] }],
    ['no pocket money', 'family_profile', { pocket_amount: 0 }],
    ['a lower-case currency', 'family_profile', { pocket_currency: 'dkk' }],
    ['81 hours a week', 'family_profile', { hours_per_week: 81 }],
  ])('refuse %s', async (_name, table, change) => {
    const accountType = table === 'family_profile' ? 'family' : 'aupair';
    const row = (table === 'family_profile' ? family : auPair)(await addUser(accountType), change);
    await expect(insert(table, row)).rejects.toThrow(/check/);
  });

  it('refuse a second profile for one member', async () => {
    const id = await addUser('aupair');
    await insert('au_pair_profile', auPair(id));
    await expect(insert('au_pair_profile', auPair(id))).rejects.toThrow(/duplicate key/);
  });

  it('keep drafts as objects only', async () => {
    const id = await addUser('aupair');
    await expect(insert('profile_draft', { user_id: id, data: JSON.stringify([1, 2]) })).rejects.toThrow(/check/);
    await insert('profile_draft', { user_id: id, data: JSON.stringify({ age: '2' }) });
  });

  it('go with the account', async () => {
    const id = await addUser('aupair');
    await insert('au_pair_profile', auPair(id));
    await insert('profile_draft', { user_id: id, data: JSON.stringify({}) });
    await database.app.deleteFrom('user').where('id', '=', id).execute();
    const left = await sql`select (select count(*) from au_pair_profile where user_id = ${id})::int
      + (select count(*) from profile_draft where user_id = ${id})::int as n`.execute(database.app);
    expect(left.rows[0].n).toBe(0);
  });
});
