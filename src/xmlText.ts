type EntityName = 'amp' | 'lt' | 'gt' | 'quot' | 'apos' | 'nbsp';

const NAMED_ENTITIES = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
} satisfies Record<EntityName, string>;

const isEntityName = (name: string): name is EntityName => Object.hasOwn(NAMED_ENTITIES, name);

const decodeEntity = (whole: string, ref: string): string => {
  const name = ref.toLowerCase();
  return isEntityName(name) ? NAMED_ENTITIES[name] : whole;
};

// 숫자 엔티티(&#39;)는 회사 목록 전체와 공시 60건에서 한 번도 나오지 않아 풀지 않는다.
export const decodeEntities = (text: string): string => text.replace(/&([a-z]+);/gi, decodeEntity);
