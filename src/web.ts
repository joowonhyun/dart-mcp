import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { readApiKey } from './dartClient.ts';
import { summarize } from './llm/summarize.ts';
import { GEMINI_MODEL } from './llm/gemini.ts';
import type { SummarizeError, SummarizeResponse } from './llm/report.ts';
import { resolveStaticFile } from './resolveStaticFile.ts';

const HOST = '127.0.0.1'; // DART 키와 Gemini 키로 도는 서버라 외부에 열지 않는다.
const PORT = 3000;
const MAX_BODY = 4096;
const DIST_DIR = new URL('../web/dist/', import.meta.url);

readApiKey();

const readBody = async (req: AsyncIterable<Buffer>): Promise<string> => {
  let body = '';
  for await (const chunk of req) {
    body += chunk;
    if (body.length > MAX_BODY) throw new Error('요청이 너무 깁니다.');
  }
  return body;
};

const parseQuestion = (body: string): string => {
  const question = (JSON.parse(body) as { question?: unknown }).question;
  if (typeof question !== 'string' || !question.trim()) throw new Error('질문을 입력하세요.');
  return question.trim();
};

createServer(async (req, res) => {
  const sendJson = (status: number, data: unknown): void => {
    res.writeHead(status, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify(data));
  };

  const staticFile = req.method === 'GET' ? resolveStaticFile(req.url) : null;
  if (staticFile) {
    try {
      res.writeHead(200, { 'content-type': staticFile.type }).end(await readFile(new URL(staticFile.file, DIST_DIR)));
    } catch {
      sendJson(404, { error: `${staticFile.file}이 없습니다. pnpm web:build로 화면을 먼저 빌드하세요.` } satisfies SummarizeError);
    }
    return;
  }
  if (req.method !== 'POST' || req.url !== '/api/summarize') {
    sendJson(404, { error: '없는 경로입니다.' });
    return;
  }

  let question: string;
  try {
    question = parseQuestion(await readBody(req));
  } catch (e) {
    sendJson(400, { error: e instanceof Error ? e.message : String(e) });
    return;
  }
  try {
    sendJson(200, { ...(await summarize(question)), model: GEMINI_MODEL } satisfies SummarizeResponse);
  } catch (e) {
    sendJson(502, { error: e instanceof Error ? e.message : String(e) });
  }
}).listen(PORT, HOST, () => console.log(`http://${HOST}:${PORT}`));
