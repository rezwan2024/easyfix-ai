import React from 'react';

export interface ToastProps {
  message: string;
  onDismiss: () => void;
}

const TOAST_DURATION_MS = 3500;

// Small fixed-position notice used for the "copied to clipboard" fallback path —
// shown whenever an in-place text replacement fails on an editor.
export function Toast({ message, onDismiss }: ToastProps): React.ReactElement {
  React.useEffect(() => {
    const timer = setTimeout(onDismiss, TOAST_DURATION_MS);
    return () => clearTimeout(timer);
  }, [message, onDismiss]);

  const style: React.CSSProperties = {
    position: 'fixed',
    bottom: '24px',
    left: '50%',
    transform: 'translateX(-50%)',
    zIndex: 2147483647,
    background: '#1a1a1a',
    color: '#ffffff',
    fontSize: '13px',
    fontWeight: 500,
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    padding: '10px 18px',
    borderRadius: '8px',
    boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
    pointerEvents: 'auto',
    whiteSpace: 'nowrap',
  };

  return React.createElement('div', { style, 'data-testid': 'easyfix-toast' }, message);
}
