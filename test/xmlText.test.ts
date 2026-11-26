import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decodeEntities } from '../src/xmlText.ts';

test('이름 있는 엔티티를 푼다', () => {
  assert.equal(decodeEntities('Good &amp; LS'), 'Good & LS');
  assert.equal(decodeEntities('&lt;b&gt; &quot;a&quot; &apos;b&apos;'), '<b> "a" \'b\'');
});

test('숫자 엔티티를 푼다', () => {
  assert.equal(decodeEntities('&#39;A&#x41;'), "'AA");
});

test('유니코드 범위를 넘는 숫자 엔티티는 그대로 둔다', () => {
  assert.equal(decodeEntities('&#99999999;'), '&#99999999;');
});

test('세미콜론 없는 &와 모르는 엔티티는 그대로 둔다', () => {
  assert.equal(decodeEntities('R&D 투자'), 'R&D 투자');
  assert.equal(decodeEntities('&foo;'), '&foo;');
});
