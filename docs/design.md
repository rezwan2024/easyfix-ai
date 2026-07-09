# EasyFix AI — Design

Combined UI spec, style guide, and architecture.

---

## 1. UI Spec

### Floating Fix button
- Appears when valid text is selected in `textarea` or `[contenteditable]`
- Skip on `<input>` fields entirely
- Position: 8px above selection top-left; if no room above, 8px below
- Style: pill shape, dark background (`#1a1a1a`), white text, wand icon + "Fix"
- Padding: 5px vertical, 12px horizontal
- Font: 12px, weight 500
- z-index: 2147483647
- Hide on: selection collapse, outside click, scroll, Escape key
- Click → hide button, open popup

### Popup
- Width: 600px
- Position: anchored to selection (below if room, above otherwise)
- Background: white, 0.5px border, 10px border-radius, popover shadow
- Rendered inside Shadow DOM (style isolation)
- z-index: 2147483647

### Tabs (top bar of popup)
- Single row, 8 tabs: Improve | Rephrase | Shorten | Friendly | Formal | Professional | Empathy | Translate
- Tab style: 11px font, 3px×7px padding, transparent background
- Active tab: green background `#2C8475`, white text, 5px border-radius
- Hover (non-active): light gray background `var(--surface-1)`
- Model dropdown on far right: 10px font, ~78px wide, 22px tall

### Model dropdown (popup, top-right of tabs row)
- 10px font, ~78px wide, 22px tall; `marginLeft: auto` pushes to far right of tabs row
- Models scoped to the active provider only:
  - **Anthropic**: claude-haiku-4-5 (default), claude-sonnet-4-6, claude-opus-4-7
  - **Google Gemini**: gemini-2.5-flash, gemini-2.5-flash-lite
  - **OpenAI**: gpt-4o-mini (default), gpt-4o
  - **DeepSeek**: deepseek-v4-flash (default), deepseek-v4-pro
  - **OpenRouter**: openrouter/free (default, auto-picks best available free model), meta-llama/llama-3.3-70b-instruct:free, openai/gpt-oss-120b:free, qwen/qwen3-coder:free, google/gemma-4-31b-it:free, nvidia/nemotron-3-ultra-550b-a55b:free, poolside/laguna-m.1:free, tencent/hy3:free
  - **Grok**: grok-4.3 (default), grok-4.1-fast
- Switching the active provider switches which provider's models the dropdown lists
- Per-session override: resets to settings default when popup closes

### Suggestion box (below tabs)
- "No changes needed" label (green, 11px, weight 500) — shown only when Improve returns identical text
- Light green background `#f1f9f6`, 2px left border `#2C8475`, 8px padding
- Text: 13px, primary color, 1.5 line-height
- Streaming: text types in word-by-word, blinking cursor (`#2C8475`, 6×12px)

### Action buttons (below suggestion)
- **Accept**: green background `#2C8475`, white text, check icon + "Accept", 12px font
- **Copy**: outline button, copy icon + "Copy"
- **Dismiss**: outline button, right-aligned

### Chat history (above chat input)
- Shown only after first chat turn
- Light gray background `var(--surface-1)`, 8px padding, max 110px height (scrolls)
- 11px font
- Each turn: "You:" (muted) and "EasyFix:" (green `#2C8475`)
- Each EasyFix response has a copy icon button (does NOT auto-replace editor)

### Chat input ("Enter your own...")
- Outline border, rounded
- Sparkle icon `#2C8475`, then text input, then send button
- Placeholder: "Enter your own…"
- 12px font

### Settings page
- Opens on extension icon click or first install
- Global sections (always visible, above the provider tabs, in order):
  1. **Info notice** — single plain-text line ("You need to connect your own API key.") plus an underlined teal link ("See free & paid API providers →") that opens a modal listing every provider's free/paid badge, detail text, and a "Get key →" link
  2. **Default provider / language row** — "Select AI Provider" and "Default translate language" selectors side by side (flex row, each `flex: 1`); changing the provider selector switches the active tab below and auto-selects that provider's first model
- **Provider tabs** — "Anthropic" / "Google Gemini" / "OpenAI" / "DeepSeek" / "OpenRouter" / "Grok"; only the tab matching the current default provider is clickable/active (teal). The other tabs are muted/disabled — hovering shows a tooltip ("Change your AI provider above to switch tabs"), clicking focuses + smooth-scrolls to the provider selector instead of switching. Tabs scroll horizontally (`overflow-x: auto`) rather than wrapping as more providers are added. Each tab's section contains:
  1. **API key** — password input with show/hide toggle + "Test connection" button + "Setup guide" popover. Connection-test status is tracked per provider (in the parent settings page, not local to the field) so switching tabs never bleeds one provider's result into another.
  2. **Default model** — dropdown scoped to that provider's models only; picking one sets it (and that provider) as the default
  3. **Request counter** — collapsed to a single line ("Request counter" + "See usage & API costs →" link) that opens a modal with the full breakdown: provider pills (same active/muted/tooltip behavior as the main tabs), today's count + tokens + cost badge, date range picker, range totals, and a cost-range footer note
- Global section (below the tabs): **Global custom system prompt** — textarea + "Reset to default" button
- Save button at bottom, success toast on save

---

## 2. Style Guide

### Colors
| Use | Value |
|---|---|
| Primary brand | `#2C8475` |
| Primary hover | `#256E61` |
| Suggestion bg | `#f1f9f6` |
| Selection highlight | `#c7e4dc` |
| Fix button bg | `#1a1a1a` |
| Text primary | `#0b0b0b` |
| Text secondary | `#52514e` |
| Text muted | `#898781` |
| Border | `rgba(11,11,11,0.10)` |
| Success text | `#15803D` |
| Error text | `#A32D2D` |

### Typography
- Font family: system stack (`-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`)
- Body: 13px / 1.5
- Tab labels: 11px / 500
- Chat: 11px
- Input: 12px
- Settings labels: 13px
- Settings headings: 16px / 500
- Sentence case everywhere — no ALL CAPS, no Title Case

### Spacing
- Popup padding: 10px × 12px
- Tab gap: 2px
- Button gap: 6px
- Section spacing: 10px

### Borders & radius
- Default border: `0.5px solid var(--border)`
- Popup radius: 10px
- Button radius: 8px (`var(--radius)`)
- Tab active radius: 5px

### Shadows
- Popup: `0 8px 24px rgba(0,0,0,0.12), 0 2px 6px rgba(0,0,0,0.08)`
- No shadows elsewhere

### Animations
- Streaming cursor: blinks every 0.8s
- Popup open: fade in 150ms
- Button hover: 100ms

### Logo
- Color: `#2C8475`
- Shape: rounded square, 22% corner radius
- Icon: white pencil (lucide pencil/edit-3 style)
- Badge: "AI" text bottom-right corner, dark translucent background
- Sizes: 16×16, 48×48, 128×128 PNG

---

## 3. Architecture

### Tech stack
- **Build:** WXT (extension framework)
- **UI:** React + TypeScript
- **Styling:** CSS modules or styled-components (Shadow DOM compatible)
- **Storage:** `chrome.storage.local` only

### Folder structure
```
easyfix-ai/
├── wxt.config.ts
├── package.json
├── tsconfig.json
├── public/
│   └── icon/
│       ├── 16.png
│       ├── 48.png
│       └── 128.png
├── entrypoints/
│   ├── background.ts                 # Service worker — routes requests to the matching provider handler
│   ├── background/                   # Per-provider streaming clients
│   │   ├── gemini-handler.ts
│   │   ├── openai-handler.ts
│   │   ├── deepseek-handler.ts
│   │   ├── openrouter-handler.ts
│   │   └── grok-handler.ts
│   ├── content.tsx                   # Top-frame content script (allFrames: false)
│   ├── content-iframe.content.ts     # Iframe content script (allFrames: true; selection detection)
│   └── settings/
│       ├── index.html
│       ├── main.tsx                  # Settings page entry
│       └── settings.css
├── components/
│   ├── popup/
│   │   ├── Popup.tsx                 # Main popup component
│   │   ├── Tabs.tsx                  # 8-tab row
│   │   ├── SuggestionBox.tsx         # Streaming suggestion display
│   │   ├── Actions.tsx               # Accept/Copy/Dismiss buttons
│   │   ├── ChatBox.tsx               # Chat input + history
│   │   └── ModelDropdown.tsx
│   ├── fix-button/
│   │   └── FixButton.tsx
│   ├── toast/
│   │   └── Toast.tsx                 # "Copied to clipboard" fallback notice
│   └── settings/
│       ├── ApiKeyField.tsx
│       ├── ApiKeyInfoNotice.tsx
│       ├── ModelField.tsx
│       ├── LanguageField.tsx
│       ├── ProviderField.tsx
│       ├── ProviderTabs.tsx / ProviderTabButton.tsx
│       ├── SetupGuidePopover.tsx
│       ├── Modal.tsx
│       ├── RequestCounter.tsx
│       └── SystemPromptField.tsx
├── lib/
│   ├── anthropic.ts                  # Anthropic API client + streaming
│   ├── prompts.ts                    # System prompts for all 8 tabs + chat
│   ├── storage.ts                    # chrome.storage.local wrapper; Provider/ModelId/Settings schema
│   ├── selection.ts                  # Selection capture + replacement + iframe rect translation
│   ├── messaging.ts                  # Content ↔ background message types; cross-frame postMessage types
│   └── counter.ts                    # Request counter logic
└── docs/
    ├── requirements.md
    ├── plan.md
    ├── progress.md
    ├── claude.md
    └── design.md
```

### Manifest V3 config
Current shape (see `wxt.config.ts` for the source of truth — WXT generates `manifest.json` from it):
```json
{
  "manifest_version": 3,
  "name": "EasyFix AI: Grammar Checker & Writing Tone Assistant",
  "permissions": ["storage", "activeTab", "scripting"],
  "host_permissions": [
    "<all_urls>",
    "https://api.anthropic.com/*",
    "https://generativelanguage.googleapis.com/*",
    "https://api.openai.com/*",
    "https://api.deepseek.com/*",
    "https://openrouter.ai/*",
    "https://api.x.ai/*"
  ],
  "background": { "service_worker": "background.js" },
  "content_scripts": [
    { "matches": ["<all_urls>"], "all_frames": true, "js": ["content-scripts/content-iframe.js"] },
    { "matches": ["<all_urls>"], "all_frames": false, "js": ["content-scripts/content.js"] }
  ],
  "action": { "default_title": "EasyFix AI Settings" },
  "icons": { "16": "icon/16.png", "48": "icon/48.png", "128": "icon/128.png" }
}
```
Two content script entries, not one: the iframe script (`all_frames: true`) posts selection data up to the top-frame script (`all_frames: false`), which owns the Fix button/popup UI.

### Data flow

**Selection → Fix button**
1. User selects text in any frame
2. Content script in that frame detects selection
3. Posts message to top frame with selection data + frame offset
4. Top-frame script renders Fix button at correct position

**Fix click → suggestion**
1. Top frame opens popup
2. Popup calls background via `chrome.runtime.sendMessage` with action + text + model
3. Background loads API key, builds prompt, calls Anthropic with stream
4. Background streams chunks back via port to popup
5. Popup updates suggestion text live

**Accept → replace text**
1. Popup sends "accept" message to content script (target frame)
2. Frame script focuses element, restores range, calls `execCommand('insertText', false, newText)`
3. Falls back to `setRangeText()` for textarea
4. Dispatches `input` event for host app

### State management
- React local state (`useState`/`useReducer`) inside popup
- Settings: load from storage on mount, save on Save button
- No global state library — extension is small enough

### Anthropic API
- Endpoint: `https://api.anthropic.com/v1/messages`
- Headers: `x-api-key`, `anthropic-version: 2023-06-01`, `anthropic-dangerous-direct-browser-access: true`
- Streaming via `stream: true`, parse SSE events
- max_tokens: 1024 (enough for most rewrites)

### Gemini API
- Endpoint: `https://generativelanguage.googleapis.com/v1beta/models/{model}:streamGenerateContent?alt=sse`
- Auth via `key=` query param
- System prompt sent as `system_instruction`
- Streaming via SSE, parse `candidates[0].content.parts[0].text`

### OpenAI API
- Endpoint: `https://api.openai.com/v1/chat/completions`
- Auth header: `Authorization: Bearer {key}`
- System prompt sent as the first item of the `messages` array (`{ role: "system", content: systemPrompt }`)
- Streaming via `stream: true` + `stream_options: { include_usage: true }`, parse SSE `data:` lines, extract `choices[0].delta.content`, stop on `data: [DONE]`
- Test connection: non-streaming call with `max_tokens: 5`, model `gpt-4o-mini`

### DeepSeek API
- Base URL: `https://api.deepseek.com/v1`; endpoint: `https://api.deepseek.com/v1/chat/completions`
- Auth header: `Authorization: Bearer {key}`
- OpenAI-compatible format: same `messages` array with `{ role: "system", content: systemPrompt }` first, same SSE shape
- Streaming via `stream: true`, parse SSE `data:` lines, extract `choices[0].delta.content`, stop on `data: [DONE]`
- Test connection: non-streaming call with `max_tokens: 5`, model `deepseek-v4-flash`
- Note: DeepSeek's servers are based in China — surfaced to the user in the settings info notice

### OpenRouter API
- Base URL: `https://openrouter.ai/api/v1`; endpoint: `https://openrouter.ai/api/v1/chat/completions`
- Auth header: `Authorization: Bearer {key}` (keys start with `sk-or-v1-`)
- Extra required headers: `HTTP-Referer: https://github.com/easyfix-ai`, `X-Title: EasyFix AI`
- OpenAI-compatible format: same `messages` array with `{ role: "system", content: systemPrompt }` first, same SSE shape, same mid-stream error surfacing as the OpenAI/DeepSeek handlers
- Streaming via `stream: true`, parse SSE `data:` lines, extract `choices[0].delta.content`, stop on `data: [DONE]`
- Test connection: non-streaming call with `max_tokens: 5`, model `meta-llama/llama-3.3-70b-instruct:free`
- All models offered here are free (":free" suffix), no credit card needed, 200 requests/day limit per model; `openrouter/free` auto-selects the best available free model on OpenRouter's side

### Grok (xAI) API
- Base URL: `https://api.x.ai/v1`; endpoint: `https://api.x.ai/v1/chat/completions`
- Auth header: `Authorization: Bearer {key}`
- OpenAI-compatible format: same `messages` array with `{ role: "system", content: systemPrompt }` first, same SSE shape, same mid-stream error surfacing as the OpenAI/DeepSeek/OpenRouter handlers
- Streaming via `stream: true`, parse SSE `data:` lines, extract `choices[0].delta.content`, stop on `data: [DONE]`
- Test connection: non-streaming call with `max_tokens: 5`, model `grok-4.3`
- Note: xAI gives a free $25 signup credit — surfaced to the user in the settings info notice

### System prompts (8 tabs + chat)
Stored in `lib/prompts.ts`. All tone tabs include this context:
> "You are helping a customer support agent reply to a ticket. Keep responses professional and accurate."

Each tab adds its specific instruction:
- **Improve**: "Fix grammar, spelling, punctuation. Keep meaning and tone identical. Return ONLY corrected text."
- **Rephrase**: "Rephrase naturally. Return ONLY the rewritten text."
- **Shorten**: "Make more concise. Return ONLY the result."
- **Friendly**: "Rewrite in a warmer, friendlier tone suitable for customer replies. Return ONLY the result."
- **Formal**: "Rewrite in formal tone suitable for official customer correspondence. Return ONLY the result."
- **Professional**: "Rewrite in polished, professional tone for business customer support. Return ONLY the result."
- **Empathy**: "Rewrite with empathy — acknowledge customer feelings, show understanding, stay professional. Return ONLY the result."
- **Translate**: "Translate to {language}. Return ONLY the translation."
- **Chat**: "Apply the user's instruction to the text. Return ONLY the result unless user asks for explanation."

If user has set a global custom system prompt, prepend it to all of the above.

### Privacy & security
- API key in `chrome.storage.local` only (never sync)
- No analytics, no telemetry, no remote logging
- Only selected text sent to Anthropic — never page URL, title, or surrounding content
- No third-party scripts loaded
- Extension does not run in incognito by default
