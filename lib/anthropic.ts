const API_URL = 'https://api.anthropic.com/v1/messages';

export type AnthropicErrorKind = 'invalid_key' | 'rate_limit' | 'network' | 'api_error';

export class AnthropicError extends Error {
  readonly kind: AnthropicErrorKind;
  readonly status?: number;

  constructor(kind: AnthropicErrorKind, message: string, status?: number) {
    super(message);
    this.name = 'AnthropicError';
    this.kind = kind;
    this.status = status;
  }
}

function kindFromStatus(status: number): AnthropicErrorKind {
  if (status === 401) return 'invalid_key';
  if (status === 429) return 'rate_limit';
  return 'api_error';
}

async function extractErrorMessage(response: Response): Promise<string> {
  try {
    const body = await response.json() as { error?: { message?: string } };
    return body?.error?.message ?? `HTTP ${response.status}`;
  } catch {
    return `HTTP ${response.status}`;
  }
}

function commonHeaders(apiKey: string): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    'x-api-key': apiKey,
    'anthropic-version': '2023-06-01',
    'anthropic-dangerous-direct-browser-access': 'true',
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
        system: options.systemPrompt,
        messages: [{ role: 'user', content: options.userMessage }],
      }),
    });
  } catch (e) {
    throw new AnthropicError('network', e instanceof Error ? e.message : 'Network error');
  }

  if (!response.ok) {
    const msg = await extractErrorMessage(response);
    throw new AnthropicError(kindFromStatus(response.status), msg, response.status);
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
        let event: {
          type: string;
          message?: { usage?: { input_tokens?: number } };
          delta?: { type: string; text: string };
          usage?: { output_tokens?: number };
          error?: { type?: string; message?: string };
        };
        try {
          event = JSON.parse(data);
        } catch {
          continue; // skip unparseable SSE lines
        }
        // Anthropic sends a dedicated `event: error` frame (e.g. overloaded_error) after the
        // response has already started with HTTP 200 — surface it instead of letting it fall
        // through as an ignored, contentless event (it doesn't match any of the branches below).
        if (event.type === 'error') {
          throw new AnthropicError('api_error', event.error?.message ?? 'Anthropic returned an error while streaming');
        }
        if (event.type === 'message_start' && event.message?.usage?.input_tokens) {
          inputTokens = event.message.usage.input_tokens;
        } else if (event.type === 'message_delta' && event.usage?.output_tokens) {
          outputTokens = event.usage.output_tokens;
        } else if (
          event.type === 'content_block_delta' &&
          event.delta?.type === 'text_delta' &&
          typeof event.delta.text === 'string'
        ) {
          yield event.delta.text;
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
  error?: AnthropicError;
}

export async function testConnection(apiKey: string): Promise<TestConnectionResult> {
  try {
    const response = await fetch(API_URL, {
      method: 'POST',
      headers: commonHeaders(apiKey),
      body: JSON.stringify({
        model: 'claude-haiku-4-5',
        max_tokens: 5,
        messages: [{ role: 'user', content: 'Hi' }],
      }),
    });

    if (!response.ok) {
      const msg = await extractErrorMessage(response);
      return {
        success: false,
        error: new AnthropicError(kindFromStatus(response.status), msg, response.status),
      };
    }
    return { success: true };
  } catch (e) {
    return {
      success: false,
      error: new AnthropicError('network', e instanceof Error ? e.message : 'Network error'),
    };
  }
}
