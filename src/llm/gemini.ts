const BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/models';

export const GEMINI_MODEL = 'gemini-3.5-flash-lite';

export type FunctionCall = { id?: string; name: string; args?: Record<string, unknown> };
// 모델이 준 part는 thoughtSignature 같은 필드까지 그대로 되돌려 보내야 하므로 나머지 필드를 열어 둔다.
export type Part = { text?: string; functionCall?: FunctionCall; [key: string]: unknown };
export type Content = { role: 'user' | 'model'; parts: Part[] };
export type GenerateRequest = {
  contents: Content[];
  systemInstruction?: { parts: Part[] };
  tools?: { functionDeclarations: unknown[] }[];
  toolConfig?: { functionCallingConfig: { mode: 'AUTO' | 'ANY' | 'NONE' } };
};
export type Generate = (req: GenerateRequest) => Promise<Content>;

type GenerateResponse = {
  candidates?: { content?: Content; finishReason?: string }[];
  promptFeedback?: { blockReason?: string };
};

const readGeminiKey = (): string => {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error('GEMINI_API_KEY가 없습니다. .env에 GEMINI_API_KEY=발급받은키 를 넣으세요.');
  return key;
};

const BUSY_MESSAGES = {
  429: '무료 사용 한도(분당 15회, 하루 500회)를 넘었습니다. 1분 뒤에도 안 되면 하루 한도가 찬 것이니 오후 5시 이후에 다시 시도하세요.',
  503: 'Gemini 모델에 요청이 몰려 응답하지 못했습니다. 잠시 뒤 다시 시도하세요.',
} as const;
const RETRY_DELAY_MS = 2000;

const isBusyStatus = (status: number): status is keyof typeof BUSY_MESSAGES => Object.hasOwn(BUSY_MESSAGES, status);

const formatGeminiError = (status: number, message: string): string =>
  isBusyStatus(status) ? `${BUSY_MESSAGES[status]} (Gemini ${status})` : `Gemini ${status}: ${message}`;

const post = (req: GenerateRequest): Promise<Response> =>
  fetch(`${BASE_URL}/${GEMINI_MODEL}:generateContent`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': readGeminiKey() },
    body: JSON.stringify(req),
    signal: AbortSignal.timeout(60_000),
  });

export const generateContent: Generate = async (req) => {
  let res = await post(req);
  // 503(일시 과부하)만 한 번 다시 보낸다. 429는 분 단위 한도라 바로 다시 보내도 같다.
  if (res.status === 503) {
    await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
    res = await post(req);
  }
  const body = (await res.json()) as GenerateResponse & { error?: { message?: string } };
  if (!res.ok) throw new Error(formatGeminiError(res.status, body.error?.message ?? res.statusText));
  const [candidate] = body.candidates ?? [];
  if (!candidate?.content?.parts) {
    const reason = body.promptFeedback?.blockReason ?? candidate?.finishReason ?? '알 수 없음';
    throw new Error(`Gemini 응답에 내용이 없습니다 (${reason})`);
  }
  return candidate.content;
};
