import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseCorpCodes } from '../src/parseCorpCodes.ts';

const XML = `<?xml version="1.0" encoding="UTF-8"?>
<result>
    <list>
        <corp_code>00434003</corp_code>
        <corp_name>다코</corp_name>
        <corp_eng_name>Daco corporation</corp_eng_name>
        <stock_code> </stock_code>
        <modify_date>20170630</modify_date>
    </list>
    <list>
        <corp_code>00126380</corp_code>
        <corp_name>삼성전자</corp_name>
        <corp_eng_name>SAMSUNG ELECTRONICS CO,.LTD</corp_eng_name>
        <stock_code>005930</stock_code>
        <modify_date>20250101</modify_date>
    </list>
    <list>
        <corp_code>00430964</corp_code>
        <corp_name>굿앤&amp;엘에스</corp_name>
        <corp_eng_name>Good &amp; LS Co.,Ltd.</corp_eng_name>
        <stock_code> </stock_code>
        <modify_date>20170630</modify_date>
    </list>
</result>`;

test('항목마다 코드, 이름, 종목코드를 꺼낸다', () => {
  assert.deepEqual(parseCorpCodes(XML), [
    { corpCode: '00434003', corpName: '다코', stockCode: null },
    { corpCode: '00126380', corpName: '삼성전자', stockCode: '005930' },
    { corpCode: '00430964', corpName: '굿앤&엘에스', stockCode: null },
  ]);
});

test('항목이 없으면 빈 배열', () => {
  assert.deepEqual(parseCorpCodes('<result></result>'), []);
});
