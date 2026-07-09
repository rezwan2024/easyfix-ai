// Selection capture utilities shared by both content scripts.

export interface SerializedRect {
  top: number;
  left: number;
  bottom: number;
  right: number;
  width: number;
  height: number;
}

export interface CapturedSelection {
  text: string;
  rect: SerializedRect;
}

/**
 * Returns true when the element accepts multi-line text edits.
 * textarea and contenteditable (not "false") are valid; <input> is explicitly excluded.
 */
export function isValidTarget(el: Element | null): boolean {
  if (!el) return false;
  if (el.tagName === 'TEXTAREA') return true;
  const ce = el.getAttribute('contenteditable');
  // contenteditable="" and contenteditable="true" are valid; "false" is explicitly disabled
  return ce !== null && ce !== 'false';
}

/**
 * Walk up from el to find the nearest ancestor (or self) that is a valid target.
 * Returns null if none found before <body>.
 */
export function findValidAncestorOrSelf(el: Element | null): HTMLTextAreaElement | HTMLElement | null {
  let cur: Element | null = el;
  while (cur && cur !== document.body) {
    if (isValidTarget(cur)) return cur as HTMLTextAreaElement | HTMLElement;
    cur = cur.parentElement;
  }
  return null;
}

/**
 * Capture the current selection in the calling frame.
 * eventTarget: the element that received the mouseup/keyup event.
 * Returns null if no valid non-empty selection exists in a valid target.
 *
 * Handles two cases:
 *  - textarea: uses selectionStart/selectionEnd (window.getSelection() does not work for textarea)
 *  - contenteditable: uses window.getSelection() + getRangeAt(0).getBoundingClientRect()
 *
 * Rect is viewport-relative within the calling frame.
 */
export function captureSelection(eventTarget: EventTarget | null): CapturedSelection | null {
  const el = eventTarget instanceof Element ? findValidAncestorOrSelf(eventTarget) : null;
  if (!el) return null;

  if (el instanceof HTMLTextAreaElement) {
    const { selectionStart, selectionEnd, value } = el;
    if (selectionStart === null || selectionEnd === null || selectionStart >= selectionEnd) return null;
    const text = value.slice(selectionStart, selectionEnd);
    if (!text.trim()) return null;
    // Use the element's bounding rect as a proxy for the selection rect.
    // The exact caret rect in a textarea requires canvas/line-height math — deferred to Phase 5.
    const r = el.getBoundingClientRect();
    return {
      text,
      rect: { top: r.top, left: r.left, bottom: r.bottom, right: r.right, width: r.width, height: r.height },
    };
  }

  // contenteditable — use window.getSelection()
  const sel = window.getSelection();
  if (!sel || sel.isCollapsed || sel.rangeCount === 0) return null;
  const text = sel.toString();
  if (!text.trim()) return null;
  const range = sel.getRangeAt(0);
  const rect = range.getBoundingClientRect();
  // A zero-area rect can happen between block elements; treat as no selection
  if (rect.width === 0 && rect.height === 0) return null;
  return {
    text,
    rect: { top: rect.top, left: rect.left, bottom: rect.bottom, right: rect.right, width: rect.width, height: rect.height },
  };
}

export interface ReplaceResult {
  success: boolean;
  reason?: string;
}

/**
 * Replace selected text in a contenteditable element.
 * Restores the saved range via the Selection API, then uses execCommand('insertText')
 * so React/TipTap/framework synthetic events fire. Falls back to direct DOM editing
 * if execCommand returns false (e.g. unsupported in this context).
 * Always dispatches a bubbling 'input' event so host apps detect the change.
 */
export function replaceInContentEditable(el: HTMLElement, range: Range, newText: string): ReplaceResult {
  try {
    if (!document.body.contains(el)) {
      return { success: false, reason: 'Target element is no longer in the document' };
    }
    if (!el.contains(range.commonAncestorContainer)) {
      return { success: false, reason: 'Saved range is no longer inside the target element (content may have changed)' };
    }
    el.focus();
    const sel = window.getSelection();
    if (!sel) return { success: false, reason: 'window.getSelection() unavailable' };
    sel.removeAllRanges();
    sel.addRange(range);
    const ok = document.execCommand('insertText', false, newText);
    if (!ok) {
      // Direct DOM fallback for contexts where execCommand is not supported
      range.deleteContents();
      const textNode = document.createTextNode(newText);
      range.insertNode(textNode);
      const newRange = document.createRange();
      newRange.setStartAfter(textNode);
      newRange.collapse(true);
      sel.removeAllRanges();
      sel.addRange(newRange);
    }
    el.dispatchEvent(new Event('input', { bubbles: true }));
    return { success: true };
  } catch (err) {
    return { success: false, reason: String(err) };
  }
}

/**
 * Replace selected text in a textarea or input element.
 * Uses setRangeText() for reliable cursor placement and native undo support.
 * Always dispatches a bubbling 'input' event so host apps detect the change.
 */
export function replaceInTextarea(
  el: HTMLTextAreaElement | HTMLInputElement,
  start: number,
  end: number,
  newText: string,
): ReplaceResult {
  try {
    if (!document.body.contains(el)) {
      return { success: false, reason: 'Target element is no longer in the document' };
    }
    if (start < 0 || end > el.value.length || start > end) {
      return { success: false, reason: 'Selection positions are out of bounds (content may have changed)' };
    }
    el.focus();
    el.setRangeText(newText, start, end, 'end');
    el.dispatchEvent(new Event('input', { bubbles: true }));
    return { success: true };
  } catch (err) {
    return { success: false, reason: String(err) };
  }
}

/**
 * Translate a frame-local viewport rect to top-frame viewport coordinates by
 * adding the iframe element's own getBoundingClientRect() offset.
 *
 * Both rects are viewport-relative, so simple addition yields the correct
 * top-frame position without any scroll compensation.
 */
export function translateRectByIframe(frameRect: SerializedRect, iframe: HTMLIFrameElement): SerializedRect {
  const ir = iframe.getBoundingClientRect();
  return {
    top: ir.top + frameRect.top,
    left: ir.left + frameRect.left,
    bottom: ir.top + frameRect.bottom,
    right: ir.left + frameRect.right,
    width: frameRect.width,
    height: frameRect.height,
  };
}
