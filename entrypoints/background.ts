import { getSettings, incrementRequestCount } from '../lib/storage';
import type { Provider } from '../lib/storage';
import { streamMessage as streamAnthropicMessage, testConnection as testAnthropicConnection } from '../lib/anthropic';
import { streamMessage as streamGeminiMessage, testConnection as testGeminiConnection } from './background/gemini-handler';
import { streamMessage as streamOpenAIMessage, testConnection as testOpenAIConnection } from './background/openai-handler';
import { streamMessage as streamDeepSeekMessage, testConnection as testDeepSeekConnection } from './background/deepseek-handler';
import { streamMessage as streamOpenRouterMessage, testConnection as testOpenRouterConnection } from './background/openrouter-handler';
import { streamMessage as streamGrokMessage, testConnection as testGrokConnection } from './background/grok-handler';
import { buildSystemPrompt, CHAT_SYSTEM_PROMPT } from '../lib/prompts';
import {
  STREAM_PORT_NAME,
  type InboundMessage,
  type StreamChunk,
  type StreamDone,
  type StreamError,
  type TestConnectionRequest,
  type TestConnectionResponse,
} from '../lib/messaging';

function providerForModel(model: string): Provider {
  if (model.startsWith('gemini-')) return 'gemini';
  if (model.startsWith('gpt-')) return 'openai';
  if (model.startsWith('deepseek-')) return 'deepseek';
  if (model.startsWith('grok-')) return 'grok';
  // OpenRouter model IDs mirror the underlying model's own vendor/model[:tag] naming
  // (e.g. "meta-llama/llama-3.3-70b-instruct:free", "openrouter/free") rather than a
  // single dedicated prefix — every one of them contains a "/", which none of the
  // other providers' model IDs do, so that's the reliable discriminator here.
  if (model.includes('/')) return 'openrouter';
  return 'anthropic';
}

export default defineBackground(() => {
  // Open settings page on extension icon click (no default_popup set)
  chrome.action.onClicked.addListener(() => {
    chrome.tabs.create({ url: chrome.runtime.getURL('settings.html') });
  });

  // Open settings on first install
  chrome.runtime.onInstalled.addListener(({ reason }) => {
    if (reason === 'install') {
      chrome.tabs.create({ url: chrome.runtime.getURL('settings.html') });
    }
  });

  // ── Streaming: FIX_REQUEST and CHAT_REQUEST via port ──────────────────────
  chrome.runtime.onConnect.addListener((port) => {
    if (port.name !== STREAM_PORT_NAME) return;

    let disconnected = false;
    port.onDisconnect.addListener(() => {
      disconnected = true;
    });

    port.onMessage.addListener(async (msg: InboundMessage) => {
      if (msg.type !== 'FIX_REQUEST' && msg.type !== 'CHAT_REQUEST') return;

      const settings = await getSettings();

      let systemPrompt: string;
      let userMessage: string;

      if (msg.type === 'FIX_REQUEST') {
        systemPrompt = buildSystemPrompt(msg.tab, {
          language: msg.language,
          customSystemPrompt: settings.customSystemPrompt,
        });
        userMessage = msg.text;
      } else {
        systemPrompt = CHAT_SYSTEM_PROMPT;
        userMessage = `Text: "${msg.text}"\n\nInstruction: ${msg.instruction}`;
      }

      try {
        let capturedUsage: { inputTokens: number; outputTokens: number } | undefined;

        const provider = providerForModel(msg.model);
        const streamFn =
          provider === 'gemini' ? streamGeminiMessage
          : provider === 'openai' ? streamOpenAIMessage
          : provider === 'deepseek' ? streamDeepSeekMessage
          : provider === 'openrouter' ? streamOpenRouterMessage
          : provider === 'grok' ? streamGrokMessage
          : streamAnthropicMessage;
        const apiKey =
          provider === 'gemini' ? settings.geminiApiKey
          : provider === 'openai' ? settings.openaiApiKey
          : provider === 'deepseek' ? settings.deepseekApiKey
          : provider === 'openrouter' ? settings.openrouterApiKey
          : provider === 'grok' ? settings.grokApiKey
          : settings.apiKey;

        const stream = streamFn(
          { apiKey, model: msg.model, systemPrompt, userMessage },
          (usage) => { capturedUsage = usage; },
        );

        for await (const chunk of stream) {
          if (disconnected) break;
          port.postMessage({ type: 'STREAM_CHUNK', text: chunk } satisfies StreamChunk);
        }

        if (!disconnected) {
          port.postMessage({ type: 'STREAM_DONE' } satisfies StreamDone);
          await incrementRequestCount(provider, capturedUsage);
        }
      } catch (e) {
        if (!disconnected) {
          const message = e instanceof Error ? e.message : 'An unexpected error occurred';
          port.postMessage({ type: 'STREAM_ERROR', error: message } satisfies StreamError);
        }
      }
    });
  });

  // ── One-shot: TEST_CONNECTION via sendMessage ─────────────────────────────
  chrome.runtime.onMessage.addListener(
    (msg: unknown, _sender, sendResponse: (r: TestConnectionResponse) => void) => {
      if ((msg as InboundMessage)?.type !== 'TEST_CONNECTION') return false;

      const { apiKey, provider } = msg as TestConnectionRequest;
      const testFn =
        provider === 'gemini' ? testGeminiConnection
        : provider === 'openai' ? testOpenAIConnection
        : provider === 'deepseek' ? testDeepSeekConnection
        : provider === 'openrouter' ? testOpenRouterConnection
        : provider === 'grok' ? testGrokConnection
        : testAnthropicConnection;
      testFn(apiKey).then((result) => {
        sendResponse({
          type: 'TEST_CONNECTION_RESPONSE',
          success: result.success,
          error: result.error?.message,
        });
      });
      return true; // keep channel open for async response
    },
  );
});
