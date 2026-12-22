// IIFE <script> entry (tsup → dist/booking.global.js), served by the API at
// `/booking.js` like `/lead-form.js`: one Vitrina host in the site's CSP.
//
//   <div data-vitrina-booking
//        data-key="pk_XXXX"
//        data-vehicle="veekls:680aa5b4ee7654137a594df5"
//        data-vehicle-label="Chevrolet Traverse 2020"></div>
//   <script src="https://api.vitrinadev.com/booking.js" async></script>
//
// Every `[data-vitrina-booking]` element on the page gets the visit scheduler,
// drawn in its own shadow root.
//
//   key   `data-key` on the element → on the script tag → `window.vitrinaChat.publicKey`
//         (a page that already installed the chat repeats nothing).
//   API   `data-api` on the element → on the script tag → `window.vitrinaChat.apiBaseUrl`
//         → this script's own origin + `/api/v1`.
//   car   `data-vehicle` (an opaque reference the server resolves) and
//         `data-vehicle-label` (its title). Both optional: none ⇒ a general visit.
//         Changing either on a mounted element points the block at the new car.
//   look  `data-locale` (`es` | `en`), `data-theme` (`light` | `dark` | `auto`),
//         `data-accent` (a CSS colour). Default: the tenant's, on the page's ground.
//
// Elements added later: `VitrinaBooking.scan()`. Mounting the same element
// twice is a no-op, and so is a second copy of the script. An element with no
// key to be found is left alone (`data-vitrina-state="unavailable"`) and picked
// up by a later scan. Never throws into the host page.

import { mountBooking, type BookingHandle, type MountBookingOptions } from './booking-inline';
import { validateHttpUrl } from './theme';

export { mountBooking };

const SELECTOR = '[data-vitrina-booking]';

function ownScript(): HTMLScriptElement | null {
  if (document.currentScript instanceof HTMLScriptElement) return document.currentScript;
  const all = Array.from(document.getElementsByTagName('script'));
  for (let i = all.length - 1; i >= 0; i -= 1) {
    if (/\/booking(?:\.[\w.-]+)?\.js(?:[?#]|$)/.test(all[i]!.getAttribute('src') ?? '')) return all[i]!;
  }
  return null;
}

// Read while the script is executing: `currentScript` is null afterwards.
const script = typeof document === 'undefined' ? null : ownScript();

function attr(el: Element | null, name: string): string | null {
  const value = el?.getAttribute(name)?.trim();
  return value ? value : null;
}

/** The chat's own config on the page, when it is a usable object. */
function chatConfig(): { publicKey?: unknown; apiBaseUrl?: unknown } | null {
  try {
    const cfg = (window as unknown as { vitrinaChat?: unknown }).vitrinaChat;
    return cfg && typeof cfg === 'object' ? (cfg as { publicKey?: unknown; apiBaseUrl?: unknown }) : null;
  } catch {
    return null;
  }
}

function publicKeyFor(el: Element): string | null {
  const chat = chatConfig()?.publicKey;
  return attr(el, 'data-key') ?? attr(script, 'data-key') ?? (typeof chat === 'string' && chat.trim() ? chat.trim() : null);
}

function apiBaseFor(el: Element): string | null {
  const chat = chatConfig()?.apiBaseUrl;
  const candidates = [attr(el, 'data-api'), attr(script, 'data-api'), typeof chat === 'string' ? chat : null];
  for (const candidate of candidates) {
    const valid = validateHttpUrl(candidate);
    if (valid) return valid.replace(/\/+$/, '');
  }
  try {
    const src = script?.src;
    return src ? `${new URL(src).origin}/api/v1` : null;
  } catch {
    return null;
  }
}

function optionsFor(el: Element, publicKey: string, apiBaseUrl: string): MountBookingOptions {
  const locale = attr(el, 'data-locale');
  const mode = attr(el, 'data-theme');
  const accent = attr(el, 'data-accent');
  return {
    publicKey,
    apiBaseUrl,
    vehicleId: attr(el, 'data-vehicle'),
    vehicleLabel: attr(el, 'data-vehicle-label'),
    contact: { whatsapp: attr(el, 'data-whatsapp'), phone: attr(el, 'data-phone') },
    ...(locale === 'es' || locale === 'en' ? { locale } : {}),
    theme: {
      ...(mode === 'light' || mode === 'dark' || mode === 'auto' ? { mode } : {}),
      ...(accent ? { accent } : {}),
    },
  };
}

/** A site that swaps the car on the same element (an SPA) only edits the attributes. */
function followVehicle(el: Element, handle: BookingHandle): void {
  if (typeof MutationObserver !== 'function') return;
  try {
    const observer = new MutationObserver(() => {
      // Destroyed (or remounted by the host): this watcher has nothing left to follow.
      if (window.__vitrinaBookings?.get(el) !== handle) {
        observer.disconnect();
        return;
      }
      handle.setVehicle(attr(el, 'data-vehicle'), attr(el, 'data-vehicle-label'));
    });
    observer.observe(el, { attributes: true, attributeFilter: ['data-vehicle', 'data-vehicle-label'] });
  } catch {
    /* the block still works; the host calls scan() or setVehicle() itself */
  }
}

/** Mount every not-yet-mounted `[data-vitrina-booking]` under `root`. Returns how many were mounted. */
export function scan(root: ParentNode = document): number {
  let n = 0;
  try {
    const mounted = (window.__vitrinaBookings ??= new WeakMap<Element, BookingHandle>());
    for (const el of Array.from(root.querySelectorAll<HTMLElement>(SELECTOR))) {
      try {
        if (mounted.has(el)) continue;
        const publicKey = publicKeyFor(el);
        const apiBaseUrl = apiBaseFor(el);
        if (!publicKey || !apiBaseUrl) {
          el.setAttribute('data-vitrina-state', 'unavailable');
          continue;
        }
        const handle = mountBooking(el, optionsFor(el, publicKey, apiBaseUrl));
        if (mounted.get(el) !== handle) continue;
        followVehicle(el, handle);
        n += 1;
      } catch {
        /* one bad element never stops the rest */
      }
    }
  } catch {
    /* never into the host page */
  }
  return n;
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => scan(), { once: true });
  else scan();
}
