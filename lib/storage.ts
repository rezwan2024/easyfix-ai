export const DEFAULT_SYSTEM_PROMPT =
  'You are a professional writing assistant. Help improve clarity, tone, and effectiveness of written communication. Keep responses concise, natural, and appropriate for the context.';

/** The old default, before the generic rewrite — kept only to migrate previously-saved values that were never actually customized. */
const LEGACY_DEFAULT_SYSTEM_PROMPT =
  'You are helping a customer support agent reply to a ticket. Keep responses professional and accurate.';

export type Provider = 'gemini' | 'anthropic' | 'openai' | 'deepseek' | 'openrouter' | 'grok';

export type ModelId =
  | 'gemini-2.5-flash'
  | 'gemini-2.5-flash-lite'
  | 'claude-haiku-4-5'
  | 'claude-sonnet-4-6'
  | 'claude-opus-4-7'
  | 'gpt-4o-mini'
  | 'gpt-4o'
  | 'deepseek-v4-flash'
  | 'deepseek-v4-pro'
  | 'openrouter/free'
  | 'meta-llama/llama-3.3-70b-instruct:free'
  | 'openai/gpt-oss-120b:free'
  | 'qwen/qwen3-coder:free'
  | 'google/gemma-4-31b-it:free'
  | 'nvidia/nemotron-3-ultra-550b-a55b:free'
  | 'poolside/laguna-m.1:free'
  | 'tencent/hy3:free'
  | 'grok-4.3'
  | 'grok-4.1-fast';

export const MODELS: { id: ModelId; label: string; provider: Provider }[] = [
  { id: 'claude-haiku-4-5', label: 'Claude Haiku 4.5', provider: 'anthropic' },
  { id: 'claude-sonnet-4-6', label: 'Claude Sonnet 4.6', provider: 'anthropic' },
  { id: 'claude-opus-4-7', label: 'Claude Opus 4.7', provider: 'anthropic' },
  { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash', provider: 'gemini' },
  { id: 'gemini-2.5-flash-lite', label: 'Gemini 2.5 Flash Lite', provider: 'gemini' },
  { id: 'gpt-4o-mini', label: 'GPT-4o Mini', provider: 'openai' },
  { id: 'gpt-4o', label: 'GPT-4o', provider: 'openai' },
  { id: 'deepseek-v4-flash', label: 'DeepSeek V4 Flash', provider: 'deepseek' },
  { id: 'deepseek-v4-pro', label: 'DeepSeek V4 Pro', provider: 'deepseek' },
  { id: 'openrouter/free', label: 'Auto - Best Free Model', provider: 'openrouter' },
  { id: 'meta-llama/llama-3.3-70b-instruct:free', label: 'Llama 3.3 70B', provider: 'openrouter' },
  { id: 'openai/gpt-oss-120b:free', label: 'GPT-OSS 120B', provider: 'openrouter' },
  { id: 'qwen/qwen3-coder:free', label: 'Qwen3 Coder 480B', provider: 'openrouter' },
  { id: 'google/gemma-4-31b-it:free', label: 'Gemma 4 31B', provider: 'openrouter' },
  { id: 'nvidia/nemotron-3-ultra-550b-a55b:free', label: 'NVIDIA Nemotron 550B', provider: 'openrouter' },
  { id: 'poolside/laguna-m.1:free', label: 'Poolside Laguna M.1', provider: 'openrouter' },
  { id: 'tencent/hy3:free', label: 'Hunyuan Hy3', provider: 'openrouter' },
  { id: 'grok-4.3', label: 'Grok 4.3', provider: 'grok' },
  { id: 'grok-4.1-fast', label: 'Grok 4.1 Fast', provider: 'grok' },
];

export function modelsForProvider(provider: Provider): { id: ModelId; label: string; provider: Provider }[] {
  return MODELS.filter((m) => m.provider === provider);
}

/** Returns settings.defaultModel if it belongs to settings.defaultProvider, otherwise the provider's first model. */
export function resolveDefaultModel(settings: Pick<Settings, 'defaultProvider' | 'defaultModel'>): ModelId {
  const providerModels = modelsForProvider(settings.defaultProvider);
  if (providerModels.some((m) => m.id === settings.defaultModel)) return settings.defaultModel;
  return providerModels[0]?.id ?? settings.defaultModel;
}

export type GeminiTier = 'free' | 'payg';

export interface Settings {
  apiKey: string;
  geminiApiKey: string;
  openaiApiKey: string;
  deepseekApiKey: string;
  openrouterApiKey: string;
  grokApiKey: string;
  defaultProvider: Provider;
  defaultModel: ModelId;
  defaultLanguage: string;
  customSystemPrompt: string;
  // Which billing tier the user's own Gemini API key is actually on. We can't detect this
  // ourselves (it depends on the user's Google Cloud billing status, not queryable via the
  // plain API key), so it's a self-reported toggle — used only to decide whether to show a
  // dollar cost estimate for Gemini usage. Anthropic has no free tier, so it's not needed there.
  geminiTier: GeminiTier;
}

export interface ProviderUsage {
  count: number;
  inputTokens: number;
  outputTokens: number;
}

export interface RequestRecord {
  date: string; // YYYY-MM-DD
  gemini: ProviderUsage;
  anthropic: ProviderUsage;
  openai: ProviderUsage;
  deepseek: ProviderUsage;
  openrouter: ProviderUsage;
  grok: ProviderUsage;
}

function emptyUsage(): ProviderUsage {
  return { count: 0, inputTokens: 0, outputTokens: 0 };
}

const DEFAULTS: Settings = {
  apiKey: '',
  geminiApiKey: '',
  openaiApiKey: '',
  deepseekApiKey: '',
  openrouterApiKey: '',
  grokApiKey: '',
  defaultProvider: 'anthropic',
  defaultModel: 'claude-haiku-4-5',
  defaultLanguage: 'English',
  customSystemPrompt: DEFAULT_SYSTEM_PROMPT,
  geminiTier: 'free',
};

function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

export class StorageUnavailableError extends Error {
  constructor() {
    super('The extension\'s storage API is unavailable. Reload the page and try again.');
    this.name = 'StorageUnavailableError';
  }
}

/** True once chrome.storage.local is actually reachable in this script's context. */
function isStorageAvailable(): boolean {
  return typeof chrome !== 'undefined' && !!chrome.storage && !!chrome.storage.local;
}

/**
 * Content scripts can run before chrome.storage finishes attaching to the page
 * (most common right after browser startup with many restored tabs), which throws
 * "Cannot read properties of undefined (reading 'local')" on the very first call.
 * A content script whose extension context was later invalidated (extension
 * reloaded/updated while the page stayed open) hits the same undefined chrome.storage,
 * but permanently — no amount of retrying brings it back; only a fresh page load will.
 * Check availability explicitly (rather than only reacting to the thrown TypeError) so
 * the resulting error is intentional and identifiable, and retry a few times with a
 * short delay to ride out the transient case before giving up.
 */
async function withStorageRetry<T>(fn: () => Promise<T>, attempts = 4, delayMs = 150): Promise<T> {
  let lastError: unknown;
  for (let i = 0; i < attempts; i++) {
    if (!isStorageAvailable()) {
      lastError = new StorageUnavailableError();
    } else {
      try {
        return await fn();
      } catch (e) {
        lastError = e;
      }
    }
    if (i < attempts - 1) await new Promise((resolve) => setTimeout(resolve, delayMs));
  }
  throw lastError;
}

export async function getSettings(): Promise<Settings> {
  const r = await withStorageRetry(() => chrome.storage.local.get([
    'apiKey',
    'geminiApiKey',
    'openaiApiKey',
    'deepseekApiKey',
    'openrouterApiKey',
    'grokApiKey',
    'defaultProvider',
    'defaultModel',
    'defaultLanguage',
    'customSystemPrompt',
    'geminiTier',
  ]));
  return {
    apiKey: r.apiKey ?? DEFAULTS.apiKey,
    geminiApiKey: r.geminiApiKey ?? DEFAULTS.geminiApiKey,
    openaiApiKey: r.openaiApiKey ?? DEFAULTS.openaiApiKey,
    deepseekApiKey: r.deepseekApiKey ?? DEFAULTS.deepseekApiKey,
    openrouterApiKey: r.openrouterApiKey ?? DEFAULTS.openrouterApiKey,
    grokApiKey: r.grokApiKey ?? DEFAULTS.grokApiKey,
    defaultProvider: r.defaultProvider ?? DEFAULTS.defaultProvider,
    defaultModel: r.defaultModel ?? DEFAULTS.defaultModel,
    defaultLanguage: r.defaultLanguage ?? DEFAULTS.defaultLanguage,
    // Migrate a previously-saved value that was never actually customized (still the
    // pre-rewrite default text) so it doesn't get treated as a genuine custom prompt.
    customSystemPrompt: r.customSystemPrompt === LEGACY_DEFAULT_SYSTEM_PROMPT
      ? DEFAULTS.customSystemPrompt
      : r.customSystemPrompt ?? DEFAULTS.customSystemPrompt,
    geminiTier: r.geminiTier ?? DEFAULTS.geminiTier,
  };
}

export async function saveSettings(patch: Partial<Settings>): Promise<void> {
  await withStorageRetry(() => chrome.storage.local.set(patch));
}

interface LegacyRequestRecord {
  date: string;
  count?: number;
  inputTokens?: number;
  outputTokens?: number;
}

export async function getRequestRecords(): Promise<RequestRecord[]> {
  const r = await withStorageRetry(() => chrome.storage.local.get('requestRecords'));
  const raw = (r.requestRecords ?? []) as (Partial<RequestRecord> & LegacyRequestRecord)[];
  return raw.map((rec) => {
    if (rec.gemini || rec.anthropic || rec.openai || rec.deepseek || rec.openrouter || rec.grok) {
      return {
        date: rec.date,
        gemini: rec.gemini ?? emptyUsage(),
        anthropic: rec.anthropic ?? emptyUsage(),
        openai: rec.openai ?? emptyUsage(),
        deepseek: rec.deepseek ?? emptyUsage(),
        openrouter: rec.openrouter ?? emptyUsage(),
        grok: rec.grok ?? emptyUsage(),
      };
    }
    // Pre-Phase-8 record, stored as a flat total before multi-provider support existed —
    // every request back then was necessarily Anthropic.
    return {
      date: rec.date,
      gemini: emptyUsage(),
      openai: emptyUsage(),
      deepseek: emptyUsage(),
      openrouter: emptyUsage(),
      grok: emptyUsage(),
      anthropic: {
        count: rec.count ?? 0,
        inputTokens: rec.inputTokens ?? 0,
        outputTokens: rec.outputTokens ?? 0,
      },
    };
  });
}

export async function incrementRequestCount(
  provider: Provider,
  usage?: { inputTokens: number; outputTokens: number },
): Promise<void> {
  const records = await getRequestRecords();
  const dateKey = todayISO();
  let existing = records.find((r) => r.date === dateKey);
  if (!existing) {
    existing = {
      date: dateKey,
      gemini: emptyUsage(),
      anthropic: emptyUsage(),
      openai: emptyUsage(),
      deepseek: emptyUsage(),
      openrouter: emptyUsage(),
      grok: emptyUsage(),
    };
    records.push(existing);
  }
  const bucket = existing[provider];
  bucket.count++;
  bucket.inputTokens += usage?.inputTokens ?? 0;
  bucket.outputTokens += usage?.outputTokens ?? 0;
  await withStorageRetry(() => chrome.storage.local.set({ requestRecords: records }));
}

export function getTodayCount(records: RequestRecord[], provider: Provider): number {
  const dateKey = todayISO();
  return records.find((r) => r.date === dateKey)?.[provider].count ?? 0;
}

export function getCountInRange(records: RequestRecord[], from: string, to: string, provider: Provider): number {
  return records
    .filter((r) => r.date >= from && r.date <= to)
    .reduce((sum, r) => sum + r[provider].count, 0);
}

export function getTokensInRange(
  records: RequestRecord[],
  from: string,
  to: string,
  provider: Provider,
): { inputTokens: number; outputTokens: number } {
  return records
    .filter((r) => r.date >= from && r.date <= to)
    .reduce(
      (acc, r) => ({
        inputTokens: acc.inputTokens + r[provider].inputTokens,
        outputTokens: acc.outputTokens + r[provider].outputTokens,
      }),
      { inputTokens: 0, outputTokens: 0 },
    );
}

export function getTodayTokens(records: RequestRecord[], provider: Provider): { inputTokens: number; outputTokens: number } {
  const dateKey = todayISO();
  const rec = records.find((r) => r.date === dateKey);
  return { inputTokens: rec?.[provider].inputTokens ?? 0, outputTokens: rec?.[provider].outputTokens ?? 0 };
}
