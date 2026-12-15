import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:net';
import { afterAll, beforeAll, expect, inject, it } from 'vitest';
import { API_PATH } from '../src/config.js';
import { person, PROXY_SECRET, SECRET } from './authHarness.js';
import { ORIGIN } from './helpers.js';
import { createTestDatabase } from './testDatabase.js';

let database;
beforeAll(async () => { database = await createTestDatabase(inject('databaseUrl')); });
afterAll(() => database?.drop());

async function freePort() {
  const probe = createServer().listen(0, '127.0.0.1');
  await once(probe, 'listening');
  const { port } = probe.address();
  probe.close();
  return port;
}

it('sends every email it accepted before exiting on SIGTERM', async () => {
  const port = await freePort();
  const child = spawn(process.execPath, ['test/fixtures/slowMailServer.js'], {
    cwd: new URL('..', import.meta.url),
    env: {
      PATH: process.env.PATH,
      NODE_ENV: 'production',
      PORT: String(port),
      HOST: '127.0.0.1',
      DATABASE_URL: database.appUrl,
      AUTH_SECRET: SECRET,
      PROXY_SECRET,
      RESEND_API_KEY: 'unused',
      EMAIL_FROM: 'unused@example.com',
      CONTACT_EMAIL: 'unused@example.com',
      // Longer than the old 10 seconds the process had to stop.
      SEND_MS: '12000',
    },
  });
  let output = '';
  child.stdout.on('data', (chunk) => { output += chunk; });
  child.stderr.on('data', (chunk) => { output += chunk; });
  let gone = false;
  const exited = once(child, 'exit').finally(() => { gone = true; });
  try {
    while (!output.includes('"Listening"')) {
      // A process that failed to start ends the test with its output, not a timeout.
      if (gone) throw new Error(`The server did not start:\n${output}`);
      await new Promise((resolve) => { setTimeout(resolve, 50); });
    }

    const people = [person(), person(), person()];
    const answers = await Promise.all(people.map((details, i) => fetch(`http://127.0.0.1:${port}${API_PATH}/auth/register`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: ORIGIN,
        'x-apc-proxy-secret': PROXY_SECRET,
        'x-apc-client-ip': `198.51.100.${i + 1}`,
      },
      body: JSON.stringify(details),
    })));
    expect(answers.map((answer) => answer.status)).toEqual([202, 202, 202]);

    child.kill('SIGTERM');
    const [code] = await exited;
    const sent = output.split('\n').filter((line) => line.startsWith('{"sent"')).map((line) => JSON.parse(line).sent);
    expect(sent.sort(), output).toEqual(people.map((details) => details.email).sort());
    expect(code, output).toBe(0);
  } finally {
    child.kill('SIGKILL');
  }
}, 40000);
