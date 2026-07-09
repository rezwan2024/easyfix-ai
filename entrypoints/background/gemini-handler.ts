const API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

export type GeminiErrorKind = 'invalid_key' | 'rate_limit' | 'network' | 'api_error';

export class GeminiError extends Error {
  readonly kind: GeminiErrorKind;
  readonly status?: number;

  constructor(kind: GeminiErrorKind, message: string, status?: number) {
    super(message);
    this.name = 'GeminiError';
    this.kind = kind;
    this.status = status;
  }
}

function kindFromStatus(status: number): GeminiErrorKind {
  if (status === 400 || status === 403) return 'invalid_key';
  if (status === 429) return 'rate_limit';
  return 'api_error';
}

async function extractErrorMessage(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { error?: { message?: string } };
    return body?.error?.message ?? `HTTP ${response.status}`;
  } catch {
    return `HTTP ${response.status}`;
  }
}

export interface TokenUsage {
  inputTokens: number;
  outputTokens: number;
}

export interface StreamCallOptions {
  apiKey: string;
  model: string;
  systemPrompt: string;
  userMessage: string;
}

interface GeminiStreamEvent {
  candidates?: { content?: { parts?: { text?: string }[] } }[];
  usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
}

export async function* streamMessage(
  options: StreamCallOptions,
  onUsage?: (usage: TokenUsage) => void,
): AsyncGenerator<string> {
  let response: Response;
  try {
    response = await fetch(
      `${API_BASE}/${options.model}:streamGenerateContent?alt=sse&key=${encodeURIComponent(options.apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: options.userMessage }] }],
          system_instruction: { parts: [{ text: options.systemPrompt }] },
          generationConfig: { maxOutputTokens: 1024 },
        }),
      },
    );
  } catch (e) {
    throw new GeminiError('network', e instanceof Error ? e.message : 'Network error');
  }

  if (!response.ok) {
    const msg = await extractErrorMessage(response);
    throw new GeminiError(kindFromStatus(response.status), msg, response.status);
  }

  const reader = response.body!.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let inputTokens = 0;
  let outputTokens = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';

      for (const line of lines) {
        if (!line.startsWith('data: ')) continue;
        const data = line.slice(6).trim();
        if (!data) continue;
        try {
          const event = JSON.parse(data) as GeminiStreamEvent;
          if (event.usageMetadata) {
            inputTokens = event.usageMetadata.promptTokenCount ?? inputTokens;
            outputTokens = event.usageMetadata.candidatesTokenCount ?? outputTokens;
          }
          const text = event.candidates?.[0]?.content?.parts?.[0]?.text;
          if (typeof text === 'string' && text.length > 0) {
            yield text;
          }
        } catch {
          // skip unparseable SSE lines
        }
      }
    }
  } finally {
    reader.releaseLock();
    onUsage?.({ inputTokens, outputTokens });
  }
}

export interface TestConnectionResult {
  success: boolean;
  error?: GeminiError;
}

export async function testConnection(apiKey: string): Promise<TestConnectionResult> {
  try {
    const response = await fetch(
      `${API_BASE}/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: 'Hi' }] }],
          generationConfig: { maxOutputTokens: 5 },
        }),
      },
    );

    if (!response.ok) {
      const msg = await extractErrorMessage(response);
      return {
        success: false,
        error: new GeminiError(kindFromStatus(response.status), msg, response.status),
      };
    }
    return { success: true };
  } catch (e) {
    return {
      success: false,
      error: new GeminiError('network', e instanceof Error ? e.message : 'Network error'),
    };
  }
}
