import { z } from 'zod';
import { strFromU8 } from 'fflate';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { fetchDartZip } from '../dartClient.ts';
import { parseDocument, sliceText } from '../parseDocument.ts';

type GetArgs = { rcept_no: string; offset: number; max_chars: number };

const VIEWER_URL = 'https://dart.fss.or.kr/dsaf001/main.do?rcpNo=';

export const GET_DISCLOSURE_DESCRIPTION =
  '공시 본문을 텍스트로 돌려준다. 길면 offset부터 max_chars만큼만 주고 nextOffset을 알려 준다. 이어 읽으려면 nextOffset을 offset으로 다시 호출한다. 첨부 문서는 이름만 준다.';

export const getDisclosureInput = {
  rcept_no: z.string().regex(/^\d{14}$/).describe('list_disclosures가 준 14자리 접수번호'),
  offset: z.number().int().min(0).default(0).describe('읽기 시작 위치(글자)'),
  max_chars: z.number().int().min(1000).max(50000).default(20000).describe('한 번에 읽을 글자 수'),
};

// ponytail: offset마다 원문을 다시 받는다. 긴 보고서를 여러 번 읽어 느리면 rcept_no별 텍스트 캐시를 둔다.
export const getDisclosure = async ({ rcept_no, offset, max_chars }: GetArgs) => {
  const files = await fetchDartZip('document.xml', { rcept_no });
  const mainName = `${rcept_no}.xml`;
  const main = files[mainName];
  if (!main) throw new Error(`원문 zip에 ${mainName}이 없습니다: ${Object.keys(files).join(', ')}`);
  const slice = sliceText(parseDocument(strFromU8(main)), offset, max_chars);
  const attachments = Object.keys(files).filter((name) => name !== mainName);
  return { ...slice, attachments, url: `${VIEWER_URL}${rcept_no}` };
};

export const registerGetDisclosure = (server: McpServer): void => {
  server.registerTool(
    'get_disclosure',
    { description: GET_DISCLOSURE_DESCRIPTION, inputSchema: getDisclosureInput },
    async (args) => ({ content: [{ type: 'text', text: JSON.stringify(await getDisclosure(args)) }] }),
  );
};
