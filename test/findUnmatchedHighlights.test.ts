import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findUnmatchedHighlights } from '../src/llm/findUnmatchedHighlights.ts';

const RCEPT_NO = '20261029800101';
// 앞의 배당, 자산 행은 실제 공시(20261029800101, 20261209800008)에서 가져온 모양이다.
const TEXT = [
  '3. 1주당 배당금(원) | 보통주식 | 4,601',
  '종류주식 | 4,601',
  '4. 시가배당률(%) | 보통주식 | 1.7',
  '종류주식 | 2.2',
  '7. 배당금지급 예정일자 | 2026-11-27',
  '-최근 사업연도말 자산총액(원) | 566,942,110,000,000 | 취득가액 비율(%) | 3.4',
  '매출액 | 1,000 | 900',
  '영업이익 | 200 | 150',
  '구분 | 부채총계 | 자본총계',
  '당기 | 7,000 | 8,000',
  '당사의 매출은 195.25조원, 영업이익은 107.44조원입니다.',
].join('\n');

const find = (label: string, value: string, text = TEXT, rcept_no = RCEPT_NO) =>
  findUnmatchedHighlights([{ rcept_no: RCEPT_NO, highlights: [{ label, value }] }], [{ rcept_no, text }]);

const PASS: [string, string][] = [
  ['1주당 배당금', '4,601원'],
  ['1주당 배당금(종류주식)', '4,601원'],
  ['시가배당률(보통주식)', '1.7%'],
  ['배당금지급 예정일자', '2026-11-27'],
  ['매출액', '1,000'],
  ['전기 매출액', '900'],
  ['영업이익', '200'],
  ['자본총계', '8,000'],
  ['매출', '195.25조원'],
  ['영업이익', '107.44조원'],
  ['취득목적', '재원 확보'],
];
for (const [label, value] of PASS) {
  test(`통과: ${label} = ${value}`, () => assert.deepEqual(find(label, value), []));
}

const FAIL: [string, string][] = [
  ['매출액', '200'],
  ['영업이익', '1,000'],
  ['부채총계', '8,000'],
  ['매출', '107.44조원'],
  ['영업이익', '195.25조원'],
  ['자산총액', '3.4%'],
  ['시가배당률', '9.9%'],
  ['시가배당률', '7%'],
];
for (const [label, value] of FAIL) {
  test(`걸림: ${label} = ${value}`, () =>
    assert.deepEqual(find(label, value), [{ rcept_no: RCEPT_NO, label, value }]));
}

// 삼성전자 2026년 3분기 잠정실적(20261029800087)과 분기보고서(20261116001482), 현대차 10월 판매(20261102800520)의 실제 행.
const EARNINGS = [
  '당기실적 | 2026-07-01 | ~ | 2026-09-30',
  "('26.3Q) | ('26.2Q) | 증감율(%) | 흑자적자전환여부 | ('25.3Q) | 증감율(%) | 흑자적자전환여부",
  '매출액 | 당해실적 | 1,952,532 | 1,714,995 | 13.85 | - | 860,617 | 126.88 | -',
  '누계실적 | 5,006,261 | - | - | - | 2,397,686 | 108.80 | -',
  '영업이익 | 당해실적 | 1,074,405 | 894,924 | 20.06 | - | 121,661 | 783.11 | -',
  '누계실적 | 2,541,657 | - | - | - | 235,274 | 980.30 | -',
].join('\n');
const SEGMENTS = [
  '부 문 | 주요 제품 | 매출액 | 비중',
  'DX 부문 | TV, 모니터 등 | 1,527,316 | 30.5%',
  'DS 부문 | DRAM 등 | 3,563,358 | 71.2%',
].join('\n');
const SALES = ['당기실적 | 2026-10-01 | ~ | 2026-10-31', '국내 | 49,042 | 49,022', '계 | 329,773 | 310,048'].join('\n');

const REAL: [string, string, string, boolean][] = [
  [EARNINGS, '매출액(당해실적)', '1,952,532억원', true],
  [EARNINGS, '매출액(당해실적)', '1,074,405억원', false],
  [EARNINGS, '영업이익(당해실적)', '1,952,532억원', false],
  [EARNINGS, '매출액(누계실적)', '5,006,261억원', true],
  [EARNINGS, '매출액(누계실적)', '2,541,657억원', false],
  [SEGMENTS, 'DX 부문 매출액', '1,527,316억원', true],
  [SEGMENTS, 'DX 부문 매출액', '3,563,358억원', false],
  [SEGMENTS, 'DX 부문 매출액', '30.5%', false],
  [SALES, '당기실적(2026년10월) 계', '329,773대', true],
  // 같은 행의 전기 값과 전년 값을 이번 기간 값으로 적은 답
  [EARNINGS, '매출액(당해실적)', '1,714,995억원', false],
  [EARNINGS, '매출액(당해실적)', '860,617억원', false],
  [EARNINGS, '매출액(누계실적)', '2,397,686억원', false],
  [SALES, '당기실적(2026년10월) 계', '310,048대', false],
  // 비교 대상이라고 밝힌 값과 증감율은 뒤 칸에 있는 것이 맞다
  [EARNINGS, '전기 매출액(당해실적)', '1,714,995억원', true],
  [EARNINGS, '전년동기 매출액(당해실적)', '860,617억원', true],
  [EARNINGS, '매출액(당해실적)', '1,952,532억원 (126.88%)', true],
  [EARNINGS, '전기대비 매출액 증감율', '13.85%', true],
  [EARNINGS, '전기차 매출액(당해실적)', '1,714,995억원', false],
  // 뒤 칸이라도 항목명이 그 열을 가리키면 맞다
  [SEGMENTS, 'DX 부문 비중', '30.5', true],
];
for (const [text, label, value, isMatched] of REAL) {
  test(`실제 공시 ${isMatched ? '통과' : '걸림'}: ${label} = ${value}`, () =>
    assert.equal(find(label, value, text).length, isMatched ? 0 : 1));
}

test('다른 공시 본문에 있는 짝은 인정하지 않는다', () => {
  assert.equal(find('매출액', '1,000', TEXT, '20260101000001').length, 1);
});
