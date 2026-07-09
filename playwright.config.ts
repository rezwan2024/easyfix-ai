import { defineConfig } from '@playwright/test';
import path from 'path';

export default defineConfig({
  testDir: './tests',
  timeout: 30_000,
  retries: 0,
  reporter: 'line',
  use: {
    headless: false, // Chrome extensions require non-headless mode
    viewport: { width: 1280, height: 800 },
  },
  projects: [
    {
      name: 'chrome-extension',
      use: {
        // No channel/browser override — tests launch their own persistent context
      },
    },
  ],
});
