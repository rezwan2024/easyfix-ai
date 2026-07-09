import React, { StrictMode, useState, useEffect, useCallback } from 'react';
import { createRoot } from 'react-dom/client';
import './settings.css';
import {
  getSettings,
  saveSettings,
  getRequestRecords,
  modelsForProvider,
  resolveDefaultModel,
  Settings,
  ModelId,
  Provider,
  RequestRecord,
} from '../../lib/storage';
import { ApiKeyField, TestStatus } from '../../components/settings/ApiKeyField';
import { ApiKeyInfoNotice } from '../../components/settings/ApiKeyInfoNotice';
import { ProviderField } from '../../components/settings/ProviderField';
import { ProviderTabs } from '../../components/settings/ProviderTabs';
import { ModelField } from '../../components/settings/ModelField';
import { LanguageField } from '../../components/settings/LanguageField';
import { RequestCounter } from '../../components/settings/RequestCounter';
import { SystemPromptField } from '../../components/settings/SystemPromptField';

function SettingsApp() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [records, setRecords] = useState<RequestRecord[]>([]);
  const [saving, setSaving] = useState(false);
  const [toastVisible, setToastVisible] = useState(false);
  // Which provider's section is currently displayed. Starts in sync with the saved
  // defaultProvider, follows it on every change, but the user can click a tab to
  // browse the other provider's settings without that changing the actual default.
  const [activeTab, setActiveTab] = useState<Provider>('anthropic');

  // Connection-test result per provider — keyed here (rather than local state inside
  // ApiKeyField) so each tab keeps its own status/message independently: switching tabs
  // never bleeds one provider's result into another, and switching back to a
  // previously-tested tab still shows that tab's own last result, all without a reload.
  const [connectionStatus, setConnectionStatus] = useState<Record<Provider, { status: TestStatus; message: string }>>({
    anthropic: { status: 'idle', message: '' },
    gemini: { status: 'idle', message: '' },
    openai: { status: 'idle', message: '' },
    deepseek: { status: 'idle', message: '' },
    openrouter: { status: 'idle', message: '' },
    grok: { status: 'idle', message: '' },
  });

  const setStatusFor = useCallback((provider: Provider, status: TestStatus, message: string) => {
    setConnectionStatus((prev) => ({ ...prev, [provider]: { status, message } }));
  }, []);

  useEffect(() => {
    Promise.all([getSettings(), getRequestRecords()]).then(([s, r]) => {
      // Self-heal a stale defaultModel left over from before provider-scoped filtering
      // existed (e.g. defaultProvider: anthropic but defaultModel: a gemini id).
      const healedModel = resolveDefaultModel(s);
      if (healedModel !== s.defaultModel) {
        s = { ...s, defaultModel: healedModel };
        saveSettings({ defaultModel: healedModel });
      }
      setSettings(s);
      setActiveTab(s.defaultProvider);
      setRecords(r);
    });
  }, []);

  // Requests made elsewhere (e.g. via the popup, in another tab) while this Settings
  // page stays open update `requestRecords` in storage but not this page's `records`
  // state — without this, the Request counter only reflects reality after a manual
  // reload. Refresh it live whenever storage actually changes.
  useEffect(() => {
    function handleStorageChange(changes: Record<string, chrome.storage.StorageChange>, area: string) {
      if (area !== 'local' || !changes.requestRecords) return;
      getRequestRecords().then(setRecords);
    }
    chrome.storage.onChanged.addListener(handleStorageChange);
    return () => chrome.storage.onChanged.removeListener(handleStorageChange);
  }, []);

  const patch = useCallback(<K extends keyof Settings>(key: K, val: Settings[K]) => {
    setSettings((prev) => prev ? { ...prev, [key]: val } : prev);
  }, []);

  // Switching provider auto-selects that provider's first model, switches the active
  // tab to match, and persists both immediately so defaultProvider/defaultModel can
  // never mismatch in storage — Popup and RequestCounter read them directly from storage.
  const handleProviderChange = useCallback((val: Provider) => {
    const defaultModel = modelsForProvider(val)[0]?.id;
    setSettings((prev) => prev ? { ...prev, defaultProvider: val, defaultModel: defaultModel ?? prev.defaultModel } : prev);
    setActiveTab(val);
    saveSettings({ defaultProvider: val, ...(defaultModel ? { defaultModel } : {}) });
  }, []);

  // Picking a model from a tab's Default model dropdown makes that tab's provider the
  // default too (mirrors the popup's "selecting a model auto-sets active provider").
  const handleModelSelect = useCallback((tabProvider: Provider, model: ModelId) => {
    setSettings((prev) => prev ? { ...prev, defaultProvider: tabProvider, defaultModel: model } : prev);
    saveSettings({ defaultProvider: tabProvider, defaultModel: model });
  }, []);

  async function handleSave() {
    if (!settings) return;
    setSaving(true);
    await saveSettings(settings);
    setSaving(false);
    setToastVisible(true);
    setTimeout(() => setToastVisible(false), 2500);
  }

  if (!settings) {
    return (
      <div
        style={{
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          height: '100vh',
          color: '#898781',
          fontSize: 13,
        }}
      >
        Loading…
      </div>
    );
  }

  // Default model displayed for a tab: the real saved default when this tab IS the
  // default provider, otherwise that provider's first model (a neutral starting point
  // for "just browsing" — picking one commits it via handleModelSelect).
  const modelForTab = (tabProvider: Provider): ModelId =>
    settings.defaultProvider === tabProvider
      ? settings.defaultModel
      : modelsForProvider(tabProvider)[0].id;

  return (
    <div
      style={{
        maxWidth: 560,
        margin: '0 auto',
        padding: '32px 24px 48px',
      }}
    >
      {/* Header */}
      <div style={{ marginBottom: 16 }}>
        <h1
          style={{
            fontSize: 20,
            fontWeight: 600,
            color: '#0b0b0b',
            margin: '0 0 4px',
          }}
        >
          EasyFix AI: Grammar Checker & Writing Tone Assistant
        </h1>
        <p style={{ fontSize: 13, color: '#898781', margin: 0 }}>Settings</p>
      </div>

      {/* Divider */}
      <hr
        style={{
          border: 'none',
          borderTop: '0.5px solid rgba(11,11,11,0.10)',
          marginBottom: 16,
        }}
      />

      {/* Global: info notice — what to expect from each provider's API key */}
      <ApiKeyInfoNotice />

      {/* Global: default provider + default translate language, side by side */}
      <div style={{ display: 'flex', gap: 16 }}>
        <div style={{ flex: 1 }}>
          <ProviderField
            value={settings.defaultProvider}
            onChange={handleProviderChange}
          />
        </div>
        <div style={{ flex: 1 }}>
          <LanguageField
            value={settings.defaultLanguage}
            onChange={(val) => patch('defaultLanguage', val)}
          />
        </div>
      </div>

      {/* Per-provider sections */}
      <ProviderTabs active={activeTab} />

      {activeTab === 'anthropic' ? (
        <React.Fragment>
          <ApiKeyField
            label="Anthropic API Key"
            placeholder="sk-ant-..."
            helperText="Your key is stored locally and never shared. Get one at console.anthropic.com."
            provider="anthropic"
            value={settings.apiKey}
            onChange={(val) => patch('apiKey', val)}
            status={connectionStatus.anthropic.status}
            message={connectionStatus.anthropic.message}
            onStatusChange={(status, message) => setStatusFor('anthropic', status, message)}
            setupGuide={{
              title: 'Get an Anthropic API key',
              steps: [
                'Go to the Anthropic Console.',
                'Sign in or create an account.',
                'Open Settings → API Keys.',
                'Click "Create Key" and add billing if prompted.',
                'Copy the key and paste it here.',
              ],
              linkHref: 'https://console.anthropic.com/settings/keys',
              linkLabel: 'Open Anthropic Console',
            }}
          />

          <ModelField
            value={modelForTab('anthropic')}
            provider="anthropic"
            onChange={(val: ModelId) => handleModelSelect('anthropic', val)}
          />

          <RequestCounter records={records} defaultProvider="anthropic" geminiTier={settings.geminiTier} onGeminiTierChange={(t) => patch('geminiTier', t)} />
        </React.Fragment>
      ) : activeTab === 'gemini' ? (
        <React.Fragment>
          <ApiKeyField
            label="Google Gemini API Key"
            placeholder="AIza..."
            helperText="Your key is stored locally and never shared. Get your key at aistudio.google.com."
            provider="gemini"
            value={settings.geminiApiKey}
            onChange={(val) => patch('geminiApiKey', val)}
            status={connectionStatus.gemini.status}
            message={connectionStatus.gemini.message}
            onStatusChange={(status, message) => setStatusFor('gemini', status, message)}
            setupGuide={{
              title: 'Get a Gemini API key',
              steps: [
                'Go to Google AI Studio.',
                'Sign in with your Google account.',
                'Click "Create API key".',
                'Select or create a Google Cloud project.',
                'Copy the key and paste it here.',
              ],
              linkHref: 'https://aistudio.google.com/apikey',
              linkLabel: 'Open Google AI Studio',
            }}
          />

          <ModelField
            value={modelForTab('gemini')}
            provider="gemini"
            onChange={(val: ModelId) => handleModelSelect('gemini', val)}
          />

          <RequestCounter records={records} defaultProvider="gemini" geminiTier={settings.geminiTier} onGeminiTierChange={(t) => patch('geminiTier', t)} />
        </React.Fragment>
      ) : activeTab === 'openai' ? (
        <React.Fragment>
          <ApiKeyField
            label="OpenAI API Key"
            placeholder="sk-..."
            helperText="Your key is stored locally and never shared. Get your key at platform.openai.com."
            provider="openai"
            value={settings.openaiApiKey}
            onChange={(val) => patch('openaiApiKey', val)}
            status={connectionStatus.openai.status}
            message={connectionStatus.openai.message}
            onStatusChange={(status, message) => setStatusFor('openai', status, message)}
            setupGuide={{
              title: 'Get an OpenAI API key',
              steps: [
                'Go to the OpenAI Platform.',
                'Sign in or create an account.',
                'Open Settings → API keys.',
                'Click "Create new secret key" and add billing if prompted.',
                'Copy the key and paste it here.',
              ],
              linkHref: 'https://platform.openai.com/',
              linkLabel: 'Open OpenAI Platform',
            }}
          />

          <ModelField
            value={modelForTab('openai')}
            provider="openai"
            onChange={(val: ModelId) => handleModelSelect('openai', val)}
          />

          <RequestCounter records={records} defaultProvider="openai" geminiTier={settings.geminiTier} onGeminiTierChange={(t) => patch('geminiTier', t)} />
        </React.Fragment>
      ) : activeTab === 'deepseek' ? (
        <React.Fragment>
          <ApiKeyField
            label="DeepSeek API Key"
            placeholder="sk-..."
            helperText="Your key is stored locally and never shared. Get your key at platform.deepseek.com."
            provider="deepseek"
            value={settings.deepseekApiKey}
            onChange={(val) => patch('deepseekApiKey', val)}
            status={connectionStatus.deepseek.status}
            message={connectionStatus.deepseek.message}
            onStatusChange={(status, message) => setStatusFor('deepseek', status, message)}
            setupGuide={{
              title: 'Get a DeepSeek API key',
              steps: [
                'Go to the DeepSeek Platform.',
                'Sign in or create an account.',
                'Open API Keys.',
                'Click "Create new API key" and add billing if prompted.',
                'Copy the key and paste it here.',
              ],
              linkHref: 'https://platform.deepseek.com/',
              linkLabel: 'Open DeepSeek Platform',
            }}
          />

          <ModelField
            value={modelForTab('deepseek')}
            provider="deepseek"
            onChange={(val: ModelId) => handleModelSelect('deepseek', val)}
          />

          <RequestCounter records={records} defaultProvider="deepseek" geminiTier={settings.geminiTier} onGeminiTierChange={(t) => patch('geminiTier', t)} />
        </React.Fragment>
      ) : activeTab === 'openrouter' ? (
        <React.Fragment>
          <ApiKeyField
            label="OpenRouter API Key"
            placeholder="sk-or-v1-..."
            helperText="Your key is stored locally and never shared. Get your key at openrouter.ai/keys."
            provider="openrouter"
            value={settings.openrouterApiKey}
            onChange={(val) => patch('openrouterApiKey', val)}
            status={connectionStatus.openrouter.status}
            message={connectionStatus.openrouter.message}
            onStatusChange={(status, message) => setStatusFor('openrouter', status, message)}
            setupGuide={{
              title: 'Get an OpenRouter API key',
              steps: [
                'Go to the OpenRouter Keys page.',
                'Sign in or create an account (no credit card needed for free models).',
                'Click "Create Key".',
                'Copy the key and paste it here.',
              ],
              linkHref: 'https://openrouter.ai/keys',
              linkLabel: 'Open OpenRouter Keys',
            }}
          />

          <ModelField
            value={modelForTab('openrouter')}
            provider="openrouter"
            onChange={(val: ModelId) => handleModelSelect('openrouter', val)}
          />

          <RequestCounter records={records} defaultProvider="openrouter" geminiTier={settings.geminiTier} onGeminiTierChange={(t) => patch('geminiTier', t)} />
        </React.Fragment>
      ) : (
        <React.Fragment>
          <ApiKeyField
            label="Grok API Key"
            placeholder="xai-..."
            helperText="Your key is stored locally and never shared. Get your key at console.x.ai."
            provider="grok"
            value={settings.grokApiKey}
            onChange={(val) => patch('grokApiKey', val)}
            status={connectionStatus.grok.status}
            message={connectionStatus.grok.message}
            onStatusChange={(status, message) => setStatusFor('grok', status, message)}
            setupGuide={{
              title: 'Get a Grok (xAI) API key',
              steps: [
                'Go to the xAI Console.',
                'Sign in or create an account (free $25 signup credit).',
                'Open API Keys.',
                'Click "Create API key".',
                'Copy the key and paste it here.',
              ],
              linkHref: 'https://console.x.ai/',
              linkLabel: 'Open xAI Console',
            }}
          />

          <ModelField
            value={modelForTab('grok')}
            provider="grok"
            onChange={(val: ModelId) => handleModelSelect('grok', val)}
          />

          <RequestCounter records={records} defaultProvider="grok" geminiTier={settings.geminiTier} onGeminiTierChange={(t) => patch('geminiTier', t)} />
        </React.Fragment>
      )}

      {/* Global: system prompt */}
      <SystemPromptField
        value={settings.customSystemPrompt}
        onChange={(val) => patch('customSystemPrompt', val)}
      />

      {/* Save button */}
      <button
        type="button"
        onClick={handleSave}
        disabled={saving}
        style={{
          fontSize: 13,
          fontWeight: 500,
          padding: '9px 20px',
          background: saving ? '#52514e' : '#2C8475',
          color: 'white',
          border: 'none',
          borderRadius: 8,
          cursor: saving ? 'not-allowed' : 'pointer',
          fontFamily: 'inherit',
          transition: 'background 100ms',
        }}
      >
        {saving ? 'Saving…' : 'Save settings'}
      </button>

      {/* Success toast */}
      {toastVisible && (
        <div
          style={{
            position: 'fixed',
            bottom: 24,
            left: '50%',
            transform: 'translateX(-50%)',
            background: '#15803D',
            color: 'white',
            fontSize: 13,
            fontWeight: 500,
            padding: '8px 18px',
            borderRadius: 8,
            boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
            pointerEvents: 'none',
          }}
        >
          Settings saved
        </div>
      )}
    </div>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SettingsApp />
  </StrictMode>,
);
