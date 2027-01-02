import type { TestQuestion } from '../../types/lesson';
import retryQuestions from './levels/n5/retryQuestions.json';

export type N5TestKind = 'written' | 'listening';

export function n5RetryQuestion(lessonNumber: number, kind: N5TestKind): TestQuestion | undefined {
  const bank: Record<string, Record<N5TestKind, TestQuestion>> = retryQuestions;
  return bank[lessonNumber]?.[kind];
}

export function selectN5QuestionIds(pool: readonly string[], count: number, history: readonly string[]) {
  const unique = [...new Set(pool)];
  const lastSeen = new Map(history.map((id, index) => [id, index]));
  const random = globalThis.crypto?.getRandomValues(new Uint32Array(unique.length))
    ?? unique.map(() => Math.random() * 2 ** 32);
  return unique
    .map((id, index) => ({ id, seen: lastSeen.get(id) ?? -1, random: random[index] }))
    .sort((a, b) => a.seen - b.seen || a.random - b.random)
    .slice(0, count)
    .sort((a, b) => a.random - b.random)
    .map(({ id }) => id);
}
