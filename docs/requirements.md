# EasyFix AI — Requirements

## Project
- **Name:** EasyFix AI: Grammar Checker & Writing Tone Assistant
- **Type:** Chrome extension (Manifest V3), public Chrome Web Store listing
- **Purpose:** Inline AI writing assistant for support tickets (FreeScout) and general web editors
- **Tech:** WXT + React + TypeScript

## Core flow
1. User selects text in any editable field
2. Floating "Fix" button appears above selection
3. Click Fix → popup opens, Improve runs automatically, suggestion streams in
4. User switches tabs / chats / changes model as needed
5. Click Accept → suggestion replaces selected text in editor

## Features

### Popup tabs (8, single row, ~560px wide)
- Improve
- Rephrase
- Shorten
- Friendly
- Formal
- Professional
- Empathy
- Translate

All tone tabs (Friendly, Formal, Professional, Empathy) tuned for customer support context.

### Chat box ("Enter your own...")
- Custom AI instructions input
- Response shows in chat history with copy icon
- Chat responses have both Accept (replaces editor text) and Copy buttons — same behavior as suggestion box.
- History persists during popup session, resets on close

### Suggestion behavior
- Streams in word-by-word (typing animation)
- "No changes needed" label shown when Improve returns identical text
- No selection size limit
- Accept button → replaces selected text in editor
- Copy button → copies suggestion to clipboard
- Dismiss → closes popup, no change

### Model selection
- Six providers: Google Gemini (free tier), Anthropic (BYOK), OpenAI (BYOK), DeepSeek (BYOK, 5M free tokens on signup), OpenRouter (BYOK, but all models offered here are free — no credit card needed), and Grok/xAI (BYOK, free $25 signup credit) — user provides own key for all except Gemini's free tier
- Free tier via Google Gemini API or OpenRouter's free models — users can test without an Anthropic, OpenAI, DeepSeek, or Grok API key
- Gemini models: Gemini 2.5 Flash (default Gemini model), Gemini 2.5 Flash Lite
- Anthropic models: Claude Haiku 4.5, Sonnet 4.6, Opus 4.7
- OpenAI models: GPT-4o Mini (default OpenAI model), GPT-4o
- DeepSeek models: DeepSeek V4 Flash (default DeepSeek model), DeepSeek V4 Pro
- OpenRouter models (all free, 200 req/day limit each): Auto - Best Free Model / `openrouter/free` (default), Llama 3.3 70B, GPT-OSS 120B, Qwen3 Coder 480B, Gemma 4 31B, NVIDIA Nemotron 550B, Poolside Laguna M.1, Hunyuan Hy3
- Grok models: Grok 4.3 (default Grok model), Grok 4.1 Fast
- Default provider setting (Gemini, Anthropic, OpenAI, DeepSeek, OpenRouter, or Grok) stored in `chrome.storage.local` as `defaultProvider`
- Gemini API key stored as `geminiApiKey`; OpenAI API key stored as `openaiApiKey`; DeepSeek API key stored as `deepseekApiKey`; OpenRouter API key stored as `openrouterApiKey`; Grok API key stored as `grokApiKey`
- Popup dropdown scoped to the active provider's models only; models grayed out when the corresponding key is missing
- Settings = global default; popup dropdown = per-session override (resets when popup closes)

### Settings page
- **Default provider** selector (Gemini / Anthropic / OpenAI / DeepSeek / OpenRouter / Grok)
- **Google Gemini API Key — Free** — key input + show/hide + Test button
- **Anthropic API Key — Paid** — key input + show/hide + Test button
- **OpenAI API Key — Paid** — key input + show/hide + Test button
- **DeepSeek API Key — Paid** — key input + show/hide + Test button (note: servers based in China)
- **OpenRouter API Key — Free** — key input + show/hide + Test button (no credit card needed; free models limited to 200 req/day)
- **Grok API Key — Paid** — key input + show/hide + Test button (free $25 signup credit)
- Default model dropdown
- Default translate language
- Request counter (today's usage + date range filter, per-provider tabs)
- Global custom system prompt textarea + Reset to default button — default text: "You are a professional writing assistant. Help improve clarity, tone, and effectiveness of written communication. Keep responses concise, natural, and appropriate for the context."

## Target editors
- **Supported:** All websites — any textarea, any contenteditable
- **Priority:** FreeScout reply editor
- **Also support:** Gmail, Slack, Notion, WordPress, any textarea, any contenteditable, on any site
- **Skip:** `<input>` fields (search, password, etc.)
- **Won't support:** Google Docs (canvas-based; tried three different detection strategies, none gave a reliable UX — Google's own editor already has a built-in grammar/spelling checker)

## Site coverage
- Content script injected into `<all_urls>` (both `content_scripts` matches and `host_permissions`)
- Works inside iframes (`all_frames: true`)
- Two-tier content script (iframe + top) for cross-frame popup positioning

## Text replacement
- Primary method: `document.execCommand('insertText', false, newText)` for React/contenteditable
- Fallback: `setRangeText()` for textarea/input
- Universal fallback: if in-place replacement fails for any reason (unsupported/complex editor, stale selection, etc.), the result is copied to the clipboard and a toast tells the user to paste manually — replacement never fails silently

## Logo & branding
- **Primary color:** `#2C8475`
- **Shape:** Rounded square (22% radius)
- **Icon:** White pencil + "AI" badge in bottom-right corner
- **Style:** Flat, Grammarly-inspired but legally distinct

## Constraints (Chrome Web Store rules)
- Single purpose: AI text improvement only
- No tracking, no analytics, no remote logging
- No remote code execution
- Only selected text sent to the selected AI provider — never page content
- Local-only storage (`chrome.storage.local`)
- Incognito off by default
- Privacy policy required for listing

## Out of scope (v1)
- Google Docs support
- Streaming response cancellation
- Separate dashboard

## Deliverables
- Working Chrome extension (load unpacked + Web Store)
- Privacy policy page
- GitHub repo (open source, MIT license)
- Store listing assets (screenshots, description, icons)
