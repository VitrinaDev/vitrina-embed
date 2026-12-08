// The attribution a lead form submission carries: `first_touch` and
// `last_touch`, the shape website-leads already takes.
//
// Built on the package's clinic booking attribution (`clinic-attribution.ts`:
// UTMs + fbclid/gclid of the live URL, else the click remembered for the tab,
// and the Atribu tracker's visitor id) plus the Meta browser ids (`_fbp`,
// `_fbc`), like the chat sends them.
//
//   last_touch  = what `bookingAttribution` answers now (live URL beats the tab's remembered click)
//   first_touch = the first ad click this TAB saw on a page running the form script
//
// Session-scoped on purpose, as the booking's is: no cross-visit profile, no
// URL, no referrer, no page title ever leave here (`source_url` travels only
// inside `consent`, as website-leads requires).

import { readMetaBrowserIds } from '../booking-link';
import { bookingAttribution, captureLandingClick } from '../clinic-attribution';
import type { LeadFormTouch } from './wire';

const FIRST_KEY = 'vitrina_form_first_touch';

const hasClick = (t: LeadFormTouch | null): t is LeadFormTouch =>
  !!t && Object.keys(t).some((k) => k !== 'anonymous_id' && k !== 'fbp' && k !== 'fbc');

/** Called once per page by the form: remember this tab's click and its first one. */
export function captureFormClick(win: Window = window): void {
  captureLandingClick(win);
  try {
    if (win.sessionStorage?.getItem(FIRST_KEY)) return;
    const now = bookingAttribution(win) as LeadFormTouch | null;
    if (!hasClick(now)) return;
    const { anonymous_id: _drop, ...click } = now;
    void _drop;
    win.sessionStorage?.setItem(FIRST_KEY, JSON.stringify(click));
  } catch {
    /* storage blocked: last_touch still reads the live URL */
  }
}

function storedFirst(win: Window): LeadFormTouch | null {
  try {
    const raw = win.sessionStorage?.getItem(FIRST_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const out: LeadFormTouch = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === 'string' && v) (out as Record<string, string>)[k] = v.slice(0, 500);
    }
    return hasClick(out) ? out : null;
  } catch {
    return null;
  }
}

/** `{ first_touch?, last_touch? }` for the submission, or undefined when there is nothing. */
export function leadFormAttribution(
  win: Window = window,
): { first_touch?: LeadFormTouch; last_touch?: LeadFormTouch } | undefined {
  const ids: LeadFormTouch = { ...readMetaBrowserIds(win.document) };
  const now = bookingAttribution(win) as LeadFormTouch | null;
  if (now?.anonymous_id) ids.anonymous_id = now.anonymous_id;
  const last: LeadFormTouch = { ...(now ?? {}), ...ids };
  const first = storedFirst(win);
  const out: { first_touch?: LeadFormTouch; last_touch?: LeadFormTouch } = {};
  if (first) out.first_touch = { ...first, ...ids };
  if (Object.keys(last).length > 0) out.last_touch = last;
  return out.first_touch || out.last_touch ? out : undefined;
}
