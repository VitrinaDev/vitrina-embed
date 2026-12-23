// A mocked Vitrina API for the inline booking suites: the four booking routes,
// the config gate, and the chat routes a floating widget on the same page uses.
// The agenda is generated RELATIVE TO TODAY on the dealer's clock, so the hour
// the happy path books is always a real future hour.

import { vi, type Mock } from 'vitest';

export const BASE = 'https://api.example.com/api/v1';
/**
 * A made-up publishable key of a REAL key's length. A `pk_` carries its allowed
 * origins, so real ones run to 211 to 215 characters and grow with each domain.
 * Every suite here uses one that long: a short fake key is how a cut at 200
 * characters once passed every test and broke every real install.
 */
export function fakePublishableKey(length: number): string {
  const body = 'fixture.not.a.real.key.autos.example.cl.';
  return `pk_test_${body.repeat(Math.ceil(length / body.length))}`.slice(0, length - 1) + 'z';
}
export const FAKE_PK_215 = fakePublishableKey(215);
export const FAKE_PK_600 = fakePublishableKey(600);
export const PK = FAKE_PK_215;
export const TZ = 'America/Santiago';
export const TOKEN = 'bkt_zzzzyyyyxxxxwwwwvvvvuuuuttttssss';
export const BOOKINGS_KEY = `vtr:widget:${PK}:bookings`;
export const VEHICLE = 'veekls:680aa5b4ee7654137a594df5';
export const LABEL = 'Chevrolet Traverse 2020';

export function jsonRes(status: number, data: unknown): Response {
  return { ok: status >= 200 && status < 300, status, json: async () => ({ data }) } as unknown as Response;
}
export function refusalRes(status: number, reason: string): Response {
  return { ok: false, status, json: async () => ({ error: { details: { reason } } }) } as unknown as Response;
}
export function emptyRes(status: number): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => {
      throw new Error('no body');
    },
  } as unknown as Response;
}
function openStreamRes(signal?: AbortSignal): Response {
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(new TextEncoder().encode(': connected\n\n'));
      signal?.addEventListener('abort', () => {
        try {
          const err = new Error('aborted');
          err.name = 'AbortError';
          controller.error(err);
        } catch {
          /* already closed */
        }
      });
    },
  });
  return { ok: true, status: 200, body: stream, json: async () => ({}) } as unknown as Response;
}

/** The day `n` days from today, on the dealer's clock (`YYYY-MM-DD`). */
export function dayKey(n: number): string {
  const today = new Intl.DateTimeFormat('en-CA', {
    timeZone: TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
  const [y, m, d] = today.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

export interface WireSlot {
  startsAt: string;
  endsAt: string;
  label: string;
  labelLong: string;
  available: boolean;
}

/** A 30-minute block around midday in Santiago (UTC instants: the day holds in any season). */
export function slot(day: string, utcFrom: string, utcTo: string, available = true): WireSlot {
  return {
    startsAt: `${day}T${utcFrom}:00.000Z`,
    endsAt: `${day}T${utcTo}:00.000Z`,
    label: `${day} ${utcFrom}`,
    labelLong: `${day} ${utcFrom}`,
    available,
  };
}

// Tomorrow: two free hours around a taken one. The day after: closed. Then one
// more open day. Today itself offers nothing (inside the dealer's notice).
export const DAY1 = dayKey(1);
export const DAY2 = dayKey(2);
export const DAY3 = dayKey(3);
export const SLOT_A = slot(DAY1, '14:00', '14:30');
export const SLOT_TAKEN = slot(DAY1, '14:30', '15:00', false);
export const SLOT_B = slot(DAY1, '15:00', '15:30');
export const SLOT_C = slot(DAY3, '14:00', '14:30');
export const HORIZON_DAYS = 14;

export interface Call {
  method: string;
  url: URL;
  headers: Record<string, string>;
  body: Record<string, unknown> | null;
}

export interface MockServer {
  /** `GET /widget/config` data; `null` ⇒ the config cannot be read (500). */
  config: Record<string, unknown> | null;
  /** Hold the config answer open until resolved. */
  configGate: Promise<void> | null;
  configured: boolean;
  slots: WireSlot[];
  horizonEnd: string | null;
  /** The answer's `reason`; `null` ⇒ the key is absent (an older server). */
  reason: string | null;
  availabilityFails: boolean;
  book: (body: Record<string, unknown>) => Response;
  lookup: (token: string) => Response;
  cancel: (token: string) => Response;
  calls: Call[];
  fetch: Mock<FetchLike>;
  /** Calls to one route family, in order. */
  to(kind: RouteKind): Call[];
  /** The most recent call to one route family. */
  last(kind: RouteKind): Call;
}

export type RouteKind = 'config' | 'availability' | 'book' | 'lookup' | 'cancel';
export type FetchLike = (input: string, opts?: RequestInit) => Promise<Response>;

function appointment(displayId: string, startsAt: string, endsAt: string, status = 'scheduled'): Record<string, unknown> {
  return { displayId, status, startsAt, endsAt, vehicleId: null, customerName: 'Camila Fuentes', notes: null };
}

function kindOf(call: Call): string {
  const path = call.url.pathname;
  if (path.endsWith('/widget/config')) return 'config';
  if (path.endsWith('/widget/appointments/availability')) return 'availability';
  if (path.endsWith('/widget/appointments')) return call.method === 'POST' ? 'book' : 'other';
  if (path.includes('/widget/appointments/')) return call.method === 'DELETE' ? 'cancel' : 'lookup';
  return 'other';
}

/** Install the mocked API as `fetch`. Mutate the returned object to change the server. */
export function installServer(): MockServer {
  let booked: Record<string, unknown> | null = null;
  const server: MockServer = {
    config: { bookingEnabled: true },
    configGate: null,
    configured: true,
    slots: [SLOT_A, SLOT_TAKEN, SLOT_B, SLOT_C],
    horizonEnd: `${dayKey(HORIZON_DAYS - 1)}T18:00:00.000Z`,
    reason: null,
    availabilityFails: false,
    book: (body) => {
      booked = appointment('A-42', String(body.starts_at), String(body.ends_at));
      return jsonRes(201, { appointment: booked, managementToken: TOKEN });
    },
    lookup: (token) => (token === TOKEN && booked ? jsonRes(200, booked) : emptyRes(404)),
    cancel: (token) => {
      if (token !== TOKEN || !booked) return emptyRes(404);
      booked = { ...booked, status: 'cancelled' };
      return jsonRes(200, booked);
    },
    calls: [],
    fetch: vi.fn<FetchLike>(),
    to(kind) {
      return server.calls.filter((c) => kindOf(c) === kind);
    },
    last(kind) {
      const calls = server.to(kind);
      const call = calls[calls.length - 1];
      if (!call) throw new Error(`no ${kind} call`);
      return call;
    },
  };

  server.fetch = vi.fn<FetchLike>((input, opts) => {
    const url = new URL(String(input));
    const method = opts?.method ?? 'GET';
    const call: Call = {
      method,
      url,
      headers: { ...((opts?.headers ?? {}) as Record<string, string>) },
      body: opts?.body ? (JSON.parse(String(opts.body)) as Record<string, unknown>) : null,
    };
    server.calls.push(call);
    const kind = kindOf(call);
    if (kind === 'config') {
      // Read when the answer leaves, so a test can change it while the gate is held.
      const answer = (): Response => (server.config ? jsonRes(200, server.config) : emptyRes(500));
      return server.configGate ? server.configGate.then(answer) : Promise.resolve(answer());
    }
    if (kind === 'availability') {
      if (server.availabilityFails) return Promise.resolve(emptyRes(503));
      const body: Record<string, unknown> = { configured: server.configured, timezone: TZ, slots: server.slots };
      if (server.horizonEnd) body.horizon_end = server.horizonEnd;
      if (server.reason) body.reason = server.reason;
      return Promise.resolve(jsonRes(200, body));
    }
    if (kind === 'book') return Promise.resolve(server.book(call.body ?? {}));
    const token = decodeURIComponent(url.pathname.split('/').pop() ?? '');
    if (kind === 'lookup') return Promise.resolve(server.lookup(token));
    if (kind === 'cancel') return Promise.resolve(server.cancel(token));

    // The floating chat on the same page.
    const path = url.pathname;
    if (path.includes('/widget/conversations')) {
      return Promise.resolve(jsonRes(200, { visitorToken: 'vt_srv', conversationExternalId: 'web:a', expiresAt: 'x' }));
    }
    if (path.includes('/widget/messages')) return Promise.resolve(jsonRes(200, { messages: [], conversation: null }));
    if (path.includes('/widget/stream')) return Promise.resolve(openStreamRes(opts?.signal ?? undefined));
    return Promise.resolve(emptyRes(404));
  });
  vi.stubGlobal('fetch', server.fetch);
  return server;
}

/** The page a visit is booked from. */
export function setPageUrl(url: string): void {
  (window as unknown as { happyDOM: { setURL(url: string): void } }).happyDOM.setURL(url);
}

export function typeInto(el: HTMLInputElement, value: string): void {
  el.value = value;
  el.dispatchEvent(new Event('input', { bubbles: true }));
}
export function check(el: HTMLInputElement, value: boolean): void {
  el.checked = value;
  el.dispatchEvent(new Event('change', { bubbles: true }));
}
export function press(el: Element, key: string): KeyboardEvent {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
  el.dispatchEvent(event);
  return event;
}
