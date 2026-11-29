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

// ponytail: 숫자 엔티티(&#39;)는 회사 목록 전체와 공시 60건에서 0건이라 풀지 않는다. 나오면 여기에 추가한다.
export const decodeEntities = (text: string): string => text.replace(/&([a-z]+);/gi, decodeEntity);
