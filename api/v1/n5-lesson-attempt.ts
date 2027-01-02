import lessons from '../../src/data/curriculum/levels/n5/minnaLessons.json';
import { n5RetryQuestion, selectN5QuestionIds } from '../../src/data/curriculum/n5TestRotation';

export const config = { runtime: 'edge' };

export default async function handler(request: Request): Promise<Response> {
  if (request.method !== 'POST') return new Response(null, { status: 405, headers: { Allow: 'POST' } });

  try {
    const text = await request.text();
    if (text.length > 8192) return new Response(null, { status: 413 });
    const { stepId, history } = JSON.parse(text);
    if (typeof stepId !== 'string' || !Array.isArray(history) || history.length > 64 ||
        history.some((id) => typeof id !== 'string' || id.length > 100)) {
      return new Response(null, { status: 400 });
    }

    const match = /^ja-minna-l([1-9]|1\d|2[0-5])-s([34])$/.exec(stepId);
    const lesson = match && lessons[Number(match[1]) - 1];
    const step = lesson && lesson.steps.find((candidate) => candidate.id === stepId);
    if (!step || !step.testData) return new Response(null, { status: 404 });

    const kind = match?.[2] === '3' ? 'written' : 'listening';
    const extra = n5RetryQuestion(Number(match?.[1]), kind);
    const ids = step.testData.questions.map(({ id }) => id);
    const count = ids.length;
    if (extra) ids.push(extra.id);
    return Response.json({ questionIds: selectN5QuestionIds(ids, count, history) }, {
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch {
    return new Response(null, { status: 400 });
  }
}
