import React from 'react';

interface ActionsProps {
  suggestion: string;
  isStreaming: boolean;
  onAccept: () => void;
  onDismiss: () => void;
}

export function Actions({
  suggestion,
  isStreaming,
  onAccept,
  onDismiss,
}: ActionsProps): React.ReactElement {
  const [copied, setCopied] = React.useState(false);

  function handleCopy(): void {
    if (!suggestion || isStreaming) return;
    navigator.clipboard.writeText(suggestion).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }).catch(() => {
      // clipboard unavailable — silently ignore
    });
  }

  const fontBase: React.CSSProperties = {
    fontSize: '12px',
    fontWeight: 500,
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    borderRadius: '8px',
    outline: 'none',
    transition: 'background 100ms, opacity 100ms',
    lineHeight: '1',
    whiteSpace: 'nowrap' as const,
    userSelect: 'none' as const,
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    padding: '5px 10px',
    margin: 0,
    boxSizing: 'border-box' as const,
  };

  const acceptDisabled = !suggestion || isStreaming;
  const acceptStyle: React.CSSProperties = {
    ...fontBase,
    background: isStreaming ? '#7cb8ae' : '#2C8475',
    color: '#ffffff',
    border: 'none',
    cursor: acceptDisabled ? 'default' : 'pointer',
    opacity: acceptDisabled && !isStreaming ? 0.5 : 1,
  };

  const copyDisabled = !suggestion || isStreaming;
  const outlineStyle: React.CSSProperties = {
    ...fontBase,
    background: 'transparent',
    color: '#0b0b0b',
    border: '0.5px solid rgba(11,11,11,0.20)',
    cursor: copyDisabled ? 'default' : 'pointer',
    opacity: copyDisabled ? 0.5 : 1,
  };

  const dismissStyle: React.CSSProperties = {
    ...fontBase,
    background: 'transparent',
    color: '#0b0b0b',
    border: '0.5px solid rgba(11,11,11,0.20)',
    cursor: 'pointer',
    marginLeft: 'auto',
  };

  return React.createElement(
    'div',
    { style: { display: 'flex', flexDirection: 'row' as const, alignItems: 'center', gap: '6px' } },
    // Accept
    React.createElement(
      'button',
      { style: acceptStyle, onClick: acceptDisabled ? undefined : onAccept },
      React.createElement(CheckIcon, null),
      'Accept',
    ),
    // Copy
    React.createElement(
      'button',
      { style: outlineStyle, onClick: copyDisabled ? undefined : handleCopy },
      React.createElement(CopyIcon, null),
      copied ? 'Copied!' : 'Copy',
    ),
    // Dismiss (right-aligned)
    React.createElement(
      'button',
      { style: dismissStyle, onClick: onDismiss },
      'Dismiss',
    ),
  );
}

function CheckIcon(): React.ReactElement {
  return React.createElement(
    'svg',
    {
      width: 12,
      height: 12,
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: 'currentColor',
      strokeWidth: 2.5,
      strokeLinecap: 'round',
      strokeLinejoin: 'round',
      'aria-hidden': true,
      style: { flexShrink: 0 },
    },
    React.createElement('polyline', { points: '20 6 9 17 4 12' }),
  );
}

function CopyIcon(): React.ReactElement {
  return React.createElement(
    'svg',
    {
      width: 12,
      height: 12,
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: 'currentColor',
      strokeWidth: 2,
      strokeLinecap: 'round',
      strokeLinejoin: 'round',
      'aria-hidden': true,
      style: { flexShrink: 0 },
    },
    React.createElement('rect', { width: '14', height: '14', x: '8', y: '8', rx: '2', ry: '2' }),
    React.createElement('path', {
      d: 'M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2',
    }),
  );
}
