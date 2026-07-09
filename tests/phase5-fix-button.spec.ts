/**
 * Phase 5 — Fix button integration tests.
 *
 * Loads the built extension into a real Chrome context and tests all the
 * Fix button visibility, positioning, and dismissal behaviours from design.md.
 *
 * Run after `npm run build` (extension must be at .output/chrome-mv3/).
 * Requires non-headless Chrome (extensions don't work in legacy headless mode).
 */

import { test, expect, chromium, type BrowserContext, type Page } from '@playwright/test';
import path from 'path';
import fs from 'fs';

const EXTENSION_PATH = path.resolve(__dirname, '../.output/chrome-mv3');
const FIXTURE_PATH = path.resolve(__dirname, 'fixtures/phase5-page.html');

// We route a fake HTTP URL to the fixture so content scripts (all_urls) inject.
const TEST_URL = 'http://localhost:9888/phase5';

// ── Shadow DOM helpers ────────────────────────────────────────────────────────

/** Returns true when the Fix button is present in any shadow root on the page. */
function hasFixButton(page: Page): Promise<boolean> {
  return page.evaluate(() => {
    for (const div of document.querySelectorAll('body > div')) {
      const sr = (div as HTMLElement).shadowRoot;
      if (sr?.querySelector('[data-testid="easyfix-fix-button"]')) return true;
    }
    return false;
  });
}

/** Returns the Fix button's inline top/left style values (px numbers). */
function getFixButtonPosition(page: Page): Promise<{ top: number; left: number } | null> {
  return page.evaluate(() => {
    for (const div of document.querySelectorAll('body > div')) {
      const sr = (div as HTMLElement).shadowRoot;
      if (sr) {
        const btn = sr.querySelector('[data-testid="easyfix-fix-button"]') as HTMLElement | null;
        if (btn) {
          return {
            top: parseFloat(btn.style.top),
            left: parseFloat(btn.style.left),
          };
        }
      }
    }
    return null;
  });
}

/** Returns key computed styles of the Fix button. */
function getFixButtonStyle(page: Page): Promise<{ bg: string; color: string; borderRadius: string } | null> {
  return page.evaluate(() => {
    for (const div of document.querySelectorAll('body > div')) {
      const sr = (div as HTMLElement).shadowRoot;
      if (sr) {
        const btn = sr.querySelector('[data-testid="easyfix-fix-button"]') as HTMLElement | null;
        if (btn) {
          const cs = getComputedStyle(btn);
          return { bg: cs.backgroundColor, color: cs.color, borderRadius: cs.borderRadius };
        }
      }
    }
    return null;
  });
}

// ── Selection helpers ─────────────────────────────────────────────────────────

/** Select all text in a textarea by id and fire mouseup so the content script sees it. */
function selectTextarea(page: Page, id: string): Promise<void> {
  return page.evaluate((id) => {
    const el = document.getElementById(id) as HTMLTextAreaElement;
    el.focus();
    el.setSelectionRange(0, el.value.length);
    el.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true }));
  }, id);
}

/** Select all content in a contenteditable by id and fire mouseup. */
function selectContenteditable(page: Page, id: string): Promise<void> {
  return page.evaluate((id) => {
    const el = document.getElementById(id)!;
    el.focus();
    const range = document.createRange();
    range.selectNodeContents(el);
    const sel = window.getSelection()!;
    sel.removeAllRanges();
    sel.addRange(range);
    el.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true }));
  }, id);
}

/** Focus and select-all in an input, then fire mouseup (Fix button must NOT appear). */
function selectInput(page: Page, id: string): Promise<void> {
  return page.evaluate((id) => {
    const el = document.getElementById(id) as HTMLInputElement;
    el.focus();
    el.select();
    el.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true }));
  }, id);
}

// ── Test setup ────────────────────────────────────────────────────────────────

let context: BrowserContext;
let page: Page;
const fixtureHtml = fs.readFileSync(FIXTURE_PATH, 'utf-8');

test.beforeAll(async () => {
  context = await chromium.launchPersistentContext('', {
    headless: false,
    args: [
      `--disable-extensions-except=${EXTENSION_PATH}`,
      `--load-extension=${EXTENSION_PATH}`,
      '--no-sandbox',
    ],
  });

  page = await context.newPage();

  // Serve the fixture HTML at a real HTTP URL so content scripts inject
  await page.route(TEST_URL, (route) =>
    route.fulfill({ contentType: 'text/html; charset=utf-8', body: fixtureHtml }),
  );

  await page.goto(TEST_URL, { waitUntil: 'domcontentloaded' });
  // Give React time to mount inside the shadow root
  await page.waitForTimeout(600);
});

test.afterAll(async () => {
  await context.close();
});

test.beforeEach(async () => {
  // Reset: press Escape and click the neutral outside div to clear any active selection
  await page.keyboard.press('Escape');
  await page.locator('#outside').click({ force: true });
  await page.waitForTimeout(80);
});

// ── Tests ─────────────────────────────────────────────────────────────────────

test('shows Fix button when selecting text in a textarea', async () => {
  await selectTextarea(page, 'ta');
  await page.waitForTimeout(100);
  expect(await hasFixButton(page)).toBe(true);
});

test('shows Fix button when selecting text in contenteditable', async () => {
  await selectContenteditable(page, 'ce');
  await page.waitForTimeout(100);
  expect(await hasFixButton(page)).toBe(true);
});

test('does NOT show Fix button for <input> selection', async () => {
  await selectInput(page, 'inp');
  await page.waitForTimeout(100);
  expect(await hasFixButton(page)).toBe(false);
});

test('Fix button has correct dark-pill styling', async () => {
  await selectTextarea(page, 'ta');
  await page.waitForTimeout(100);

  const style = await getFixButtonStyle(page);
  expect(style).not.toBeNull();
  // #1a1a1a = rgb(26, 26, 26)
  expect(style!.bg).toBe('rgb(26, 26, 26)');
  // white text
  expect(style!.color).toBe('rgb(255, 255, 255)');
  // pill shape — border-radius should be set (≥ 16px)
  expect(parseFloat(style!.borderRadius)).toBeGreaterThanOrEqual(16);
});

test('Fix button is rendered inside Shadow DOM (style-isolated)', async () => {
  await selectTextarea(page, 'ta');
  await page.waitForTimeout(100);

  const isInsideShadow = await page.evaluate(() => {
    for (const div of document.querySelectorAll('body > div')) {
      const sr = (div as HTMLElement).shadowRoot;
      if (sr?.querySelector('[data-testid="easyfix-fix-button"]')) {
        // Confirmed: button lives in a shadow root, not in the main DOM tree
        return true;
      }
    }
    return false;
  });
  expect(isInsideShadow).toBe(true);
});

test('button appears above the selection when there is room', async () => {
  // The textarea is 80px from the top (plenty of room above)
  await selectTextarea(page, 'ta');
  await page.waitForTimeout(100);

  const pos = await getFixButtonPosition(page);
  const taTop = await page.evaluate(() => document.getElementById('ta')!.getBoundingClientRect().top);

  expect(pos).not.toBeNull();
  // Button top should be above the textarea top
  expect(pos!.top).toBeLessThan(taTop);
});

test('button flips below selection when near the viewport top', async () => {
  // #top-ta is position:fixed at top:4px — no room above
  await selectTextarea(page, 'top-ta');
  await page.waitForTimeout(100);

  const pos = await getFixButtonPosition(page);
  const taBottom = await page.evaluate(
    () => document.getElementById('top-ta')!.getBoundingClientRect().bottom,
  );

  expect(pos).not.toBeNull();
  // Button top should be below (greater than) textarea bottom
  expect(pos!.top).toBeGreaterThan(taBottom);
});

test('pressing Escape hides the Fix button', async () => {
  await selectTextarea(page, 'ta');
  await page.waitForTimeout(100);
  expect(await hasFixButton(page)).toBe(true);

  await page.keyboard.press('Escape');
  await page.waitForTimeout(100);
  expect(await hasFixButton(page)).toBe(false);
});

test('scrolling hides the Fix button', async () => {
  await selectTextarea(page, 'ta');
  await page.waitForTimeout(100);
  expect(await hasFixButton(page)).toBe(true);

  await page.mouse.wheel(0, 80);
  await page.waitForTimeout(150);
  expect(await hasFixButton(page)).toBe(false);
});

test('clicking outside (non-editable area) hides the Fix button', async () => {
  await selectTextarea(page, 'ta');
  await page.waitForTimeout(100);
  expect(await hasFixButton(page)).toBe(true);

  // Click the neutral outside div — not a textarea or contenteditable
  await page.locator('#outside').click({ force: true });
  await page.waitForTimeout(100);
  expect(await hasFixButton(page)).toBe(false);
});

test('clicking the Fix button hides it', async () => {
  await selectTextarea(page, 'ta');
  await page.waitForTimeout(100);
  expect(await hasFixButton(page)).toBe(true);

  // Click the button via evaluate — Playwright CSS doesn't support :pierce() pseudo-class
  await page.evaluate(() => {
    for (const div of document.querySelectorAll('body > div')) {
      const sr = (div as HTMLElement).shadowRoot;
      if (sr) {
        const btn = sr.querySelector('[data-testid="easyfix-fix-button"]') as HTMLElement | null;
        if (btn) { btn.click(); return; }
      }
    }
  });
  await page.waitForTimeout(150);
  expect(await hasFixButton(page)).toBe(false);
});
