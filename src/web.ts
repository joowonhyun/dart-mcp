import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { readApiKey } from './dartClient.ts';
import { handleSummarize, MAX_BODY } from './handleSummarize.ts';
import type { SummarizeError } from './llm/report.ts';
import { resolveStaticFile } from './resolveStaticFile.ts';

const HOST = '127.0.0.1';
const PORT = 3000;
const DIST_DIR = new URL('../web/dist/', import.meta.url);

readApiKey();

const readBody = async (req: AsyncIterable<Buffer>): Promise<string> => {
  let body = '';
  for await (const chunk of req) {
    body += chunk;
    if (body.length > MAX_BODY) break;
  }
  return body;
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
  const { status, data } = await handleSummarize(await readBody(req));
  sendJson(status, data);
}).listen(PORT, HOST, () => console.log(`http://${HOST}:${PORT}`));
