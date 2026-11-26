type EntityName = 'amp' | 'lt' | 'gt' | 'quot' | 'apos' | 'nbsp';

const NAMED_ENTITIES = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
} satisfies Record<EntityName, string>;

const MAX_CODE_POINT = 0x10ffff;

const isEntityName = (name: string): name is EntityName => Object.hasOwn(NAMED_ENTITIES, name);

const toCodePoint = (ref: string): number =>
  ref[1]?.toLowerCase() === 'x' ? parseInt(ref.slice(2), 16) : parseInt(ref.slice(1), 10);

const decodeEntity = (whole: string, ref: string): string => {
  if (ref.startsWith('#')) {
    const code = toCodePoint(ref);
    return code <= MAX_CODE_POINT ? String.fromCodePoint(code) : whole;
  }
  const name = ref.toLowerCase();
  return isEntityName(name) ? NAMED_ENTITIES[name] : whole;
};

export const decodeEntities = (text: string): string => text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, decodeEntity);
