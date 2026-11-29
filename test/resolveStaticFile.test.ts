import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveStaticFile } from '../src/resolveStaticFile.ts';

test('루트와 빌드 자산만 파일로 정한다', () => {
  assert.deepEqual(resolveStaticFile('/'), { file: 'index.html', type: 'text/html; charset=utf-8' });
  assert.deepEqual(resolveStaticFile('/assets/index-B3x_9a.js?v=1'), {
    file: 'assets/index-B3x_9a.js',
    type: 'text/javascript; charset=utf-8',
  });
  assert.deepEqual(resolveStaticFile('/assets/index-Cd2.css'), { file: 'assets/index-Cd2.css', type: 'text/css; charset=utf-8' });
});

test('경로 탈출, 하위 폴더, 모르는 확장자, 다른 경로는 null', () => {
  for (const url of ['/assets/../../.env', '/assets/%2e%2e/.env', '/assets/a/b.js', '/assets/x.map', '/.env', '/index.html', '/api/summarize', undefined]) {
    assert.equal(resolveStaticFile(url), null, String(url));
  }
});
