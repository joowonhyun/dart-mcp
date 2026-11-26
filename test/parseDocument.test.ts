import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseDocument, sliceText } from '../src/parseDocument.ts';

const XML = `<?xml version="1.0" encoding="utf-8"?>
<DOCUMENT xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
<DOCUMENT-NAME ACODE="11011">사업보고서</DOCUMENT-NAME>
<BODY>
<TITLE ATOC="Y" ATOCID="3">I. 회사의 개요</TITLE>
<P>      당사는 1969년에   설립되었으며,</P>
<P></P>
<TABLE><TBODY>
<TR><TD WIDTH="10">구분</TD><TD></TD><TE ALIGN="CENTER">R&D 투자 &amp; 연구</TE></TR>
</TBODY></TABLE>
</BODY>
</DOCUMENT>`;

test('태그를 걷어 내고 문단과 표 줄을 한 줄씩 남긴다', () => {
  assert.equal(
    parseDocument(XML),
    ['사업보고서', 'I. 회사의 개요', '당사는 1969년에 설립되었으며,', '구분 | R&D 투자 & 연구'].join('\n'),
  );
});

test('offset부터 maxChars만큼 자르고 다음 위치를 알려 준다', () => {
  assert.deepEqual(sliceText('0123456789', 0, 4), { text: '0123', totalChars: 10, nextOffset: 4 });
  assert.deepEqual(sliceText('0123456789', 8, 4), { text: '89', totalChars: 10, nextOffset: null });
});

test('끝을 넘는 offset은 빈 텍스트', () => {
  assert.deepEqual(sliceText('0123', 10, 4), { text: '', totalChars: 4, nextOffset: null });
});

test('원문 안의 줄바꿈은 줄을 나누지 않는다', () => {
  const xml = '<P>당사는\n  설립되었으며,\n</P>\n<TR>\n<TD>DX 부문</TD>\n<TD>TV, 모니터</TD>\n</TR>';
  assert.equal(parseDocument(xml), '당사는 설립되었으며,\nDX 부문 | TV, 모니터');
});

test('style과 script 블록은 내용까지 지운다', () => {
  const html = '<html><head><STYLE>\n.xforms * { font-family: 돋움체;}\n</STYLE><script type="text/javascript">var a = 1;</script><title>배당</title></head><body><P>1주당 배당금 4,601원</P></body></html>';
  assert.equal(parseDocument(html), '배당\n1주당 배당금 4,601원');
});
