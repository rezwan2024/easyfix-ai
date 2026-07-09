import React from 'react';
import { Tabs } from './Tabs';
import { SuggestionBox } from './SuggestionBox';
import { Actions } from './Actions';
import { ChatBox } from './ChatBox';
import { ModelDropdown } from './ModelDropdown';
import { STREAM_PORT_NAME } from '../../lib/messaging';
import type { TabId, OutboundMessage } from '../../lib/messaging';
import { getSettings, resolveDefaultModel } from '../../lib/storage';
import type { Settings, ModelId, Provider } from '../../lib/storage';
import type { SerializedRect } from '../../lib/selection';

export interface PopupProps {
  selectionText: string;
  selectionRect: SerializedRect;
  onDismiss: () => void;
  /** Called with the accepted text; the caller (content script) performs the DOM replacement. */
  onAccept: (newText: string) => void;
}

type StreamStatus = 'idle' | 'streaming' | 'done' | 'error';

const POPUP_WIDTH = 600;
const POPUP_OFFSET = 8;
// Used only to clamp the starting position; actual height is flex-bounded by available space.
const POPUP_CLAMP_HEIGHT = 560;

const KEYFRAMES = `
  @keyframes easyfix-blink {
    0%, 100% { opacity: 1; }
    50%       { opacity: 0; }
  }
  @keyframes easyfix-fadein {
    from { opacity: 0; transform: translateY(-4px); }
    to   { opacity: 1; transform: translateY(0); }
  }
`;

export function Popup({ selectionText, selectionRect: rect, onDismiss, onAccept }: PopupProps): React.ReactElement {
  const [activeTab, setActiveTab] = React.useState<TabId>('improve');
  const [suggestion, setSuggestion] = React.useState('');
  // Start in streaming state so the cursor blinks immediately while settings load
  const [streamStatus, setStreamStatus] = React.useState<StreamStatus>('streaming');
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  // Per-session model: defaults to settings default, can be overridden via dropdown.
  // Resets to the settings default each time popup closes and reopens (fresh mount).
  const [sessionModel, setSessionModel] = React.useState<ModelId>('claude-haiku-4-5');
  const [activeProvider, setActiveProvider] = React.useState<Provider>('anthropic');

  // Drag state — null means use the default centered position.
  const [dragPos, setDragPos] = React.useState<{ x: number; y: number } | null>(null);
  const popupRef = React.useRef<HTMLDivElement | null>(null);
  const dragState = React.useRef<{ startX: number; startY: number; baseX: number; baseY: number } | null>(null);

  const portRef = React.useRef<chrome.runtime.Port | null>(null);
  // Stable refs for use inside callbacks — avoids stale closures
  const settingsRef = React.useRef<Settings | null>(null);
  const sessionModelRef = React.useRef<ModelId>('claude-haiku-4-5');

  function startStream(tab: TabId, model: string, language: string): void {
    portRef.current?.disconnect();
    portRef.current = null;

    setSuggestion('');
    setStreamStatus('streaming');
    setErrorMessage(null);

    const port = chrome.runtime.connect({ name: STREAM_PORT_NAME });
    portRef.current = port;

    port.onMessage.addListener((msg: unknown) => {
      const m = msg as OutboundMessage;
      if (m.type === 'STREAM_CHUNK') {
        setSuggestion((prev) => prev + m.text);
      } else if (m.type === 'STREAM_DONE') {
        setStreamStatus('done');
        portRef.current = null;
      } else if (m.type === 'STREAM_ERROR') {
        setStreamStatus('error');
        setErrorMessage(m.error);
        portRef.current = null;
      }
    });

    port.postMessage({
      type: 'FIX_REQUEST',
      tab,
      text: selectionText,
      model,
      language,
    });
  }

  // On mount: load settings, initialise sessionModel, then auto-run Improve
  React.useEffect(() => {
    getSettings().then((s) => {
      settingsRef.current = s;
      setActiveProvider(s.defaultProvider);
      const initialModel = resolveDefaultModel(s);
      sessionModelRef.current = initialModel;
      setSessionModel(initialModel);
      startStream('improve', initialModel, s.defaultLanguage);
    }).catch(() => {
      // chrome.storage can be briefly unavailable right after the extension loads —
      // fail visibly instead of leaving the suggestion box stuck on a blinking cursor.
      setStreamStatus('error');
      setErrorMessage('Could not load your settings. Please reload the page and try again.');
    });

    return () => {
      portRef.current?.disconnect();
      portRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleTabChange(tab: TabId): void {
    if (!settingsRef.current) return;
    setActiveTab(tab);
    startStream(tab, sessionModelRef.current, settingsRef.current.defaultLanguage);
  }

  function handleModelChange(model: ModelId): void {
    setSessionModel(model);
    sessionModelRef.current = model;
  }

  function handleAccept(text: string): void {
    onAccept(text);
    onDismiss();
  }

  const isStreaming = streamStatus === 'streaming';
  const isError = streamStatus === 'error';
  const showNoChanges =
    activeTab === 'improve' &&
    streamStatus === 'done' &&
    suggestion.trim() === selectionText.trim();

  // ── Drag handler ─────────────────────────────────────────────────────────────
  function handleDragStart(e: React.MouseEvent): void {
    e.preventDefault();
    // Read the popup's current rendered position so we can drag from wherever it is.
    const currentRect = popupRef.current?.getBoundingClientRect();
    if (!currentRect) return;
    const baseX = currentRect.left;
    const baseY = currentRect.top;
    dragState.current = { startX: e.clientX, startY: e.clientY, baseX, baseY };
    // Switch to absolute top/left coordinates immediately.
    setDragPos({ x: baseX, y: baseY });

    function onMove(ev: MouseEvent): void {
      if (!dragState.current) return;
      const dx = ev.clientX - dragState.current.startX;
      const dy = ev.clientY - dragState.current.startY;
      setDragPos({
        x: Math.max(8, Math.min(dragState.current.baseX + dx, window.innerWidth - POPUP_WIDTH - 8)),
        y: Math.max(8, dragState.current.baseY + dy),
      });
    }
    function onUp(): void {
      dragState.current = null;
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
    }
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
  }

  // ── Positioning ─────────────────────────────────────────────────────────────
  // Show below if there's more room below than above.
  const defaultLeft = Math.max(8, Math.min(
    Math.round((window.innerWidth - POPUP_WIDTH) / 2),
    window.innerWidth - POPUP_WIDTH - 8,
  ));
  const spaceBelow = window.innerHeight - rect.bottom - POPUP_OFFSET;
  const spaceAbove = rect.top - POPUP_OFFSET;
  const showBelow = spaceBelow >= spaceAbove;

  // Clamp starting top so the popup doesn't begin too close to either edge.
  const topWhenBelow = Math.min(
    rect.bottom + POPUP_OFFSET,
    window.innerHeight - POPUP_CLAMP_HEIGHT - 8,
  );
  const topWhenAbove = Math.max(8, rect.top - POPUP_OFFSET - POPUP_CLAMP_HEIGHT);

  const positionStyle: React.CSSProperties = dragPos
    ? { position: 'fixed', top: dragPos.y, left: dragPos.x }
    : showBelow
      ? { position: 'fixed', top: topWhenBelow, left: defaultLeft }
      : { position: 'fixed', top: topWhenAbove, left: defaultLeft };

  const wrapperStyle: React.CSSProperties = {
    ...positionStyle,
    width: POPUP_WIDTH,
    zIndex: 2147483647,
    pointerEvents: 'auto',
    animation: 'easyfix-fadein 150ms ease-out',
  };

  const containerStyle: React.CSSProperties = {
    background: '#ffffff',
    border: '0.5px solid rgba(11,11,11,0.10)',
    borderRadius: '10px',
    boxShadow: '0 8px 24px rgba(0,0,0,0.12), 0 2px 6px rgba(0,0,0,0.08)',
    padding: '10px 12px',
    boxSizing: 'border-box' as const,
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  };

  const styleEl = React.createElement('style', { key: 'kf' }, KEYFRAMES);

  const popup = React.createElement(
    'div',
    { key: 'popup', style: wrapperStyle, 'data-testid': 'easyfix-popup', ref: popupRef },
    React.createElement(
      'div',
      { style: containerStyle },
      // ── Drag handle (top) ────────────────────────────────────────────────
      React.createElement(
        'div',
        {
          onMouseDown: handleDragStart,
          style: {
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            cursor: 'grab',
            padding: '0 0 8px 0',
            userSelect: 'none' as const,
          },
        },
        React.createElement(GripIcon, null),
      ),
      // ── Tabs row + model dropdown ──────────────────────────────────────────
      React.createElement(
        'div',
        { style: { display: 'flex', alignItems: 'center', gap: '6px' } },
        React.createElement(Tabs, { activeTab, onTabChange: handleTabChange }),
        React.createElement(ModelDropdown, {
          value: sessionModel,
          onChange: handleModelChange,
          provider: activeProvider,
        }),
      ),
      // Gap
      React.createElement('div', { style: { height: '10px' } }),
      // ── Suggestion box ────────────────────────────────────────────────────
      React.createElement(SuggestionBox, {
        text: suggestion,
        isStreaming,
        isError,
        errorMessage,
        showNoChanges,
      }),
      // Gap
      React.createElement('div', { style: { height: '10px' } }),
      // ── Action buttons ────────────────────────────────────────────────────
      React.createElement(Actions, {
        suggestion,
        isStreaming,
        onAccept: () => handleAccept(suggestion),
        onDismiss,
      }),
      // ── Separator ─────────────────────────────────────────────────────────
      React.createElement('div', {
        style: {
          height: '0',
          borderTop: '0.5px solid rgba(11,11,11,0.08)',
          margin: '10px 0',
        },
      }),
      // ── Chat box ──────────────────────────────────────────────────────────
      React.createElement(ChatBox, {
        selectionText,
        sessionModel,
        onAccept: handleAccept,
      }),
      // ── Drag handle (bottom) — flex: none so always visible ───────────────
      React.createElement(
        'div',
        {
          onMouseDown: handleDragStart,
          style: {
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            cursor: 'grab',
            padding: '8px 0 0 0',
            flexShrink: 0,
            userSelect: 'none' as const,
          },
        },
        React.createElement(GripIcon, null),
      ),
    ),
  );

  return React.createElement(React.Fragment, null, styleEl, popup);
}

function GripIcon(): React.ReactElement {
  // Six dots in a 2×3 grid — standard drag handle indicator
  const dot: React.CSSProperties = {
    width: '3px',
    height: '3px',
    borderRadius: '50%',
    background: 'rgba(11,11,11,0.25)',
  };
  const col = (keys: string[]) =>
    React.createElement(
      'div',
      { style: { display: 'flex', flexDirection: 'column' as const, gap: '3px' } },
      ...keys.map((k) => React.createElement('div', { key: k, style: dot })),
    );
  return React.createElement(
    'div',
    { style: { display: 'flex', flexDirection: 'row' as const, gap: '3px' } },
    col(['a', 'b', 'c']),
    col(['d', 'e', 'f']),
  );
}
