const API_URL = 'https://openrouter.ai/api/v1/chat/completions';

export type OpenRouterErrorKind = 'invalid_key' | 'rate_limit' | 'network' | 'api_error';

export class OpenRouterError extends Error {
  readonly kind: OpenRouterErrorKind;
  readonly status?: number;

  constructor(kind: OpenRouterErrorKind, message: string, status?: number) {
    super(message);
    this.name = 'OpenRouterError';
    this.kind = kind;
    this.status = status;
  }
}

function kindFromStatus(status: number): OpenRouterErrorKind {
  if (status === 401) return 'invalid_key';
  if (status === 429) return 'rate_limit';
  return 'api_error';
}

interface OpenRouterErrorBody {
  error?: {
    code?: number;
    message?: string;
    // Per OpenRouter's docs, an optional object with "additional error information such as
    // provider details, the raw error message, etc." — this is where the actual upstream
    // failure reason lives when `message` is just a generic label like "Provider returned error".
    metadata?: { provider_name?: string; raw?: string } & Record<string, unknown>;
  };
}

async function extractErrorMessage(response: Response): Promise<string> {
  let body: OpenRouterErrorBody | undefined;
  try {
    body = await response.json();
  } catch {
    return `HTTP ${response.status}`;
  }

  if (import.meta.env.DEV) {
    // The generic top-level `error.message` (e.g. "Provider returned error") is often
    // useless on its own — the real reason lives in `error.metadata`. Log the full body
    // so it's inspectable in the service worker console during development.
    console.error('[EasyFix][openrouter-handler] error response body:', JSON.stringify(body));
  }

  const base = body?.error?.message ?? `HTTP ${response.status}`;
  const metadata = body?.error?.metadata;
  const detail = metadata?.raw ?? (typeof metadata?.provider_name === 'string' ? `provider: ${metadata.provider_name}` : undefined);
  return detail ? `${base} — ${detail}` : base;
}

function commonHeaders(apiKey: string): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${apiKey}`,
    // Required by OpenRouter to identify the calling app — https://openrouter.ai/docs
    'HTTP-Referer': 'https://github.com/easyfix-ai',
    'X-Title': 'EasyFix AI',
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

interface OpenRouterStreamEvent {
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
    throw new OpenRouterError('network', e instanceof Error ? e.message : 'Network error');
  }

  if (!response.ok) {
    const msg = await extractErrorMessage(response);
    throw new OpenRouterError(kindFromStatus(response.status), msg, response.status);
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
        let event: OpenRouterStreamEvent;
        try {
          event = JSON.parse(data) as OpenRouterStreamEvent;
        } catch {
          continue; // skip unparseable SSE lines
        }
        // OpenRouter's API is OpenAI-compatible and can likewise emit a mid-stream error event
        // after the response has already started with HTTP 200 — surface it instead of letting
        // it fall through as an ignored, contentless event.
        if (event.error) {
          throw new OpenRouterError('api_error', event.error.message ?? 'OpenRouter returned an error while streaming');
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
  error?: OpenRouterError;
}

export async function testConnection(apiKey: string): Promise<TestConnectionResult> {
  try {
    const response = await fetch(API_URL, {
      method: 'POST',
      headers: commonHeaders(apiKey),
      body: JSON.stringify({
        // OpenRouter's own auto-router — picks whichever free model currently has capacity,
        // so testing the connection doesn't fail just because one specific free model (e.g.
        // meta-llama/llama-3.3-70b-instruct:free) happens to be rate-limited upstream.
        model: 'openrouter/free',
        max_tokens: 5,
        messages: [{ role: 'user', content: 'Hi' }],
      }),
    });

    if (!response.ok) {
      const msg = await extractErrorMessage(response);
      return {
        success: false,
        error: new OpenRouterError(kindFromStatus(response.status), msg, response.status),
      };
    }
    return { success: true };
  } catch (e) {
    return {
      success: false,
      error: new OpenRouterError('network', e instanceof Error ? e.message : 'Network error'),
    };
  }
}
