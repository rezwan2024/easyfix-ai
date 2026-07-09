import React from 'react';

interface SuggestionBoxProps {
  text: string;
  isStreaming: boolean;
  isError: boolean;
  errorMessage: string | null;
  showNoChanges: boolean;
}

export function SuggestionBox({
  text,
  isStreaming,
  isError,
  errorMessage,
  showNoChanges,
}: SuggestionBoxProps): React.ReactElement {
  const baseStyle: React.CSSProperties = {
    background: '#f1f9f6',
    borderLeft: '2px solid #2C8475',
    padding: '8px',
    minHeight: '48px',
    maxHeight: '260px',
    overflowY: 'auto' as const,
    fontSize: '13px',
    lineHeight: '1.5',
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    wordBreak: 'break-word' as const,
    whiteSpace: 'pre-wrap' as const,
    boxSizing: 'border-box' as const,
  };

  if (isError) {
    return React.createElement(
      'div',
      { style: { ...baseStyle, color: '#A32D2D' } },
      errorMessage ?? 'An error occurred. Please try again.',
    );
  }

  if (showNoChanges) {
    return React.createElement(
      'div',
      { style: baseStyle },
      React.createElement(
        'span',
        { style: { color: '#2C8475', fontSize: '11px', fontWeight: 500 } },
        'No changes needed',
      ),
    );
  }

  return React.createElement(
    'div',
    { style: { ...baseStyle, color: '#0b0b0b' } },
    text,
    isStreaming
      ? React.createElement('span', {
          'aria-hidden': true,
          style: {
            display: 'inline-block',
            width: '6px',
            height: '12px',
            background: '#2C8475',
            marginLeft: '2px',
            verticalAlign: 'text-bottom',
            animation: 'easyfix-blink 0.8s step-end infinite',
          },
        })
      : null,
  );
}
