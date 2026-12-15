import { HttpError } from './middleware/errors.js';

/*
 * Two lanes, so a flood of sign-ups can't keep anyone from signing in:
 * - `now`: work someone is waiting for (sign-in, confirming, resetting). It goes first.
 * - `later`: work done after answering 202 (sign-up, resend, forgot). It may use only some
 *   of the slots, so `now` always has one free.
 * Within a lane each client (a network: see ipBlockKey) holds at most `perClient` places,
 * and clients take turns, so one network can neither fill a lane nor make others wait long.
 */
const LANES = { now: { size: 100, active: 6 }, later: { size: 100, active: 4 } };
const PER_CLIENT = 15;

const busy = () => new HttpError(503, 'busy', 'Busy. Try again shortly.', { retryAfter: 2 });

/**
 * Bounds the expensive work (password hashing holds a database connection while it runs),
 * and tracks what still runs after a response went out.
 *
 * Keep `active` below the database pool's size, so other routes always get a connection.
 */
export function createWork({ active = 6, lanes = LANES, perClient = PER_CLIENT, logger } = {}) {
  let running = 0;
  const state = Object.fromEntries(Object.entries(lanes).map(([name, rule]) => [name, {
    ...rule,
    held: 0,
    running: 0,
    byClient: new Map(),
    // client → its jobs in order. A Map keeps insertion order, which makes the turns.
    waiting: new Map(),
  }]));
  const order = Object.values(state);
  const background = new Set();

  function take(lane) {
    const [client, jobs] = lane.waiting.entries().next().value;
    const job = jobs.shift();
    lane.waiting.delete(client);
    if (jobs.length) lane.waiting.set(client, jobs); // To the back of the line.
    return job;
  }

  function next() {
    while (running < active) {
      const lane = order.find((candidate) => candidate.waiting.size && candidate.running < candidate.active);
      if (!lane) return;
      const { task, resolve, reject, done } = take(lane);
      running += 1;
      lane.running += 1;
      // The place is free before the caller hears back, so it can be taken again at once.
      Promise.resolve().then(task).finally(() => {
        running -= 1;
        lane.running -= 1;
        done();
        next();
      }).then(resolve, reject);
    }
  }

  /**
   * Holds a place in `lane` for `client`, or throws 503 at once (not as a promise).
   * Take it before spending anything of the caller's, such as a rate limit, and `release()`
   * it in a `finally`: a place that was used is released when its task ends.
   */
  function reserve(laneName, client) {
    const lane = state[laneName];
    const mine = lane.byClient.get(client) ?? 0;
    if (lane.held >= lane.size || mine >= perClient) throw busy();
    lane.held += 1;
    lane.byClient.set(client, mine + 1);

    let used = false;
    let freed = false;
    const free = () => {
      if (freed) return;
      freed = true;
      lane.held -= 1;
      const left = lane.byClient.get(client) - 1;
      if (left) lane.byClient.set(client, left);
      else lane.byClient.delete(client);
    };

    function run(task) {
      if (used) throw new Error('This place was already used');
      used = true;
      return new Promise((resolve, reject) => {
        const jobs = lane.waiting.get(client) ?? [];
        jobs.push({ task, resolve, reject, done: free });
        lane.waiting.set(client, jobs);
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
      release() {
        if (!used) free();
      },
    };
  }

  return {
    reserve,
    async settled() {
      while (background.size) await Promise.all([...background]);
    },
  };
}
