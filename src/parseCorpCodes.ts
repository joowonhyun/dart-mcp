import { decodeEntities } from './xmlText.ts';

export type Corp = { corpCode: string; corpName: string; stockCode: string | null };

const CORP_ENTRY =
  /<corp_code>(.*?)<\/corp_code>\s*<corp_name>(.*?)<\/corp_name>[\s\S]*?<stock_code>(.*?)<\/stock_code>/g;

export const parseCorpCodes = (xml: string): Corp[] =>
  [...xml.matchAll(CORP_ENTRY)].map(([, corpCode, corpName, stockCode]) => ({
    corpCode: corpCode.trim(),
    corpName: decodeEntities(corpName.trim()),
    stockCode: stockCode.trim() || null,
  }));
