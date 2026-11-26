import { strFromU8, unzipSync } from 'fflate';

const BASE_URL = 'https://opendart.fss.or.kr/api';

type DartStatus = { status: string; message: string };

export const readApiKey = (): string => {
  const key = process.env.DART_API_KEY;
  if (!key) throw new Error('DART_API_KEY가 없습니다. .env에 DART_API_KEY=발급받은키 를 넣으세요.');
  return key;
};

const request = async (path: string, params: Record<string, string>): Promise<Response> => {
  const url = new URL(`${BASE_URL}/${path}`);
  url.search = new URLSearchParams({ crtfc_key: readApiKey(), ...params }).toString();
  const res = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  // URL에는 키가 있으므로 경로만 남긴다.
  if (!res.ok) throw new Error(`DART HTTP ${res.status} (${path})`);
  return res;
};

const assertOk = ({ status, message }: DartStatus): void => {
  if (status !== '000') throw new Error(`DART ${status}: ${message}`);
};

export const fetchDartJson = async <T>(path: string, params: Record<string, string>): Promise<T> => {
  const body = (await (await request(path, params)).json()) as DartStatus & T;
  assertOk(body);
  return body;
};

const isZip = (bytes: Uint8Array): boolean => bytes[0] === 0x50 && bytes[1] === 0x4b;

export const fetchDartZip = async (
  path: string,
  params: Record<string, string>,
): Promise<Record<string, Uint8Array>> => {
  const bytes = new Uint8Array(await (await request(path, params)).arrayBuffer());
  if (isZip(bytes)) return unzipSync(bytes);
  const xml = strFromU8(bytes);
  const status = xml.match(/<status>(.*?)<\/status>/)?.[1];
  const message = xml.match(/<message>(.*?)<\/message>/)?.[1];
  throw new Error(status ? `DART ${status}: ${message ?? ''}` : `DART 응답이 zip이 아닙니다 (${path})`);
};
