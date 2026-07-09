const API_URL = 'https://api.openai.com/v1/chat/completions';

export type OpenAIErrorKind = 'invalid_key' | 'rate_limit' | 'network' | 'api_error';

export class OpenAIError extends Error {
  readonly kind: OpenAIErrorKind;
  readonly status?: number;

  constructor(kind: OpenAIErrorKind, message: string, status?: number) {
    super(message);
    this.name = 'OpenAIError';
    this.kind = kind;
    this.status = status;
  }
}

function kindFromStatus(status: number): OpenAIErrorKind {
  if (status === 401) return 'invalid_key';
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

function commonHeaders(apiKey: string): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${apiKey}`,
  };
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

interface OpenAIStreamEvent {
  choices?: { delta?: { content?: string } }[];
  usage?: { prompt_tokens?: number; completion_tokens?: number };
  error?: { message?: string };
}

export async function* streamMessage(
  options: StreamCallOptions,
  onUsage?: (usage: TokenUsage) => void,
): AsyncGenerator<string> {
  let response: Response;
  try {
    response = await fetch(API_URL, {
      method: 'POST',
      headers: commonHeaders(options.apiKey),
      body: JSON.stringify({
        model: options.model,
        max_tokens: 1024,
        stream: true,
        stream_options: { include_usage: true },
        messages: [
          { role: 'system', content: options.systemPrompt },
          { role: 'user', content: options.userMessage },
        ],
      }),
    });
  } catch (e) {
    throw new OpenAIError('network', e instanceof Error ? e.message : 'Network error');
  }

  if (!response.ok) {
    const msg = await extractErrorMessage(response);
    throw new OpenAIError(kindFromStatus(response.status), msg, response.status);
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
        if (data === '[DONE]') return;
        let event: OpenAIStreamEvent;
        try {
          event = JSON.parse(data) as OpenAIStreamEvent;
        } catch {
          continue; // skip unparseable SSE lines
        }
        // OpenAI can emit a mid-stream error event (e.g. content-filter stop, context-length
        // exceeded) after the response has already started with HTTP 200 — surface it instead
        // of letting it fall through as an ignored, contentless event.
        if (event.error) {
          throw new OpenAIError('api_error', event.error.message ?? 'OpenAI returned an error while streaming');
        }
        if (event.usage) {
          inputTokens = event.usage.prompt_tokens ?? inputTokens;
          outputTokens = event.usage.completion_tokens ?? outputTokens;
        }
        const text = event.choices?.[0]?.delta?.content;
        if (typeof text === 'string' && text.length > 0) {
          yield text;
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
  error?: OpenAIError;
}

export async function testConnection(apiKey: string): Promise<TestConnectionResult> {
  try {
    const response = await fetch(API_URL, {
      method: 'POST',
      headers: commonHeaders(apiKey),
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        max_tokens: 5,
        messages: [{ role: 'user', content: 'Hi' }],
      }),
    });

    if (!response.ok) {
      const msg = await extractErrorMessage(response);
      return {
        success: false,
        error: new OpenAIError(kindFromStatus(response.status), msg, response.status),
      };
    }
    return { success: true };
  } catch (e) {
    return {
      success: false,
      error: new OpenAIError('network', e instanceof Error ? e.message : 'Network error'),
    };
  }
}
