import React, { useState } from 'react';
import { Modal } from './Modal';

interface ProviderInfo {
  name: string;
  free: boolean;
  badgeLabel: string;
  detail: string;
  keyHref: string;
}

const PROVIDERS: ProviderInfo[] = [
  {
    name: 'Google Gemini',
    free: true,
    badgeLabel: 'Free tier available',
    detail: 'Gemini 2.5 Flash: ~250 req/day, Gemini 2.5 Flash Lite: ~1,000 req/day.',
    keyHref: 'https://aistudio.google.com/apikey',
  },
  {
    name: 'OpenRouter',
    free: true,
    badgeLabel: 'Free models, no credit card',
    detail: '200 req/day on free models.',
    keyHref: 'https://openrouter.ai/keys',
  },
  {
    name: 'DeepSeek',
    free: true,
    badgeLabel: '5M free tokens on signup',
    detail: 'Servers based in China.',
    keyHref: 'https://platform.deepseek.com/',
  },
  {
    name: 'OpenAI',
    free: false,
    badgeLabel: 'Paid only',
    detail: '',
    keyHref: 'https://platform.openai.com/',
  },
  {
    name: 'Anthropic',
    free: false,
    badgeLabel: 'Paid only',
    detail: '',
    keyHref: 'https://console.anthropic.com/settings/keys',
  },
  {
    name: 'Grok (xAI)',
    free: false,
    badgeLabel: 'Paid only',
    detail: 'Free $25 signup credit.',
    keyHref: 'https://console.x.ai/',
  },
];

function ProviderOptionsModal({ onClose }: { onClose: () => void }) {
  return (
    <Modal title="AI Provider Options" onClose={onClose}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {PROVIDERS.map((p) => (
          <div key={p.name} style={{ paddingBottom: 12, borderBottom: '0.5px solid rgba(11,11,11,0.08)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
              <span style={{ fontSize: 13, fontWeight: 500, color: '#0b0b0b' }}>{p.name}</span>
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 500,
                  padding: '2px 8px',
                  borderRadius: 999,
                  background: p.free ? '#f1f9f6' : '#f0f0f0',
                  color: p.free ? '#2C8475' : '#52514e',
                }}
              >
                {p.free ? '🆓' : '💳'} {p.badgeLabel}
              </span>
            </div>
            {p.detail && (
              <p style={{ fontSize: 12, color: '#898781', lineHeight: 1.4, margin: '0 0 4px' }}>
                {p.detail}
              </p>
            )}
            <a
              href={p.keyHref}
              target="_blank"
              rel="noreferrer"
              style={{ fontSize: 12, fontWeight: 500, color: '#2C8475' }}
            >
              Get key →
            </a>
          </div>
        ))}
      </div>
    </Modal>
  );
}

export function ApiKeyInfoNotice() {
  const [open, setOpen] = useState(false);

  return (
    <div style={{ marginBottom: 28 }}>
      <p style={{ fontSize: 12, color: '#52514e', lineHeight: 1.5, margin: 0 }}>
        You need to connect your own API key.{' '}
        <button
          type="button"
          onClick={() => setOpen(true)}
          style={{
            background: 'none',
            border: 'none',
            padding: 0,
            font: 'inherit',
            fontSize: 12,
            fontWeight: 500,
            color: '#2C8475',
            textDecoration: 'underline',
            cursor: 'pointer',
          }}
        >
          See free & paid API providers →
        </button>
      </p>
      {open && <ProviderOptionsModal onClose={() => setOpen(false)} />}
    </div>
  );
}
