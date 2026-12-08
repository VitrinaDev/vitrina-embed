// IIFE <script> entry (tsup → dist/lead-form.global.js), served by the API at
// `/lead-form.js` (app#10806) like `/visor.js`: one Vitrina host in the site's CSP.
//
//   <div data-vitrina-form="fm_XXXXXXXXXXXX"></div>
//   <script src="https://api.vitrinadev.com/lead-form.js" async></script>
//
// Every `[data-vitrina-form]` element on the page gets its form, drawn in its
// own shadow root. `data-api` (on the element, or on the script tag) overrides
// the API base; the default is this script's own origin + `/api/v1`.
// Elements added later: `VitrinaLeadForm.scan()`. Mounting the same element
// twice is a no-op, and so is a second copy of the script. Never throws into
// the host page.

import { mountLeadForm, type LeadFormHandle } from './lead-form';
import { validateHttpUrl } from './theme';

export { mountLeadForm };

declare global {
  interface Window {
    __vitrinaLeadForms?: WeakMap<Element, LeadFormHandle>;
  }
}

const FORM_ID = /^fm_[A-Za-z0-9]{6,40}$/;

function ownScript(): HTMLScriptElement | null {
  if (document.currentScript instanceof HTMLScriptElement) return document.currentScript;
  const all = Array.from(document.getElementsByTagName('script'));
  for (let i = all.length - 1; i >= 0; i -= 1) {
    if (/\/lead-form(?:\.[\w.-]+)?\.js(?:[?#]|$)/.test(all[i]!.getAttribute('src') ?? '')) return all[i]!;
  }
  return null;
}

// Read while the script is executing: `currentScript` is null afterwards.
const script = typeof document === 'undefined' ? null : ownScript();

function apiBase(override: string | null | undefined): string | null {
  const fromAttr = validateHttpUrl(override?.trim() || null);
  if (fromAttr) return fromAttr.replace(/\/+$/, '');
  const scriptApi = validateHttpUrl(script?.getAttribute('data-api')?.trim() || null);
  if (scriptApi) return scriptApi.replace(/\/+$/, '');
  try {
    const src = script?.src;
    return src ? `${new URL(src).origin}/api/v1` : null;
  } catch {
    return null;
  }
}

/** Mount every not-yet-mounted `[data-vitrina-form]` under `root`. Returns how many were mounted. */
export function scan(root: ParentNode = document): number {
  let n = 0;
  try {
    const mounted = (window.__vitrinaLeadForms ??= new WeakMap());
    for (const el of Array.from(root.querySelectorAll<HTMLElement>('[data-vitrina-form]'))) {
      if (mounted.has(el)) continue;
      const formId = (el.getAttribute('data-vitrina-form') ?? '').trim();
      const apiBaseUrl = apiBase(el.getAttribute('data-api'));
      if (!FORM_ID.test(formId) || !apiBaseUrl) continue;
      mounted.set(el, mountLeadForm(el, { formId, apiBaseUrl }));
      n += 1;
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
