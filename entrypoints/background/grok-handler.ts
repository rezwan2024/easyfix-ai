const API_URL = 'https://api.x.ai/v1/chat/completions';

export type GrokErrorKind = 'invalid_key' | 'rate_limit' | 'network' | 'api_error';

export class GrokError extends Error {
  readonly kind: GrokErrorKind;
  readonly status?: number;

  constructor(kind: GrokErrorKind, message: string, status?: number) {
    super(message);
    this.name = 'GrokError';
    this.kind = kind;
    this.status = status;
  }
}

function kindFromStatus(status: number): GrokErrorKind {
  // 403 from xAI is also an auth/authorization problem in practice (invalid key or an
  // account with no credits) — grouped with 401 rather than the generic 'api_error' bucket.
  if (status === 401 || status === 403) return 'invalid_key';
  if (status === 429) return 'rate_limit';
  return 'api_error';
}

interface GrokErrorBody {
  // xAI's actual error shape isn't consistently OpenAI-style — some endpoints return
  // `error` as a plain string (e.g. "You have either run out of credits or...") rather
  // than a nested `{ message: string }` object, plus a separate top-level `code`/`message`.
  // `body?.error?.message` alone would silently discard a string `error`, since a string's
  // `.message` property is just `undefined` — so every shape below is checked explicitly.
  error?: string | { message?: string };
  message?: string;
  code?: string;
}

async function extractErrorMessage(response: Response): Promise<string> {
  let text = '';
  try {
    text = await response.text();
  } catch {
    text = '';
  }

  if (import.meta.env.DEV) {
    // Log the raw body (not just a parsed/re-stringified version) so the actual bytes xAI
    // sent are inspectable in the service worker console, whatever shape they turn out to be.
    console.error('[EasyFix][grok-handler] error response body:', text);
  }

  let body: GrokErrorBody | undefined;
  try {
    body = text ? JSON.parse(text) : undefined;
  } catch {
    body = undefined;
  }

  if (typeof body?.error === 'string' && body.error.trim()) return body.error;
  if (body?.error && typeof body.error === 'object' && body.error.message) return body.error.message;
  if (body?.message) return body.message;

  // No usable structured message anywhere — if xAI (or a proxy/WAF in front of it) still sent
  // *some* plain-text body, show it verbatim rather than a made-up explanation; but skip an
  // HTML error page (e.g. a Cloudflare block page) since dumping raw markup would be worse
  // than the canned message below, not better.
  const trimmed = text.trim();
  if (trimmed && !trimmed.startsWith('<')) return trimmed;

  if (response.status === 401 || response.status === 403) {
    return 'Authentication failed — check your API key and ensure your xAI account has credits at console.x.ai';
  }

  return `HTTP ${response.status}`;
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

interface GrokStreamEvent {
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
    throw new GrokError('network', e instanceof Error ? e.message : 'Network error');
  }

  if (!response.ok) {
    const msg = await extractErrorMessage(response);
    throw new GrokError(kindFromStatus(response.status), msg, response.status);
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
        let event: GrokStreamEvent;
        try {
          event = JSON.parse(data) as GrokStreamEvent;
        } catch {
          continue; // skip unparseable SSE lines
        }
        // Grok's API is OpenAI-compatible and can likewise emit a mid-stream error event
        // after the response has already started with HTTP 200 — surface it instead of letting
        // it fall through as an ignored, contentless event.
        if (event.error) {
          throw new GrokError('api_error', event.error.message ?? 'Grok returned an error while streaming');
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
  error?: GrokError;
}

export async function testConnection(apiKey: string): Promise<TestConnectionResult> {
  try {
    const response = await fetch(API_URL, {
      method: 'POST',
      headers: commonHeaders(apiKey),
      body: JSON.stringify({
        model: 'grok-4.3',
        max_tokens: 5,
        messages: [{ role: 'user', content: 'Hi' }],
      }),
    });

    if (!response.ok) {
      const msg = await extractErrorMessage(response);
      return {
        success: false,
        error: new GrokError(kindFromStatus(response.status), msg, response.status),
      };
    }
    return { success: true };
  } catch (e) {
    return {
      success: false,
      error: new GrokError('network', e instanceof Error ? e.message : 'Network error'),
    };
  }
}
