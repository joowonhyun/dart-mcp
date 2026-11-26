import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findCorps } from '../src/findCorps.ts';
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
