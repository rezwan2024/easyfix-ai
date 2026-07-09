import React from 'react';
import { modelsForProvider } from '../../lib/storage';
import type { ModelId, Provider } from '../../lib/storage';

interface ModelDropdownProps {
  value: ModelId;
  onChange: (model: ModelId) => void;
  provider: Provider;
}

export function ModelDropdown({ value, onChange, provider }: ModelDropdownProps): React.ReactElement {
  const models = modelsForProvider(provider);

  return React.createElement(
    'select',
    {
      value,
      onChange: (e: React.ChangeEvent<HTMLSelectElement>) => onChange(e.target.value as ModelId),
      style: {
        fontSize: '10px',
        width: '78px',
        height: '22px',
        border: '0.5px solid rgba(11,11,11,0.20)',
        borderRadius: '5px',
        background: '#ffffff',
        color: '#0b0b0b',
        paddingLeft: '4px',
        paddingRight: '2px',
        cursor: 'pointer',
        outline: 'none',
        fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        flexShrink: 0,
        marginLeft: 'auto',
        boxSizing: 'border-box' as const,
      },
    },
    ...models.map((m) => React.createElement('option', { key: m.id, value: m.id }, m.label)),
  );
}
