import React, { useState } from 'react';
import type { TestConnectionResponse } from '../../lib/messaging';
import type { Provider } from '../../lib/storage';
import { SetupGuidePopover, type SetupGuideContent } from './SetupGuidePopover';

export type TestStatus = 'idle' | 'loading' | 'ok' | 'error';

interface Props {
  label: string;
  placeholder: string;
  helperText: string;
  provider: Provider;
  value: string;
  onChange: (val: string) => void;
  setupGuide: SetupGuideContent;
  // Connection-test status is owned by the parent (keyed per provider there) rather than
  // local state here — this component only ever renders one provider's tab at a time in the
  // same tree position, so local state would silently carry over to whichever provider tab
  // is switched to next instead of resetting or showing that tab's own last result.
  status: TestStatus;
  message: string;
  onStatusChange: (status: TestStatus, message: string) => void;
}

export function ApiKeyField({ label, placeholder, helperText, provider, value, onChange, setupGuide, status, message, onStatusChange }: Props) {
  const [show, setShow] = useState(false);

  async function handleTest() {
    if (!value.trim()) return;
    onStatusChange('loading', '');
    try {
      const response = await chrome.runtime.sendMessage({
        type: 'TEST_CONNECTION',
        apiKey: value.trim(),
        provider,
      }) as TestConnectionResponse;
      if (response.success) {
        onStatusChange('ok', 'Connection successful');
      } else {
        onStatusChange('error', response.error ?? 'Connection failed');
      }
    } catch {
      onStatusChange('error', 'Could not reach background worker');
    }
  }

  const statusColor =
    status === 'ok' ? '#15803D' : status === 'error' ? '#A32D2D' : '#898781';

  return (
    <div style={{ marginBottom: 24 }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'baseline',
          justifyContent: 'space-between',
          gap: 8,
          marginBottom: 6,
        }}
      >
        <label style={{ fontSize: 13, fontWeight: 500, color: '#0b0b0b' }}>
          {label}
        </label>
        <SetupGuidePopover {...setupGuide} />
      </div>
      <div style={{ display: 'flex', gap: 8 }}>
        <div style={{ position: 'relative', flex: 1 }}>
          <input
            type={show ? 'text' : 'password'}
            value={value}
            onChange={(e) => {
              onChange(e.target.value);
              onStatusChange('idle', '');
            }}
            placeholder={placeholder}
            autoComplete="off"
            spellCheck={false}
            style={{
              width: '100%',
              fontSize: 13,
              padding: '7px 64px 7px 10px',
              border: '0.5px solid rgba(11,11,11,0.10)',
              borderRadius: 8,
              outline: 'none',
              color: '#0b0b0b',
              boxSizing: 'border-box',
              fontFamily: 'inherit',
            }}
          />
          <button
            type="button"
            onClick={() => setShow((s) => !s)}
            aria-label={show ? 'Hide API key' : 'Show API key'}
            style={{
              position: 'absolute',
              right: 8,
              top: '50%',
              transform: 'translateY(-50%)',
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              color: '#898781',
              fontSize: 12,
              fontFamily: 'inherit',
              padding: '2px 4px',
            }}
          >
            {show ? 'Hide' : 'Show'}
          </button>
        </div>
        <button
          type="button"
          disabled={!value.trim() || status === 'loading'}
          onClick={handleTest}
          style={{
            flexShrink: 0,
            fontSize: 13,
            padding: '7px 12px',
            border: '0.5px solid rgba(11,11,11,0.10)',
            borderRadius: 8,
            background: 'white',
            color: !value.trim() || status === 'loading' ? '#898781' : '#0b0b0b',
            cursor: !value.trim() || status === 'loading' ? 'not-allowed' : 'pointer',
            fontFamily: 'inherit',
            whiteSpace: 'nowrap',
          }}
        >
          {status === 'loading' ? 'Testing…' : 'Test connection'}
        </button>
      </div>
      {message && (
        <p style={{ fontSize: 12, color: statusColor, margin: '4px 0 0' }}>
          {message}
        </p>
      )}
      {!message && (
        <p style={{ fontSize: 12, color: '#898781', margin: '4px 0 0' }}>
          {helperText}
        </p>
      )}
    </div>
  );
}
