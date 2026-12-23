// `mountBooking`: the visit scheduler drawn INSIDE a page (a car's page on a
// dealer's own site), in its own shadow root on any element. Two ways in, one
// component, the lead form's pattern:
//   - the one-line script (`booking.global.js`, auto-mounts [data-vitrina-booking]);
//   - npm (`mountBooking(el, { publicKey, apiBaseUrl, vehicleId, vehicleLabel })`).
//
// ONE BOOKING FLOW. This file wires the SAME state machine the chat's overlay
// uses (booking-controller.ts, in its horizon mode) to a second painter
// (view.ts). The transport's four booking calls, the `bkt_` keyring, the
// Turnstile gate, the slot-taken bounce and the cancel flow are all the chat's;
// nothing about booking is decided here.
//
// THE GATE. Booking is server-gated per tenant (`GET /widget/config` →
// `bookingEnabled`). Off, or a config that cannot be read, draws NOTHING: the
// element stays empty with `data-vitrina-state="unavailable"`. A dealer's page
// must never show a broken calendar.
//
// NEVER THROWS INTO THE HOST PAGE: a missing key, a refused shadow root,
// blocked storage or a dead network each end in an empty element, never an
// exception on the dealer's site.

import { createBookingController, type BookingController } from '../booking-controller';
import { createBookingStore } from '../booking-store';
import type { BookingDraftKey, BookingViewState } from '../booking-ui';
import { resolveLocale, type RemoteWidgetConfig } from '../config';
import { ensureFontLoaded } from '../fonts';
import { makeInlineT, makeT } from '../i18n';
import { createRemoteConfigCache } from '../remote-config';
import { STORAGE_PREFIX } from '../storage';
import { validateHttpUrl } from '../theme';
import type { TokenStore } from '../token-store';
import { VitrinaTransport } from '../transport';
import { createTurnstileGate, type TurnstileGate } from '../turnstile';
import type { WidgetLocale } from '../types';
import { INLINE_BOOKING_CSS } from './styles';
import { INLINE_THEME_VARS, resolveInlineTheme, type BookingTheme, type BookingThemeMode } from './theme';
import { createInlineView, type InlineView } from './view';

export type BookingMountState = 'loading' | 'ready' | 'unavailable';

/** What a host hears when a visit is booked: no name, no phone, no token. */
export interface BookingDone {
  /** The dealer's own reference, `A-<n>`. */
  display_id: string;
  starts_at: string | null;
  ends_at: string | null;
  vehicle_id: string | null;
  vehicle_label: string | null;
}

export interface MountBookingOptions {
  /** The workspace's publishable key (`pk_…`). */
  publicKey: string;
  /** e.g. `https://api.vitrinadev.com/api/v1`. */
  apiBaseUrl: string;
  /**
   * The car, as an OPAQUE reference the server resolves: a Vitrina id,
   * `<provider>:<external id>` or `plate:<patente>`. Sent as `vehicle_id`,
   * never read here. Absent ⇒ a general visit.
   */
  vehicleId?: string | null;
  /** The car's title, as the visitor reads it. */
  vehicleLabel?: string | null;
  /** Default: the tenant's language. */
  locale?: WidgetLocale;
  /** A mode (`'light' | 'dark' | 'auto'`) or the full theme. Default: the tenant's, on the page's own ground. */
  theme?: BookingTheme | BookingThemeMode;
  /**
   * The dealership's own contact, for a car whose visit the team arranges: the
   * coordination screen offers it when the page has no chat. `whatsapp` falls
   * back to the number in the workspace's public config; `phone` has no other
   * source, so a page without a chat gives it here (`data-phone`, `data-whatsapp`).
   */
  contact?: { whatsapp?: string | null; phone?: string | null };
  /** Called once per confirmed visit; the element also emits `vitrina-booking:done`. */
  onBooked?: (done: BookingDone) => void;
}

export interface BookingHandle {
  /** Resolves once the block is drawn, or known to be unavailable. Never rejects. */
  ready: Promise<void>;
  /** Point the block at another car (an SPA route change). `null` ⇒ a general visit. */
  setVehicle(vehicleId: string | null, label?: string | null): void;
  destroy(): void;
}

declare global {
  interface Window {
    /** One handle per element, shared by the script and the npm entry. */
    __vitrinaBookings?: WeakMap<Element, BookingHandle>;
  }
}

/** The chat's public handle, when a chat widget (or its lazy stub) is on the page. */
interface ChatApi {
  open?: () => void;
  prefill?: (text: string) => void;
}

// The server's own limits for the booking body (vitrina-app, widget appointments).
const MAX_LABEL = 200;
const MAX_VEHICLE = 200;
const MAX_PAGE_URL = 2000;
// A `pk_` carries its allowed origins, so it grows with every domain (211 to
// 215 characters with one or two, more with more). The bound only keeps a
// pasted page out of a header; it is never a length to cut to.
const MAX_KEY = 8192;
const EVENT_DONE = 'vitrina-booking:done';

/**
 * TEXT FOR PEOPLE (the car's title): trimmed, and shortened to what the server
 * stores. The only kind of value this file is allowed to shorten.
 */
function label(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null;
  const text = value.trim();
  return text === '' ? null : text.slice(0, max).trim();
}

/**
 * AN IDENTIFIER (the car's reference): whole, or not at all. A cut reference is
 * a different car, so one over the limit, or with a control character in it
 * (a tab, a line break), is REFUSED (`null`), never shortened or repaired.
 * Everything else goes out untouched: the server owns what a reference means
 * (it reads «plate:zz.bb 13» and «plate:ZZ-BB-13» as the same patente), and the
 * query string and the JSON body encode whatever it holds.
 */
function whole(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null;
  const text = value.trim();
  if (text === '' || text.length > max || /[\u0000-\u001f\u007f]/.test(text)) return null;
  return text;
}

/**
 * THE CREDENTIAL (the publishable key): as an identifier, and with no white
 * space inside either. A key is one token in an `Authorization` header; one
 * with a space in it was pasted wrong, and no part of it is worth sending.
 */
function credential(value: unknown, max: number): string | null {
  const text = whole(value, max);
  return text === null || /\s/.test(text) ? null : text;
}

/**
 * The page the visit is booked from: http(s) only, without the hash. A URL over
 * the server's limit is left out, never trimmed: a shortened URL is another URL.
 */
export function bookingPageUrl(href: string | null | undefined): string | null {
  const valid = validateHttpUrl(href);
  if (!valid) return null;
  try {
    const url = new URL(valid);
    url.hash = '';
    return url.href.length <= MAX_PAGE_URL ? url.href : null;
  } catch {
    return null;
  }
}

function chatApi(): ChatApi | null {
  try {
    const w = window as unknown as { vitrinaChatInstance?: ChatApi; vitrinaChatApi?: ChatApi };
    const api = w.vitrinaChatInstance ?? w.vitrinaChatApi;
    return api && typeof api.open === 'function' ? api : null;
  } catch {
    return null;
  }
}

function setState(el: Element, state: BookingMountState): void {
  try {
    el.setAttribute('data-vitrina-state', state);
  } catch {
    /* an element that refuses an attribute still gets no calendar */
  }
}

const INERT: BookingHandle = { ready: Promise.resolve(), setVehicle() {}, destroy() {} };

export function mountBooking(el: HTMLElement, options: MountBookingOptions): BookingHandle {
  try {
    return mount(el, options);
  } catch {
    if (el && typeof el.setAttribute === 'function') setState(el, 'unavailable');
    return INERT;
  }
}

function mount(el: HTMLElement, options: MountBookingOptions): BookingHandle {
  if (!el || typeof el.setAttribute !== 'function' || typeof el.attachShadow !== 'function') return INERT;
  const registry = (window.__vitrinaBookings ??= new WeakMap<Element, BookingHandle>());
  const existing = registry.get(el);
  if (existing) return existing;

  // The key goes out exactly as given (trimmed), as the chat sends it: it is
  // also what names the shared keyring and the config cache in storage.
  const publicKey = credential(options?.publicKey, MAX_KEY);
  const apiBaseUrl = validateHttpUrl(options?.apiBaseUrl)?.replace(/\/+$/, '') ?? null;
  if (!publicKey || !apiBaseUrl) {
    setState(el, 'unavailable');
    return INERT;
  }

  const themeOption: BookingTheme =
    typeof options.theme === 'string' ? { mode: options.theme } : (options.theme ?? {});
  // A reference longer than the server takes cannot name a car: the visit is
  // then booked without one, with the title and the page (the server's own
  // path for a reference that does not resolve).
  let vehicleId = whole(options.vehicleId, MAX_VEHICLE);
  let vehicleLabel = label(options.vehicleLabel, MAX_LABEL);
  let locale: WidgetLocale = options.locale === 'en' || options.locale === 'es' ? options.locale : 'es';

  let destroyed = false;
  let settled = false;
  let controller: BookingController | null = null;
  let gate: TurnstileGate | null = null;
  let view: InlineView | null = null;
  let lastBooked: string | null = null;
  /** «Cancelar visita» on the confirmation: the visit to open once the list resolves. */
  let cancelAfterLoad: string | null = null;
  const offs: Array<() => void> = [];

  let resolveReady: () => void = () => {};
  const ready = new Promise<void>((resolve) => {
    resolveReady = resolve;
  });
  const settle = (state: BookingMountState): void => {
    if (destroyed) return;
    setState(el, state);
    if (!settled) {
      settled = true;
      resolveReady();
    }
  };

  setState(el, 'loading');
  const shadow = el.shadowRoot ?? el.attachShadow({ mode: 'open' });
  shadow.replaceChildren();

  // The booking routes carry no visitor token (transport.ts), so this store is
  // never read: the block starts no chat session and writes no `vt_`.
  const noVisitor: TokenStore = { get: () => null, set() {}, clear() {} };
  const transport = new VitrinaTransport({ apiBaseUrl, publicKey }, noVisitor);
  const cache = createRemoteConfigCache(publicKey);
  const store = createBookingStore(publicKey);

  function applyTheme(remote: RemoteWidgetConfig | null): void {
    if (!view) return;
    const block = view.root.firstElementChild as HTMLElement | null;
    if (!block) return;
    const theme = resolveInlineTheme(el, themeOption, remote?.theme?.accent, remote?.font);
    block.dataset.tone = theme.tone;
    if (theme.radius) block.dataset.radius = theme.radius;
    else block.removeAttribute('data-radius');
    for (const name of INLINE_THEME_VARS) block.style.removeProperty(name);
    for (const [name, value] of Object.entries(theme.vars)) block.style.setProperty(name, value);
    ensureFontLoaded(theme.font);
  }

  let remoteWhatsapp: string | null = null;

  /** wa.me wants the number as bare international digits. */
  function waDigits(input: unknown): string | null {
    if (typeof input !== 'string') return null;
    const digits = input.replace(/[\s()+\-.]/g, '');
    return /^\d{8,15}$/.test(digits) ? digits : null;
  }

  /** The paths besides the chat; the draft names the car, as the chat's does. */
  function getCoordinationContact(): { whatsappHref: string | null; phone: string | null } {
    const number = waDigits(options.contact?.whatsapp) ?? remoteWhatsapp;
    const t = makeT(locale);
    const draft = vehicleLabel
      ? t('coordinateDraftVehicle').replace('{vehicle}', vehicleLabel)
      : t('coordinateDraft');
    const phone = typeof options.contact?.phone === 'string' ? options.contact.phone.trim().slice(0, 40) : '';
    return {
      whatsappHref: number ? `https://wa.me/${number}?text=${encodeURIComponent(draft.trim())}` : null,
      phone: phone.replace(/\D/g, '').length >= 6 ? phone : null,
    };
  }

  function openChat(draftKey: BookingDraftKey): void {
    const chat = chatApi();
    if (!chat) return;
    const it = makeInlineT(locale);
    const draft =
      draftKey === 'otherDeviceDraft'
        ? it('otherDeviceDraft')
        : draftKey === 'coordinateDraft'
          ? vehicleLabel
            ? makeT(locale)('coordinateDraftVehicle').replace('{vehicle}', vehicleLabel)
            : makeT(locale)('coordinateDraft')
          : vehicleLabel
          ? it('writeUsDraftVehicle', { vehicle: vehicleLabel })
          : it('writeUsDraft');
    try {
      // The words already typed, as the chat's own booking overlay leaves them.
      if (typeof chat.prefill === 'function') chat.prefill(draft);
      else chat.open?.();
    } catch {
      /* the chat's problem stays the chat's */
    }
  }

  /** Draw the block (once) with what is known so far. */
  function draw(remote: RemoteWidgetConfig | null): void {
    if (destroyed) return;
    remoteWhatsapp = remote?.whatsapp?.number ?? null;
    locale = resolveLocale(options.locale === 'en' || options.locale === 'es' ? options.locale : undefined, remote);
    if (!view) {
      const style = document.createElement('style');
      style.textContent = INLINE_BOOKING_CSS;
      view = createInlineView({
        getT: () => makeT(locale),
        getIT: () => makeInlineT(locale),
        getLocale: () => locale,
        // Bound through the controller of the moment: the skeleton is on screen
        // before the gate has answered and a controller exists.
        callbacks: {
          onClose: () => controller?.callbacks.onClose(),
          onBack: () => controller?.callbacks.onBack(),
          onPrevMonth: () => {},
          onNextMonth: () => {},
          onPickDay: (day) => controller?.callbacks.onPickDay(day),
          onPickSlot: (startsAt) => controller?.callbacks.onPickSlot(startsAt),
          onFormChange: (patch) => controller?.callbacks.onFormChange(patch),
          onSubmitForm: () => controller?.callbacks.onSubmitForm(),
          onConfirm: () => controller?.callbacks.onConfirm(),
          onDone: () => controller?.callbacks.onDone(),
          onAskCancel: (ref) => controller?.callbacks.onAskCancel(ref),
          onKeepVisit: () => controller?.callbacks.onKeepVisit(),
          onConfirmCancel: () => controller?.callbacks.onConfirmCancel(),
          onBookAgain: () => controller?.callbacks.onBookAgain(),
          onChatFallback: (key) => controller?.callbacks.onChatFallback(key),
          onRetry: () => controller?.callbacks.onRetry(),
          onTurnstileSlot: (slot) => controller?.callbacks.onTurnstileSlot(slot),
        },
        getVehicleLabel: () => vehicleLabel,
        hasChat: () => chatApi() !== null,
        getCoordinationContact,
        onOpenVisits: () => controller?.openVisits(),
        onBackToAgenda: () => controller?.openBooking(),
        onCancelBooked: () => {
          if (!controller || !lastBooked) return;
          cancelAfterLoad = lastBooked;
          controller.openVisits();
        },
      });
      shadow.replaceChildren(style, view.root);
    }
    applyTheme(remote);
    view.refresh();
  }

  function onRender(state: BookingViewState): void {
    if (destroyed || !view) return;
    // «Cancelar visita» on the confirmation goes through the visits list (the
    // controller resolves a ref → token there). The list is not shown on the
    // way: the visitor asked about ONE visit.
    if (cancelAfterLoad && state.step === 'mis') {
      if (state.loading) return;
      const target = state.visits.find((v) => v.displayId === cancelAfterLoad && v.upcoming);
      cancelAfterLoad = null;
      if (target) {
        controller?.callbacks.onAskCancel(target.ref);
        return;
      }
    } else if (state.step !== 'ok') {
      cancelAfterLoad = null;
    }

    view.render(state);
    if (!state.loading && !settled) settle('ready');

    if (state.step === 'ok' && state.booked && state.booked.displayId !== lastBooked) {
      lastBooked = state.booked.displayId;
      announceBooked({
        display_id: state.booked.displayId,
        starts_at: state.selectedSlot?.startsAt ?? null,
        ends_at: state.selectedSlot?.endsAt ?? null,
        vehicle_id: vehicleId,
        vehicle_label: vehicleLabel,
      });
    }
  }

  function announceBooked(done: BookingDone): void {
    try {
      options.onBooked?.(done);
    } catch {
      /* a host callback that throws must not undo a confirmed visit's screen */
    }
    try {
      el.dispatchEvent(new CustomEvent(EVENT_DONE, { bubbles: true, composed: true, detail: done }));
    } catch {
      /* no CustomEvent: nothing to tell */
    }
  }

  function start(remote: RemoteWidgetConfig): void {
    draw(remote);
    gate = remote.turnstileSiteKey ? createTurnstileGate(remote.turnstileSiteKey) : null;
    controller = createBookingController({
      transport,
      store,
      getVehicle: () => ({ id: vehicleId, label: vehicleLabel }),
      getLocale: () => locale,
      onRender,
      onChip: (info) => {
        if (!destroyed) view?.setVisits(info);
      },
      onChatFallback: openChat,
      onClose: () => controller?.openBooking(),
      turnstile: gate,
      horizon: true,
      getBookingContext: () => ({
        vehicleLabel,
        pageUrl: bookingPageUrl(typeof location === 'undefined' ? null : location.href),
      }),
    });
    controller.refreshChip();
    controller.openBooking();

    // The ring has other writers (the chat on this page, another tab): recount
    // when the visitor comes back to the block.
    const recount = (): void => controller?.refreshChip();
    const onStorage = (e: Event): void => {
      const key = (e as StorageEvent).key;
      if (key === null || key === `${STORAGE_PREFIX}${publicKey}:bookings`) recount();
    };
    el.addEventListener('pointerenter', recount);
    el.addEventListener('focusin', recount);
    window.addEventListener('storage', onStorage);
    offs.push(
      () => el.removeEventListener('pointerenter', recount),
      () => el.removeEventListener('focusin', recount),
      () => window.removeEventListener('storage', onStorage),
    );
  }

  function teardown(): void {
    controller?.destroy();
    controller = null;
    gate?.destroy();
    gate = null;
    view?.destroy();
    view = null;
    for (const off of offs.splice(0, offs.length)) off();
    try {
      shadow.replaceChildren();
    } catch {
      /* page teardown */
    }
  }

  // A returning visitor's cached config (the chat's own cache, same key) says
  // whether to hold the block's height while the live answer is on its way.
  // It is a hint for the first paint only: the live config below decides.
  const hint = cache.read();
  if (hint?.bookingEnabled === true && hint.clinicBooking?.enabled !== true) draw(hint);

  void transport
    .fetchConfig()
    .then((remote) => {
      if (destroyed) return;
      // The dealer's visit scheduler only: a clinic books through its own flow.
      if (!remote || remote.bookingEnabled !== true || remote.clinicBooking?.enabled === true) {
        teardown();
        settle('unavailable');
        return;
      }
      cache.write(remote);
      start(remote);
    })
    .catch(() => {
      if (destroyed) return;
      teardown();
      settle('unavailable');
    });

  const handle: BookingHandle = {
    ready,
    setVehicle(id: string | null, title?: string | null): void {
      if (destroyed) return;
      vehicleId = whole(id, MAX_VEHICLE);
      // Another car never keeps the previous car's title.
      vehicleLabel = label(title, MAX_LABEL);
      cancelAfterLoad = null;
      view?.refresh();
      // Availability is per car: read it again, and start the flow over.
      controller?.openBooking({ reload: true });
    },
    destroy(): void {
      if (destroyed) return;
      teardown();
      destroyed = true;
      registry.delete(el);
      try {
        el.removeAttribute('data-vitrina-state');
      } catch {
        /* page teardown */
      }
      if (!settled) {
        settled = true;
        resolveReady();
      }
    },
  };
  registry.set(el, handle);
  return handle;
}
