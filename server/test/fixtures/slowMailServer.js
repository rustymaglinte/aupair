// The real server, with an email transport that takes SEND_MS and reports what it sent.
import { setTimeout as sleep } from 'node:timers/promises';
import { loadConfig } from '../../src/config.js';
import { createLogger } from '../../src/logger.js';
import { startServer } from '../../src/server.js';

const send = async ({ to }) => {
  await sleep(Number(process.env.SEND_MS));
  process.stdout.write(`${JSON.stringify({ sent: to })}\n`);
};
const shutDown = await startServer({ config: loadConfig(), logger: createLogger('info'), send });
process.on('SIGTERM', shutDown);
