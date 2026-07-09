import React, { useState } from 'react';
import {
  RequestRecord,
  Provider,
  GeminiTier,
  getTodayCount,
  getCountInRange,
  getTodayTokens,
  getTokensInRange,
} from '../../lib/storage';
import { ProviderTabButton } from './ProviderTabButton';
import { Modal } from './Modal';

interface Props {
  records: RequestRecord[];
  defaultProvider: Provider;
  geminiTier: GeminiTier;
  onGeminiTierChange: (tier: GeminiTier) => void;
}

// Pricing per 1M tokens ($/1M) — cost range spans the cheapest → most expensive model per provider
const PRICING: Record<
  Provider,
  { min: { input: number; output: number }; max: { input: number; output: number }; minLabel: string; maxLabel: string }
> = {
  gemini: {
    min: { input: 0.10, output: 0.40 },
    max: { input: 0.30, output: 2.50 },
    minLabel: '2.5 Flash Lite',
    maxLabel: '2.5 Flash',
  },
  anthropic: {
    min: { input: 1.00, output: 5.00 },
    max: { input: 5.00, output: 25.00 },
    minLabel: 'Haiku',
    maxLabel: 'Opus',
  },
  openai: {
    min: { input: 0.15, output: 0.60 },
    max: { input: 2.50, output: 10.00 },
    minLabel: 'GPT-4o Mini',
    maxLabel: 'GPT-4o',
  },
  deepseek: {
    min: { input: 0.14, output: 0.28 },
    max: { input: 0.435, output: 0.87 },
    minLabel: 'V4 Flash',
    maxLabel: 'V4 Pro',
  },
  // All OpenRouter models offered here are the free (":free") tier — always $0, so this
  // entry only exists to satisfy Record<Provider, ...> completeness; CostBadge and the
  // bottom note both special-case 'openrouter' before ever reading these numbers.
  openrouter: {
    min: { input: 0, output: 0 },
    max: { input: 0, output: 0 },
    minLabel: 'Free',
    maxLabel: 'Free',
  },
  grok: {
    min: { input: 0.20, output: 0.50 },
    max: { input: 1.25, output: 2.50 },
    minLabel: '4.1 Fast',
    maxLabel: '4.3',
  },
};

function calcCost(inputTokens: number, outputTokens: number, tier: { input: number; output: number }): number {
  return (inputTokens / 1_000_000) * tier.input + (outputTokens / 1_000_000) * tier.output;
}

function formatCost(n: number): string {
  if (n < 0.001) return '<$0.001';
  if (n < 0.01)  return `$${n.toFixed(3)}`;
  if (n < 1)     return `$${n.toFixed(2)}`;
  return `$${n.toFixed(2)}`;
}

function formatTokens(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000)     return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

function todayStr(): string {
  return new Date().toISOString().slice(0, 10);
}

function daysAgo(n: number): string {
  return new Date(Date.now() - n * 86400000).toISOString().slice(0, 10);
}

function CostBadge({
  inputTokens,
  outputTokens,
  provider,
  geminiTier,
}: { inputTokens: number; outputTokens: number; provider: Provider; geminiTier: GeminiTier }) {
  if (inputTokens === 0 && outputTokens === 0) return null;

  const badgeStyle: React.CSSProperties = {
    display: 'inline-block',
    fontSize: 11,
    color: '#2C8475',
    fontWeight: 500,
    background: '#f1f9f6',
    border: '0.5px solid #c7e4dc',
    borderRadius: 5,
    padding: '1px 6px',
    marginLeft: 6,
  };

  // Google's own rate-limit docs don't publish a fixed free-tier quota on the page itself
  // ("depends on your usage tier — check AI Studio"), and it's changed significantly before
  // (a 50-80% cut in Dec 2025). ~250-1,000 RPD is the best current estimate for these two
  // models, but treat it as a ballpark, not a guarantee — and don't estimate a dollar cost
  // that's actually $0.
  if (provider === 'gemini' && geminiTier === 'free') {
    return (
      <span style={badgeStyle} title="Free tier requests don't incur API charges. Roughly 250 (2.5 Flash) to 1,000 (2.5 Flash Lite) requests/day as of early 2026 — check your exact live quota at aistudio.google.com/rate-limit.">
        Free tier
      </span>
    );
  }

  // All OpenRouter models offered here are free (":free" tier) — always $0, no toggle needed.
  if (provider === 'openrouter') {
    return (
      <span style={badgeStyle} title="OpenRouter free models don't incur API charges. Limited to 200 requests/day per model.">
        Free
      </span>
    );
  }

  const tiers = PRICING[provider];
  const min = calcCost(inputTokens, outputTokens, tiers.min);
  const max = calcCost(inputTokens, outputTokens, tiers.max);

  return (
    <span style={badgeStyle} title={`Estimated cost range: ${tiers.minLabel} (cheapest) → ${tiers.maxLabel} (most expensive)`}>
      {formatCost(min)} – {formatCost(max)}
    </span>
  );
}

function Pill({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        fontSize: 12,
        fontWeight: 500,
        padding: '5px 12px',
        border: active ? '0.5px solid #2C8475' : '0.5px solid rgba(11,11,11,0.10)',
        borderRadius: 6,
        background: active ? '#f1f9f6' : 'white',
        color: active ? '#2C8475' : '#52514e',
        cursor: 'pointer',
        fontFamily: 'inherit',
      }}
    >
      {label}
    </button>
  );
}

export function RequestCounter({ records, defaultProvider, geminiTier, onGeminiTierChange }: Props) {
  // No independent tab state anymore — this row only ever displays the currently selected
  // provider; switching providers is done exclusively via the "Select AI Provider" dropdown.
  const provider = defaultProvider;
  const [open, setOpen] = useState(false);

  const todayDate = todayStr();
  const [from, setFrom] = useState(() => daysAgo(29));
  const [to, setTo] = useState(todayDate);

  const todayCount = getTodayCount(records, provider);
  const todayTokens = getTodayTokens(records, provider);
  const rangeCount = getCountInRange(records, from, to, provider);
  const rangeTokens = getTokensInRange(records, from, to, provider);

  const hasTokensToday = todayTokens.inputTokens > 0 || todayTokens.outputTokens > 0;
  const hasTokensRange = rangeTokens.inputTokens > 0 || rangeTokens.outputTokens > 0;

  const dateInputStyle: React.CSSProperties = {
    fontSize: 12,
    padding: '5px 8px',
    border: '0.5px solid rgba(11,11,11,0.10)',
    borderRadius: 8,
    outline: 'none',
    color: '#0b0b0b',
    fontFamily: 'inherit',
    cursor: 'pointer',
  };

  return (
    <div style={{ marginBottom: 24 }}>
      <p style={{ fontSize: 13, fontWeight: 500, color: '#0b0b0b', margin: 0 }}>
        Request counter{' '}
        <button
          type="button"
          onClick={() => setOpen(true)}
          style={{
            background: 'none',
            border: 'none',
            padding: 0,
            font: 'inherit',
            fontSize: 13,
            fontWeight: 500,
            color: '#2C8475',
            textDecoration: 'underline',
            cursor: 'pointer',
          }}
        >
          See usage & API costs →
        </button>
      </p>

      {open && (
        <Modal title="Usage & API Costs" onClose={() => setOpen(false)}>
          {/* Provider tabs — display-only; switching providers happens via the dropdown above */}
          <div style={{ display: 'flex', gap: 4, marginBottom: 10, overflowX: 'auto', paddingBottom: 4 }}>
            <ProviderTabButton id="counter-anthropic" label="Anthropic" isActive={provider === 'anthropic'} variant="pill" />
            <ProviderTabButton id="counter-gemini" label="Google Gemini" isActive={provider === 'gemini'} variant="pill" />
            <ProviderTabButton id="counter-openai" label="OpenAI" isActive={provider === 'openai'} variant="pill" />
            <ProviderTabButton id="counter-deepseek" label="DeepSeek" isActive={provider === 'deepseek'} variant="pill" />
            <ProviderTabButton id="counter-openrouter" label="OpenRouter" isActive={provider === 'openrouter'} variant="pill" />
            <ProviderTabButton id="counter-grok" label="Grok" isActive={provider === 'grok'} variant="pill" />
          </div>

          {/* Gemini billing tier — we can't detect this from the API key alone, so it's self-reported */}
          {provider === 'gemini' && (
            <div style={{ display: 'flex', gap: 4, marginBottom: 10 }}>
              <Pill label="Free tier" active={geminiTier === 'free'} onClick={() => onGeminiTierChange('free')} />
              <Pill label="Pay-as-you-go" active={geminiTier === 'payg'} onClick={() => onGeminiTierChange('payg')} />
            </div>
          )}

          {/* Today */}
          <div style={{ marginBottom: 4 }}>
            <span style={{ fontSize: 28, fontWeight: 600, color: '#2C8475' }}>{todayCount}</span>
            <span style={{ fontSize: 13, color: '#898781', marginLeft: 6 }}>requests today</span>
          </div>
          {hasTokensToday && (
            <p style={{ fontSize: 12, color: '#898781', margin: '0 0 10px' }}>
              {formatTokens(todayTokens.inputTokens + todayTokens.outputTokens)} tokens
              &nbsp;({formatTokens(todayTokens.inputTokens)} in / {formatTokens(todayTokens.outputTokens)} out)
              <CostBadge inputTokens={todayTokens.inputTokens} outputTokens={todayTokens.outputTokens} provider={provider} geminiTier={geminiTier} />
            </p>
          )}

          {/* Date range picker */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: hasTokensToday ? 0 : 10 }}>
            <input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} style={dateInputStyle} />
            <span style={{ fontSize: 12, color: '#898781' }}>to</span>
            <input type="date" value={to} min={from} max={todayDate} onChange={(e) => setTo(e.target.value)} style={dateInputStyle} />
          </div>

          {/* Range totals */}
          <p style={{ fontSize: 13, color: '#0b0b0b', margin: '8px 0 0' }}>
            {rangeCount} request{rangeCount !== 1 ? 's' : ''} in selected range
          </p>
          {hasTokensRange && (
            <p style={{ fontSize: 12, color: '#898781', margin: '4px 0 0' }}>
              {formatTokens(rangeTokens.inputTokens + rangeTokens.outputTokens)} tokens
              &nbsp;({formatTokens(rangeTokens.inputTokens)} in / {formatTokens(rangeTokens.outputTokens)} out)
              <CostBadge inputTokens={rangeTokens.inputTokens} outputTokens={rangeTokens.outputTokens} provider={provider} geminiTier={geminiTier} />
            </p>
          )}

          <p style={{ fontSize: 11, color: '#b0ada8', margin: '6px 0 0' }}>
            {provider === 'gemini' && geminiTier === 'free'
              ? 'Free tier requests are $0. 2.5 Flash: ~250 req/day, 2.5 Flash Lite: ~1,000 req/day — check your live quota at aistudio.google.com/rate-limit.'
              : provider === 'openrouter'
              ? 'All OpenRouter models here are free — $0, limited to 200 requests/day per model.'
              : `Cost range: ${PRICING[provider].minLabel} (min) → ${PRICING[provider].maxLabel} (max)`}
          </p>
        </Modal>
      )}
    </div>
  );
}
