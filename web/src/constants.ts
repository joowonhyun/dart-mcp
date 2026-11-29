export const DEFAULT_QUESTION = '삼성전자 최근 한 달 공시 중 중요한 것 2개 골라서 요약해 줘';

export const EXAMPLE_QUESTIONS = [
  '카카오 최근 한 달 공시 중 중요한 것 1개 요약해 줘',
  '현대자동차 최근 2주 공시 중 주요 결정 요약해 줘',
  'SK하이닉스 최근 한 달 공시 중 실적 관련 요약해 줘',
] as const;

export const TOOL_LABELS = {
  search_company: '회사 검색',
  list_disclosures: '공시 목록',
  get_disclosure: '본문 읽기',
} as const;

// 이 폭 이하에서는 입력 패널 아래에 결과가 쌓인다. styles.css의 미디어 쿼리와 같은 값이다.
export const SINGLE_COLUMN_QUERY = '(max-width: 860px)';
