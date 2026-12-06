import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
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

const saveCache = (corps: Corp[]): void => {
  mkdirSync(CACHE_DIR, { recursive: true });
  // 쓰는 도중 죽어도 깨진 JSON이 남지 않도록 임시 파일에 쓴 뒤 옮긴다.
  const tmp = new URL('corpCodes.json.tmp', CACHE_DIR);
  writeFileSync(tmp, JSON.stringify(corps));
  renameSync(tmp, CACHE_FILE);
};

// 캐시는 파일이 없을 때만 받는다. 새 상장사가 필요하면 .cache/corpCodes.json을 지운다.
export const loadCorps = async (): Promise<Corp[]> => {
  if (memo) return memo;
  if (existsSync(CACHE_FILE)) {
    memo = JSON.parse(readFileSync(CACHE_FILE, 'utf8')) as Corp[];
    return memo;
  }
  memo = await fetchCorps();
  // Vercel 함수는 배포 폴더가 읽기 전용이라 쓰지 않고 메모리에만 둔다.
  if (process.env.VERCEL) return memo;
  try {
    saveCache(memo);
  } catch (e) {
    // 목록은 이미 받았으므로 요청은 그대로 성공시키고, 저장 실패만 stderr에 남긴다(stdout은 MCP 프로토콜 채널).
    console.error(`회사 목록 캐시를 저장하지 못했습니다. 다음 실행 때 다시 받습니다: ${e instanceof Error ? e.message : String(e)}`);
  }
  return memo;
};
