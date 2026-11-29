import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { generateContent } from '../src/llm/gemini.ts';

process.env.GEMINI_API_KEY = 'test';
const REQ = { contents: [{ role: 'user' as const, parts: [{ text: 'q' }] }] };
const ok = () => Response.json({ candidates: [{ content: { role: 'model', parts: [{ text: 'a' }] } }] });
const fail = (status: number) => Response.json({ error: { message: 'raw' } }, { status });

test('503이면 한 번 다시 보내 성공한다', async (t) => {
  const fetchMock = t.mock.method(globalThis, 'fetch', mock.fn());
  fetchMock.mock.mockImplementationOnce(async () => fail(503), 0);
  fetchMock.mock.mockImplementationOnce(async () => ok(), 1);
  const content = await generateContent(REQ);
  assert.equal(content.parts[0]?.text, 'a');
  assert.equal(fetchMock.mock.callCount(), 2);
});

test('429는 다시 보내지 않고 한국어 안내를 던진다', async (t) => {
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => fail(429));
  await assert.rejects(generateContent(REQ), /무료 사용 한도.*\(Gemini 429\)/);
  assert.equal(fetchMock.mock.callCount(), 1);
});

test('그 밖의 오류는 Gemini 메시지를 그대로 던진다', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => fail(400));
  await assert.rejects(generateContent(REQ), /^Error: Gemini 400: raw$/);
});
