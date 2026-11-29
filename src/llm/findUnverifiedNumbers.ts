// ponytail: 네 자리 이상 숫자만 원문 문자열에서 그대로 찾는다. 단위를 바꿔 쓴 맞는 숫자도 경고가 뜰 수 있다.
const NUMBER = /\d{1,3}(?:,\d{3})+|\d{4,}/g;

export const findUnverifiedNumbers = (answer: string, sources: string[]): string[] => {
  const unverified = new Set<string>();
  for (const [number] of answer.matchAll(NUMBER)) {
    if (!sources.some((source) => source.includes(number))) unverified.add(number);
  }
  return [...unverified];
};
