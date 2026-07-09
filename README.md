# EasyFix AI — Grammar Checker & Writing Tone Assistant

EasyFix AI is a Chrome extension that adds AI-powered grammar fixing and writing tone assistance to any web text editor. Select text on any website, click **Fix**, and get an instant AI-improved rewrite — fix grammar, rephrase, shorten, adjust tone (friendly, formal, professional, empathetic), or translate — without leaving the page.

Works in any `textarea` or editable field across the web, including Gmail, Slack, FreeScout, Notion, WordPress, and more.

## Supported AI providers

Bring your own API key (BYOK) for most providers — a couple offer a free tier so you can try EasyFix AI without any cost:

| Provider | Cost |
|---|---|
| **Google Gemini** | Free tier available |
| **OpenRouter** | Free models available (no credit card needed) |
| **Anthropic (Claude)** | Paid, bring your own key |
| **OpenAI (GPT)** | Paid, bring your own key |
| **DeepSeek** | Paid, bring your own key (free tokens on signup) |
| **Grok (xAI)** | Paid, bring your own key (free signup credit) |

Switch providers and models any time from the Settings page or per-session from the popup.

## How to install (load unpacked)

This repository's `ship` branch contains the built extension, ready to load directly into Chrome:

1. Download or clone this branch:
   ```
   git clone --branch ship https://github.com/rezwan2024/easyfix-ai.git
   ```
2. Open Chrome and go to `chrome://extensions`
3. Enable **Developer mode** (toggle, top-right)
4. Click **Load unpacked**
5. Select the folder you just downloaded/cloned (the one containing `manifest.json`)
6. The EasyFix AI icon should now appear in your toolbar — click it to open Settings and add your API key

## Screenshots

> _Screenshots coming soon._

<!-- ![EasyFix AI popup in action](./screenshots/popup.png) -->

## Chrome Web Store

**Coming soon** — this extension is not yet published on the Chrome Web Store. Until then, use the "Load unpacked" instructions above.

## Privacy

- Only the text you select is sent to your chosen AI provider — never full page content
- Your API key is stored locally in your browser (`chrome.storage.local`) — never synced or sent anywhere else
- No tracking, analytics, or telemetry of any kind

## Source code

The full development source (React + TypeScript, built with [WXT](https://wxt.dev)) lives on the [`main` branch](https://github.com/rezwan2024/easyfix-ai/tree/main) of this repository.
