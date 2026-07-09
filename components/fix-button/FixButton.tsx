import React from 'react';
import type { SerializedRect } from '../../lib/selection';

export interface FixButtonSelection {
  text: string;
  rect: SerializedRect;
}

interface FixButtonProps {
  selection: FixButtonSelection | null;
  onFixClick: (sel: FixButtonSelection) => void;
}

// Estimated pill height used for above/below flip decision.
// Actual height: 5px padding-top + 12px line-height + 5px padding-bottom = 22px + 2px safety = 24px.
// Use 28 to be safe against font scaling differences.
const PILL_HEIGHT = 28;
const OFFSET = 8;

export function FixButton({ selection, onFixClick }: FixButtonProps): React.ReactElement | null {
  const [hovered, setHovered] = React.useState(false);

  // Hooks must always be called — return null after, not before
  if (!selection) return null;

  const { rect } = selection;
  const showBelow = rect.top < PILL_HEIGHT + OFFSET;
  const top = showBelow ? rect.bottom + OFFSET : rect.top - PILL_HEIGHT - OFFSET;

  const buttonStyle: React.CSSProperties = {
    position: 'fixed',
    top: `${top}px`,
    left: `${rect.left}px`,
    zIndex: 2147483647,
    background: hovered ? '#333333' : '#1a1a1a',
    color: '#ffffff',
    border: 'none',
    borderRadius: '20px',
    padding: '5px 12px',
    fontSize: '12px',
    fontWeight: 500,
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '5px',
    lineHeight: '1',
    whiteSpace: 'nowrap',
    pointerEvents: 'auto',
    userSelect: 'none',
    boxShadow: '0 2px 8px rgba(0,0,0,0.3)',
    boxSizing: 'border-box',
    margin: 0,
    outline: 'none',
    transition: 'background 100ms',
    letterSpacing: 'normal',
    textDecoration: 'none',
  };

  return React.createElement(
    'button',
    {
      'data-testid': 'easyfix-fix-button',
      style: buttonStyle,
      onMouseEnter: () => setHovered(true),
      onMouseLeave: () => setHovered(false),
      onClick: () => onFixClick(selection),
    },
    React.createElement(WandIcon, null),
    'Fix',
  );
}

function WandIcon(): React.ReactElement {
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
      'aria-hidden': 'true',
      style: { flexShrink: 0 },
    },
    // Wand body (diagonal line)
    React.createElement('path', {
      d: 'm21.64 3.64-1.28-1.28a1.21 1.21 0 0 0-1.72 0L2.36 18.64a1.21 1.21 0 0 0 0 1.72l1.28 1.28a1.2 1.2 0 0 0 1.72 0L21.64 5.36a1.2 1.2 0 0 0 0-1.72',
    }),
    // Sparkles near wand tip
    React.createElement('path', { d: 'm14 7 3 3' }),
    React.createElement('path', { d: 'M5 6v4' }),
    React.createElement('path', { d: 'M19 14v4' }),
    React.createElement('path', { d: 'M10 2v2' }),
    React.createElement('path', { d: 'M7 8H3' }),
    React.createElement('path', { d: 'M21 16h-4' }),
    React.createElement('path', { d: 'M11 3H9' }),
  );
}
