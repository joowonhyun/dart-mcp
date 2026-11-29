import { handleSummarize } from '../src/handleSummarize.ts';

export default {
  async fetch(request: Request): Promise<Response> {
    if (request.method !== 'POST') return Response.json({ error: 'POST로 요청하세요.' }, { status: 405 });
    const { status, data } = await handleSummarize(await request.text());
    return Response.json(data, { status });
  },
};
