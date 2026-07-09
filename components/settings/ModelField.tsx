import React from 'react';
import { modelsForProvider, ModelId, Provider } from '../../lib/storage';

interface Props {
  value: ModelId;
  provider: Provider;
  onChange: (val: ModelId) => void;
}

export function ModelField({ value, provider, onChange }: Props) {
  return (
    <div style={{ marginBottom: 24 }}>
      <label
        style={{
          display: 'block',
          fontSize: 13,
          fontWeight: 500,
          color: '#0b0b0b',
          marginBottom: 6,
        }}
      >
        Default model
      </label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as ModelId)}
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
        {modelsForProvider(provider).map((m) => (
          <option key={m.id} value={m.id}>
            {m.label}
          </option>
        ))}
      </select>
    </div>
  );
}
