import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import handler from '../../../api/v1/n5-lesson-attempt';
import lessons from '../../data/curriculum/levels/n5/minnaLessons.json';
import { loadN5Attempt, recordN5Attempt } from '../N5TestAttemptService';
import type { TestQuestion } from '../../types/lesson';

const stepId = 'ja-minna-l17-s4';
const original = lessons[16].steps[3].testData!.questions as TestQuestion[];
const signal = () => new AbortController().signal;
const ids = (questions: TestQuestion[]) => questions.map(({ id }) => id);
const request = (body: unknown) =>
  handler(new Request('https://kaiwa.live/api/v1/n5-lesson-attempt', {
    method: 'POST',
    body: JSON.stringify(body),
  }));

describe('N5 lesson attempt rotation', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.stubGlobal('fetch', vi.fn((_url: string, init: RequestInit) => request(JSON.parse(String(init.body)))));
  });

  afterEach(() => vi.unstubAllGlobals());

  it('keeps the published question count for all 50 test steps', async () => {
    for (const lesson of lessons) {
      for (const step of lesson.steps.slice(2)) {
        const questions = step.testData!.questions as TestQuestion[];
        const result = await loadN5Attempt(step.id, 'learner', questions, signal());
        expect(result).toHaveLength(questions.length);
        expect(new Set(ids(result)).size).toBe(questions.length);
        expect(step.testData!.passingScorePercentage).toBe(step.id.endsWith('-s4') ? 70 : 80);
        const retry = await request({ stepId: step.id, history: ids(result) });
        expect(retry.ok).toBe(true);
        const next = (await retry.json()).questionIds as string[];
        expect(next.filter((id) => !ids(result).includes(id))).toHaveLength(1);
      }
    }
  });

  it('rotates across consecutive attempts and retains submitted results', async () => {
    let previous: string[] = [];
    for (let score = 0; score <= original.length; score++) {
      const current = ids(await loadN5Attempt(stepId, 'learner', original, signal()));
      if (previous.length) expect(current.filter((id) => !previous.includes(id))).toHaveLength(1);
      recordN5Attempt(stepId, 'learner', current, score);
      previous = current;
    }
    const stored = JSON.parse(localStorage.getItem(`kaiwa:n5-attempts:learner:${stepId}`)!);
    expect(stored.map((record: { score: number }) => record.score)).toEqual([0, 1, 2]);
  });

  it('uses separate histories for concurrent learners', async () => {
    const omittedA = original[0].id;
    const omittedB = original[1].id;
    const alternate = 'ja-minna-l17-retry-listening-1';
    recordN5Attempt(stepId, 'alice', [omittedB, alternate], 1);
    recordN5Attempt(stepId, 'bob', [omittedA, alternate], 2);
    const [alice, bob] = await Promise.all([
      loadN5Attempt(stepId, 'alice', original, signal()),
      loadN5Attempt(stepId, 'bob', original, signal()),
    ]);
    expect(ids(alice)).toContain(omittedA);
    expect(ids(alice)).not.toContain(alternate);
    expect(ids(bob)).toContain(omittedB);
    expect(ids(bob)).not.toContain(alternate);
    expect(localStorage.getItem(`kaiwa:n5-attempts:alice:${stepId}`)).not.toEqual(
      localStorage.getItem(`kaiwa:n5-attempts:bob:${stepId}`),
    );
  });

  it('selects unique local questions when the endpoint fails or returns unknown IDs', async () => {
    recordN5Attempt(stepId, 'learner', ids(original), 1);
    vi.mocked(fetch).mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(
      Response.json({ questionIds: ['unknown', original[0].id] }),
    );
    for (let index = 0; index < 2; index++) {
      const questions = await loadN5Attempt(stepId, 'learner', original, signal());
      expect(new Set(ids(questions)).size).toBe(original.length);
      expect(ids(questions)).toContain('ja-minna-l17-retry-listening-1');
    }
  });

  it('rejects malformed histories and unknown steps', async () => {
    expect((await request({ stepId, history: [null] })).status).toBe(400);
    expect((await request({ stepId: 'ja-minna-l26-s4', history: [] })).status).toBe(404);
  });
});
