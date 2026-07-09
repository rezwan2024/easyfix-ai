import React from 'react';
import type { Provider } from '../../lib/storage';

// Shared with ProviderTabs.tsx so clicking a disabled (inactive) tab can focus + scroll to
// this exact <select> — kept as a single exported constant rather than a duplicated string.
export const PROVIDER_SELECT_ID = 'select-ai-provider';

interface Props {
  value: Provider;
  onChange: (val: Provider) => void;
}

export function ProviderField({ value, onChange }: Props) {
  return (
    <div style={{ marginBottom: 24 }}>
      <label
        htmlFor={PROVIDER_SELECT_ID}
        style={{
          display: 'block',
          fontSize: 13,
          fontWeight: 500,
          color: '#0b0b0b',
          marginBottom: 6,
        }}
      >
        Select AI Provider
      </label>
      <select
        id={PROVIDER_SELECT_ID}
        value={value}
        onChange={(e) => onChange(e.target.value as Provider)}
        style={{
          width: '100%',
          fontSize: 13,
          padding: '7px 10px',
          border: '0.5px solid rgba(11,11,11,0.10)',
          borderRadius: 8,
          background: 'white',
          color: '#0b0b0b',
          outline: 'none',
          fontFamily: 'inherit',
          cursor: 'pointer',
        }}
      >
        <option value="anthropic">Anthropic</option>
        <option value="gemini">Google Gemini</option>
        <option value="openai">OpenAI</option>
        <option value="deepseek">DeepSeek</option>
        <option value="openrouter">OpenRouter</option>
        <option value="grok">Grok</option>
      </select>
    </div>
  );
}
