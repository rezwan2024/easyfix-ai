import { captureSelection, findValidAncestorOrSelf, replaceInContentEditable, replaceInTextarea } from '../lib/selection';
import {
  EASYFIX_MSG_TYPE_SELECTION,
  EASYFIX_MSG_TYPE_CLEAR,
  EASYFIX_MSG_TYPE_REPLACE,
  EASYFIX_MSG_TYPE_REPLACE_RESULT,
  isEasyFixMessage,
  type IframeSelectionMsg,
  type IframeClearMsg,
  type IframeReplaceResultMsg,
} from '../lib/messaging';

// Saved replacement target — set whenever a selection is posted to the top frame.
// Consumed by the REPLACE_TEXT handler when Accept is clicked in the popup.
type IframeReplacementTarget =
  | { kind: 'textarea'; el: HTMLTextAreaElement; start: number; end: number }
  | { kind: 'contenteditable'; el: HTMLElement; range: Range };

export default defineContentScript({
  matches: ['<all_urls>'],
  // Runs in every frame. The early-exit guard below restricts actual work to iframes only.
  // content.tsx (allFrames: false) handles the top frame; this script handles iframes.
  allFrames: true,
  main() {
    // Exit immediately in the top frame — content.tsx owns that context.
    if (window === window.top) return;

    // After this point we are definitely inside an iframe.
    const topWindow = window.top as Window;

    let savedTarget: IframeReplacementTarget | null = null;

    function saveReplacementTarget(eventTarget: EventTarget | null): void {
      const el = eventTarget instanceof Element ? findValidAncestorOrSelf(eventTarget) : null;
      if (!el) { savedTarget = null; return; }

      if (el instanceof HTMLTextAreaElement) {
        const { selectionStart, selectionEnd } = el;
        if (selectionStart === null || selectionEnd === null || selectionStart >= selectionEnd) {
          savedTarget = null;
          return;
        }
        savedTarget = { kind: 'textarea', el, start: selectionStart, end: selectionEnd };
        return;
      }

      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || sel.rangeCount === 0) { savedTarget = null; return; }
      savedTarget = { kind: 'contenteditable', el: el as HTMLElement, range: sel.getRangeAt(0).cloneRange() };
    }

    // Same as saveReplacementTarget but reads directly from window.getSelection()
    // (for the drag-exit-iframe debounce path where we have no event target).
    function saveReplacementTargetFromCurrentSelection(): void {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || sel.rangeCount === 0) { savedTarget = null; return; }
      const anchorEl = sel.anchorNode?.parentElement ?? null;
      const el = findValidAncestorOrSelf(anchorEl);
      if (!el) { savedTarget = null; return; }
      savedTarget = { kind: 'contenteditable', el: el as HTMLElement, range: sel.getRangeAt(0).cloneRange() };
    }

    function postSelection(text: string, rect: IframeSelectionMsg['rect']): void {
      const msg: IframeSelectionMsg = { type: EASYFIX_MSG_TYPE_SELECTION, text, rect };
      topWindow.postMessage(msg, '*');
    }

    function postClear(): void {
      savedTarget = null;
      const msg: IframeClearMsg = { type: EASYFIX_MSG_TYPE_CLEAR };
      topWindow.postMessage(msg, '*');
    }

    function onInteraction(e: Event): void {
      // Skip Escape keyup — keydown already posted clear; keyup would re-capture
      // the still-intact contenteditable selection, undoing the clear.
      if (e instanceof KeyboardEvent && e.key === 'Escape') return;
      const captured = captureSelection((e as MouseEvent | KeyboardEvent).target);
      if (captured) {
        saveReplacementTarget((e as MouseEvent | KeyboardEvent).target);
        postSelection(captured.text, captured.rect);
      }
    }

    // Fallback capture for drag-exit-iframe case: reads selection directly from
    // window.getSelection() instead of the event target. Only valid for contenteditable
    // (textarea selections are not reflected in window.getSelection()).
    function captureFromCurrentSelection(): void {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || sel.rangeCount === 0) return;
      const text = sel.toString().trim();
      if (!text) return;
      // Confirm the selection anchor is actually inside a valid target
      const anchorEl = sel.anchorNode?.parentElement ?? null;
      if (!findValidAncestorOrSelf(anchorEl)) return;
      const range = sel.getRangeAt(0);
      const rect = range.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) return;
      saveReplacementTargetFromCurrentSelection();
      postSelection(text, {
        top: rect.top,
        left: rect.left,
        bottom: rect.bottom,
        right: rect.right,
        width: rect.width,
        height: rect.height,
      });
    }

    // ── REPLACE_TEXT from top frame → perform replacement using saved target ──────
    window.addEventListener('message', (e: MessageEvent): void => {
      if (!isEasyFixMessage(e.data)) return;
      if (e.data.type !== EASYFIX_MSG_TYPE_REPLACE) return;

      const target = savedTarget;
      savedTarget = null;

      if (!target) {
        if (import.meta.env.DEV) {
          console.warn('[EasyFix iframe] Replace requested but no saved target');
        }
        const failMsg: IframeReplaceResultMsg = {
          type: EASYFIX_MSG_TYPE_REPLACE_RESULT,
          success: false,
          text: e.data.newText,
        };
        topWindow.postMessage(failMsg, '*');
        return;
      }

      const result =
        target.kind === 'textarea'
          ? replaceInTextarea(target.el, target.start, target.end, e.data.newText)
          : replaceInContentEditable(target.el, target.range, e.data.newText);

      if (!result.success && import.meta.env.DEV) {
        console.warn('[EasyFix iframe] Replacement failed:', result.reason);
      }

      const resultMsg: IframeReplaceResultMsg = {
        type: EASYFIX_MSG_TYPE_REPLACE_RESULT,
        success: result.success,
        text: e.data.newText,
      };
      topWindow.postMessage(resultMsg, '*');
    });

    // Timer for the drag-exit-iframe debounce path.
    let selectionSettleTimer: ReturnType<typeof setTimeout> | null = null;

    // ── mouseup: immediate capture when released inside the iframe ────────────

    document.addEventListener('mouseup', (e: MouseEvent): void => {
      // Cancel the settle debounce — we got a mouseup, so capture immediately.
      if (selectionSettleTimer) {
        clearTimeout(selectionSettleTimer);
        selectionSettleTimer = null;
      }
      onInteraction(e);
    });

    document.addEventListener('keyup', (e: KeyboardEvent): void => {
      onInteraction(e);
    });

    // ── selectionchange: dual role ────────────────────────────────────────────
    //
    // 1. Clear path: collapsed selection → cancel timer, post clear.
    // 2. Debounced capture path: non-collapsed → arm a 300ms timer.
    //    When the user's mouse exits the iframe before releasing, mouseup fires
    //    in the top frame (not here), so this debounce is the only capture path.
    //    When mouseup DOES fire inside the iframe (above), it cancels this timer
    //    and captures immediately instead.

    document.addEventListener('selectionchange', (): void => {
      const sel = window.getSelection();

      if (!sel || sel.isCollapsed) {
        if (selectionSettleTimer) {
          clearTimeout(selectionSettleTimer);
          selectionSettleTimer = null;
        }
        postClear();
        return;
      }

      // Non-collapsed — reset the debounce on every change (fires continuously
      // during drag). When dragging stops (mouse released anywhere), changes stop
      // and the timer fires after 300 ms.
      if (selectionSettleTimer) clearTimeout(selectionSettleTimer);
      selectionSettleTimer = setTimeout(() => {
        selectionSettleTimer = null;
        captureFromCurrentSelection();
      }, 300);
    });

    // ── Remaining clear conditions (mirror of content.tsx) ───────────────────

    // Escape key
    document.addEventListener('keydown', (e: KeyboardEvent): void => {
      if (e.key === 'Escape') postClear();
    });

    // Scroll inside the iframe
    window.addEventListener('scroll', postClear, { passive: true });

    // Click outside any valid target inside this iframe
    document.addEventListener('mousedown', (e: MouseEvent): void => {
      const target = e.target instanceof Element ? e.target : null;
      if (!findValidAncestorOrSelf(target)) postClear();
    });
  },
});
