// IIFE <script> entry (tsup → dist/lead-form-frame.global.js), served by the
// API at `/lead-form-frame.js` (app#10809): the helper line of the lead form's
// IFRAME delivery (embed#54, decision W2).
//
//   <iframe src="https://api.vitrinadev.com/forms/fm_XXXXXXXXXXXX/frame" title="Formulario" style="width:100%;border:0;height:640px" loading="lazy"></iframe>
//   <script src="https://api.vitrinadev.com/lead-form-frame.js" async></script>
//
// On the HOST page it does two things for every iframe that points at
// `<this script's origin>/forms/fm_…/frame`:
//
//   1. ATTRIBUTION. The frame is another origin: it cannot see the host's
//      URL, the tab's remembered ad click or the Atribu tracker's visitor id.
//      The helper reads them here (the same reading the script delivery does:
//      `clinic-attribution.ts`, live URL first, else the click remembered for
//      the tab) and appends them to the frame URL as `utm_*`, `fbclid`,
//      `gclid` and `vt_aid`, which the form inside reads back (`fromUrl`). The
//      src is rewritten ONCE and only when there is something to add, so a
//      visit with no ad click never loads the frame twice.
//   2. SIZE. The frame posts its height on every layout change
//      (`lead-form/frame.ts`); the helper sets the iframe's height. A message
//      counts only from this script's origin AND from the window of an
//      iframe it manages. After a send, a form with a redirect asks the
//      helper to open it on the top page (http/https only).
//
// Iframes added later: `VitrinaLeadFormFrame.scan()` (a message from an
// iframe it has not seen yet also scans). Never throws into the host page.

import { readTrackerAnonymousId } from './booking-link';
import { bookingAttribution, captureLandingClick } from './clinic-attribution';
import { FRAME_MESSAGE_SOURCE, MAX_FRAME_HEIGHT, isFrameMessage } from './lead-form/frame';

declare global {
  interface Window {
    __vitrinaLeadFormFrame?: { scan: (root?: ParentNode) => number };
  }
}

/** The frame URL's path: `/forms/{public_id}/frame` (app#10809). */
const FRAME_PATH = /^\/forms\/fm_[A-Za-z0-9]{6,40}\/frame\/?$/;
/** What the helper adds to the frame URL, in this order. */
export const FRAME_PARAMS = [
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_content',
  'utm_term',
  'utm_id',
  'fbclid',
  'gclid',
  'vt_aid',
] as const;

function ownScript(): HTMLScriptElement | null {
  if (document.currentScript instanceof HTMLScriptElement) return document.currentScript;
  const all = Array.from(document.getElementsByTagName('script'));
  for (let i = all.length - 1; i >= 0; i -= 1) {
    if (/\/lead-form-frame(?:\.[\w.-]+)?\.js(?:[?#]|$)/.test(all[i]!.getAttribute('src') ?? '')) return all[i]!;
  }
  return null;
}

// Read while the script is executing: `currentScript` is null afterwards.
const script = typeof document === 'undefined' ? null : ownScript();

/** The origin the frames must come from: this script's own (the API host). */
function frameOrigin(): string | null {
  try {
    return script?.src ? new URL(script.src).origin : null;
  } catch {
    return null;
  }
}

/** The frame URL of `iframe` when it is one of ours, else null. */
function frameUrl(iframe: HTMLIFrameElement, origin: string): URL | null {
  try {
    const src = iframe.getAttribute('src');
    if (!src) return null;
    const url = new URL(src, document.baseURI);
    return url.origin === origin && FRAME_PATH.test(url.pathname) ? url : null;
  } catch {
    return null;
  }
}

/** The host page's attribution as the frame's query parameters. */
export function frameAttributionParams(win: Window = window): Array<[string, string]> {
  const out: Array<[string, string]> = [];
  try {
    captureLandingClick(win);
    const now = (bookingAttribution(win) ?? {}) as Record<string, string | undefined>;
    const anon = readTrackerAnonymousId(win.document) ?? now.anonymous_id ?? null;
    for (const key of FRAME_PARAMS) {
      const v = key === 'vt_aid' ? anon : now[key];
      if (typeof v === 'string' && v) out.push([key, v.slice(0, 500)]);
    }
  } catch {
    /* nothing readable: the frame loads as pasted */
  }
  return out;
}

/** `url` with the attribution added, or null when it adds nothing. A value already on the URL wins. */
export function decorateFrameUrl(url: URL, params: Array<[string, string]>): string | null {
  let changed = false;
  for (const [k, v] of params) {
    if (url.searchParams.has(k)) continue;
    url.searchParams.set(k, v);
    changed = true;
  }
  return changed ? url.toString() : null;
}

/** An absolute http(s) URL, else null (`theme.ts` has the same rule; not imported: it would carry the palette tables into this small file). */
function httpUrl(input: string): string | null {
  try {
    const url = new URL(input.trim());
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : null;
  } catch {
    return null;
  }
}

const managed = new WeakSet<HTMLIFrameElement>();
let listening = false;

function frames(origin: string, root: ParentNode = document): HTMLIFrameElement[] {
  return Array.from(root.querySelectorAll<HTMLIFrameElement>('iframe')).filter((f) => frameUrl(f, origin) !== null);
}

function onMessage(e: MessageEvent): void {
  try {
    const origin = frameOrigin();
    if (!origin || e.origin !== origin || !isFrameMessage(e.data)) return;
    let iframe = frames(origin).find((f) => f.contentWindow === e.source) ?? null;
    if (iframe && !managed.has(iframe)) {
      scan();
      iframe = frames(origin).find((f) => f.contentWindow === e.source) ?? null;
    }
    if (!iframe) return;
    const data = e.data;
    if (data.type === 'height') {
      if (data.height <= 0) return;
      iframe.style.height = `${Math.min(MAX_FRAME_HEIGHT, Math.ceil(data.height))}px`;
    } else if (data.type === 'redirect') {
      const target = httpUrl(data.url);
      if (target) window.location.assign(target);
    }
  } catch {
    /* never into the host page */
  }
}

/** Take every not-yet-managed frame under `root`. Returns how many were taken. */
export function scan(root: ParentNode = document): number {
  let n = 0;
  try {
    const origin = frameOrigin();
    if (!origin) return 0;
    if (!listening) {
      window.addEventListener('message', onMessage);
      listening = true;
    }
    const params = frameAttributionParams(window);
    for (const iframe of frames(origin, root)) {
      if (managed.has(iframe)) continue;
      managed.add(iframe);
      n += 1;
      const url = frameUrl(iframe, origin);
      const next = url ? decorateFrameUrl(url, params) : null;
      if (next) {
        iframe.setAttribute('src', next);
      } else {
        // Loaded before this script ran: ask for its height again. Addressed
        // to any origin (`'*'`): the frame may still be on its initial
        // about:blank, and a targeted message to it is dropped with a console
        // warning on the host page (0.30.0). `hello` carries nothing, and the
        // frame answers it only when it comes from its parent window.
        const hello = (): void => {
          try {
            iframe.contentWindow?.postMessage({ source: FRAME_MESSAGE_SOURCE, type: 'hello' }, '*');
          } catch {
            /* no window yet: its first height comes on its own */
          }
        };
        hello();
        iframe.addEventListener('load', hello, { once: true });
      }
    }
  } catch {
    /* never into the host page */
  }
  return n;
}

if (typeof window !== 'undefined' && !window.__vitrinaLeadFormFrame) {
  window.__vitrinaLeadFormFrame = { scan };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => scan(), { once: true });
  else scan();
}
