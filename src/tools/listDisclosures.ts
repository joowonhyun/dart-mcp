import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { fetchDartJson } from '../dartClient.ts';

type DisclosureItem = { rcept_no: string; report_nm: string; rcept_dt: string; flr_nm: string };
type ListResponse = { total_count: number; list: DisclosureItem[] };
type ListArgs = { corp_code: string; from?: string; to?: string };

const DAY_MS = 24 * 60 * 60 * 1000;
const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
const YMD = z.string().regex(/^\d{8}$/, 'YYYYMMDD 형식이어야 합니다');

const toKstYmd = (ms: number): string => new Date(ms + KST_OFFSET_MS).toISOString().slice(0, 10).replaceAll('-', '');

export const LIST_DISCLOSURES_DESCRIPTION =
  '회사의 공시 목록을 최신순으로 최대 100건 돌려준다. 기간을 안 주면 최근 30일. 본문은 get_disclosure에 rcept_no를 넘겨 읽는다.';

export const listDisclosuresInput = {
  corp_code: z.string().regex(/^\d{8}$/).describe('search_company가 준 8자리 corpCode'),
  from: YMD.optional().describe('시작일 YYYYMMDD'),
  to: YMD.optional().describe('종료일 YYYYMMDD'),
};

export const listDisclosures = async ({ corp_code, from, to }: ListArgs) => {
  const now = Date.now();
  const res = await fetchDartJson<ListResponse>('list.json', {
    corp_code,
    bgn_de: from ?? toKstYmd(now - 30 * DAY_MS),
    end_de: to ?? toKstYmd(now),
    page_count: '100',
  });
  const items = res.list.map(({ rcept_no, report_nm, rcept_dt, flr_nm }) => ({ rcept_no, report_nm, rcept_dt, flr_nm }));
  return { total_count: res.total_count, shown: items.length, items };
};

export const registerListDisclosures = (server: McpServer): void => {
  server.registerTool(
    'list_disclosures',
    { description: LIST_DISCLOSURES_DESCRIPTION, inputSchema: listDisclosuresInput },
    async (args) => ({ content: [{ type: 'text', text: JSON.stringify(await listDisclosures(args)) }] }),
  );
};
