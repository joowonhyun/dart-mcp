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
