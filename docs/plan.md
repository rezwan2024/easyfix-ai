# EasyFix AI — Development Plan

## Phases

### Phase 1 — Scaffold
- Set up WXT + React + TypeScript project
- Configure manifest.json (Manifest V3, permissions, `<all_urls>`, `all_frames: true`, host permission for `api.anthropic.com`)
- Folder structure (entrypoints, components, lib, settings)
- Placeholder icons (16/48/128 PNG)
- `npm run dev` works in Chrome

### Phase 2 — Settings page
- Settings UI (React)
- API key input + show/hide + Test connection button
- Default model dropdown (Haiku 4.5 / Sonnet 4.6 / Opus 4.7)
- Default translate language
- Global custom system prompt + Reset
- Request counter display (today + date range filter)
- Save to `chrome.storage.local`
- Opens on first install

### Phase 3 — Anthropic API layer
- `lib/anthropic.ts` — API wrapper with streaming support
- `lib/prompts.ts` — system prompts for 8 tabs (tuned for customer support)
- Background service worker — handles all API calls, holds key
- Message passing between content script and background
- Request counter increments on each call

### Phase 4 — Selection detection
- Content script runs in all frames (`all_frames: true`)
- Detects selection on `mouseup` / `keyup`
- Only triggers on `textarea` and `contenteditable` (skip `<input>`)
- Captures: text, range, target element, bounding rect
- Two-tier: iframe script → posts message → top frame script

### Phase 5 — Fix button (floating UI)
- Top-frame content script renders Fix button
- Position: above selection, fallback below if no space
- Shadow DOM for style isolation
- Click → opens popup, hides button
- Hide on: selection collapse, outside click, scroll, Escape

### Phase 6 — Popup UI
- React component inside Shadow DOM
- Width 560px, 8 tabs in one row
- Model dropdown top-right
- Suggestion box with streaming text
- "No changes needed" label for Improve when text unchanged
- Accept / Copy / Dismiss buttons
- Chat input "Enter your own..." with send button
- Chat history with per-message copy icon

### Phase 7 — Text replacement
- Primary: `execCommand('insertText', false, newText)` for contenteditable
- Fallback: `setRangeText()` for textarea
- Dispatch `input` event so host app (FreeScout, etc.) detects change
- Accept button triggers replacement, closes popup

### Phase 8 — Multi-Provider Support — Add Gemini free tier
- Add Google Gemini API support as a free-tier alternative to Anthropic
- `lib/gemini-handler.ts` — Gemini API client with streaming (uses `generativelanguage.googleapis.com`)
- `entrypoints/background.ts` — route requests based on model prefix (`gemini-*` → gemini handler, `claude-*` → anthropic handler)
- Settings: default provider selector (Gemini / Anthropic), Gemini API key field (labeled "Google Gemini API Key — Free"), Anthropic key field relabeled "Anthropic API Key — Paid"
- `lib/storage.ts` — add `defaultProvider: 'gemini' | 'anthropic'` and `geminiApiKey: string` to settings schema
- Popup model dropdown: grouped by provider (Gemini Free / Anthropic Paid), models grayed out when corresponding key is missing
- Available Gemini models: Gemini 2.5 Flash (default Gemini model), Gemini 2.5 Flash Lite
- Test connection button works for both providers
- Request counter tracks usage across both providers

### Phase 8b — Add OpenAI as a third provider
- Add OpenAI API support (BYOK, paid only) alongside Anthropic and Gemini
- `entrypoints/background/openai-handler.ts` — OpenAI API client with streaming (uses `api.openai.com/v1/chat/completions`, SSE, `Authorization: Bearer` auth)
- `entrypoints/background.ts` — route requests based on model prefix (`gpt-*` → openai handler)
- Settings: default provider selector gains "OpenAI" option, new provider tab with OpenAI API key field (labeled "OpenAI API Key — Paid") and setup guide linking to platform.openai.com
- `lib/storage.ts` — add `'openai'` to `Provider`, `openaiApiKey: string` to settings schema, GPT models (`gpt-4o-mini` default, `gpt-4o`) to `MODELS`, `openai` bucket to `RequestRecord`
- Popup model dropdown: shows only GPT models when the active provider is OpenAI (reuses the existing generic `modelsForProvider` scoping — no popup-specific changes needed)
- Test connection button works for OpenAI (max_tokens: 5, model gpt-4o-mini)
- Request counter tracks OpenAI usage separately, with GPT-4o Mini / GPT-4o cost estimates

### Phase 8c — Add DeepSeek as a fourth provider
- Add DeepSeek API support (BYOK, paid — 5M free tokens on signup) alongside Anthropic, Gemini, and OpenAI
- `entrypoints/background/deepseek-handler.ts` — copy of `openai-handler.ts`'s structure (DeepSeek's API is OpenAI-compatible: same request/response/SSE shape), pointed at `api.deepseek.com/v1/chat/completions`
- `entrypoints/background.ts` — route requests based on model prefix (`deepseek-*` → deepseek handler)
- Settings: default provider selector gains "DeepSeek" option, new provider tab with DeepSeek API key field (labeled "DeepSeek API Key — Paid") and setup guide linking to platform.deepseek.com; info notice calls out DeepSeek's China-based servers
- `lib/storage.ts` — add `'deepseek'` to `Provider`, `deepseekApiKey: string` to settings schema, DeepSeek models (`deepseek-v4-flash` default, `deepseek-v4-pro`) to `MODELS`, `deepseek` bucket to `RequestRecord`
- Popup model dropdown: shows only DeepSeek models when the active provider is DeepSeek (reuses the existing generic `modelsForProvider` scoping — no popup-specific changes needed)
- Test connection button works for DeepSeek (max_tokens: 5, model deepseek-v4-flash)
- Request counter tracks DeepSeek usage separately, with DeepSeek V4 Flash ($0.14/$0.28 per 1M) / V4 Pro ($0.435/$0.87 per 1M) cost estimates

### Phase 8d — Add OpenRouter as a fifth provider
- Add OpenRouter API support (BYOK, but all offered models are free — no credit card needed, 200 req/day limit per model) alongside Anthropic, Gemini, OpenAI, and DeepSeek
- `entrypoints/background/openrouter-handler.ts` — copy of `openai-handler.ts`'s structure (OpenRouter's API is OpenAI-compatible), pointed at `openrouter.ai/api/v1/chat/completions`, with required `HTTP-Referer: https://github.com/easyfix-ai` and `X-Title: EasyFix AI` headers added
- `entrypoints/background.ts` — route requests to the OpenRouter handler when the model ID contains `/` (OpenRouter model IDs use the underlying model's own `vendor/model[:tag]` naming, e.g. `meta-llama/llama-3.3-70b-instruct:free`, rather than a single dedicated prefix like the other providers — no other provider's model ID contains `/`, so this is a safe discriminator)
- Settings: default provider selector gains "OpenRouter" option, new provider tab with OpenRouter API key field (labeled "OpenRouter API Key — Free") and setup guide linking to openrouter.ai/keys; info notice calls out OpenRouter's no-credit-card free models and 200 req/day limit
- `lib/storage.ts` — add `'openrouter'` to `Provider`, `openrouterApiKey: string` to settings schema, 8 OpenRouter models (`openrouter/free` default, plus Llama 3.3 70B, GPT-OSS 120B, Qwen3 Coder 480B, Gemma 3 27B, NVIDIA Nemotron 253B, Poolside Laguna M.1, Hunyuan A13B) to `MODELS`, `openrouter` bucket to `RequestRecord`
- Popup model dropdown: shows only OpenRouter models when the active provider is OpenRouter (reuses the existing generic `modelsForProvider` scoping — no popup-specific changes needed)
- Test connection button works for OpenRouter (max_tokens: 5, model meta-llama/llama-3.3-70b-instruct:free)
- Request counter tracks OpenRouter usage separately; all OpenRouter models show as $0 cost (no tier toggle needed, unlike Gemini's self-reported free/paid tier, since every model offered here is always free)

### Phase 8e — Add Grok (xAI) as a sixth provider
- Add Grok API support (BYOK, paid — free $25 signup credit) alongside Anthropic, Gemini, OpenAI, DeepSeek, and OpenRouter
- `entrypoints/background/grok-handler.ts` — copy of `openai-handler.ts`'s structure (Grok's API is OpenAI-compatible), pointed at `api.x.ai/v1/chat/completions`
- `entrypoints/background.ts` — route requests based on model prefix (`grok-*` → grok handler)
- Settings: default provider selector gains "Grok" option, new provider tab with Grok API key field (labeled "Grok API Key — Paid") and setup guide linking to console.x.ai; info notice calls out the free $25 signup credit
- `lib/storage.ts` — add `'grok'` to `Provider`, `grokApiKey: string` to settings schema, Grok models (`grok-4.3` default, `grok-4.1-fast`) to `MODELS`, `grok` bucket to `RequestRecord`
- Popup model dropdown: shows only Grok models when the active provider is Grok (reuses the existing generic `modelsForProvider` scoping — no popup-specific changes needed)
- Test connection button works for Grok (max_tokens: 5, model grok-4.3)
- Request counter tracks Grok usage separately, with Grok 4.1 Fast ($0.20/$0.50 per 1M) / Grok 4.3 ($1.25/$2.50 per 1M) cost estimates

### Phase 9 — Testing
- FreeScout reply editor (priority)
- Gmail compose (iframe handling)
- Slack web (React reconciliation)
- Plain textarea sites
- Other contenteditable sites

### Phase 10 — Polish
- Empty states (no API key, no selection)
- Loading states (spinner while streaming starts)
- Error states (API errors, network failures, invalid key)
- First-run welcome flow
- Settings page polish
- Icon design (16/48/128 PNG)

### Phase 11 — Launch prep
- Privacy policy (hosted on GitHub Pages)
- Terms of Service
- Store listing description + screenshots (1280x800)
- Permission justifications
- Single purpose statement
- Pre-submission audit
- Pay $5 developer fee
- Submit to Chrome Web Store

## Estimated timeline
- Phase 1-3: 1 week
- Phase 4-7: 2 weeks
- Phase 8: 1 week (multi-provider)
- Phase 9: 1 week (testing)
- Phase 10: 1 week (polish)
- Phase 11: 1 week (launch prep)
- Review wait: 1-2 weeks

**Total: ~8-9 weeks to public launch**

## Working method
- Use Claude Code one phase at a time
- Test after each phase before moving on
- Reference `requirements.md` and `design.md` in every prompt
- Update `progress.md` after each phase completes
