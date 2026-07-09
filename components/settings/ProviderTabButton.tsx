import React, { useRef, useState } from 'react';
import { PROVIDER_SELECT_ID } from './ProviderField';

interface Props {
  /** Unique per usage site (e.g. `tab-anthropic`, `counter-anthropic`) — scopes the tooltip's DOM id. */
  id: string;
  label: string;
  isActive: boolean;
  /** 'tab': the larger provider-tabs row. 'pill': the smaller Request counter row. */
  variant: 'tab' | 'pill';
}

const TOOLTIP_MESSAGE = 'Change your AI provider above to switch tabs';
// Fixed rather than 'max-content' so the clamping math below has a known width to work
// with — comfortably fits the (short, constant) message on one line at 11px.
const TOOLTIP_WIDTH = 260;
const EDGE_MARGIN = 8;

const SIZES: Record<Props['variant'], { fontSize: number; padding: string; borderRadius: number }> = {
  tab: { fontSize: 13, padding: '7px 16px', borderRadius: 8 },
  pill: { fontSize: 12, padding: '5px 12px', borderRadius: 6 },
};

/**
 * A provider-scoped tab/pill button that's only clickable when it matches the currently
 * selected provider — inactive ones are muted, explain why via a hover tooltip, and clicking
 * them focuses + scrolls to the "Select AI Provider" dropdown instead of switching directly.
 * Used by both the main provider tabs row and the Request counter's provider row so that
 * "only the dropdown changes the active provider" behavior isn't duplicated in two places.
 */
export function ProviderTabButton({ id, label, isActive, variant }: Props) {
  const [hovered, setHovered] = useState(false);
  // Tooltip's horizontal offset from its own (relatively-positioned) wrapper, in px — replaces
  // a plain `left: 50%` centering so it can be clamped to stay inside the nearest modal card
  // instead of bleeding past its right/left edge when the hovered tab sits near that edge.
  const [tooltipOffset, setTooltipOffset] = useState(0);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const showTooltip = !isActive && hovered;
  const size = SIZES[variant];

  function handleClick(): void {
    const select = document.getElementById(PROVIDER_SELECT_ID);
    select?.focus();
    select?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function handleMouseEnter(): void {
    if (isActive) return;
    setHovered(true);

    const btnRect = wrapperRef.current?.getBoundingClientRect();
    if (!btnRect) return;

    // Clamp against the nearest modal card if there is one (so the tooltip never bleeds past
    // the visible white card onto the backdrop); otherwise just stay within the viewport.
    const cardEl = wrapperRef.current?.closest('[data-modal-card]');
    const bounds = cardEl
      ? cardEl.getBoundingClientRect()
      : { left: 0, right: window.innerWidth };

    const minLeft = bounds.left + EDGE_MARGIN;
    const maxLeft = bounds.right - EDGE_MARGIN - TOOLTIP_WIDTH;
    const centeredLeft = btnRect.left + btnRect.width / 2 - TOOLTIP_WIDTH / 2;
    const clampedLeft = Math.min(Math.max(centeredLeft, minLeft), maxLeft);

    setTooltipOffset(clampedLeft - btnRect.left);
  }

  return (
    <div
      ref={wrapperRef}
      style={{ position: 'relative', flexShrink: 0 }}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={() => setHovered(false)}
    >
      <button
        type="button"
        onClick={isActive ? undefined : handleClick}
        aria-disabled={!isActive}
        aria-describedby={showTooltip ? `provider-tab-tooltip-${id}` : undefined}
        style={{
          fontSize: size.fontSize,
          fontWeight: 500,
          padding: size.padding,
          border: isActive ? '0.5px solid #2C8475' : '0.5px solid rgba(11,11,11,0.08)',
          borderRadius: size.borderRadius,
          background: isActive ? '#f1f9f6' : '#f5f4f2',
          color: isActive ? '#2C8475' : '#b0ada8',
          cursor: isActive ? 'pointer' : 'not-allowed',
          fontFamily: 'inherit',
          whiteSpace: 'nowrap',
        }}
      >
        {label}
      </button>
      {showTooltip && (
        <div
          id={`provider-tab-tooltip-${id}`}
          role="tooltip"
          style={{
            position: 'absolute',
            top: '100%',
            left: tooltipOffset,
            marginTop: 6,
            width: TOOLTIP_WIDTH,
            whiteSpace: 'nowrap',
            background: '#1a1a1a',
            color: 'white',
            fontSize: 11,
            lineHeight: 1.4,
            textAlign: 'center',
            borderRadius: 6,
            padding: '6px 8px',
            zIndex: 9999,
            boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
            pointerEvents: 'none',
            boxSizing: 'border-box',
          }}
        >
          {TOOLTIP_MESSAGE}
        </div>
      )}
    </div>
  );
}
