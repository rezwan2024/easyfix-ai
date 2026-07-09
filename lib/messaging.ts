// Content script ↔ background message types

import type { Provider } from './storage';

export type TabId =
  | 'improve'
  | 'rephrase'
  | 'shorten'
  | 'friendly'
  | 'formal'
  | 'professional'
  | 'empathy'
  | 'translate';

// Port name used for streaming connections
export const STREAM_PORT_NAME = 'easyfix-stream';

// ── Inbound messages (content/popup → background) ──────────────────────────

export interface FixRequest {
  type: 'FIX_REQUEST';
  tab: TabId;
  text: string;
  model: string;
  language?: string;
}

export interface ChatRequest {
  type: 'CHAT_REQUEST';
  text: string;
  instruction: string;
  model: string;
}

export interface TestConnectionRequest {
  type: 'TEST_CONNECTION';
  apiKey: string;
  provider: Provider;
}

export type InboundMessage = FixRequest | ChatRequest | TestConnectionRequest;

// ── Outbound messages (background → content/popup) ─────────────────────────

export interface StreamChunk {
  type: 'STREAM_CHUNK';
  text: string;
}

export interface StreamDone {
  type: 'STREAM_DONE';
}

export interface StreamError {
  type: 'STREAM_ERROR';
  error: string;
}

export interface TestConnectionResponse {
  type: 'TEST_CONNECTION_RESPONSE';
  success: boolean;
  error?: string;
}

export type OutboundMessage = StreamChunk | StreamDone | StreamError | TestConnectionResponse;

// ── Cross-frame window messages (iframe ↔ top frame via window.postMessage) ──

export const EASYFIX_MSG_TYPE_SELECTION = '__easyfix__selection' as const;
export const EASYFIX_MSG_TYPE_CLEAR = '__easyfix__clear' as const;
export const EASYFIX_MSG_TYPE_REPLACE = '__easyfix__replace' as const;
export const EASYFIX_MSG_TYPE_REPLACE_RESULT = '__easyfix__replace_result' as const;

export interface IframeSelectionMsg {
  type: typeof EASYFIX_MSG_TYPE_SELECTION;
  text: string;
  rect: { top: number; left: number; bottom: number; right: number; width: number; height: number };
}

export interface IframeClearMsg {
  type: typeof EASYFIX_MSG_TYPE_CLEAR;
}

/** Sent from top frame → iframe to perform text replacement using the iframe's saved range. */
export interface IframeReplaceMsg {
  type: typeof EASYFIX_MSG_TYPE_REPLACE;
  newText: string;
}

/** Sent from iframe → top frame after attempting a replacement, so the top frame can
 * fall back to a "copied to clipboard" toast when the in-place replacement failed. */
export interface IframeReplaceResultMsg {
  type: typeof EASYFIX_MSG_TYPE_REPLACE_RESULT;
  success: boolean;
  text: string;
}

export type IframeMessage =
  | IframeSelectionMsg
  | IframeClearMsg
  | IframeReplaceMsg
  | IframeReplaceResultMsg;

/** Type guard — confirms a postMessage payload is an EasyFix cross-frame message. */
export function isEasyFixMessage(data: unknown): data is IframeMessage {
  if (typeof data !== 'object' || data === null) return false;
  const t = (data as { type?: unknown }).type;
  return (
    t === EASYFIX_MSG_TYPE_SELECTION ||
    t === EASYFIX_MSG_TYPE_CLEAR ||
    t === EASYFIX_MSG_TYPE_REPLACE ||
    t === EASYFIX_MSG_TYPE_REPLACE_RESULT
  );
}
