import { once } from 'node:events';
import { createApp } from '../src/app.js';
import { createLogger } from '../src/logger.js';

export const ORIGIN = 'https://rustymaglinte.com';

/** Starts the app on a free port. `logs` collects what it logged. */
export async function startApp(options = {}) {
  const logs = [];
  const logger = createLogger('info', { write: (line) => logs.push(line) });
  const server = createApp({ logger, origin: ORIGIN, checkDatabase: async () => {}, ...options }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  return {
    logs,
    request: (path, init) => fetch(`http://127.0.0.1:${server.address().port}${path}`, init),
    close: () => new Promise((resolve) => {
      server.close(resolve);
      server.closeAllConnections();
    }),
  };
}
