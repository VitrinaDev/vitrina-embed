// The lead form inside an iframe (embed#54, decision W2): the frame side.
//
// vitrina-app serves the frame page at `GET /forms/{public_id}/frame`
// (app#10809): the published form as a JSON data block, one
// `<div data-vitrina-form data-vitrina-frame>` and the nonce'd
// `/lead-form.js`. The script (`lead-form-tag.ts`) mounts that element with
// the definition in hand (no fetch) and calls `startFrameReporter`, which
// tells the host page, through `postMessage` to `window.parent`:
//
//   { source: 'vitrina-form', type: 'height',   height: <px> }   every layout change
//   { source: 'vitrina-form', type: 'redirect', url: <http(s)> } after a send, when the form has a redirect
//
// The host's helper (`lead-form-frame.ts`, `/lead-form-frame.js`) sizes the
// iframe and follows the redirect on the TOP page (a frame cannot navigate
// its parent without a fresh user gesture). The helper may load after the
// first height went out: it sends `{ source: 'vitrina-form', type: 'hello' }`
// to the frame, and the frame answers with its height again.
//
// Neither message carries anything private: the height, and a redirect URL
// that is part of the published form. So they go to any parent (`'*'`): the
// frame page itself is only framable by the form's allowed origins
// (`frame-ancestors`), and the helper accepts them only from an iframe it
// manages, from the API's own origin.

export const FRAME_MESSAGE_SOURCE = 'vitrina-form';

export type FrameMessage =
  | { source: typeof FRAME_MESSAGE_SOURCE; type: 'height'; height: number }
  | { source: typeof FRAME_MESSAGE_SOURCE; type: 'redirect'; url: string }
  | { source: typeof FRAME_MESSAGE_SOURCE; type: 'hello' };

/** The tallest height a frame reports (a runaway layout never makes a 1 km iframe). */
export const MAX_FRAME_HEIGHT = 20_000;

export function isFrameMessage(data: unknown): data is FrameMessage {
  if (!data || typeof data !== 'object') return false;
  const m = data as Record<string, unknown>;
  if (m.source !== FRAME_MESSAGE_SOURCE) return false;
  if (m.type === 'height') return typeof m.height === 'number' && Number.isFinite(m.height) && m.height >= 0;
  if (m.type === 'redirect') return typeof m.url === 'string';
  return m.type === 'hello';
}

function post(win: Window, message: FrameMessage): void {
  try {
    if (win.parent && win.parent !== win) win.parent.postMessage(message, '*');
  } catch {
    /* no parent to tell */
  }
}

/** The redirect, told to the host page instead of navigating the frame. */
export function frameNavigate(url: string, win: Window = window): void {
  post(win, { source: FRAME_MESSAGE_SOURCE, type: 'redirect', url });
}

/** How tall the frame's content is: the mounted element's bottom edge, never the viewport's. */
function measure(el: HTMLElement): number {
  const rect = el.getBoundingClientRect();
  const doc = el.ownerDocument;
  const scrollY = doc.defaultView?.scrollY ?? 0;
  let bottom = rect.bottom + scrollY;
  try {
    const style = doc.defaultView?.getComputedStyle(doc.body);
    bottom += parseFloat(style?.marginBottom || '0') || 0;
    bottom += parseFloat(style?.paddingBottom || '0') || 0;
  } catch {
    /* no computed style: the element's edge alone */
  }
  return Math.min(MAX_FRAME_HEIGHT, Math.max(0, Math.ceil(bottom)));
}

export interface FrameReporter {
  /** Measure now and tell the parent when the height changed (or `force`). */
  report(force?: boolean): void;
  stop(): void;
}

/**
 * Tell the parent the frame's height now and on every layout change: the
 * shadow root's mutations (a step, an error, the thank-you), the element's
 * own resize (fonts, a long text box), the window's resize, and a `hello`
 * from the parent.
 */
export function startFrameReporter(el: HTMLElement, win: Window = window): FrameReporter {
  let last = -1;
  let queued = false;
  const cleanups: Array<() => void> = [];
  const stop = (): void => {
    for (const c of cleanups.splice(0)) c();
  };
  const report = (force = false): void => {
    // An element taken off the page has nothing left to size.
    if (!el.isConnected) {
      stop();
      return;
    }
    const height = measure(el);
    if (!force && height === last) return;
    last = height;
    post(win, { source: FRAME_MESSAGE_SOURCE, type: 'height', height });
  };
  // Coalesce a burst of mutations into one measure after layout.
  const schedule = (): void => {
    if (queued) return;
    queued = true;
    const run = (): void => {
      queued = false;
      report();
    };
    if (typeof win.requestAnimationFrame === 'function') win.requestAnimationFrame(run);
    else win.setTimeout(run, 16);
  };

  try {
    const MO = (win as Window & { MutationObserver?: typeof MutationObserver }).MutationObserver;
    if (MO) {
      const mo = new MO(schedule);
      mo.observe(el, { childList: true, subtree: true, attributes: true, characterData: true });
      if (el.shadowRoot) mo.observe(el.shadowRoot, { childList: true, subtree: true, attributes: true, characterData: true });
      cleanups.push(() => mo.disconnect());
    }
  } catch {
    /* no observer: resize and hello still report */
  }
  try {
    const RO = (win as Window & { ResizeObserver?: typeof ResizeObserver }).ResizeObserver;
    if (RO) {
      const ro = new RO(schedule);
      ro.observe(el);
      cleanups.push(() => ro.disconnect());
    }
  } catch {
    /* no ResizeObserver */
  }
  const onResize = (): void => schedule();
  const onMessage = (e: MessageEvent): void => {
    if (e.source !== win.parent || !isFrameMessage(e.data) || e.data.type !== 'hello') return;
    report(true);
  };
  win.addEventListener('resize', onResize);
  win.addEventListener('message', onMessage);
  cleanups.push(() => {
    win.removeEventListener('resize', onResize);
    win.removeEventListener('message', onMessage);
  });
  // A late web font changes the height once more.
  try {
    void (win.document as Document & { fonts?: { ready?: Promise<unknown> } }).fonts?.ready?.then(() => schedule());
  } catch {
    /* no font loading API */
  }
  report(true);
  return { report, stop };
}
