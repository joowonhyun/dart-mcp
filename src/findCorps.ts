import type { Corp } from './parseCorpCodes.ts';

const toSearchKey = (name: string): string => name.replace(/\s|\(주\)|㈜|주식회사/g, '').toLowerCase();

// 낮을수록 앞. 일치 단계(정확 0, 앞부분 2, 포함 4)에 비상장이면 1을 더한다. 일치하지 않으면 null.
const resolveMatchRank = (corp: Corp, key: string): number | null => {
  const name = toSearchKey(corp.corpName);
  const unlisted = corp.stockCode ? 0 : 1;
  if (name === key) return unlisted;
  if (name.startsWith(key)) return 2 + unlisted;
  if (name.includes(key)) return 4 + unlisted;
  return null;
};

export const findCorps = (corps: Corp[], name: string, limit = 10): Corp[] => {
  const key = toSearchKey(name);
  if (!key) return [];
  return corps
    .flatMap((corp) => {
      const rank = resolveMatchRank(corp, key);
      return rank === null ? [] : [{ corp, rank }];
    })
    .sort((a, b) => a.rank - b.rank || a.corp.corpName.length - b.corp.corpName.length)
    .slice(0, limit)
    .map(({ corp }) => corp);
};

// 낱말의 앞부분과 일치하는 상장사 중 이름이 가장 긴 것. '카카오뱅크'는 카카오가 아니라 카카오뱅크다.
const findLongestPrefixCorps = (listed: Corp[], word: string): Corp[] => {
  const matched = listed.filter(({ corpName }) => word.startsWith(toSearchKey(corpName)));
  const longest = Math.max(...matched.map(({ corpName }) => toSearchKey(corpName).length));
  return matched.filter(({ corpName }) => toSearchKey(corpName).length === longest);
};

// 질문에 나온 상장사가 정확히 하나일 때만 돌려준다. '대상', '동서'처럼 일반 낱말과 같은 이름이 있어 틀릴 수 있으므로 확정이 아니라 추측으로 쓴다.
export const findMentionedCorp = (corps: Corp[], question: string): Corp | null => {
  const listed = corps.filter(({ corpName, stockCode }) => stockCode && toSearchKey(corpName).length >= 2);
  const mentioned = new Set(question.split(/[\s,]+/).flatMap((word) => findLongestPrefixCorps(listed, toSearchKey(word))));
  const [corp] = mentioned;
  return corp && mentioned.size === 1 ? corp : null;
};
