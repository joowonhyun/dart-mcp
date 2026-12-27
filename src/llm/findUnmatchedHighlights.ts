import type { Report, UnmatchedHighlight } from './report.ts';

export type DisclosureText = { rcept_no: string; text: string };
type Row = string[];
// 원문에서 숫자가 나온 자리 하나. names는 그 자리를 설명하는 행과 열의 항목명, 문장이면 그 절이다.
// columns는 그 칸의 열 제목이고, firstColumns는 뒤 칸일 때만 있는 첫 값 칸의 열 제목이다.
type Spot = { kind: 'cell' | 'clause'; numbers: string[]; names: string[]; columns?: string[]; firstColumns?: string[] };

// 쉼표, 소수점, 날짜 하이픈으로 이어진 숫자는 하나로 본다. 4.4가 14.4의 일부로 잡히지 않게 통째로 비교한다.
const NUMBER = /\d+(?:[,.-]\d+)*/g;
const UNIT_OR_SIGN = /[\d\s,.%()+\-△▲~:/]|조|억|천|백|만|원|달러|주|년|월|일|배|명|건/g;
const CLAUSE_END = /[,.;]\s/;
const NEW_ITEM = /^(\d+\.|-)/;

const parseNumbers = (text: string): string[] => text.match(NUMBER) ?? [];

const isValueCell = (cell: string): boolean => cell === '-' || (/\d/.test(cell) && cell.replace(UNIT_OR_SIGN, '') === '');

// 세로로 병합된 칸은 첫 행에만 있다. 바로 윗행보다 칸이 모자라면 윗행의 왼쪽 항목명을 이어받는다.
const fillMergedCells = (row: Row, above: Row | undefined): Row => {
  if (!above || row.length < 2 || row.length >= above.length || NEW_ITEM.test(row[0]!)) return row;
  const merged = above.slice(0, above.length - row.length);
  return merged.some(isValueCell) ? row : [...merged, ...row];
};

const parseRows = (text: string): Row[] => {
  const rows: Row[] = [];
  for (const line of text.split('\n')) {
    rows.push(fillMergedCells(line.split('|').map((cell) => cell.trim()), rows.at(-1)));
  }
  return rows;
};

// 값 칸에서 왼쪽으로 가며 처음 만나는, 이어진 항목명 칸들. '매출액 | 당기 값 | 전기 값'의 전기 값도 매출액이다.
const findRowNames = (row: Row, index: number): string[] => {
  const end = row.slice(0, index).findLastIndex((cell) => !isValueCell(cell));
  const start = row.slice(0, end + 1).findLastIndex(isValueCell) + 1;
  return row.slice(start, end + 1);
};

// 값이 없는 가장 가까운 윗줄을 열 제목으로 본다. 왼쪽 칸이 빠져 있을 수 있어 오른쪽 끝부터 센다.
const findColumnNames = (rows: Row[], rowIndex: number, index: number): string[] => {
  const header = rows.slice(0, rowIndex).findLast((row) => row.length >= 2 && !row.some(isValueCell));
  const name = header?.at(index - rows[rowIndex]!.length);
  return name ? [name] : [];
};

const toSpots = (rows: Row[]): Spot[] =>
  rows.flatMap((row, rowIndex) =>
    row.flatMap((cell, index): Spot[] => {
      if (!isValueCell(cell)) {
        return cell.split(CLAUSE_END).map((clause) => ({ kind: 'clause', numbers: parseNumbers(clause), names: [clause] }));
      }
      const columns = findColumnNames(rows, rowIndex, index);
      const first = row.slice(0, index).findLastIndex((left) => !isValueCell(left)) + 1;
      const firstColumns = first === index ? undefined : findColumnNames(rows, rowIndex, first);
      return [{ kind: 'cell', numbers: parseNumbers(cell), names: [...findRowNames(row, index), ...columns], columns, firstColumns }];
    }),
  ).filter(({ numbers }) => numbers.length > 0);

const toLetters = (text: string): string => text.replace(/[^\p{L}]/gu, '');

// '3분기'처럼 숫자가 든 낱말은 여러 항목에 같이 붙어 구별에 도움이 안 되므로 뺀다.
const parseWords = (label: string): string[] => label.split(/[^\p{L}\d]+/u).filter((word) => word && !/\d/.test(word));

// '계' 같은 한 글자 낱말은 다른 낱말 속에도 흔해서 칸 전체가 같을 때만 센다.
const isWordInName = (word: string, name: string): boolean => {
  const letters = toLetters(name);
  if (word.length < 2) return letters === word;
  return letters.includes(word) || (letters.length >= 2 && word.includes(letters));
};

const countSharedWords = (words: string[], names: string[]): number =>
  words.filter((word) => names.some((name) => isWordInName(word, name))).length;

// 항목명과 가장 많이 겹치는 자리들. 긴 문장이 표를 밀어내지 않게 표와 문장은 따로 겨룬다.
const findSpotsForLabel = (words: string[], spots: Spot[]): Spot[] =>
  (['cell', 'clause'] as const).flatMap((kind) => {
    const scored = spots.filter((spot) => spot.kind === kind).map((spot) => ({ spot, score: countSharedWords(words, spot.names) }));
    const best = scored.reduce((max, { score }) => Math.max(max, score), 0);
    return best === 0 ? [] : scored.filter(({ score }) => score === best).map(({ spot }) => spot);
  });

// 다른 기간이나 증감을 가리키는 말. '전기차', '전기요금', '삼성전기'의 전기는 기간이 아니다.
const COMPARISON = /(?<!\p{L})전기(?!차|요금|자)|전년|전분기|직전|작년|이전|증감|대비|변동/u;

// 공시의 표는 이번 기간 값을 첫 값 칸에 두고 전기, 전년 값을 뒤에 둔다. 뒤 칸은 항목명이 그 열을 더 가리킬 때만 맞는 자리로 본다.
const isNamedColumn = (words: string[], { columns = [], firstColumns }: Spot): boolean =>
  !firstColumns || countSharedWords(words, columns) > countSharedWords(words, firstColumns);

const isPercentIn = (value: string, number: string): boolean => value.includes(`${number}%`);

const isMatched = (label: string, value: string, spots: Spot[]): boolean => {
  const words = parseWords(label);
  const candidates = findSpotsForLabel(words, spots);
  // 증감율은 원래 뒤 칸에 있다. '62,406억원 (-20.3%)'처럼 금액 옆에 붙기도 한다.
  return parseNumbers(value).every((number) => {
    const isAnyColumn = COMPARISON.test(label) || isPercentIn(value, number);
    return candidates.some((spot) => spot.numbers.includes(number) && (isAnyColumn || isNamedColumn(words, spot)));
  });
};

// ponytail: 겹친 낱말 수와 칸 순서만 본다. 전기 값과 전년 값을 서로 바꾼 것, 이름이 같은 두 표의 행은 구별하지 못한다.
export const findUnmatchedHighlights = (
  disclosures: Pick<Report['disclosures'][number], 'rcept_no' | 'highlights'>[],
  texts: DisclosureText[],
): UnmatchedHighlight[] =>
  disclosures.flatMap(({ rcept_no, highlights }) => {
    const spots = texts.filter((t) => t.rcept_no === rcept_no).flatMap(({ text }) => toSpots(parseRows(text)));
    return highlights
      .filter(({ label, value }) => !isMatched(label, value, spots))
      .map(({ label, value }) => ({ rcept_no, label, value }));
  });
