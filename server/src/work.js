import { HttpError } from './middleware/errors.js';

/**
 * Bounds the expensive work (password hashing holds a database connection while it runs),
 * and tracks what still runs after a response went out.
 *
 * Keep `active` below the database pool's size, so other routes always get a connection.
 */
export function createWork({ active = 6, queued = 100, logger } = {}) {
  let running = 0;
  const waiting = [];
  const background = new Set();

  function next() {
    if (running >= active || !waiting.length) return;
    const { task, resolve, reject } = waiting.shift();
    running += 1;
    Promise.resolve().then(task).then(resolve, reject).finally(() => {
      running -= 1;
      next();
    });
  }

  /** Runs `task` when there is room. Throws 503 at once, not as a promise, when the queue is full. */
  function run(task) {
    if (waiting.length >= queued) throw new HttpError(503, 'busy', 'Busy. Try again shortly.', { retryAfter: 2 });
    return new Promise((resolve, reject) => {
      waiting.push({ task, resolve, reject });
      next();
    });
  }

  return {
    run,
    /** Like run, for work the response mustn't wait for. */
    inBackground(name, task) {
      const job = run(task)
        .catch((error) => logger?.error({ err: error, task: name }, 'Background work failed'))
        .finally(() => background.delete(job));
      background.add(job);
    },
    async settled() {
      while (background.size) await Promise.all([...background]);
    },
  };
}
