import React from 'react';
import { STREAM_PORT_NAME } from '../../lib/messaging';
import type { OutboundMessage } from '../../lib/messaging';

interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
  isError?: boolean;
}

interface ChatBoxProps {
  selectionText: string;
  sessionModel: string;
  onAccept: (text: string) => void;
}

const FONT = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';

export function ChatBox({ selectionText, sessionModel, onAccept }: ChatBoxProps): React.ReactElement {
  const [history, setHistory] = React.useState<ChatTurn[]>([]);
  const [inputValue, setInputValue] = React.useState('');
  const [isSending, setIsSending] = React.useState(false);

  const chatPortRef = React.useRef<chrome.runtime.Port | null>(null);
  const historyEndRef = React.useRef<HTMLDivElement | null>(null);

  // Disconnect port on unmount (popup close resets everything via unmount)
  React.useEffect(() => {
    return () => {
      chatPortRef.current?.disconnect();
    };
  }, []);

  // Auto-scroll history to bottom whenever a new chunk or turn arrives
  React.useEffect(() => {
    historyEndRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [history]);

  function handleSend(): void {
    const instruction = inputValue.trim();
    if (!instruction || isSending) return;

    setInputValue('');
    setIsSending(true);

    // Append user turn immediately + empty assistant placeholder for streaming
    setHistory((prev) => [
      ...prev,
      { role: 'user', text: instruction },
      { role: 'assistant', text: '' },
    ]);

    chatPortRef.current?.disconnect();
    const port = chrome.runtime.connect({ name: STREAM_PORT_NAME });
    chatPortRef.current = port;

    port.onMessage.addListener((msg: unknown) => {
      const m = msg as OutboundMessage;
      if (m.type === 'STREAM_CHUNK') {
        setHistory((prev) => {
          const next = [...prev];
          const last = next[next.length - 1];
          if (last?.role === 'assistant') {
            next[next.length - 1] = { ...last, text: last.text + m.text };
          }
          return next;
        });
      } else if (m.type === 'STREAM_DONE') {
        setIsSending(false);
        chatPortRef.current = null;
      } else if (m.type === 'STREAM_ERROR') {
        setIsSending(false);
        setHistory((prev) => {
          const next = [...prev];
          const last = next[next.length - 1];
          if (last?.role === 'assistant') {
            next[next.length - 1] = { role: 'assistant', text: m.error, isError: true };
          }
          return next;
        });
        chatPortRef.current = null;
      }
    });

    port.postMessage({
      type: 'CHAT_REQUEST',
      text: selectionText,
      instruction,
      model: sessionModel,
    });
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>): void {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }

  const hasHistory = history.length > 0;

  return React.createElement(
    'div',
    { style: { display: 'flex', flexDirection: 'column' as const, gap: '6px' } },
    // ── History (hidden until first turn) ──────────────────────────────────────
    hasHistory
      ? React.createElement(
          'div',
          {
            style: {
              background: '#f0f0f0',
              borderRadius: '8px',
              padding: '8px',
              maxHeight: '200px',
              overflowY: 'auto' as const,
              fontSize: '11px',
              fontFamily: FONT,
              display: 'flex',
              flexDirection: 'column' as const,
              gap: '6px',
            },
          },
          ...history.map((turn, i) =>
            turn.role === 'user'
              ? React.createElement(
                  'div',
                  { key: i },
                  React.createElement(
                    'span',
                    { style: { color: '#898781', fontWeight: 500 } },
                    'You: ',
                  ),
                  React.createElement(
                    'span',
                    { style: { color: '#52514e' } },
                    turn.text,
                  ),
                )
              : React.createElement(
                  'div',
                  {
                    key: i,
                    style: { display: 'flex', alignItems: 'flex-start', gap: '4px' },
                  },
                  React.createElement(
                    'div',
                    { style: { flex: 1, wordBreak: 'break-word' as const } },
                    React.createElement(
                      'span',
                      { style: { color: '#2C8475', fontWeight: 500 } },
                      'EasyFix: ',
                    ),
                    React.createElement(
                      'span',
                      {
                        style: {
                          color: turn.isError ? '#A32D2D' : '#0b0b0b',
                          whiteSpace: 'pre-wrap' as const,
                        },
                      },
                      turn.text,
                    ),
                    // Blinking cursor while this is the last assistant turn and still streaming
                    i === history.length - 1 && isSending
                      ? React.createElement('span', {
                          'aria-hidden': true,
                          style: {
                            display: 'inline-block',
                            width: '4px',
                            height: '10px',
                            background: '#2C8475',
                            marginLeft: '2px',
                            verticalAlign: 'text-bottom',
                            animation: 'easyfix-blink 0.8s step-end infinite',
                          },
                        })
                      : null,
                  ),
                  // Accept + Copy buttons on each completed assistant response (not while streaming)
                  !turn.isError && !(i === history.length - 1 && isSending)
                    ? React.createElement(
                        React.Fragment,
                        { key: `actions-${i}` },
                        React.createElement(ChatAcceptButton, {
                          text: turn.text,
                          onAccept,
                        }),
                        React.createElement(ChatCopyButton, { text: turn.text }),
                      )
                    : null,
                ),
          ),
          // Scroll anchor
          React.createElement('div', { ref: historyEndRef }),
        )
      : null,
    // ── Input row ──────────────────────────────────────────────────────────────
    React.createElement(
      'div',
      {
        style: {
          display: 'flex',
          alignItems: 'center',
          gap: '4px',
          border: '0.5px solid rgba(11,11,11,0.20)',
          borderRadius: '8px',
          padding: '6px 6px 6px 10px',
          background: '#ffffff',
        },
      },
      // Sparkle icon
      React.createElement(SparkleIcon, null),
      // Text input
      React.createElement('input', {
        type: 'text',
        value: inputValue,
        placeholder: 'Chat with AI…',
        disabled: isSending,
        onChange: (e: React.ChangeEvent<HTMLInputElement>) => setInputValue(e.target.value),
        onKeyDown: handleKeyDown,
        style: {
          flex: 1,
          border: 'none',
          outline: 'none',
          fontSize: '12px',
          fontFamily: FONT,
          color: '#0b0b0b',
          background: 'transparent',
          padding: '0 4px',
          minWidth: 0,
        },
      }),
      // Send button
      React.createElement(
        'button',
        {
          onClick: handleSend,
          disabled: !inputValue.trim() || isSending,
          style: {
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: '32px',
            height: '32px',
            background: !inputValue.trim() || isSending ? '#c0d8d4' : '#2C8475',
            border: 'none',
            borderRadius: '8px',
            cursor: !inputValue.trim() || isSending ? 'default' : 'pointer',
            flexShrink: 0,
            transition: 'background 100ms',
            padding: 0,
          },
        },
        React.createElement(SendIcon, null),
      ),
    ),
  );
}

// ── Sub-components ─────────────────────────────────────────────────────────────

function ChatAcceptButton({ text, onAccept }: { text: string; onAccept: (t: string) => void }): React.ReactElement {
  return React.createElement(
    'button',
    {
      onClick: () => onAccept(text),
      title: 'Accept — replace selected text',
      style: {
        display: 'inline-flex',
        alignItems: 'center',
        background: '#2C8475',
        border: 'none',
        cursor: 'pointer',
        padding: '2px 5px',
        borderRadius: '4px',
        color: '#ffffff',
        flexShrink: 0,
        gap: '3px',
      },
    },
    React.createElement(
      'svg',
      {
        width: 10,
        height: 10,
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 2.5,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': true,
      },
      React.createElement('polyline', { points: '20 6 9 17 4 12' }),
    ),
    React.createElement('span', { style: { fontSize: '10px', fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif', fontWeight: 500 } }, 'Accept'),
  );
}

function ChatCopyButton({ text }: { text: string }): React.ReactElement {
  const [copied, setCopied] = React.useState(false);

  function handleClick(): void {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }).catch(() => { /* ignore */ });
  }

  return React.createElement(
    'button',
    {
      onClick: handleClick,
      title: copied ? 'Copied!' : 'Copy',
      style: {
        display: 'inline-flex',
        alignItems: 'center',
        background: 'transparent',
        border: 'none',
        cursor: 'pointer',
        padding: '2px',
        borderRadius: '4px',
        color: copied ? '#2C8475' : '#898781',
        flexShrink: 0,
        transition: 'color 100ms',
      },
    },
    React.createElement(
      'svg',
      {
        width: 11,
        height: 11,
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 2,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': true,
      },
      React.createElement('rect', { width: '14', height: '14', x: '8', y: '8', rx: '2', ry: '2' }),
      React.createElement('path', { d: 'M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2' }),
    ),
  );
}

function SparkleIcon(): React.ReactElement {
  return React.createElement(
    'svg',
    {
      width: 14,
      height: 14,
      viewBox: '0 0 24 24',
      fill: 'none',
      'aria-hidden': true,
      style: { flexShrink: 0 },
    },
    // 4-point star sparkle
    React.createElement('path', {
      d: 'M12 3l1.8 7.2L21 12l-7.2 1.8L12 21l-1.8-7.2L3 12l7.2-1.8z',
      fill: '#2C8475',
    }),
    React.createElement('path', {
      d: 'M19 3v3M21 4.5h-3',
      stroke: '#2C8475',
      strokeWidth: 1.5,
      strokeLinecap: 'round',
    }),
  );
}

function SendIcon(): React.ReactElement {
  return React.createElement(
    'svg',
    {
      width: 13,
      height: 13,
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: '#ffffff',
      strokeWidth: 2.5,
      strokeLinecap: 'round',
      strokeLinejoin: 'round',
      'aria-hidden': true,
    },
    React.createElement('path', { d: 'M5 12h14' }),
    React.createElement('path', { d: 'm12 5 7 7-7 7' }),
  );
}
