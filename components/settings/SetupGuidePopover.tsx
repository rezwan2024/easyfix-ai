import React, { useEffect, useRef, useState } from 'react';

export interface SetupGuideContent {
  title: string;
  steps: string[];
  linkHref: string;
  linkLabel: string;
}

export function SetupGuidePopover({ title, steps, linkHref, linkLabel }: SetupGuideContent) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function handleOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function handleEscape(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  return (
    <div style={{ position: 'relative' }} ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        style={{
          background: 'none',
          border: 'none',
          padding: 0,
          fontSize: 12,
          fontWeight: 500,
          color: '#2C8475',
          cursor: 'pointer',
          fontFamily: 'inherit',
        }}
      >
        Setup guide
      </button>
      {open && (
        <div
          style={{
            position: 'absolute',
            right: 0,
            top: '100%',
            marginTop: 6,
            width: 260,
            background: '#ffffff',
            border: '0.5px solid rgba(11,11,11,0.10)',
            borderRadius: 10,
            boxShadow: '0 8px 24px rgba(0,0,0,0.12), 0 2px 6px rgba(0,0,0,0.08)',
            padding: 12,
            zIndex: 10,
            boxSizing: 'border-box',
          }}
        >
          <p style={{ fontSize: 12, fontWeight: 500, color: '#0b0b0b', margin: '0 0 8px' }}>
            {title}
          </p>
          <ol style={{ margin: 0, paddingLeft: 16, display: 'flex', flexDirection: 'column', gap: 4 }}>
            {steps.map((step, i) => (
              <li key={i} style={{ fontSize: 12, color: '#52514e', lineHeight: 1.4 }}>
                {step}
              </li>
            ))}
          </ol>
          <a
            href={linkHref}
            target="_blank"
            rel="noreferrer"
            style={{
              display: 'inline-block',
              marginTop: 10,
              fontSize: 12,
              fontWeight: 500,
              color: '#2C8475',
            }}
          >
            {linkLabel} →
          </a>
        </div>
      )}
    </div>
  );
}
