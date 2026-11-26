import { decodeEntities } from './xmlText.ts';

const LINE_END = /<\/(P|TR|TITLE|COVER-TITLE|DOCUMENT-NAME)>|<(BR|PGBRK)\b[^>]*>/gi;
const CELL_END = /<\/(TD|TE|TH|TU)>/gi;

const toCleanLine = (line: string): string =>
  line
    .replace(/\s+/g, ' ')
    .replace(/\|(\s*\|)+/g, '|')
    .replace(/^[\s|]+|[\s|]+$/g, '');

export const parseDocument = (xml: string): string =>
  decodeEntities(
    xml
      .replace(/<\?xml[^>]*>/, '')
      .replace(/<(style|script)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
      .replace(/\s+/g, ' ')
      .replace(LINE_END, '\n')
      .replace(CELL_END, ' | ')
      .replace(/<[^>]+>/g, ''),
  )
    .split('\n')
    .map(toCleanLine)
    .filter(Boolean)
    .join('\n');

export type TextSlice = { text: string; totalChars: number; nextOffset: number | null };

export const sliceText = (text: string, offset: number, maxChars: number): TextSlice => {
  const end = Math.min(offset + maxChars, text.length);
  return {
    text: text.slice(offset, end),
    totalChars: text.length,
    nextOffset: end < text.length ? end : null,
  };
};
