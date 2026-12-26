import { z } from 'zod';

export const REPORT_TOOL = 'report_summary';

const VIEWER_URL = 'https://dart.fss.or.kr/dsaf001/main.do?rcpNo=';

export const reportSchema = z.object({
  overview: z.string().min(1).describe('질문에 대한 한두 문장 답. 회사를 못 찾았거나 공시가 없으면 그 이유'),
  disclosures: z
    .array(
      z.object({
        rcept_no: z.string().regex(/^\d{14}$/).describe('get_disclosure로 읽은 공시의 14자리 접수번호'),
        title: z.string().describe('공시 제목'),
        date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).describe('접수일 YYYY-MM-DD'),
        summary: z.string().describe('무슨 공시인지 한 문장'),
        highlights: z
          .array(
            z.object({
              label: z.string().describe('항목 이름. 예: 처분예정금액'),
              value: z.string().describe('원문 표기 그대로의 값과 단위. 예: 1,134,980,000원'),
            }),
          )
          .max(6),
      }),
    )
    .describe('요약한 공시. 없으면 빈 배열'),
});

export type Report = z.infer<typeof reportSchema>;
export type ReportView = Omit<Report, 'disclosures'> & { disclosures: (Report['disclosures'][number] & { url: string })[] };

// 서버 응답 계약. web/ 화면도 이 타입을 가져다 쓴다.
export type ToolCallLog = { name: string; args: Record<string, unknown>; error?: string };
export type UnmatchedHighlight = { rcept_no: string; label: string; value: string };
export type SummaryResult = {
  report: ReportView;
  calls: ToolCallLog[];
  unverifiedNumbers: string[];
  unmatchedHighlights: UnmatchedHighlight[];
};
export type SummarizeResponse = SummaryResult & { model: string };
export type SummarizeError = { error: string };

const { $schema, ...reportParameters } = z.toJSONSchema(reportSchema, { io: 'input' });

export const REPORT_DECLARATION = {
  name: REPORT_TOOL,
  description: '공시 확인을 마치면 이 도구로 최종 요약을 제출한다. 사용자에게 보여 줄 답은 이 도구로만 낸다.',
  parametersJsonSchema: reportParameters,
};

export const toReportView = (report: Report): ReportView => ({
  ...report,
  disclosures: report.disclosures.map((d) => ({ ...d, url: `${VIEWER_URL}${d.rcept_no}` })),
});
