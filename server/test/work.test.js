import { expect, it } from 'vitest';
import { createWork } from '../src/work.js';

const tick = () => new Promise((resolve) => { setTimeout(resolve, 5); });

function gate() {
  let open;
  const opened = new Promise((resolve) => { open = resolve; });
  return { opened, open };
}

it('runs a few at a time and refuses when the lane is full', async () => {
  const work = createWork({ active: 2, lanes: { now: { size: 3, active: 2 } } });
  const { opened, open } = gate();
  let running = 0;
  const task = async () => {
    running += 1;
    await opened;
  };
  const jobs = ['a', 'b', 'c'].map((client) => work.reserve('now', client).run(task));
  expect(() => work.reserve('now', 'd')).toThrow(expect.objectContaining({ status: 503 }));
  await tick();
  expect(running).toBe(2);
  open();
  await Promise.all(jobs);
  expect(running).toBe(3);
  expect(() => work.reserve('now', 'd').release()).not.toThrow();
});

it('limits the places one client holds, without limiting others', async () => {
  const work = createWork({ active: 1, perClient: 2 });
  const { opened, open } = gate();
  const jobs = [work.reserve('now', 'flood').run(() => opened), work.reserve('now', 'flood').run(() => opened)];
  expect(() => work.reserve('now', 'flood')).toThrow(expect.objectContaining({ status: 503 }));
  const other = work.reserve('now', 'member').run(() => 'done');
  open();
  await Promise.all(jobs);
  expect(await other).toBe('done');
  expect(() => work.reserve('now', 'flood').release()).not.toThrow();
});

it('gives a place back when released unused, and only once', () => {
  const work = createWork({ lanes: { now: { size: 1, active: 1 } } });
  const place = work.reserve('now', 'a');
  expect(() => work.reserve('now', 'b')).toThrow();
  place.release();
  place.release();
  const again = work.reserve('now', 'b');
  expect(() => work.reserve('now', 'c')).toThrow();
  again.release();
});

it('keeps a place held while its task runs, even if released', async () => {
  const work = createWork({ lanes: { now: { size: 1, active: 1 } } });
  const { opened, open } = gate();
  const place = work.reserve('now', 'a');
  const job = place.run(() => opened);
  place.release();
  expect(() => work.reserve('now', 'b')).toThrow();
  open();
  await job;
  work.reserve('now', 'b').release();
});

it('takes clients in turns, so a long line from one does not delay another', async () => {
  const work = createWork({ active: 1, perClient: 50 });
  const { opened, open } = gate();
  const order = [];
  const blocker = work.reserve('now', 'x').run(() => opened);
  const jobs = [];
  for (let i = 0; i < 5; i += 1) jobs.push(work.reserve('now', 'flood').run(() => order.push('flood')));
  jobs.push(work.reserve('now', 'member').run(() => order.push('member')));
  open();
  await Promise.all([blocker, ...jobs]);
  expect(order.indexOf('member')).toBe(1);
});

it('keeps slots free for work someone waits for', async () => {
  const work = createWork();
  const { opened, open } = gate();
  const later = Array.from({ length: 12 }, (_, i) => work.reserve('later', `c${i}`).run(() => opened));
  await tick();
  // Only 4 of the 6 slots went to later work, so this starts at once.
  expect(await work.reserve('now', 'member').run(() => 'signed in')).toBe('signed in');
  open();
  await Promise.all(later);
});

it('runs waiting work someone waits for first', async () => {
  const work = createWork({ active: 1 });
  const { opened, open } = gate();
  const order = [];
  const blocker = work.reserve('now', 'x').run(() => opened);
  const jobs = [
    work.reserve('later', 'a').run(() => order.push('later')),
    work.reserve('now', 'b').run(() => order.push('now')),
  ];
  open();
  await Promise.all([blocker, ...jobs]);
  expect(order).toEqual(['now', 'later']);
});

it('keeps room near full for clients holding little', () => {
  const work = createWork({ lanes: { now: { size: 10, active: 1 } }, perClient: 15, crowded: 2 });
  for (let i = 0; i < 4; i += 1) work.reserve('now', 'a');
  for (let i = 0; i < 4; i += 1) work.reserve('now', 'b');
  // 8 of 10 held: those holding 2 or more get no more, a newcomer still does.
  expect(() => work.reserve('now', 'a')).toThrow(expect.objectContaining({ status: 503 }));
  work.reserve('now', 'c');
  work.reserve('now', 'd');
  expect(() => work.reserve('now', 'e')).toThrow(expect.objectContaining({ status: 503 }));
});

it('takes no work once stopped, and settles places taken before', async () => {
  const work = createWork();
  const place = work.reserve('later', 'a');
  work.stop();
  expect(() => work.reserve('later', 'b')).toThrow(expect.objectContaining({ status: 503 }));
  let ran = false;
  const settled = work.settled();
  setTimeout(() => place.inBackground('late', () => { ran = true; }), 50);
  await settled;
  expect(ran).toBe(true);
});

it('waits for background work to settle', async () => {
  const work = createWork();
  const { opened, open } = gate();
  let finished = false;
  work.reserve('later', 'a').inBackground('test', async () => {
    await opened;
    finished = true;
  });
  const settled = work.settled();
  open();
  await settled;
  expect(finished).toBe(true);
});
