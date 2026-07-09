import React from 'react';
import type { TabId } from '../../lib/messaging';

const TABS: { id: TabId; label: string }[] = [
  { id: 'improve', label: 'Improve' },
  { id: 'rephrase', label: 'Rephrase' },
  { id: 'shorten', label: 'Shorten' },
  { id: 'friendly', label: 'Friendly' },
  { id: 'formal', label: 'Formal' },
  { id: 'professional', label: 'Professional' },
  { id: 'empathy', label: 'Empathy' },
  { id: 'translate', label: 'Translate' },
];

interface TabsProps {
  activeTab: TabId;
  onTabChange: (tab: TabId) => void;
}

export function Tabs({ activeTab, onTabChange }: TabsProps): React.ReactElement {
  return React.createElement(
    'div',
    {
      style: {
        display: 'flex',
        flexDirection: 'row' as const,
        gap: '1px',
        flexWrap: 'nowrap' as const,
        alignItems: 'center',
        overflow: 'hidden',
      },
    },
    ...TABS.map((tab) =>
      React.createElement(TabButton, {
        key: tab.id,
        label: tab.label,
        isActive: tab.id === activeTab,
        onClick: () => onTabChange(tab.id),
      }),
    ),
  );
}

interface TabButtonProps {
  label: string;
  isActive: boolean;
  onClick: () => void;
}

function TabButton({ label, isActive, onClick }: TabButtonProps): React.ReactElement {
  const [hovered, setHovered] = React.useState(false);

  const style: React.CSSProperties = {
    padding: '2px 5px',
    fontSize: '11px',
    fontWeight: 500,
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    background: isActive ? '#2C8475' : hovered ? '#f0f0f0' : 'transparent',
    color: isActive ? '#ffffff' : '#0b0b0b',
    border: 'none',
    borderRadius: '5px',
    cursor: 'pointer',
    whiteSpace: 'nowrap' as const,
    lineHeight: '1.4',
    flexShrink: 0,
    outline: 'none',
    transition: 'background 100ms',
    userSelect: 'none' as const,
    margin: 0,
    display: 'inline-block',
    boxSizing: 'border-box' as const,
  };

  return React.createElement(
    'button',
    {
      style,
      onClick,
      onMouseEnter: () => setHovered(true),
      onMouseLeave: () => setHovered(false),
    },
    label,
  );
}
