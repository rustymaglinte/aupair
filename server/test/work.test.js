import { expect, it } from 'vitest';
import { createWork } from '../src/work.js';

it('runs a few at a time and refuses when the queue is full', async () => {
  const work = createWork({ active: 2, queued: 1 });
  let release;
  const held = new Promise((resolve) => { release = resolve; });
  let running = 0;
  const task = async () => {
    running += 1;
    await held;
  };
  const jobs = [work.run(task), work.run(task), work.run(task)];
  expect(() => work.run(task)).toThrow(expect.objectContaining({ status: 503 }));
  await new Promise((resolve) => { setTimeout(resolve, 5); });
  expect(running).toBe(2);
  release();
  await Promise.all(jobs);
  expect(running).toBe(3);
});
