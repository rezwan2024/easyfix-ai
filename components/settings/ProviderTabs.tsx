import React from 'react';
import type { Provider } from '../../lib/storage';
import { ProviderTabButton } from './ProviderTabButton';

interface Props {
  active: Provider;
}

const TABS: { id: Provider; label: string }[] = [
  { id: 'anthropic', label: 'Anthropic' },
  { id: 'gemini', label: 'Google Gemini' },
  { id: 'openai', label: 'OpenAI' },
  { id: 'deepseek', label: 'DeepSeek' },
  { id: 'openrouter', label: 'OpenRouter' },
  { id: 'grok', label: 'Grok' },
];

// Only the tab matching the currently selected provider is clickable/active — the other
// four are display-only, muted tabs (see ProviderTabButton for the shared hover-tooltip +
// click-to-focus behavior), so there's exactly one place that changes the active provider.
export function ProviderTabs({ active }: Props) {
  return (
    <div
      style={{
        display: 'flex',
        gap: 6,
        marginBottom: 20,
        overflowX: 'auto',
        // A little breathing room so the scrollbar doesn't sit flush against the tabs.
        paddingBottom: 4,
      }}
    >
      {TABS.map((tab) => (
        <ProviderTabButton
          key={tab.id}
          id={`tab-${tab.id}`}
          label={tab.label}
          isActive={tab.id === active}
          variant="tab"
        />
      ))}
    </div>
  );
}
