import React, { useEffect, useRef } from 'react';

interface Props {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  /** Card width in px, clamped to the viewport. Defaults to a compact reading width. */
  maxWidth?: number;
}

/** Centered card over a dark backdrop — closes on the × button, an outside click, or Escape. */
export function Modal({ title, onClose, children, maxWidth = 480 }: Props) {
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (cardRef.current && !cardRef.current.contains(e.target as Node)) onClose();
    }
    function handleEscape(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [onClose]);

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.5)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000,
      }}
    >
      <div
        ref={cardRef}
        // Marks this element as the nearest "keep inside me" boundary for anything that needs
        // to clamp its own position against the modal (e.g. ProviderTabButton's tooltip).
        data-modal-card
        style={{
          position: 'relative',
          width: `min(${maxWidth}px, calc(100vw - 32px))`,
          maxHeight: 'calc(100vh - 64px)',
          // Deliberately not overflow: auto/hidden — that would clip any absolutely-positioned
          // descendant (e.g. ProviderTabButton's hover tooltip) the moment it extends past this
          // box, no matter its z-index. Content here is short enough in practice to not need
          // an internal scrollbar; visible keeps tooltips intact instead.
          overflow: 'visible',
          background: '#ffffff',
          borderRadius: 10,
          boxShadow: '0 8px 24px rgba(0,0,0,0.12), 0 2px 6px rgba(0,0,0,0.08)',
          padding: 20,
          boxSizing: 'border-box',
        }}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          style={{
            position: 'absolute',
            top: 12,
            right: 12,
            background: 'none',
            border: 'none',
            fontSize: 18,
            lineHeight: 1,
            color: '#898781',
            cursor: 'pointer',
            padding: 4,
          }}
        >
          ×
        </button>

        <h2 style={{ fontSize: 16, fontWeight: 500, color: '#0b0b0b', margin: '0 0 16px' }}>
          {title}
        </h2>

        {children}
      </div>
    </div>
  );
}
