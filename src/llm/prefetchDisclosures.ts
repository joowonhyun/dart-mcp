import { loadCorps } from '../corpCodes.ts';
import { findMentionedCorp } from '../findCorps.ts';
import type { Corp } from '../parseCorpCodes.ts';
import { listDisclosures } from '../tools/listDisclosures.ts';
import type { ToolCallLog } from './report.ts';

export type Prefetched = { hint: string; calls: ToolCallLog[] };
type DisclosureList = Awaited<ReturnType<typeof listDisclosures>>;

export const buildPrefetched = ({ corpCode, corpName }: Corp, list: DisclosureList): Prefetched => ({
  hint: [
    `[서버가 미리 조회한 참고 자료] 질문에서 "${corpName}"(corpCode ${corpCode})을 찾아 최근 30일 공시 목록을 조회했다.`,
    '질문의 회사가 정말 이 회사이고 기간도 맞을 때만 쓴다. 회사가 다르거나 확실하지 않으면 무시하고 search_company부터 한다.',
    JSON.stringify(list),
  ].join('\n'),
  calls: [
    { name: 'search_company', args: { name: corpName } },
    { name: 'list_disclosures', args: { corp_code: corpCode } },
  ],
});

// 모델이 회사 검색과 목록 조회를 부르는 왕복 두 번을 줄인다. 실패하면 null이고, 모델이 직접 조회하면서 이유를 설명한다.
export const prefetchDisclosures = async (question: string): Promise<Prefetched | null> => {
  try {
    const corp = findMentionedCorp(await loadCorps(), question);
    return corp && buildPrefetched(corp, await listDisclosures({ corp_code: corp.corpCode }));
  } catch (e) {
    console.error('공시 목록을 미리 조회하지 못했다. 모델이 직접 조회한다:', e);
    return null;
  }
};
