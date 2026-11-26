import assert from 'node:assert/strict';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

type ToolText = { isError: boolean; text: string };
type RawResult = { content: { type: string; text?: string }[]; isError?: boolean };

const SAMSUNG = '00126380';
const SAMSUNG_ANNUAL_REPORT = '20260310002820'; // 사업보고서 (2025.12), 2026-11-26 확인

const client = new Client({ name: 'dart-mcp-smoke', version: '0.0.0' });
await client.connect(
  new StdioClientTransport({ command: process.execPath, args: ['--env-file=.env', 'src/index.ts'] }),
);

const call = async (name: string, args: Record<string, unknown>): Promise<ToolText> => {
  const result = (await client.callTool({ name, arguments: args })) as RawResult;
  return { isError: result.isError ?? false, text: result.content[0]?.text ?? '' };
};

const { tools } = await client.listTools();
assert.deepEqual(tools.map(({ name }) => name).sort(), ['get_disclosure', 'list_disclosures', 'search_company']);

const search = await call('search_company', { name: '삼성전자' });
assert.equal(search.isError, false, search.text);
const corps = JSON.parse(search.text);
assert.equal(corps[0].corpCode, SAMSUNG);

const list = await call('list_disclosures', { corp_code: SAMSUNG });
assert.equal(list.isError, false, list.text);
const { items, total_count } = JSON.parse(list.text);
assert.ok(items.length > 0);

const recent = await call('get_disclosure', { rcept_no: items[0].rcept_no, max_chars: 1000 });
assert.equal(recent.isError, false, recent.text);
assert.ok(JSON.parse(recent.text).text.length > 0);

const reportCall = await call('get_disclosure', { rcept_no: SAMSUNG_ANNUAL_REPORT, offset: 20000, max_chars: 1000 });
assert.equal(reportCall.isError, false, reportCall.text);
const report = JSON.parse(reportCall.text);
assert.equal(report.nextOffset, 21000);
assert.ok(report.totalChars > 100000);
assert.equal(report.attachments.length, 2);

const badDoc = await call('get_disclosure', { rcept_no: '00000000000000' });
assert.equal(badDoc.isError, true);
assert.match(badDoc.text, /DART 013/);

const empty = await call('list_disclosures', { corp_code: SAMSUNG, from: '19900101', to: '19900105' });
assert.equal(empty.isError, true);
assert.match(empty.text, /DART 013/);

await client.close();

console.log(
  JSON.stringify({
    corps: corps.slice(0, 3),
    recentCount: total_count,
    firstItem: items[0],
    recentPreview: JSON.parse(recent.text).text.slice(0, 120),
    report: { totalChars: report.totalChars, nextOffset: report.nextOffset, attachments: report.attachments, url: report.url },
    badDoc: badDoc.text,
    empty: empty.text,
  }, null, 2),
);
