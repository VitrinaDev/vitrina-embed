// The visitor's booking keyring — how "see and cancel your own booking without
// an account" is satisfied with no account, no password and no server-side
// enumeration surface.
//
// SENSITIVITY. This is NOT the visitor token. A `vt_` is a non-secret id the
// server re-issues on demand; a `bkt_` is a CAPABILITY — it is the only thing
// that can read or cancel a booking, it is returned exactly once (in the POST
// 201) and only its sha256 is stored server-side. Losing it loses the booking;
// leaking it lets a stranger cancel someone's visit. So it is never logged,
// never rendered, never put in a DOM attribute, and never sent anywhere except
// the two routes that exist to consume it.
//
// The server deliberately offers no "list my bookings" route (that would be an
// enumeration oracle on a public endpoint), so the browser holds its own ring
// and fans out. An entry whose GET answers 404 — cancelled and purged, wrong
// tenant, a key rotated underneath us — is DROPPED, because a token the server
// will not resolve is not a booking, it is litter.
//
// Namespaced by publicKey exactly like the visitor token, and every storage
// access degrades to memory rather than throwing into the host page.

import { safeLocalStorage, storageKey } from './storage';

const KEY_SUFFIX = ':bookings';

/**
 * One key on the ring. `displayId` and `startsAt` are cached alongside the
 * token ONLY so "Mis visitas" can be ordered and labelled before any network
 * round-trip resolves; the server's answer always wins once it lands.
 */
export interface BookingRecord {
  token: string;
  displayId: string;
  startsAt: string;
}

/** What one booking surface tells the other on the same page. Never a token. */
export interface BookingRingChange {
  /** The public code (`A-<n>`) of a visit that was just cancelled. */
  cancelled?: string;
}

export interface BookingStore {
  /** Every held record, oldest visit first. Never throws, never null. */
  list(): BookingRecord[];
  /** Add or replace by token, then persist. */
  add(record: BookingRecord): void;
  /** Drop one token — used when its GET 404s. */
  remove(token: string): void;
  /**
   * Say that the visitor's visits changed without the ring changing: a
   * cancellation keeps its record (it is the receipt), so no write announces it.
   */
  notify(change: BookingRingChange): void;
  /**
   * Hear about a change made through ANOTHER store of the same key on this page
   * (0.32.0: the chat and the inline booking side by side). A store never hears
   * itself, so a page with one surface hears nothing. Returns the unsubscribe.
   */
  subscribe(listener: (change: BookingRingChange) => void): () => void;
}

/**
 * The same-page signal. `storage` events only reach OTHER tabs, so two surfaces
 * on one page need their own: a `CustomEvent` on `window` naming the ring's
 * storage key and the store that changed it. It carries no token and no
 * personal data.
 */
const RING_EVENT = 'vitrina-bookings:changed';

/** Coerce a stored array, dropping anything that is not a usable record. */
function coerceRecords(input: unknown): BookingRecord[] {
  if (!Array.isArray(input)) return [];
  const out: BookingRecord[] = [];
  for (const entry of input) {
    if (!entry || typeof entry !== 'object') continue;
    const raw = entry as Record<string, unknown>;
    if (typeof raw.token !== 'string' || raw.token === '') continue;
    out.push({
      token: raw.token,
      displayId: typeof raw.displayId === 'string' ? raw.displayId : '',
      startsAt: typeof raw.startsAt === 'string' ? raw.startsAt : '',
    });
  }
  return out;
}

/** Oldest visit first, so "próximas" and "historial" split on one comparison. */
function byStartsAt(a: BookingRecord, b: BookingRecord): number {
  const ta = Date.parse(a.startsAt);
  const tb = Date.parse(b.startsAt);
  if (Number.isFinite(ta) && Number.isFinite(tb) && ta !== tb) return ta - tb;
  return a.token.localeCompare(b.token);
}

/**
 * Create a namespaced booking keyring. Falls back to an in-memory ring when
 * localStorage is unusable — the visitor then keeps their booking for the
 * pageview and loses it on reload, which is strictly better than the widget
 * throwing on a dealer's site.
 */
export function createBookingStore(publicKey: string): BookingStore {
  const key = storageKey(publicKey, KEY_SUFFIX);
  const ls = safeLocalStorage();
  /** This instance, so it can tell its own signal from the other surface's. */
  const self = {};
  let memory: BookingRecord[] | null = null;
  /** A write to storage failed: `memory` is ahead of storage and is the ring. */
  let memoryOnly = false;

  // STORAGE IS READ EVERY TIME (0.32.0), not once per instance. The ring has
  // more than one writer: another tab, and since 0.32.0 the inline booking
  // embed next to the chat on the same page (both keyed by the same pk_). A
  // ring cached at first read would not see the other writer's visit, and its
  // next add()/remove() would write the stale copy back over it, losing the
  // only token that can cancel that visit. With a single writer this reads the
  // very bytes this instance last wrote, so nothing changes.
  function read(): BookingRecord[] {
    if (!ls || memoryOnly) {
      memory ??= [];
      return memory;
    }
    try {
      const raw = ls.getItem(key);
      memory = raw ? coerceRecords(JSON.parse(raw)) : [];
    } catch {
      // Corrupt entry or blocked storage. An unreadable ring is an empty ring;
      // it must never take the widget down with it.
      memory ??= [];
    }
    return memory;
  }

  function write(records: BookingRecord[]): void {
    memory = records;
    if (!ls) return;
    try {
      ls.setItem(key, JSON.stringify(records));
      memoryOnly = false;
    } catch {
      // Keep the in-memory ring; storage full/blocked. From here this instance
      // trusts its own copy, exactly as it did before storage was re-read.
      memoryOnly = true;
    }
    emit({});
  }

  function emit(change: BookingRingChange): void {
    try {
      if (typeof window === 'undefined' || typeof CustomEvent !== 'function') return;
      window.dispatchEvent(new CustomEvent(RING_EVENT, { detail: { key, source: self, ...change } }));
    } catch {
      /* nobody to tell */
    }
  }

  return {
    list(): BookingRecord[] {
      return [...read()].sort(byStartsAt);
    },
    add(record: BookingRecord): void {
      if (!record?.token) return;
      const next = read().filter((r) => r.token !== record.token);
      next.push({
        token: record.token,
        displayId: record.displayId,
        startsAt: record.startsAt,
      });
      write(next);
    },
    notify(change: BookingRingChange): void {
      emit(typeof change?.cancelled === 'string' ? { cancelled: change.cancelled } : {});
    },
    subscribe(listener: (change: BookingRingChange) => void): () => void {
      if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') return () => {};
      const onChange = (event: Event): void => {
        const detail = (event as CustomEvent<{ key?: unknown; source?: unknown; cancelled?: unknown } | null>).detail;
        if (!detail || detail.key !== key || detail.source === self) return;
        try {
          listener(typeof detail.cancelled === 'string' ? { cancelled: detail.cancelled } : {});
        } catch {
          /* a listener's problem is not the ring's */
        }
      };
      window.addEventListener(RING_EVENT, onChange);
      return () => window.removeEventListener(RING_EVENT, onChange);
    },
    remove(token: string): void {
      const current = read();
      const next = current.filter((r) => r.token !== token);
      if (next.length !== current.length) write(next);
    },
  };
}
