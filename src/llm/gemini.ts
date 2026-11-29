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

export const generateContent: Generate = async (req) => {
  const res = await fetch(`${BASE_URL}/${GEMINI_MODEL}:generateContent`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': readGeminiKey() },
    body: JSON.stringify(req),
    signal: AbortSignal.timeout(60_000),
  });
  const body = (await res.json()) as GenerateResponse & { error?: { message?: string } };
  if (!res.ok) throw new Error(`Gemini ${res.status}: ${body.error?.message ?? res.statusText}`);
  const [candidate] = body.candidates ?? [];
  if (!candidate?.content?.parts) {
    const reason = body.promptFeedback?.blockReason ?? candidate?.finishReason ?? '알 수 없음';
    throw new Error(`Gemini 응답에 내용이 없습니다 (${reason})`);
  }
  return candidate.content;
};
