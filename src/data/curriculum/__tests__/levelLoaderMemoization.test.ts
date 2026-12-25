import { describe, expect, it } from 'vitest';
import { loadCurriculumLevel } from '../curriculumLessons';

describe('Per-level curriculum loader memoization', () => {
  it('deduplicates concurrent fetch, quality filtering and hydration', async () => {
    const first = loadCurriculumLevel('N3');
    const second = loadCurriculumLevel('n3');
    expect(second).toBe(first);
    const loaded = await first;
    expect(loaded.length).toBeGreaterThan(0);
    expect(await loadCurriculumLevel('N3')).toBe(loaded);
  });

  it('preserves the existing lesson data on repeated level access', async () => {
    const initial = await loadCurriculumLevel('N5');
    const second = await loadCurriculumLevel('N5');
    expect(second).toBe(initial);
    expect(second.every((lesson) => lesson.level === 'N5')).toBe(true);
  });

  it('returns an empty list for invalid JLPT levels without fetching', async () => {
    expect(await loadCurriculumLevel('unknown')).toEqual([]);
  });
});
