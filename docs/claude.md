# CLAUDE.md

Central guide for Claude Code when developing **EasyFix AI**.

## Project summary
A Chrome extension (Manifest V3) that adds AI-powered grammar fixing and writing tone assistance to any web text editor. Built with WXT + React + TypeScript. Supports Anthropic, Google Gemini, OpenAI, DeepSeek, OpenRouter, and Grok (xAI) (all BYOK except Gemini's free tier; OpenRouter also offers free models). Runs on all websites (`<all_urls>`) — any textarea/contenteditable. Google Docs is explicitly not supported (see Out of scope).

## Documents (read in this order)

1. **[requirements.md](./requirements.md)** — what we're building and why
2. **[design.md](./design.md)** — UI spec, style guide, architecture, file structure, prompts
3. **[plan.md](./plan.md)** — development phases and timeline
4. **[progress.md](./progress.md)** — current status, what's done, what's next

## Working rules for Claude Code

### Before writing any code
- Read `requirements.md` to confirm what's in scope
- Read `design.md` to follow exact UI specs and architecture
- Check `progress.md` to see what phase we're in
- Never invent features not in `requirements.md`

### When coding
- Follow folder structure in `design.md` exactly
- Use exact colors, sizes, spacing from `design.md` style guide
- Use TypeScript strictly — no `any` unless justified
- One component per file
- Comments only where logic is non-obvious

### After finishing a phase
- Update `progress.md` with what was completed
- Note any deviations from `plan.md` and why
- List what's next

### Hard rules (Chrome Web Store compliance)
- Never read page content beyond user selection
- Never log user text to console in production
- Never add tracking, analytics, or remote logging
- Never load remote scripts
- Only `chrome.storage.local` — never `chrome.storage.sync`
- All API calls go through background service worker (never from content script)

### Out of scope — do not build
- Inline grammar underlines
- Keyboard shortcuts
- Per-site disable
- Google Docs support (tried three times — canvas editor has no reliable Selection API; Google's own editor already has a built-in checker)
- Separate dashboard
- Analytics, telemetry, crash reporting

## Quick facts
- **Extension name:** EasyFix AI: Grammar Checker & Writing Tone Assistant
- **Primary color:** `#2C8475`
- **Popup width:** 600px
- **Tabs:** Improve, Rephrase, Shorten, Friendly, Formal, Professional, Empathy, Translate
- **Default model:** Claude Haiku 4.5 (default provider: Anthropic); Gemini 2.5 Flash (default Gemini model); GPT-4o Mini (default OpenAI model); DeepSeek V4 Flash (default DeepSeek model); Auto - Best Free Model / `openrouter/free` (default OpenRouter model); Grok 4.3 (default Grok model)
- **Anthropic endpoint:** `https://api.anthropic.com/v1/messages`
- **Gemini endpoint:** `https://generativelanguage.googleapis.com/v1beta/models/{model}:streamGenerateContent`
- **OpenAI endpoint:** `https://api.openai.com/v1/chat/completions`
- **DeepSeek endpoint:** `https://api.deepseek.com/v1/chat/completions`
- **OpenRouter endpoint:** `https://openrouter.ai/api/v1/chat/completions`
- **Grok endpoint:** `https://api.x.ai/v1/chat/completions`
- **Storage:** `chrome.storage.local` only

## Key files (all-sites support)
- `entrypoints/content.tsx` — content script matches `<all_urls>` (both `content_scripts` matches and `host_permissions`); selection/Fix-button detection is domain-agnostic, gated only on textarea/contenteditable. Any failed in-place replacement (any site) falls back to clipboard + toast.
- `components/toast/Toast.tsx` — small fixed-position "Copied to clipboard" notice, used as the universal replacement-failure fallback

## Key files (Phase 8 additions)
- `entrypoints/background/gemini-handler.ts` — Gemini streaming client; handles `gemini-*` model requests
- `entrypoints/background/openai-handler.ts` — OpenAI streaming client; handles `gpt-*` model requests
- `entrypoints/background/deepseek-handler.ts` — DeepSeek streaming client (OpenAI-compatible format); handles `deepseek-*` model requests
- `entrypoints/background/openrouter-handler.ts` — OpenRouter streaming client (OpenAI-compatible format, plus required `HTTP-Referer`/`X-Title` headers); handles all OpenRouter model requests
- `entrypoints/background/grok-handler.ts` — Grok (xAI) streaming client (OpenAI-compatible format); handles `grok-*` model requests
- `entrypoints/background.ts` — routes incoming requests to the Anthropic handler (`claude-*` models), Gemini handler (`gemini-*` models), OpenAI handler (`gpt-*` models), DeepSeek handler (`deepseek-*` models), Grok handler (`grok-*` models), or OpenRouter handler (any model ID containing `/`, e.g. `meta-llama/llama-3.3-70b-instruct:free`) based on the selected model's shape
- `lib/storage.ts` — `defaultProvider: 'gemini' | 'anthropic' | 'openai' | 'deepseek' | 'openrouter' | 'grok'`, `geminiApiKey: string`, `openaiApiKey: string`, `deepseekApiKey: string`, `openrouterApiKey: string`, and `grokApiKey: string` added to settings schema

## When in doubt
Ask the user before adding scope, changing UI, or skipping a requirement.
