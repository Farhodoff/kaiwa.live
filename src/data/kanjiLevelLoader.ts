import type { JlptKanjiItem } from './jlptGrammarKanji';

export type KanjiLevel = 'N5' | 'N4' | 'N3' | 'N2' | 'N1';
export type KanjiLevelSelection = KanjiLevel | 'ALL';

const loaders: Record<KanjiLevel, () => Promise<JlptKanjiItem[]>> = {
  N5: () => import('./kanji/levels/n5.json').then((m) => m.default as JlptKanjiItem[]),
  N4: () => import('./kanji/levels/n4.json').then((m) => m.default as JlptKanjiItem[]),
  N3: () => import('./kanji/levels/n3.json').then((m) => m.default as JlptKanjiItem[]),
  N2: () => import('./kanji/levels/n2.json').then((m) => m.default as JlptKanjiItem[]),
  N1: () => import('./kanji/levels/n1.json').then((m) => m.default as JlptKanjiItem[]),
};

const levelCache = new Map<KanjiLevel, Promise<JlptKanjiItem[]>>();
const LEVELS: KanjiLevel[] = ['N5', 'N4', 'N3', 'N2', 'N1'];

/** Loads only the requested JLPT kanji level, coalescing concurrent requests. */
export function loadKanjiLevel(level: KanjiLevelSelection): Promise<JlptKanjiItem[]> {
  if (level === 'ALL') {
    return Promise.all(LEVELS.map((item) => loadKanjiLevel(item)))
      .then((results) => results.flat());
  }
  const cached = levelCache.get(level);
  if (cached) return cached;
  const task = loaders[level]();
  levelCache.set(level, task);
  void task.catch(() => {
    if (levelCache.get(level) === task) levelCache.delete(level);
  });
  return task;
}
