import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findUnverifiedNumbers } from '../src/llm/findUnverifiedNumbers.ts';

const SOURCE = 'DX 부문이 152조 7,316억원(30.5%) | 1,527,316 | 접수 20261116001482';

test('원문에 없는 숫자만 돌려준다', () => {
  const answer = 'DX 부문: 1조 5,273억 1,600만원 (원문 1,527,316억원), 152조 7,316억원';
  assert.deepEqual(findUnverifiedNumbers(answer, [SOURCE]), ['5,273', '1,600']);
});

test('네 자리 미만 숫자와 원문에 있는 긴 숫자는 넘어간다', () => {
  assert.deepEqual(findUnverifiedNumbers('30.5%, 152조, rcpNo=20261116001482', [SOURCE]), []);
});

test('같은 숫자는 한 번만', () => {
  assert.deepEqual(findUnverifiedNumbers('9,999 그리고 9,999', ['x']), ['9,999']);
});
