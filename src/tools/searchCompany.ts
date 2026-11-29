import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { loadCorps } from '../corpCodes.ts';
import { findCorps } from '../findCorps.ts';
import type { Corp } from '../parseCorpCodes.ts';

export const SEARCH_COMPANY_DESCRIPTION =
  '회사 이름으로 DART 고유번호(corpCode)를 찾는다. 최대 10개, 같은 일치 단계(정확, 앞부분, 포함)에서는 상장사가 먼저 온다. 공시를 조회하기 전에 먼저 호출해 corpCode를 얻는다.';

export const searchCompanyInput = { name: z.string().min(1).describe('회사 이름. 예: 삼성전자') };

export const searchCompany = async ({ name }: { name: string }): Promise<Corp[]> => findCorps(await loadCorps(), name);

export const registerSearchCompany = (server: McpServer): void => {
  server.registerTool(
    'search_company',
    { description: SEARCH_COMPANY_DESCRIPTION, inputSchema: searchCompanyInput },
    async (args) => ({ content: [{ type: 'text', text: JSON.stringify(await searchCompany(args)) }] }),
  );
};
