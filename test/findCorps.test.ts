import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findCorps, findMentionedCorp } from '../src/findCorps.ts';
import type { Corp } from '../src/parseCorpCodes.ts';

const CORPS: Corp[] = [
  { corpCode: '5', corpName: '삼성전자판매', stockCode: '111111' },
  { corpCode: '1', corpName: '삼성전자서비스', stockCode: null },
  { corpCode: '2', corpName: '한국삼성전자', stockCode: null },
  { corpCode: '3', corpName: '삼성전자', stockCode: '005930' },
  { corpCode: '4', corpName: '삼성전기', stockCode: '009150' },
];

const codesOf = (corps: Corp[]): string[] => corps.map(({ corpCode }) => corpCode);

test('정확히 일치, 앞부분 일치, 포함 순서이고 같은 단계에서는 상장사가 먼저', () => {
  assert.deepEqual(codesOf(findCorps(CORPS, '삼성전자')), ['3', '5', '1', '2']);
});

test('공백과 (주), 주식회사 표기를 무시한다', () => {
  assert.deepEqual(codesOf(findCorps(CORPS, '(주) 삼성 전자')), ['3', '5', '1', '2']);
  assert.deepEqual(codesOf(findCorps(CORPS, '삼성전자 주식회사')), ['3', '5', '1', '2']);
});

test('같은 순위에서는 이름이 짧은 것이 먼저이고 limit만큼 자른다', () => {
  assert.deepEqual(codesOf(findCorps(CORPS, '삼성', 2)), ['3', '4']);
});

test('빈 검색어는 빈 결과', () => {
  assert.deepEqual(findCorps(CORPS, '   '), []);
});

const LISTED: Corp[] = [
  { corpCode: '10', corpName: '삼성전자', stockCode: '005930' },
  { corpCode: '11', corpName: '대상', stockCode: '001680' },
  { corpCode: '12', corpName: '카카오', stockCode: '035720' },
  { corpCode: '13', corpName: '카카오뱅크', stockCode: '323410' },
  { corpCode: '14', corpName: '미래', stockCode: null },
  { corpCode: '15', corpName: '자강', stockCode: '000001' },
  { corpCode: '16', corpName: '자강', stockCode: '000002' },
];

const MENTIONED: [string, string | null][] = [
  ['삼성전자 최근 공시', '10'],
  ['삼성전자가 낸 공시', '10'], // 조사가 붙어도 찾는다
  ['카카오뱅크 최근 공시', '13'], // 카카오가 아니라 더 긴 이름
  ['삼성전자 배당 대상 기간', null], // 후보가 둘이면 고르지 않는다
  ['삼성전자랑 카카오 비교', null],
  ['자강 최근 공시', null], // 이름이 같은 상장사가 둘
  ['미래 계획 공시', null], // 비상장사는 보지 않는다
  ['현대 최근 공시', null],
];
for (const [question, corpCode] of MENTIONED) {
  test(`질문 속 회사: ${question} → ${corpCode}`, () =>
    assert.equal(findMentionedCorp(LISTED, question)?.corpCode ?? null, corpCode));
}
