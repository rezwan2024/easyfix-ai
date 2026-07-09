import React from 'react';
import { DEFAULT_SYSTEM_PROMPT } from '../../lib/storage';

interface Props {
  value: string;
  onChange: (val: string) => void;
}

export function SystemPromptField({ value, onChange }: Props) {
  return (
    <div style={{ marginBottom: 24 }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 6,
        }}
      >
        <label style={{ fontSize: 13, fontWeight: 500, color: '#0b0b0b' }}>
          Global custom system prompt
        </label>
        <button
          type="button"
          onClick={() => onChange(DEFAULT_SYSTEM_PROMPT)}
          style={{
            fontSize: 12,
            color: '#2C8475',
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            padding: 0,
            fontFamily: 'inherit',
            textDecoration: 'underline',
          }}
        >
          Reset to default
        </button>
      </div>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        rows={4}
        style={{
          width: '100%',
          fontSize: 13,
          padding: '8px 10px',
          border: '0.5px solid rgba(11,11,11,0.10)',
          borderRadius: 8,
          outline: 'none',
          color: '#0b0b0b',
          resize: 'vertical',
          fontFamily: 'inherit',
          lineHeight: 1.5,
          boxSizing: 'border-box',
        }}
      />
      <p style={{ fontSize: 12, color: '#898781', margin: '4px 0 0' }}>
        Write your own custom prompt to override the default. Applies to all AI requests.
      </p>
    </div>
  );
}
