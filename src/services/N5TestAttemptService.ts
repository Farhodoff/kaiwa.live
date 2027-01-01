import { n5RetryQuestion, selectN5QuestionIds } from '../data/curriculum/n5TestRotation';
import type { TestQuestion } from '../types/lesson';

interface Attempt {
  questionIds: string[];
  score: number;
  total: number;
  submittedAt: string;
}

const memory = new Map<string, Attempt[]>();

function key(stepId: string, userId: string) {
  return `kaiwa:n5-attempts:${encodeURIComponent(userId)}:${stepId}`;
}

function history(storageKey: string): Attempt[] {
  if (memory.has(storageKey)) return memory.get(storageKey) ?? [];
  try {
    const records = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
    return Array.isArray(records) ? records.filter((record) =>
      Array.isArray(record?.questionIds) && record.questionIds.every((id: unknown) => typeof id === 'string')
    ) : [];
  } catch {
    return [];
  }
}

export function recordN5Attempt(stepId: string, userId: string, questionIds: string[], score: number) {
  const storageKey = key(stepId, userId);
  const records = [...history(storageKey), {
    questionIds, score, total: questionIds.length, submittedAt: new Date().toISOString(),
  }];
  try {
    localStorage.setItem(storageKey, JSON.stringify(records));
    memory.delete(storageKey);
  } catch {
    memory.set(storageKey, records);
  }
}

export async function loadN5Attempt(
  stepId: string, userId: string, questions: TestQuestion[], signal: AbortSignal,
): Promise<TestQuestion[]> {
  const match = /^ja-minna-l([1-9]|1\d|2[0-5])-s([34])$/.exec(stepId);
  if (!match || !questions.length) return questions;
  const pool = new Map(questions.map((q) => [q.id, q]));
  const extra = n5RetryQuestion(Number(match[1]), match[2] === '3' ? 'written' : 'listening');
  if (extra) pool.set(extra.id, extra);
  const recent = new Set<string>();
  for (const record of history(key(stepId, userId))) {
    for (const id of record.questionIds) {
      if (!pool.has(id)) continue;
      recent.delete(id);
      recent.add(id);
    }
  }
  const seen = [...recent];
  const count = questions.length;
  const controller = new AbortController();
  const cancel = () => controller.abort();
  if (signal.aborted) cancel();
  signal.addEventListener('abort', cancel, { once: true });
  const timeout = setTimeout(cancel, 4000);
  try {
    const response = await fetch('/api/v1/n5-lesson-attempt', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ stepId, history: seen }),
      signal: controller.signal,
    });
    if (response.ok) {
      const { questionIds } = await response.json();
      if (Array.isArray(questionIds) && questionIds.length === count &&
          new Set(questionIds).size === count && questionIds.every((id) => pool.has(id))) {
        return questionIds.map((id) => pool.get(id)!);
      }
    }
  } catch {
    // An offline or interrupted request can fall back to the local question bank.
  } finally {
    clearTimeout(timeout);
    signal.removeEventListener('abort', cancel);
  }
  return selectN5QuestionIds([...pool.keys()], count, seen).map((id) => pool.get(id)!);
}
