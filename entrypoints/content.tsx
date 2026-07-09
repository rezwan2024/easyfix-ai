import React from 'react';
import * as ReactDOM from 'react-dom/client';
import {
  captureSelection,
  findValidAncestorOrSelf,
  translateRectByIframe,
  replaceInContentEditable,
  replaceInTextarea,
} from '../lib/selection';
import { FixButton } from '../components/fix-button/FixButton';
import type { FixButtonSelection } from '../components/fix-button/FixButton';
import { Popup } from '../components/popup/Popup';
import { Toast } from '../components/toast/Toast';
import {
  isEasyFixMessage,
  EASYFIX_MSG_TYPE_SELECTION,
  EASYFIX_MSG_TYPE_CLEAR,
  EASYFIX_MSG_TYPE_REPLACE,
  EASYFIX_MSG_TYPE_REPLACE_RESULT,
  type IframeSelectionMsg,
  type IframeReplaceMsg,
} from '../lib/messaging';

type SelectionState = FixButtonSelection;

// UI mode: 'button' shows the FixButton; 'popup' shows the Popup.
type UIMode = 'button' | 'popup';

export default defineContentScript({
  matches: ['<all_urls>'],
  allFrames: false,
  main() {
    let currentSelection: SelectionState | null = null;
    let uiMode: UIMode = 'button';
    // Saved when Fix is clicked — preserved after clearSelection() for Popup to use
    let popupSelection: SelectionState | null = null;
    let toastMessage: string | null = null;

    // ── Replacement context ────────────────────────────────────────────────────
    // Tracks where the text replacement must happen when the user clicks Accept.
    // Captured at Fix-click time (before clearSelection wipes the live selection).
    type ReplacementCtx =
      | { source: 'top'; kind: 'textarea'; el: HTMLTextAreaElement; start: number; end: number }
      | { source: 'top'; kind: 'contenteditable'; el: HTMLElement; range: Range }
      | { source: 'iframe'; win: Window };

    let replacementCtx: ReplacementCtx | null = null;
    // Set whenever a selection is captured, so captureReplacementCtx() knows which
    // path produced it.
    let lastSelectionSource: 'top' | 'iframe' = 'top';
    let lastIframeSourceWindow: Window | null = null;

    // ── Shadow DOM host ────────────────────────────────────────────────────────
    // A 0×0 fixed div at the viewport origin. The FixButton and Popup inside are
    // position:fixed and appear at their computed coordinates. pointer-events:none
    // lets page events pass through; child elements set pointer-events:auto.
    const shadowHost = document.createElement('div');
    shadowHost.style.cssText =
      'position:fixed;top:0;left:0;width:0;height:0;overflow:visible;z-index:2147483647;pointer-events:none;';
    document.body.appendChild(shadowHost);

    const shadow = shadowHost.attachShadow({ mode: 'open' });
    const reactContainer = document.createElement('div');
    shadow.appendChild(reactContainer);
    const uiRoot = ReactDOM.createRoot(reactContainer);

    // ── Replacement context helpers ────────────────────────────────────────────

    // Snapshot the replacement target from the live DOM selection.
    // Must be called BEFORE clearSelection() wipes the Selection API state.
    function captureReplacementCtx(): ReplacementCtx | null {
      if (lastSelectionSource === 'iframe' && lastIframeSourceWindow) {
        // The range lives in the iframe — the iframe content script saves it there.
        // Send a postMessage at Accept time to trigger the replacement.
        return { source: 'iframe', win: lastIframeSourceWindow };
      }
      // Top frame: read the active element or the current window selection.
      const active = document.activeElement;
      if (active instanceof HTMLTextAreaElement) {
        const { selectionStart, selectionEnd } = active;
        if (selectionStart !== null && selectionEnd !== null && selectionStart < selectionEnd) {
          return { source: 'top', kind: 'textarea', el: active, start: selectionStart, end: selectionEnd };
        }
      }
      // Contenteditable: clone the live range so it survives after the popup opens.
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || sel.rangeCount === 0) return null;
      const anchorEl = sel.anchorNode?.parentElement ?? null;
      const target = findValidAncestorOrSelf(anchorEl);
      if (!target) return null;
      return { source: 'top', kind: 'contenteditable', el: target as HTMLElement, range: sel.getRangeAt(0).cloneRange() };
    }

    // Writes text to the clipboard and shows a toast so the user can paste manually.
    // Used whenever in-place replacement isn't possible or fails — text is never lost silently.
    async function fallbackToClipboard(text: string): Promise<void> {
      try {
        await navigator.clipboard.writeText(text);
        showToast('Copied to clipboard — press Ctrl+V to paste');
      } catch (err) {
        if (import.meta.env.DEV) {
          console.warn('[EasyFix] Clipboard write failed:', err);
        }
        showToast('Could not copy automatically — please copy the result manually');
      }
    }

    // Perform the actual text replacement.
    // Routes to top-frame inline replacement or an iframe postMessage round-trip.
    // Any failure falls back to the clipboard + toast so the user always gets the
    // result somehow.
    function doReplace(newText: string): void {
      if (!replacementCtx) {
        if (import.meta.env.DEV) {
          console.warn('[EasyFix] Accept called but no replacement context is saved');
        }
        void fallbackToClipboard(newText);
        return;
      }
      const ctx = replacementCtx;
      replacementCtx = null;

      if (ctx.source === 'iframe') {
        const msg: IframeReplaceMsg = { type: EASYFIX_MSG_TYPE_REPLACE, newText };
        ctx.win.postMessage(msg, '*');
        // Result acknowledged asynchronously by the EASYFIX_MSG_TYPE_REPLACE_RESULT
        // handler below, which falls back to the clipboard on failure.
        return;
      }

      const result =
        ctx.kind === 'textarea'
          ? replaceInTextarea(ctx.el, ctx.start, ctx.end, newText)
          : replaceInContentEditable(ctx.el, ctx.range, newText);

      if (!result.success) {
        if (import.meta.env.DEV) {
          console.warn('[EasyFix] Replacement failed:', result.reason);
        }
        void fallbackToClipboard(newText);
      }
    }

    // ── Render helpers ─────────────────────────────────────────────────────────

    function showToast(message: string): void {
      toastMessage = message;
      renderUI();
    }

    function dismissToast(): void {
      toastMessage = null;
      renderUI();
    }

    function renderUI(): void {
      const modeElement =
        uiMode === 'popup' && popupSelection
          ? React.createElement(Popup, {
              selectionText: popupSelection.text,
              selectionRect: popupSelection.rect,
              onDismiss: handlePopupDismiss,
              onAccept: doReplace,
            })
          : React.createElement(FixButton, {
              selection: currentSelection,
              onFixClick: handleFixClick,
            });

      uiRoot.render(
        React.createElement(
          React.Fragment,
          null,
          modeElement,
          toastMessage ? React.createElement(Toast, { message: toastMessage, onDismiss: dismissToast }) : null,
        ),
      );
    }

    // Called when Fix button is clicked: saves selection, loads settings, opens popup.
    function handleFixClick(sel: FixButtonSelection): void {
      if (import.meta.env.DEV) {
        const preview = sel.text.length > 50 ? sel.text.slice(0, 50) + '…' : sel.text;
        console.log('[EasyFix] Opening popup for:', preview);
      }
      // Capture replacement context while the live DOM selection is still intact —
      // clearSelection() below will collapse it.
      replacementCtx = captureReplacementCtx();
      popupSelection = sel;
      clearSelection(); // collapses Fix button; currentSelection becomes null
      uiMode = 'popup';
      renderUI();
    }

    function handlePopupDismiss(): void {
      uiMode = 'button';
      popupSelection = null;
      replacementCtx = null;
      lastIframeSourceWindow = null;
      renderUI(); // renders FixButton with null currentSelection → renders nothing
    }

    // ── Selection state management ─────────────────────────────────────────────

    function storeSelection(state: SelectionState | null): void {
      currentSelection = state;
      if (uiMode === 'button') renderUI();

      if (import.meta.env.DEV) {
        if (state) {
          const preview = state.text.length > 40 ? state.text.slice(0, 40) + '…' : state.text;
          console.log('[EasyFix] Selection stored:', {
            text: preview,
            top: Math.round(state.rect.top),
            left: Math.round(state.rect.left),
          });
        } else {
          console.log('[EasyFix] Selection cleared');
        }
      }
    }

    function clearSelection(): void {
      if (currentSelection !== null) storeSelection(null);
    }

    // Render immediately so React is mounted (renders nothing until selection appears)
    renderUI();

    // ── Drag-exit-iframe fallback ──────────────────────────────────────────────
    function checkIframeSelections(): void {
      const iframes = document.querySelectorAll('iframe');
      for (const iframe of iframes) {
        try {
          const iframeWin = iframe.contentWindow;
          if (!iframeWin) continue;
          const sel = iframeWin.getSelection();
          if (!sel || sel.isCollapsed || sel.rangeCount === 0) continue;
          const text = sel.toString().trim();
          if (!text) continue;
          const anchorEl = sel.anchorNode?.parentElement ?? null;
          if (!findValidAncestorOrSelf(anchorEl)) continue;
          const range = sel.getRangeAt(0);
          const frameRect = range.getBoundingClientRect();
          if (frameRect.width === 0 && frameRect.height === 0) continue;
          const iframeRect = iframe.getBoundingClientRect();
          lastSelectionSource = 'iframe';
          lastIframeSourceWindow = iframeWin;
          storeSelection({
            text,
            rect: {
              top: iframeRect.top + frameRect.top,
              left: iframeRect.left + frameRect.left,
              bottom: iframeRect.top + frameRect.bottom,
              right: iframeRect.left + frameRect.right,
              width: frameRect.width,
              height: frameRect.height,
            },
          });
          return;
        } catch {
          // Cross-origin iframe: skip
        }
      }
    }

    // ── Direct selection in the top frame ─────────────────────────────────────

    function onLocalInteraction(e: Event): void {
      // Escape keyup: after Escape keydown clears selection, the textarea's selection
      // is still intact at keyup time which would re-store it — skip it here.
      if (e instanceof KeyboardEvent && e.key === 'Escape') return;
      const captured = captureSelection((e as MouseEvent | KeyboardEvent).target);
      if (captured) {
        lastSelectionSource = 'top';
        lastIframeSourceWindow = null;
        storeSelection({ text: captured.text, rect: captured.rect });
        return;
      }
      if (e.type === 'mouseup') {
        checkIframeSelections();
      }
    }

    document.addEventListener('mouseup', onLocalInteraction);
    document.addEventListener('keyup', onLocalInteraction);

    // ── Messages from iframe content scripts ──────────────────────────────────

    window.addEventListener('message', (e: MessageEvent): void => {
      if (!isEasyFixMessage(e.data)) return;

      if (e.data.type === EASYFIX_MSG_TYPE_REPLACE_RESULT) {
        if (!e.data.success) void fallbackToClipboard(e.data.text);
        return;
      }

      if (e.data.type === EASYFIX_MSG_TYPE_CLEAR) {
        clearSelection();
        return;
      }

      if (e.data.type !== EASYFIX_MSG_TYPE_SELECTION) return;
      const msg = e.data as IframeSelectionMsg;
      let rect = msg.rect;

      const sourceWin = e.source instanceof Window ? e.source : null;
      if (sourceWin) {
        const iframe = findIframeByWindow(sourceWin, document);
        if (iframe) {
          rect = translateRectByIframe(msg.rect, iframe);
        }
        // Track source so captureReplacementCtx() knows to use an iframe postMessage.
        lastSelectionSource = 'iframe';
        lastIframeSourceWindow = sourceWin;
      }

      storeSelection({ text: msg.text, rect });
    });

    // ── Clear / dismiss conditions ─────────────────────────────────────────────

    // Selection collapse (contenteditable only — textarea has dedicated guard)
    document.addEventListener('selectionchange', (): void => {
      const active = document.activeElement;
      if (active instanceof HTMLTextAreaElement) {
        const { selectionStart, selectionEnd } = active;
        if (selectionStart !== null && selectionEnd !== null && selectionStart < selectionEnd) {
          return;
        }
      }
      const sel = window.getSelection();
      if (sel && sel.isCollapsed) clearSelection();
    });

    // Escape key: dismiss popup if open, otherwise clear Fix button
    document.addEventListener('keydown', (e: KeyboardEvent): void => {
      if (e.key !== 'Escape') return;
      if (uiMode === 'popup') {
        handlePopupDismiss();
      } else {
        clearSelection();
      }
    });

    // Scroll: popup is position:fixed so it stays put visually — keep it open.
    // Only hide the Fix button, whose anchored position would be stale after scroll.
    window.addEventListener(
      'scroll',
      (): void => {
        if (uiMode !== 'popup') clearSelection();
      },
      { passive: true },
    );

    // Mousedown:
    // 1. Inside shadow DOM (Fix button or Popup) → preventDefault to keep selection intact,
    //    then let the click event fire normally.
    // 2. Outside shadow DOM while popup is open → dismiss popup.
    // 3. Outside shadow DOM while Fix button showing → clear selection if not in an editor.
    document.addEventListener('mousedown', (e: MouseEvent): void => {
      const target = e.target instanceof Element ? e.target : null;

      // Clicks on shadow-DOM content are retargeted to the shadow host element.
      if (target === shadowHost) {
        // Guard selection collapse only when Fix button is visible — the popup's
        // input elements need normal mousedown→focus behaviour, so skip preventDefault
        // when popup is open.
        if (uiMode === 'button') e.preventDefault();
        return;
      }

      if (uiMode === 'popup') {
        handlePopupDismiss();
        return;
      }

      if (!currentSelection) return;
      if (!findValidAncestorOrSelf(target)) clearSelection();
    });
  },
});

/**
 * Find the iframe whose contentWindow matches win.
 * Identity comparison works cross-origin (no property access needed).
 */
function findIframeByWindow(win: Window, doc: Document): HTMLIFrameElement | null {
  const iframes = doc.querySelectorAll('iframe');
  for (const iframe of iframes) {
    try {
      if (iframe.contentWindow === win) return iframe;
    } catch {
      // skip iframes that throw on contentWindow access
    }
  }
  return null;
}
