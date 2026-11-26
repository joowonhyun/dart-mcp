import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { strFromU8 } from 'fflate';
import { fetchDartZip } from './dartClient.ts';
import { parseCorpCodes, type Corp } from './parseCorpCodes.ts';

const CACHE_DIR = new URL('../.cache/', import.meta.url);
const CACHE_FILE = new URL('corpCodes.json', CACHE_DIR);

let memo: Corp[] | null = null;

const fetchCorps = async (): Promise<Corp[]> => {
  const files = await fetchDartZip('corpCode.xml', {});
  const xml = files['CORPCODE.xml'];
  if (!xml) throw new Error(`회사 목록 zip에 CORPCODE.xml이 없습니다: ${Object.keys(files).join(', ')}`);
  return parseCorpCodes(strFromU8(xml));
};

// ponytail: 캐시는 파일이 없을 때만 받는다. 새 상장사가 필요하면 .cache/corpCodes.json을 지운다.
export const loadCorps = async (): Promise<Corp[]> => {
  if (memo) return memo;
  if (existsSync(CACHE_FILE)) {
    memo = JSON.parse(readFileSync(CACHE_FILE, 'utf8')) as Corp[];
    return memo;
  }
  memo = await fetchCorps();
  mkdirSync(CACHE_DIR, { recursive: true });
  writeFileSync(CACHE_FILE, JSON.stringify(memo));
  return memo;
};
