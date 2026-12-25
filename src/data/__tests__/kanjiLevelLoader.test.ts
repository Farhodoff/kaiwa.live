import { describe, expect, it } from 'vitest';
import { loadKanjiLevel } from '../kanjiLevelLoader';

describe('JLPT Kanji lazy per-level database', () => {
  it('fetches only one level and memoizes the same resolved data', async () => {
    const first = loadKanjiLevel('N5');
    const second = loadKanjiLevel('N5');
    expect(first).toBe(second);
    const data = await first;
    expect(data).toHaveLength(106);
    expect(data.every((item) => item.level === 'N5')).toBe(true);
    expect(await loadKanjiLevel('N5')).toBe(data);
  });

  it('preserves all 2061 unique items with all-level loading', async () => {
    const items = await loadKanjiLevel('ALL');
    expect(items).toHaveLength(2061);
    expect(new Set(items.map((item) => item.id)).size).toBe(2061);
    expect(items.filter((item) => item.level === 'N1')).toHaveLength(877);
    expect(items.filter((item) => item.level === 'N2')).toHaveLength(470);
    expect(items.filter((item) => item.level === 'N3')).toHaveLength(340);
    expect(items.filter((item) => item.level === 'N4')).toHaveLength(268);
  });
});
