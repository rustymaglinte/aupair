import { describe, expect, it } from 'vitest';
import { journeySteps } from './journey';
import en from '../i18n/en/journey.json';
import fil from '../i18n/fil/journey.json';

describe('journey steps', () => {
  const taskIds = journeySteps.flatMap((s) => s.tasks);

  it('has unique step and task ids (progress is stored by task id)', () => {
    expect(new Set(journeySteps.map((s) => s.id)).size).toBe(journeySteps.length);
    expect(new Set(taskIds).size).toBe(taskIds.length);
  });

  it.each(journeySteps.map((s) => [s.id, s]))('%s has text for every task in both languages', (id, step) => {
    for (const strings of [en, fil]) {
      expect(strings.steps[id].title).toBeTruthy();
      expect(strings.steps[id].summary).toBeTruthy();
      expect(Object.keys(strings.steps[id].tasks).sort()).toEqual([...step.tasks].sort());
    }
    for (const link of step.links) {
      expect(link.url).toMatch(/^https:\/\//);
      expect(en.links[link.key]).toBeTruthy();
    }
  });
});
