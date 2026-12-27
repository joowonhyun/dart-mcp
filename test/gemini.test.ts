import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { createGemini } from '../src/llm/gemini.ts';

process.env.GEMINI_API_KEY = 'test';
const REQ = { contents: [{ role: 'user' as const, parts: [{ text: 'q' }] }] };
const ok = () => Response.json({ candidates: [{ content: { role: 'model', parts: [{ text: 'a' }] } }] });
const fail = (status: number) => Response.json({ error: { message: 'raw' } }, { status });

test('503이면 한 번 다시 보내 성공한다', async (t) => {
  const fetchMock = t.mock.method(globalThis, 'fetch', mock.fn());
  fetchMock.mock.mockImplementationOnce(async () => fail(503), 0);
  fetchMock.mock.mockImplementationOnce(async () => ok(), 1);
  const content = await createGemini().generate(REQ);
  assert.equal(content.parts[0]?.text, 'a');
  assert.equal(fetchMock.mock.callCount(), 2);
});

test('429면 예비 모델로 바꾸고, 같은 요청 안에서는 계속 예비 모델을 쓴다', async (t) => {
  const fetchMock = t.mock.method(globalThis, 'fetch', async (url: unknown) => (String(url).includes('gemini-3.5') ? fail(429) : ok()));
  const gemini = createGemini();
  assert.equal(gemini.readModel(), 'gemini-3.5-flash-lite');
  await gemini.generate(REQ);
  await gemini.generate(REQ);
  assert.equal(gemini.readModel(), 'gemini-3.1-flash-lite');
  const models = fetchMock.mock.calls.map(({ arguments: [url] }) => String(url).match(/models\/(.*):/)?.[1]);
  assert.deepEqual(models, ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-3.1-flash-lite']);
  assert.equal(createGemini().readModel(), 'gemini-3.5-flash-lite'); // 다음 요청은 주 모델부터
});

test('예비 모델도 429면 한국어 안내를 던진다', async (t) => {
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => fail(429));
  await assert.rejects(createGemini().generate(REQ), /무료 사용 한도.*\(Gemini 429\)/);
  assert.equal(fetchMock.mock.callCount(), 2);
});

test('그 밖의 오류는 Gemini 메시지를 그대로 던진다', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => fail(400));
  await assert.rejects(createGemini().generate(REQ), /^Error: Gemini 400: raw$/);
});
