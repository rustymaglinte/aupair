import { afterAll, beforeAll, beforeEach, describe, expect, inject, it } from 'vitest';
import { CONTACT_EMAIL, startAuthApp } from './authHarness.js';
import { createTestDatabase } from './testDatabase.js';

let database;
let app;
beforeAll(async () => {
  database = await createTestDatabase(inject('databaseUrl'));
  app = await startAuthApp(database);
});
afterAll(async () => {
  await app?.close();
  await database?.drop();
});
beforeEach(() => database.app.deleteFrom('rate_limit').execute());

const form = (change = {}) => ({
  name: 'Lorna Bautista',
  email: 'lorna@example.com',
  topic: 'general',
  message: 'Hello, I would like to know how the matching works for families.',
  ...change,
});
const contact = (body, browser = app.browser()) => browser.post('/contact', body);

describe('the contact form', () => {
  it('delivers to the site address, replying to the sender, and sends them nothing', async () => {
    const response = await contact(form());
    expect(response.status).toBe(202);
    expect(response.body).toBeUndefined();
    const delivered = (await app.emailsTo(CONTACT_EMAIL)).at(-1);
    expect(delivered).toMatchObject({ subject: 'Contact form: general', replyTo: 'lorna@example.com' });
    expect(delivered.text).toContain('how the matching works');
    expect(delivered.text).toContain('Lorna Bautista');
    expect(await app.emailsTo('lorna@example.com')).toEqual([]);
  });

  it('puts safety first in the subject', async () => {
    await contact(form({ topic: 'safety', message: 'A family asked me for a placement fee by GCash.' }));
    expect((await app.emailsTo(CONTACT_EMAIL)).at(-1).subject).toBe('Safety: contact form');
  });

  it.each([
    ['a missing name', { name: undefined }],
    ['an empty name', { name: '  ' }],
    ['a line break in the name', { name: 'Lorna\r\nBcc: victim@example.com' }],
    ['a line break in the email', { email: 'lorna@example.com\r\nBcc: victim@example.com' }],
    ['a bad email', { email: 'not-an-email' }],
    ['an unknown topic', { topic: 'admin' }],
    ['a short message', { message: 'Hi' }],
    ['a long message', { message: 'x'.repeat(4001) }],
    ['a NUL', { message: `Hello there, a long enough message\u0000` }],
    ['a lone surrogate', { message: `Hello there, a long enough message\uD800` }],
    ['an unknown field', { subject: 'Hello' }],
  ])('refuses %s', async (_, change) => {
    const before = (await app.allEmails()).length;
    const response = await contact(form(change));
    expect(response.status).toBe(400);
    expect((await app.allEmails()).length).toBe(before);
  });

  it('takes 5 an hour from one network', async () => {
    const browser = app.browser();
    for (let i = 0; i < 5; i += 1) expect((await contact(form(), browser)).status).toBe(202);
    expect((await contact(form(), browser)).status).toBe(429);
    expect((await contact(form())).status).toBe(202);
  });

  it('takes 100 a day in all, and logs an error when that is reached', async () => {
    for (let i = 0; i < 100; i += 1) expect((await contact(form())).status).toBe(202);
    expect((await contact(form())).status).toBe(429);
    expect(app.allLogs()).toContain('daily cap');
  }, 60000);

  it('answers 502 when sending fails, counts nothing, and logs nothing typed', async () => {
    const failing = await startAuthApp(database, { send: async () => { throw new Error('Sending email failed'); } });
    try {
      const browser = failing.browser();
      for (let i = 0; i < 6; i += 1) {
        const response = await contact(form({ message: 'Please help, this is my secret message text.' }), browser);
        expect(response.status).toBe(502);
        expect(response.body.error.code).toBe('not_sent');
      }
      const logs = failing.allLogs();
      expect(logs).toContain('Email not sent');
      for (const typed of ['secret message text', 'Lorna', 'lorna@example.com']) expect(logs).not.toContain(typed);
    } finally {
      await failing.close();
    }
  });
});
