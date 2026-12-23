// Inline booking (`mountBooking`): the visit scheduler drawn inside a car's page.
//
// The properties worth a test, in the order they can hurt someone:
//
//   1. A TENANT WITHOUT THE AGENDA GETS AN EMPTY ELEMENT. Not a broken calendar
//      on a dealer's site: nothing at all, and a state the host can read.
//   2. THE REQUESTS ARE THE CONTRACT. The car travels as an opaque `vehicle_id`
//      on availability and on the booking, with its title and the page.
//   3. THE VISITOR NEVER LOSES WHAT THEY TYPED: a slot taken under them, or a
//      refused verification, keeps every field.
//   4. ONE KEYRING. A visit booked here shows in the chat's «Mis reservas», and
//      the chat's visits show here; neither writer erases the other's token.
//   5. THE HOST PAGE IS NEVER BROKEN: no throw on a hostile page, no listener or
//      node left behind after destroy(), no `bkt_` in the DOM.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { bookingPageUrl } from '../src/booking-inline/mount';
import { createBookingStore } from '../src/booking-store';
import { INLINE_BOOKING_STRINGS } from '../src/i18n';
import { init, mountBooking, type BookingDone, type BookingHandle, type MountBookingOptions } from '../src/index';
import {
  BASE,
  BOOKINGS_KEY,
  DAY1,
  FAKE_PK_215,
  FAKE_PK_600,
  DAY2,
  DAY3,
  HORIZON_DAYS,
  LABEL,
  PK,
  SLOT_A,
  SLOT_B,
  SLOT_C,
  SLOT_TAKEN,
  TOKEN,
  VEHICLE,
  check,
  dayKey,
  installServer,
  jsonRes,
  press,
  refusalRes,
  setPageUrl,
  typeInto,
  type MockServer,
} from './booking-inline-helpers';

const PAGE = 'https://autos.example.cl/autos/chevrolet-traverse-2020?utm_source=ig';

let server: MockServer;
let handles: BookingHandle[];

beforeEach(() => {
  localStorage.clear();
  setPageUrl(`${PAGE}#fotos`);
  server = installServer();
  handles = [];
});

afterEach(() => {
  for (const handle of handles) handle.destroy();
  document.body.replaceChildren();
  document.querySelectorAll('[data-vitrina-widget]').forEach((n) => n.remove());
  delete (window as { vitrinaChatInstance?: unknown }).vitrinaChatInstance;
  delete (window as { turnstile?: unknown }).turnstile;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

interface Mounted {
  el: HTMLElement;
  handle: BookingHandle;
  root: ShadowRoot;
  q<T extends Element = HTMLElement>(sel: string): T | null;
  must<T extends Element = HTMLElement>(sel: string): T;
  all<T extends Element = HTMLElement>(sel: string): T[];
}

function mountOn(el: HTMLElement, options: Partial<MountBookingOptions> = {}): Mounted {
  const handle = mountBooking(el, {
    publicKey: PK,
    apiBaseUrl: BASE,
    vehicleId: VEHICLE,
    vehicleLabel: LABEL,
    locale: 'es',
    ...options,
  });
  handles.push(handle);
  const root = (): ShadowRoot => {
    if (!el.shadowRoot) throw new Error('no shadow root');
    return el.shadowRoot;
  };
  return {
    el,
    handle,
    get root() {
      return root();
    },
    q: <T extends Element = HTMLElement>(sel: string) => root().querySelector(sel) as T | null,
    must: <T extends Element = HTMLElement>(sel: string) => {
      const found = root().querySelector(sel) as T | null;
      if (!found) throw new Error(`missing ${sel}`);
      return found;
    },
    all: <T extends Element = HTMLElement>(sel: string) => Array.from(root().querySelectorAll(sel)) as T[],
  };
}

async function mount(options: Partial<MountBookingOptions> = {}): Promise<Mounted> {
  const el = document.createElement('div');
  document.body.append(el);
  const m = mountOn(el, options);
  await m.handle.ready;
  return m;
}

const slotSel = (startsAt: string): string => `[data-slot="${startsAt}"]`;
const daySel = (day: string): string => `[data-day="${day}"]`;
const PRIMARY = '.vb-aux .vb-actions .vb-btn[data-variant="primary"]';

function fillForm(m: Mounted, over: { name?: string; phone?: string; email?: string } = {}): void {
  typeInto(m.must<HTMLInputElement>('input[name="name"]'), over.name ?? 'Camila Fuentes');
  typeInto(m.must<HTMLInputElement>('input[name="phone"]'), over.phone ?? '+56 9 8765 4321');
  typeInto(m.must<HTMLInputElement>('input[name="email"]'), over.email ?? 'camila@correo.cl');
  check(m.must<HTMLInputElement>('input[type="checkbox"]'), true);
}
function submitForm(m: Mounted): void {
  m.must<HTMLFormElement>('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
}
const formShown = (m: Mounted): boolean => !m.must<HTMLFormElement>('form').hidden;
const onSummary = (m: Mounted): boolean => m.must('.vb').dataset.step === 'resumen';

/** Pick an hour, fill the form, and land on the summary. */
async function toSummary(m: Mounted, startsAt = SLOT_A.startsAt): Promise<void> {
  m.must<HTMLButtonElement>(slotSel(startsAt)).click();
  expect(formShown(m)).toBe(true);
  fillForm(m);
  submitForm(m);
  await vi.waitFor(() => expect(onSummary(m)).toBe(true));
}
async function book(m: Mounted, startsAt = SLOT_A.startsAt): Promise<void> {
  await toSummary(m, startsAt);
  m.must<HTMLButtonElement>(PRIMARY).click();
  await vi.waitFor(() => expect(m.must('.vb').dataset.step).toBe('ok'));
}

describe('the gate', () => {
  it('draws nothing when the tenant has no booking: an empty element marked unavailable', async () => {
    server.config = { bookingEnabled: false };
    const m = await mount();
    expect(m.el.getAttribute('data-vitrina-state')).toBe('unavailable');
    expect(m.root.childNodes.length).toBe(0);
    expect(m.el.childNodes.length).toBe(0);
    expect(server.to('availability')).toHaveLength(0);
  });

  it('draws nothing when the config cannot be read', async () => {
    server.config = null;
    const m = await mount();
    expect(m.el.getAttribute('data-vitrina-state')).toBe('unavailable');
    expect(m.root.childNodes.length).toBe(0);
  });

  it('draws nothing when the network is down', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('offline'))));
    const m = await mount();
    expect(m.el.getAttribute('data-vitrina-state')).toBe('unavailable');
    expect(m.root.childNodes.length).toBe(0);
  });

  it('leaves a clinic to its own flow', async () => {
    server.config = { bookingEnabled: true, clinicBooking: { enabled: true } };
    const m = await mount();
    expect(m.el.getAttribute('data-vitrina-state')).toBe('unavailable');
    expect(m.root.childNodes.length).toBe(0);
  });

  it('says loading while the gate is open, and draws no skeleton to a first-time visitor', async () => {
    let open: () => void = () => {};
    server.configGate = new Promise<void>((resolve) => {
      open = resolve;
    });
    const el = document.createElement('div');
    document.body.append(el);
    const m = mountOn(el);
    expect(el.getAttribute('data-vitrina-state')).toBe('loading');
    expect(m.root.childNodes.length).toBe(0);
    open();
    await m.handle.ready;
    expect(el.getAttribute('data-vitrina-state')).toBe('ready');
  });

  it('holds the height with a skeleton for a visitor whose cached config says booking is on', async () => {
    localStorage.setItem(`vtr:widget:${PK}:config`, JSON.stringify({ bookingEnabled: true }));
    let open: () => void = () => {};
    server.configGate = new Promise<void>((resolve) => {
      open = resolve;
    });
    const el = document.createElement('div');
    document.body.append(el);
    const m = mountOn(el);
    expect(m.q('.vb-skel')).not.toBeNull();
    // The cache is a hint: the live answer still decides.
    server.config = { bookingEnabled: false };
    open();
    await m.handle.ready;
    expect(el.getAttribute('data-vitrina-state')).toBe('unavailable');
    expect(m.root.childNodes.length).toBe(0);
  });
});

describe('the picker', () => {
  it('shows every day of the horizon from today, closed days dimmed and never removed', async () => {
    const m = await mount();
    expect(m.el.getAttribute('data-vitrina-state')).toBe('ready');
    const tiles = m.all<HTMLButtonElement>('.vb-strip [role="radio"]');
    expect(tiles).toHaveLength(HORIZON_DAYS);
    expect(tiles.map((t) => t.dataset.day)).toEqual(Array.from({ length: HORIZON_DAYS }, (_, i) => dayKey(i)));
    const open = tiles.filter((t) => !t.disabled).map((t) => t.dataset.day);
    expect(open).toEqual([DAY1, DAY3]);
    expect(m.must<HTMLButtonElement>(daySel(DAY2)).getAttribute('aria-label')).toContain('sin horas disponibles');
    expect(tiles[0]!.querySelector('.vb-wd')!.textContent).toBe('Hoy');
  });

  it('preselects the first day with a free hour and lists its hours, taken ones disabled', async () => {
    const m = await mount();
    expect(m.must(daySel(DAY1)).getAttribute('aria-checked')).toBe('true');
    const chips = m.all<HTMLButtonElement>('.vb-hours [role="radio"]');
    expect(chips.map((c) => c.dataset.slot)).toEqual([SLOT_A.startsAt, SLOT_TAKEN.startsAt, SLOT_B.startsAt]);
    expect(chips.map((c) => c.disabled)).toEqual([false, true, false]);
    expect(chips[1]!.getAttribute('aria-label')).toBe('14:30, Hora tomada'.replace('14:30', chips[1]!.textContent!));
    expect(formShown(m)).toBe(false);
  });

  it('writes the intro with the car, and the general one without', async () => {
    const withCar = await mount();
    expect(withCar.must('.vb-intro').textContent).toBe(
      'Elige el día y la hora que te acomoden para ver el Chevrolet Traverse 2020 en persona.',
    );
    expect(withCar.must('.vb-intro strong').textContent).toBe(LABEL);
    const general = await mount({ vehicleId: null, vehicleLabel: null });
    expect(general.must('.vb-intro').textContent).toBe('Elige el día y la hora que te acomoden para visitarnos.');
    expect(server.last('availability').url.searchParams.has('vehicle_id')).toBe(false);
  });

  it('draws no heading of its own: the section heading belongs to the host page', async () => {
    const m = await mount();
    // The picker starts at the intro line. A dealer's page has its own «Agenda tu visita», in its own face.
    expect(m.all('h1, h2, h3, [role="heading"]')).toHaveLength(0);
    expect(m.must('.vb').firstElementChild).toBe(m.must('.vb-intro'));
    expect(m.root.textContent).not.toContain('Agenda tu visita');
    // The later screens title themselves (h3), in the block's own sans face, never the page's.
    await toSummary(m);
    expect(m.all('h1, h2')).toHaveLength(0);
    expect(m.all('h3').map((h) => h.textContent)).toEqual(['Revisa y confirma']);
    expect(m.must('style').textContent).toMatch(/:host\s*\{[^}]*all:\s*initial/);
  });

  it('speaks English when asked, and the tenant language otherwise', async () => {
    const en = await mount({ locale: 'en' });
    expect(en.must('.vb-intro').textContent).toContain('Pick the day and time');
    server.config = { bookingEnabled: true, locale: 'en' };
    const el = document.createElement('div');
    document.body.append(el);
    const tenant = mountOn(el, { locale: undefined });
    await tenant.handle.ready;
    expect(tenant.must('.vb-intro').textContent).toContain('Pick the day and time');
  });

  it('offers a retry when the agenda fails to load, and recovers', async () => {
    server.availabilityFails = true;
    const m = await mount();
    expect(m.must('.vb').dataset.mode).toBe('failed');
    expect(m.must('.vb-state-title').textContent).toBe('No pudimos cargar la agenda');
    expect(m.must('.vb-strip').closest<HTMLElement>('.vb-section')!.hidden).toBe(true);
    server.availabilityFails = false;
    m.must<HTMLButtonElement>('[data-act="retry"]').click();
    await vi.waitFor(() => expect(m.must('.vb').dataset.mode).toBe('ready'));
    expect(m.all('.vb-strip [role="radio"]')).toHaveLength(HORIZON_DAYS);
  });

  it('has a screen for a horizon with no free hours, with the chat as the way out only when a chat exists', async () => {
    server.slots = [SLOT_TAKEN];
    const alone = await mount();
    expect(alone.must('.vb').dataset.mode).toBe('empty');
    expect(alone.must('.vb-state-title').textContent).toBe('No quedan horas disponibles');
    expect(alone.q('[data-act="chat"]')).toBeNull();
    expect(alone.must<HTMLElement>('.vb-intro').hidden).toBe(true);

    const chat = { open: vi.fn(), prefill: vi.fn() };
    (window as unknown as { vitrinaChatInstance: unknown }).vitrinaChatInstance = chat;
    const withChat = await mount();
    withChat.must<HTMLButtonElement>('[data-act="chat"]').click();
    expect(chat.prefill).toHaveBeenCalledWith(expect.stringContaining(LABEL));
  });

  it('opens the chat when it cannot take a draft', async () => {
    server.slots = [];
    const chat = { open: vi.fn() };
    (window as unknown as { vitrinaChatInstance: unknown }).vitrinaChatInstance = chat;
    const m = await mount();
    m.must<HTMLButtonElement>('[data-act="chat"]').click();
    expect(chat.open).toHaveBeenCalledTimes(1);
  });

  describe('a car whose visit the team arranges (reason coordination_required)', () => {
    it('shows the coordination message and a chat button that names the car', async () => {
      server.slots = [];
      server.reason = 'coordination_required';
      const chat = { open: vi.fn(), prefill: vi.fn() };
      (window as unknown as { vitrinaChatInstance: unknown }).vitrinaChatInstance = chat;
      const m = await mount();
      expect(m.must('.vb').dataset.mode).toBe('coordination');
      expect(m.must('.vb-state-title').textContent).toBe(
        'Coordinamos la visita contigo: déjanos tu nombre y teléfono y te confirmamos día y hora.',
      );
      expect(m.must<HTMLElement>('.vb-intro').hidden).toBe(true);
      expect(m.q('.vb-state-body')).toBeNull();
      expect(m.must<HTMLElement>('[data-act="coordinate"]').className).toBe('vb-btn');
      expect(m.must<HTMLElement>('[data-act="coordinate"]').dataset.variant).toBe('primary');
      m.must<HTMLButtonElement>('[data-act="coordinate"]').click();
      expect(chat.prefill).toHaveBeenCalledWith(expect.stringContaining(LABEL));
      expect(chat.prefill.mock.calls[0]![0]).toMatch(/coordinar una visita/);
    });

    it('English twins for the WhatsApp-only and phone-only sentences', async () => {
      server.slots = [];
      server.reason = 'coordination_required';
      const wa = await mount({ locale: 'en', contact: { whatsapp: '56951638117' } });
      expect(wa.must('.vb-state-title').textContent).toBe(
        'We will arrange the visit with you: message us on WhatsApp and we will confirm the day and time.',
      );
      const phone = await mount({ locale: 'en', contact: { phone: '22 345 6789' } });
      expect(phone.must('.vb-state-title').textContent).toBe(
        'We will arrange the visit with you: call us and we will confirm the day and time.',
      );
    });

    it('speaks English', async () => {
      server.slots = [];
      server.reason = 'coordination_required';
      (window as unknown as { vitrinaChatInstance: unknown }).vitrinaChatInstance = { open: vi.fn() };
      const m = await mount({ locale: 'en' });
      expect(m.must('.vb-state-title').textContent).toContain('leave us your name and phone number');
      expect(m.must('[data-act="coordinate"]').textContent).toBe('Leave my details in the chat');
    });

    it('on a page with NO chat there is still something to click: the dealership WhatsApp from the page, naming the car', async () => {
      server.slots = [];
      server.reason = 'coordination_required';
      const m = await mount({ contact: { whatsapp: '+56 9 5163 8117', phone: '+56 2 2345 6789' } });
      const wa = m.must<HTMLAnchorElement>('[data-act="coordinate-whatsapp"]');
      expect(wa.href).toContain('https://wa.me/56951638117?text=');
      expect(decodeURIComponent(wa.href)).toContain(LABEL);
      expect(wa.textContent).toBe('Escribir por WhatsApp');
      // WhatsApp + phone, no chat: the WhatsApp sentence, both actions, real buttons (first primary, second secondary).
      expect(m.must('.vb-state-title').textContent).toBe(
        'Coordinamos la visita contigo: escríbenos por WhatsApp y te confirmamos día y hora.',
      );
      expect(wa.className).toBe('vb-btn');
      expect(wa.dataset.variant).toBe('primary');
      const call = m.must<HTMLAnchorElement>('[data-act="coordinate-phone"]');
      expect(call.getAttribute('href')).toBe('tel:+56223456789');
      expect(call.textContent).toBe('Llamar al +56 2 2345 6789');
      expect(call.className).toBe('vb-btn');
      expect(call.dataset.variant).toBe('ghost');
      expect(m.q('[data-act="coordinate"]')).toBeNull();
    });

    it('falls back to the WhatsApp number of the public config, and to the phone alone when that is all there is', async () => {
      server.slots = [];
      server.reason = 'coordination_required';
      server.config = { bookingEnabled: true, whatsapp: { number: '56951638117' } };
      const fromConfig = await mount();
      expect(fromConfig.must<HTMLAnchorElement>('[data-act="coordinate-whatsapp"]').href).toContain('wa.me/56951638117');

      server.config = { bookingEnabled: true };
      const phoneOnly = await mount({ contact: { phone: '22 345 6789' } });
      expect(phoneOnly.q('[data-act="coordinate-whatsapp"]')).toBeNull();
      expect(phoneOnly.must('[data-act="coordinate-phone"]').textContent).toBe('Llamar al 22 345 6789');
      // Phone only: nowhere to leave a name, so the sentence says to call; the button is the primary one.
      expect(phoneOnly.must('.vb-state-title').textContent).toBe(
        'Coordinamos la visita contigo: llámanos y te confirmamos día y hora.',
      );
      expect(phoneOnly.must<HTMLElement>('[data-act="coordinate-phone"]').dataset.variant).toBe('primary');
      // WhatsApp only (config number): the WhatsApp sentence.
      expect(fromConfig.must('.vb-state-title').textContent).toBe(
        'Coordinamos la visita contigo: escríbenos por WhatsApp y te confirmamos día y hora.',
      );
    });

    it('ignores a page contact that is not a number', async () => {
      server.slots = [];
      server.reason = 'coordination_required';
      const m = await mount({ contact: { whatsapp: 'hola', phone: 'abc' } });
      expect(m.q('[data-act="coordinate-whatsapp"]')).toBeNull();
      expect(m.q('[data-act="coordinate-phone"]')).toBeNull();
      // Nothing to click: no «déjanos tu nombre y teléfono», nothing promised.
      expect(m.must('.vb-state-title').textContent).toBe(
        'La visita a este auto se coordina directamente con la automotora.',
      );
      expect(m.must('.vb-state-title').textContent).not.toMatch(/nombre|teléfono/i);
      expect(m.q('.vb-state-actions')).toBeNull();
    });

    it('NO CONTACT PATH: no chat, no data-whatsapp/data-phone and no workspace WhatsApp in the public config → the sentence alone, nothing to click', async () => {
      server.slots = [];
      server.reason = 'coordination_required';
      // The public config carries only a WhatsApp number (no phone, e-mail or contact page): with none, there is no action to offer.
      server.config = { bookingEnabled: true };
      const m = await mount();
      expect(m.must('.vb').dataset.mode).toBe('coordination');
      expect(m.must('.vb-state-title').textContent).toBe(
        'La visita a este auto se coordina directamente con la automotora.',
      );
      expect(m.q('.vb-state-actions')).toBeNull();
      expect(m.q('[data-act="coordinate"]')).toBeNull();
      expect(m.q('a[href]')).toBeNull();
    });

    it('the no-path sentence has its English twin', async () => {
      server.slots = [];
      server.reason = 'coordination_required';
      const m = await mount({ locale: 'en' });
      expect(m.must('.vb-state-title').textContent).toBe(
        'The visit to this car is arranged directly with the dealership.',
      );
    });

    it('with no hours and any other reason, or none, stays the plain no-hours screen', async () => {
      for (const reason of [null, 'something_else']) {
        server.slots = [];
        server.reason = reason;
        const m = await mount();
        expect(m.must('.vb').dataset.mode).toBe('empty');
        expect(m.must('.vb-state-title').textContent).toBe('No quedan horas disponibles');
        expect(m.q('[data-act="coordinate"]')).toBeNull();
      }
    });

    it('a reason on an answer that still has hours changes nothing', async () => {
      server.reason = 'coordination_required';
      const m = await mount();
      expect(m.must('.vb').dataset.mode).toBe('ready');
    });
  });

  it('has a screen for a tenant whose schedule is not configured', async () => {
    server.configured = false;
    server.slots = [];
    const m = await mount();
    expect(m.must('.vb').dataset.mode).toBe('notConfigured');
    expect(m.must('.vb-state-title').textContent).toBe('La agenda todavía no está disponible');
  });
});

describe('booking a visit', () => {
  it('sends exactly the contract: the car on availability, and the car, its title and the page on the booking', async () => {
    const done: BookingDone[] = [];
    const heard: BookingDone[] = [];
    document.addEventListener('vitrina-booking:done', (e) => heard.push((e as CustomEvent<BookingDone>).detail), {
      once: true,
    });
    const m = await mount({ onBooked: (d) => done.push(d) });

    // 1. The gate, then the whole horizon in ONE availability read.
    expect(server.calls.map((c) => `${c.method} ${c.url.pathname}`)).toEqual([
      'GET /api/v1/widget/config',
      'GET /api/v1/widget/appointments/availability',
    ]);
    const availability = server.to('availability')[0]!;
    expect(availability.url.searchParams.get('vehicle_id')).toBe(VEHICLE);
    expect(availability.url.searchParams.get('from')!.slice(0, 10)).toBe(dayKey(0));
    expect(availability.url.searchParams.get('to')!.slice(0, 10) > dayKey(HORIZON_DAYS)).toBe(true);
    for (const call of server.calls) {
      expect(call.headers.Authorization).toBe(`Bearer ${PK}`);
      expect(call.headers['X-Vitrina-Visitor']).toBeUndefined();
    }

    // 2. Hour → form (in place) → summary → confirm.
    await toSummary(m);
    expect(m.must<HTMLElement>('.vb-intro').hidden).toBe(true);
    expect(m.must('.vb-aux [data-title]').textContent).toBe('Revisa y confirma');
    expect(m.all('.vb-aux .vb-rowline').map((n) => n.textContent)).toEqual([
      'Camila Fuentes',
      '+56 9 8765 4321',
      'camila@correo.cl',
    ]);
    expect(m.must(PRIMARY).textContent).toBe('Confirmar visita');
    m.must<HTMLButtonElement>(PRIMARY).click();
    await vi.waitFor(() => expect(m.must('.vb').dataset.step).toBe('ok'));

    // 3. The booking itself, byte for byte.
    expect(server.to('book')).toHaveLength(1);
    expect(server.to('book')[0]!.body).toEqual({
      starts_at: SLOT_A.startsAt,
      ends_at: SLOT_A.endsAt,
      name: 'Camila Fuentes',
      consent: true,
      phone: '+56 9 8765 4321',
      email: 'camila@correo.cl',
      vehicle_id: VEHICLE,
      vehicle_label: LABEL,
      page_url: PAGE,
    });

    // 4. The confirmation.
    expect(m.must('.vb-aux [data-title]').textContent).toBe('Visita confirmada');
    expect(m.must('.vb-rowval[data-code]').textContent).toBe('A-42');
    expect(m.all('.vb-aux .vb-actions button:not([hidden])').map((b) => b.textContent)).toEqual([
      'Agendar otra',
      'Cancelar visita',
    ]);

    // 5. The host hears it once, with no personal data and no token.
    const expected: BookingDone = {
      display_id: 'A-42',
      starts_at: SLOT_A.startsAt,
      ends_at: SLOT_A.endsAt,
      vehicle_id: VEHICLE,
      vehicle_label: LABEL,
    };
    expect(done).toEqual([expected]);
    expect(heard).toEqual([expected]);

    // 6. The capability is in the keyring and nowhere in the DOM.
    expect(localStorage.getItem(BOOKINGS_KEY)).toContain(TOKEN);
    expect(m.root.innerHTML).not.toContain('bkt_');
    expect(document.documentElement.outerHTML).not.toContain('bkt_');
  });

  it('checks the form before the summary: name, phone, email shape and the consent box', async () => {
    const m = await mount();
    m.must<HTMLButtonElement>(slotSel(SLOT_A.startsAt)).click();
    typeInto(m.must<HTMLInputElement>('input[name="email"]'), 'camila@');
    submitForm(m);
    expect(onSummary(m)).toBe(false);
    const errors = m.all('.vb-err').filter((e) => !e.hidden).map((e) => e.textContent);
    expect(errors).toEqual([
      'Escribe tu nombre.',
      'Escribe tu teléfono de contacto.',
      'Revisa el email, parece incompleto.',
      'Marca la casilla para que podamos coordinar tu visita.',
    ]);
    const name = m.must<HTMLInputElement>('input[name="name"]');
    expect(name.getAttribute('aria-invalid')).toBe('true');
    expect(m.root.getElementById(name.getAttribute('aria-describedby')!)!.textContent).toBe('Escribe tu nombre.');
    expect(m.root.activeElement).toBe(name);
    // Every input is tied to its label.
    for (const input of m.all<HTMLInputElement>('form input')) {
      expect(input.id).not.toBe('');
      expect(m.q(`label[for="${input.id}"]`) ?? input.closest('label')).not.toBeNull();
    }
    // The email is optional: without it the form passes.
    fillForm(m, { email: '' });
    submitForm(m);
    await vi.waitFor(() => expect(onSummary(m)).toBe(true));
    m.must<HTMLButtonElement>(PRIMARY).click();
    await vi.waitFor(() => expect(server.to('book')).toHaveLength(1));
    expect(server.to('book')[0]!.body).not.toHaveProperty('email');
  });

  it('keeps the form when the slot is taken under the visitor, and books the next hour', async () => {
    const m = await mount();
    // The real server answers a taken slot with HTTP 400 and `error.details.reason = "slot_taken"`.
    server.book = () => refusalRes(400, 'slot_taken');
    await toSummary(m);
    // The agenda the visitor bounces back to shows the hour as taken.
    server.slots = [{ ...SLOT_A, available: false }, SLOT_TAKEN, SLOT_B, SLOT_C];
    m.must<HTMLButtonElement>(PRIMARY).click();
    await vi.waitFor(() => expect(m.must<HTMLButtonElement>(slotSel(SLOT_A.startsAt)).disabled).toBe(true));

    expect(m.must('.vb').dataset.step).toBe('hora');
    const alert = m.must('.vb-screen > [role="alert"]');
    expect(alert.hidden).toBe(false);
    expect(alert.textContent).toBe('Esa hora se acaba de tomar.');
    expect(server.to('availability')).toHaveLength(2);
    expect(m.must(daySel(DAY1)).getAttribute('aria-checked')).toBe('true');

    // Another hour: the form comes back exactly as it was left.
    server.book = (body) =>
      jsonRes(201, {
        appointment: {
          displayId: 'A-43',
          status: 'scheduled',
          startsAt: body.starts_at,
          endsAt: body.ends_at,
          vehicleId: null,
          customerName: 'Camila Fuentes',
          notes: null,
        },
        managementToken: TOKEN,
      });
    m.must<HTMLButtonElement>(slotSel(SLOT_B.startsAt)).click();
    expect(formShown(m)).toBe(true);
    expect(m.must<HTMLInputElement>('input[name="name"]').value).toBe('Camila Fuentes');
    expect(m.must<HTMLInputElement>('input[name="phone"]').value).toBe('+56 9 8765 4321');
    expect(m.must<HTMLInputElement>('input[name="email"]').value).toBe('camila@correo.cl');
    expect(m.must<HTMLInputElement>('input[type="checkbox"]').checked).toBe(true);
    submitForm(m);
    await vi.waitFor(() => expect(onSummary(m)).toBe(true));
    m.must<HTMLButtonElement>(PRIMARY).click();
    await vi.waitFor(() => expect(m.must('.vb').dataset.step).toBe('ok'));
    expect(server.to('book')[1]!.body).toMatchObject({ starts_at: SLOT_B.startsAt, name: 'Camila Fuentes' });
    expect(m.must('.vb-rowval[data-code]').textContent).toBe('A-43');
  });

  it('announces the confirm button while it is sending, without dropping its focus', async () => {
    const m = await mount();
    let answer: (res: Response) => void = () => {};
    server.book = () => refusalRes(500, 'unused');
    const pending = new Promise<Response>((resolve) => {
      answer = resolve;
    });
    const real = server.fetch.getMockImplementation()!;
    server.fetch.mockImplementation((input: string, opts?: RequestInit) =>
      opts?.method === 'POST' ? pending : real(input, opts),
    );
    await toSummary(m);
    const confirm = m.must<HTMLButtonElement>(PRIMARY);
    confirm.click();
    await vi.waitFor(() => expect(confirm.getAttribute('aria-busy')).toBe('true'));
    expect(confirm.getAttribute('aria-disabled')).toBe('true');
    expect(confirm.disabled).toBe(false);
    expect(confirm.textContent).toBe('Confirmando…');
    expect(m.must('[role="status"]').textContent).toBe('Confirmando tu visita.');
    // A second press while busy books nothing twice.
    confirm.click();
    answer(jsonRes(201, { appointment: { displayId: 'A-42', status: 'scheduled', startsAt: SLOT_A.startsAt, endsAt: SLOT_A.endsAt }, managementToken: TOKEN }));
    await vi.waitFor(() => expect(m.must('.vb').dataset.step).toBe('ok'));
    expect(server.fetch.mock.calls.filter(([, o]) => (o as RequestInit | undefined)?.method === 'POST')).toHaveLength(1);
  });

  it('books a general visit with no car fields at all', async () => {
    const m = await mount({ vehicleId: null, vehicleLabel: null });
    await book(m);
    const body = server.to('book')[0]!.body!;
    expect(body).not.toHaveProperty('vehicle_id');
    expect(body).not.toHaveProperty('vehicle_label');
    expect(body.page_url).toBe(PAGE);
    expect(m.all('.vb-aux .vb-rowkey').map((n) => n.textContent)).toEqual(['Día y hora', 'Código']);
  });

  it('«Agendar otra» starts over on the picker', async () => {
    const m = await mount();
    await book(m);
    m.must<HTMLButtonElement>('.vb-aux .vb-actions .vb-btn:not([hidden])').click();
    await vi.waitFor(() => expect(m.must<HTMLElement>('.vb-aux').hidden).toBe(true));
    // The agenda is read again: the hour just booked must come back as the server now has it.
    await vi.waitFor(() => expect(m.q(daySel(DAY1))).not.toBeNull());
    expect(server.to('availability')).toHaveLength(2);
    expect(m.must(daySel(DAY1)).getAttribute('aria-checked')).toBe('true');
    expect(formShown(m)).toBe(false);
    expect(m.must('.vb-foot button').textContent).toBe('Mis visitas (1)');
  });

  it('setVehicle points the block at another car: new title, availability read again', async () => {
    const m = await mount();
    m.handle.setVehicle('plate:ABCD12', 'Toyota RAV4 2022');
    await vi.waitFor(() => expect(server.to('availability')).toHaveLength(2));
    expect(server.to('availability')[1]!.url.searchParams.get('vehicle_id')).toBe('plate:ABCD12');
    expect(m.must('.vb-intro strong').textContent).toBe('Toyota RAV4 2022');
    await vi.waitFor(() => expect(m.q(slotSel(SLOT_A.startsAt))).not.toBeNull());
    await book(m);
    expect(server.to('book')[0]!.body).toMatchObject({ vehicle_id: 'plate:ABCD12', vehicle_label: 'Toyota RAV4 2022' });
    // No label given ⇒ the previous car's title is never kept.
    m.handle.setVehicle(null);
    expect(m.q('.vb-intro strong')).toBeNull();
  });
});

describe('Turnstile', () => {
  let render: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    server.config = { bookingEnabled: true, turnstileSiteKey: '0x4AAAAAAA' };
    let n = 0;
    // The challenge solves itself as soon as it is mounted, as it does for a human.
    render = vi.fn((_el: HTMLElement, opts: { callback: (t: string) => void }): string => {
      n += 1;
      const token = `tok_${n}`;
      setTimeout(() => opts.callback(token), 0);
      return `w${n}`;
    });
    (window as unknown as { turnstile: unknown }).turnstile = { render, remove: vi.fn(), reset: vi.fn() };
  });

  it('mounts the challenge on the summary and sends its token', async () => {
    const m = await mount();
    expect(render).not.toHaveBeenCalled();
    await toSummary(m);
    await vi.waitFor(() => expect(render).toHaveBeenCalledTimes(1));
    expect(render.mock.calls[0]![1]).toMatchObject({ sitekey: '0x4AAAAAAA' });
    expect(m.q('[data-turnstile]')).not.toBeNull();
    await new Promise((r) => setTimeout(r, 5));
    m.must<HTMLButtonElement>(PRIMARY).click();
    await vi.waitFor(() => expect(m.must('.vb').dataset.step).toBe('ok'));
    expect(server.to('book')[0]!.body).toMatchObject({ turnstile_token: 'tok_1', vehicle_id: VEHICLE });
  });

  it('a refused verification stays on the summary with the details kept and a fresh challenge', async () => {
    const m = await mount();
    const accept = server.book;
    server.book = () => refusalRes(400, 'invalid_token');
    await toSummary(m);
    await vi.waitFor(() => expect(render).toHaveBeenCalledTimes(1));
    await new Promise((r) => setTimeout(r, 5));
    m.must<HTMLButtonElement>(PRIMARY).click();
    await vi.waitFor(() => expect(m.must<HTMLElement>('.vb-aux [role="alert"]').hidden).toBe(false));
    expect(onSummary(m)).toBe(true);
    expect(m.must('.vb-aux [role="alert"]').textContent).not.toBe('');
    expect(m.all('.vb-aux .vb-rowline').map((n) => n.textContent)).toContain('Camila Fuentes');
    // A token is single-use: the retry carries a new one.
    await vi.waitFor(() => expect(render).toHaveBeenCalledTimes(2));
    await new Promise((r) => setTimeout(r, 5));
    server.book = accept;
    m.must<HTMLButtonElement>(PRIMARY).click();
    await vi.waitFor(() => expect(m.must('.vb').dataset.step).toBe('ok'));
    expect(server.to('book').map((c) => c.body!.turnstile_token)).toEqual(['tok_1', 'tok_2']);
  });

  it('sends no token for a tenant without a site key', async () => {
    server.config = { bookingEnabled: true };
    const m = await mount();
    await book(m);
    expect(render).not.toHaveBeenCalled();
    expect(server.to('book')[0]!.body).not.toHaveProperty('turnstile_token');
  });
});

describe('one keyring with the chat', () => {
  const CHAT_TOKEN = 'bkt_chatchatchatchatchatchatchatchat';
  const chatVisit = { token: CHAT_TOKEN, displayId: 'A-7', startsAt: SLOT_C.startsAt };

  function serveChatVisit(): void {
    const own = server.lookup;
    server.lookup = (token) =>
      token === CHAT_TOKEN
        ? jsonRes(200, { displayId: 'A-7', status: 'scheduled', startsAt: SLOT_C.startsAt, endsAt: SLOT_C.endsAt })
        : own(token);
  }

  it('shows a visit the chat booked, and cancels it with the chat own token', async () => {
    createBookingStore(PK).add(chatVisit);
    serveChatVisit();
    let cancelled = false;
    server.cancel = (token) => {
      cancelled = token === CHAT_TOKEN;
      return jsonRes(200, { displayId: 'A-7', status: 'cancelled', startsAt: SLOT_C.startsAt, endsAt: SLOT_C.endsAt });
    };
    const m = await mount();
    const link = m.must<HTMLButtonElement>('.vb-foot button');
    expect(link.textContent).toBe('Mis visitas (1)');
    link.click();
    await vi.waitFor(() => expect(m.q('.vb-visit-meta')).not.toBeNull());
    expect(m.must('.vb-aux [data-title]').textContent).toBe('Mis visitas');
    expect(m.must('.vb-visit-meta').textContent).toBe('A-7 · Agendada');
    expect(server.to('lookup')[0]!.url.pathname).toBe(`/api/v1/widget/appointments/${CHAT_TOKEN}`);
    expect(m.root.innerHTML).not.toContain('bkt_');

    m.must<HTMLButtonElement>('[data-cancel]').click();
    await vi.waitFor(() => expect(m.must('.vb').dataset.step).toBe('cancelar'));
    expect(m.all('.vb-aux .vb-actions .vb-btn:not([hidden])').map((b) => b.textContent)).toEqual([
      'Mantener la visita',
      'Sí, cancelar',
    ]);
    m.must<HTMLButtonElement>('.vb-aux .vb-actions .vb-btn[data-variant="danger"]').click();
    await vi.waitFor(() => expect(m.must('.vb').dataset.step).toBe('cancelado'));
    expect(cancelled).toBe(true);
    expect(server.to('cancel')[0]!.method).toBe('DELETE');
  });

  it('a visit booked here is in the chat keyring, and the chat on the page counts it', async () => {
    const m = await mount();
    await book(m);
    expect(createBookingStore(PK).list()).toEqual([{ token: TOKEN, displayId: 'A-42', startsAt: SLOT_A.startsAt }]);

    const chat = init({ publicKey: PK, apiBaseUrl: BASE, locale: 'es' } as never);
    chat.open();
    const chatRoot = (): ShadowRoot => (document.querySelector('[data-vitrina-widget]') as HTMLElement).shadowRoot!;
    await vi.waitFor(() => expect(chatRoot().querySelector('.vtr-chip-visits')?.textContent).toBe('Mis reservas · 1'));
    chat.destroy();
  });

  it('neither writer erases the other: a visit the chat books after this block mounted survives a booking here', async () => {
    const m = await mount();
    // The chat (its own store instance, same pk_) books while the block is on screen.
    createBookingStore(PK).add(chatVisit);
    await book(m);
    const ring = JSON.parse(localStorage.getItem(BOOKINGS_KEY)!) as Array<{ token: string }>;
    expect(ring.map((r) => r.token).sort()).toEqual([CHAT_TOKEN, TOKEN].sort());
  });

  // --- The two surfaces on ONE page -------------------------------------------
  // A `storage` event only reaches other tabs. On the same page the keyring
  // itself tells the other surface, so neither count waits for a reload.
  const chatRoot = (): ShadowRoot => (document.querySelector('[data-vitrina-widget]') as HTMLElement).shadowRoot!;
  const chatChip = (): HTMLElement => chatRoot().querySelector('.vtr-chip-visits') as HTMLElement;

  async function bootChat(): Promise<ReturnType<typeof init>> {
    const chat = init({ publicKey: PK, apiBaseUrl: BASE, locale: 'es' } as never);
    chat.open();
    await vi.waitFor(() => expect(chatRoot().querySelector('.vtr-chip-book')).not.toBeNull());
    return chat;
  }

  /** Book through the CHAT's own overlay, as a visitor would. */
  async function bookInChat(): Promise<void> {
    const root = chatRoot();
    (root.querySelector('.vtr-chip-book') as HTMLButtonElement).click();
    await vi.waitFor(() => expect(root.querySelectorAll('.vtr-bk-day').length).toBeGreaterThan(0));
    await vi.waitFor(() => expect(root.querySelector('.vtr-bk-count')).not.toBeNull());
    const day = (): HTMLButtonElement | null => root.querySelector(`[data-bk-day="${DAY1}"]`);
    if (!day()) {
      // Tomorrow is in the next month: page forward once, as a visitor would.
      (root.querySelector('.vtr-bk-navnext') as HTMLButtonElement).click();
      await vi.waitFor(() => expect(day()).not.toBeNull());
    }
    day()!.click();
    await vi.waitFor(() => expect(root.querySelectorAll('.vtr-bk-slot').length).toBe(3));
    const free = [...root.querySelectorAll<HTMLButtonElement>('.vtr-bk-slot')].find((b) => !b.disabled)!;
    free.click();
    await vi.waitFor(() => expect(root.querySelector('.vtr-bk-form')).not.toBeNull());
    typeInto(root.querySelector('input[type="text"].vtr-bk-input') as HTMLInputElement, 'Camila Fuentes');
    typeInto(root.querySelector('input[type="tel"].vtr-bk-input') as HTMLInputElement, '+56 9 6543 2109');
    check(root.querySelector('.vtr-bk-check') as HTMLInputElement, true);
    (root.querySelector('.vtr-bk-primary') as HTMLButtonElement).click();
    await vi.waitFor(() => expect(root.querySelector('.vtr-bk-step')!.textContent).toBe('Paso 4 de 4'));
    (root.querySelector('.vtr-bk-primary') as HTMLButtonElement).click();
    await vi.waitFor(() => expect(root.querySelector('.vtr-bk-code')).not.toBeNull());
  }

  it('same page, inline books: the chat chip counts it at once, and drops it when it is cancelled here', async () => {
    const chat = await bootChat();
    expect(chatChip().hidden).toBe(true);
    const m = await mount();
    await book(m);
    // No reload, no `storage` event, no pointer over anything.
    expect(chatChip().hidden).toBe(false);
    expect(chatChip().textContent).toBe('Mis reservas · 1');

    m.must<HTMLButtonElement>('.vb-aux .vb-actions .vb-link').click();
    await vi.waitFor(() => expect(m.must('.vb').dataset.step).toBe('cancelar'));
    m.must<HTMLButtonElement>('.vb-aux .vb-actions .vb-btn[data-variant="danger"]').click();
    await vi.waitFor(() => expect(m.must('.vb').dataset.step).toBe('cancelado'));
    // The visit stays on the ring as a receipt, but it is no longer upcoming on either surface.
    expect(chatChip().hidden).toBe(false);
    expect(chatChip().textContent).toBe('Mis reservas');
    chat.destroy();
  });

  it('same page, the chat books: the inline link counts it at once', async () => {
    const chat = await bootChat();
    const m = await mount();
    expect(m.must<HTMLElement>('.vb-foot').hidden).toBe(true);
    await bookInChat();
    expect(server.to('book')).toHaveLength(1);
    expect(server.last('book').body).not.toHaveProperty('vehicle_label');
    expect(server.last('book').body).not.toHaveProperty('page_url');
    expect(m.must<HTMLElement>('.vb-foot').hidden).toBe(false);
    expect(m.must('.vb-foot button').textContent).toBe('Mis visitas (1)');
    chat.destroy();
  });

  it('a store never hears itself, hears only its own key, and the signal carries no token', async () => {
    const seen: unknown[] = [];
    const onEvent = (e: Event): void => void seen.push((e as CustomEvent).detail);
    window.addEventListener('vitrina-bookings:changed', onEvent);
    const mine = createBookingStore(PK);
    const other = createBookingStore(PK);
    const stranger = createBookingStore(FAKE_PK_600);
    const heardByMine = vi.fn();
    const heardByOther = vi.fn();
    const heardByStranger = vi.fn();
    const off = mine.subscribe(heardByMine);
    other.subscribe(heardByOther);
    stranger.subscribe(heardByStranger);

    mine.add(chatVisit);
    expect(heardByMine).not.toHaveBeenCalled(); // a page with one surface: a no-op
    expect(heardByOther).toHaveBeenCalledTimes(1);
    expect(heardByOther).toHaveBeenLastCalledWith({});
    expect(heardByStranger).not.toHaveBeenCalled();

    other.notify({ cancelled: 'A-7' });
    expect(heardByMine).toHaveBeenLastCalledWith({ cancelled: 'A-7' });
    off();
    other.remove(CHAT_TOKEN);
    expect(heardByMine).toHaveBeenCalledTimes(1);

    window.removeEventListener('vitrina-bookings:changed', onEvent);
    expect(seen).toHaveLength(3);
    for (const detail of seen) {
      expect(Object.keys(detail as object).sort().join()).toMatch(/^(cancelled,)?key,source$/);
      expect(JSON.stringify(detail)).not.toContain('bkt_');
    }
  });

  it('recounts when another writer changes the ring', async () => {
    const m = await mount();
    expect(m.must<HTMLElement>('.vb-foot').hidden).toBe(true);
    createBookingStore(PK).add(chatVisit);
    window.dispatchEvent(new StorageEvent('storage', { key: BOOKINGS_KEY }));
    expect(m.must<HTMLElement>('.vb-foot').hidden).toBe(false);
    expect(m.must('.vb-foot button').textContent).toBe('Mis visitas (1)');
  });

  it('«Cancelar visita» on the confirmation goes straight to that visit', async () => {
    const m = await mount();
    await book(m);
    m.must<HTMLButtonElement>('.vb-aux .vb-actions .vb-link').click();
    await vi.waitFor(() => expect(m.must('.vb').dataset.step).toBe('cancelar'));
    expect(m.must('.vb-aux [data-title]').textContent).toBe('¿Cancelar esta visita?');
    expect(m.must('.vb-rowval[data-code]').textContent).toBe('A-42');
    // «Mantener la visita» is the soft, primary path.
    m.must<HTMLButtonElement>(PRIMARY).click();
    await vi.waitFor(() => expect(m.must('.vb').dataset.step).toBe('mis'));
    expect(server.to('cancel')).toHaveLength(0);
  });
});

describe('keyboard and assistive tech', () => {
  it('the day strip is one tab stop; arrows move, choose and skip closed days; Home and End jump', async () => {
    const m = await mount();
    const strip = m.must('.vb-strip');
    expect(strip.getAttribute('role')).toBe('radiogroup');
    expect(m.root.getElementById(strip.getAttribute('aria-labelledby')!)!.textContent).toBe('Elige el día');
    const stops = (): string[] =>
      m.all<HTMLButtonElement>('.vb-strip [role="radio"]').filter((t) => t.tabIndex === 0).map((t) => t.dataset.day!);
    expect(stops()).toEqual([DAY1]);

    const first = m.must<HTMLButtonElement>(daySel(DAY1));
    first.focus();
    const event = press(first, 'ArrowRight');
    expect(event.defaultPrevented).toBe(true);
    // DAY2 is closed: the arrow lands on DAY3, selects it and takes the focus along.
    expect(m.must(daySel(DAY3)).getAttribute('aria-checked')).toBe('true');
    expect(m.must(daySel(DAY1)).getAttribute('aria-checked')).toBe('false');
    expect(stops()).toEqual([DAY3]);
    expect((m.root.activeElement as HTMLElement).dataset.day).toBe(DAY3);
    expect(m.all('.vb-hours [role="radio"]').map((c) => c.dataset.slot)).toEqual([SLOT_C.startsAt]);

    press(m.must(daySel(DAY3)), 'ArrowRight'); // wraps
    expect(m.must(daySel(DAY1)).getAttribute('aria-checked')).toBe('true');
    press(m.must(daySel(DAY1)), 'End');
    expect(m.must(daySel(DAY3)).getAttribute('aria-checked')).toBe('true');
    press(m.must(daySel(DAY3)), 'Home');
    expect(m.must(daySel(DAY1)).getAttribute('aria-checked')).toBe('true');
    press(m.must(daySel(DAY1)), 'ArrowLeft');
    expect(m.must(daySel(DAY3)).getAttribute('aria-checked')).toBe('true');
    // Any other key is left to the page.
    expect(press(m.must(daySel(DAY3)), 'a').defaultPrevented).toBe(false);
  });

  it('the hours are a radio group too: arrows skip a taken hour and choose', async () => {
    const m = await mount();
    const hours = m.must('.vb-hours');
    expect(hours.getAttribute('role')).toBe('radiogroup');
    expect(hours.getAttribute('aria-label')).toContain('Horas del');
    const a = m.must<HTMLButtonElement>(slotSel(SLOT_A.startsAt));
    expect(a.tabIndex).toBe(0);
    expect(m.must<HTMLButtonElement>(slotSel(SLOT_B.startsAt)).tabIndex).toBe(-1);
    a.focus();
    press(a, 'ArrowRight');
    expect(m.must(slotSel(SLOT_B.startsAt)).getAttribute('aria-checked')).toBe('true');
    expect(m.must(slotSel(SLOT_A.startsAt)).getAttribute('aria-checked')).toBe('false');
    expect(formShown(m)).toBe(true);
  });

  it('announces the hours of a day and has a live region for errors', async () => {
    const m = await mount();
    const live = m.must('[role="status"]');
    expect(live.getAttribute('aria-live')).toBe('polite');
    m.must<HTMLButtonElement>(daySel(DAY3)).click();
    expect(live.textContent).toMatch(/^1 hora disponible el /);
    expect(m.all('[role="alert"]')).toHaveLength(2);
    expect(m.must('.vb').getAttribute('role')).toBe('group');
    expect(m.must('.vb').getAttribute('aria-label')).toBe('Agendar visita');
  });

  it('every control is a real button or input of at least a 44px target by rule', async () => {
    const m = await mount();
    const css = m.must('style').textContent ?? '';
    expect(css).toContain('prefers-reduced-motion');
    expect(css).toContain(':focus-visible');
    expect(css).toMatch(/\.vb-hour \{[^}]*min-height: 44px/);
    expect(css).toMatch(/\.vb-link \{[^}]*min-height: 44px/);
    // Transparent block: the dealer's page is the background.
    expect(css).not.toMatch(/\.vb \{[^}]*background(-color)?:/);
    for (const radio of m.all('[role="radio"]')) expect(radio.tagName).toBe('BUTTON');
  });
});

describe('a good guest on the host page', () => {
  it('mounting the same element twice is a no-op', async () => {
    const m = await mount();
    const again = mountBooking(m.el, { publicKey: PK, apiBaseUrl: BASE });
    expect(again).toBe(m.handle);
    await again.ready;
    expect(server.to('config')).toHaveLength(1);
    expect(m.all('.vb-strip')).toHaveLength(1);
  });

  it('destroy() removes the DOM, the state and every listener, and the element can be mounted again', async () => {
    const el = document.createElement('div');
    document.body.append(el);
    const added: Array<[EventTarget, string, unknown]> = [];
    const removed: Array<[EventTarget, string, unknown]> = [];
    for (const target of [el, window] as EventTarget[]) {
      const add = target.addEventListener.bind(target);
      const remove = target.removeEventListener.bind(target);
      vi.spyOn(target, 'addEventListener').mockImplementation((type: string, fn: unknown, o?: unknown) => {
        added.push([target, type, fn]);
        add(type, fn as EventListener, o as AddEventListenerOptions);
      });
      vi.spyOn(target, 'removeEventListener').mockImplementation((type: string, fn: unknown, o?: unknown) => {
        removed.push([target, type, fn]);
        remove(type, fn as EventListener, o as EventListenerOptions);
      });
    }
    const m = mountOn(el);
    await m.handle.ready;
    expect(added.map(([, type]) => type).sort()).toEqual(['focusin', 'pointerenter', 'storage', 'vitrina-bookings:changed']);

    m.handle.destroy();
    expect(el.shadowRoot!.childNodes.length).toBe(0);
    expect(el.hasAttribute('data-vitrina-state')).toBe(false);
    for (const [target, type, fn] of added) {
      expect(removed.some(([t, ty, f]) => t === target && ty === type && f === fn)).toBe(true);
    }
    expect(window.__vitrinaBookings!.has(el)).toBe(false);
    // Idempotent, and inert afterwards.
    m.handle.destroy();
    m.handle.setVehicle('plate:ZZZZ99', 'Otro');
    expect(server.to('availability')).toHaveLength(1);

    const second = mountOn(el);
    expect(second.handle).not.toBe(m.handle);
    await second.handle.ready;
    expect(el.getAttribute('data-vitrina-state')).toBe('ready');
    expect(second.all('.vb-strip')).toHaveLength(1);
  });

  it('a config that answers after destroy() draws nothing', async () => {
    let open: () => void = () => {};
    server.configGate = new Promise<void>((resolve) => {
      open = resolve;
    });
    const el = document.createElement('div');
    document.body.append(el);
    const m = mountOn(el);
    m.handle.destroy();
    await m.handle.ready;
    open();
    await new Promise((r) => setTimeout(r, 5));
    expect(el.shadowRoot!.childNodes.length).toBe(0);
    expect(el.hasAttribute('data-vitrina-state')).toBe(false);
    expect(server.to('availability')).toHaveLength(0);
  });

  it('never throws: missing options, a bad key, a bad API, no element', async () => {
    const bad: Array<[unknown, unknown]> = [
      [document.createElement('div'), undefined],
      [document.createElement('div'), {}],
      [document.createElement('div'), { publicKey: '', apiBaseUrl: BASE }],
      [document.createElement('div'), { publicKey: 42, apiBaseUrl: BASE }],
      [document.createElement('div'), { publicKey: PK, apiBaseUrl: 'javascript:alert(1)' }],
      [document.createElement('div'), { publicKey: PK }],
      [null, { publicKey: PK, apiBaseUrl: BASE }],
      ['#agenda', { publicKey: PK, apiBaseUrl: BASE }],
    ];
    for (const [el, options] of bad) {
      let handle: BookingHandle | undefined;
      expect(() => {
        handle = mountBooking(el as HTMLElement, options as MountBookingOptions);
      }).not.toThrow();
      await handle!.ready;
      expect(() => handle!.setVehicle('x')).not.toThrow();
      expect(() => handle!.destroy()).not.toThrow();
      if (el instanceof HTMLElement) {
        expect(el.getAttribute('data-vitrina-state')).toBe('unavailable');
        expect(el.shadowRoot).toBeNull();
      }
    }
    expect(server.calls).toHaveLength(0);
  });

  it('a key the server refuses ends as unavailable, not as an error', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => refusalRes(401, 'invalid_key')));
    const m = await mount({ publicKey: 'pk_revoked' });
    expect(m.el.getAttribute('data-vitrina-state')).toBe('unavailable');
    expect(m.root.childNodes.length).toBe(0);
  });

  it('an element that refuses a shadow root is left empty', async () => {
    const el = document.createElement('div');
    document.body.append(el);
    el.attachShadow = () => {
      throw new Error('NotSupportedError');
    };
    let handle: BookingHandle | undefined;
    expect(() => {
      handle = mountBooking(el, { publicKey: PK, apiBaseUrl: BASE });
    }).not.toThrow();
    await handle!.ready;
    expect(el.getAttribute('data-vitrina-state')).toBe('unavailable');
  });

  it('books with storage blocked: the visit is kept for the pageview', async () => {
    const blocked = (): never => {
      throw new DOMException('denied', 'SecurityError');
    };
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(blocked);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(blocked);
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(blocked);
    const m = await mount();
    expect(m.el.getAttribute('data-vitrina-state')).toBe('ready');
    await book(m);
    expect(m.must('.vb-rowval[data-code]').textContent).toBe('A-42');
    m.must<HTMLButtonElement>('.vb-aux .vb-actions .vb-btn:not([hidden])').click();
    await vi.waitFor(() => expect(m.must<HTMLElement>('.vb-aux').hidden).toBe(true));
    expect(m.must('.vb-foot button').textContent).toBe('Mis visitas (1)');
  });

  it('a host callback that throws does not undo the confirmation', async () => {
    const m = await mount({
      onBooked: () => {
        throw new Error('host bug');
      },
    });
    await book(m);
    expect(m.must('.vb-aux [data-title]').textContent).toBe('Visita confirmada');
  });

  it('builds its DOM without innerHTML: a hostile car title is text', async () => {
    const m = await mount({ vehicleLabel: '<img src=x onerror=alert(1)>' });
    expect(m.q('img')).toBeNull();
    expect(m.must('.vb-intro strong').textContent).toBe('<img src=x onerror=alert(1)>');
  });

  it('reads the tone from the page it sits on, and an explicit theme wins', async () => {
    const dark = document.createElement('section');
    dark.style.backgroundColor = 'rgb(12, 15, 20)';
    const el = document.createElement('div');
    dark.append(el);
    document.body.append(dark);
    const auto = mountOn(el);
    await auto.handle.ready;
    expect(auto.must('.vb').dataset.tone).toBe('dark');

    const forced = await mount({ theme: 'dark' });
    expect(forced.must('.vb').dataset.tone).toBe('dark');
    const light = await mount({ theme: { mode: 'light', accent: '#0057ff' } });
    expect(light.must('.vb').dataset.tone).toBe('light');
    expect(light.must('.vb').style.getPropertyValue('--vb-accent')).toBe('#0057ff');

    server.config = { bookingEnabled: true, theme: { accent: '#c2410c' } };
    const tenant = await mount();
    expect(tenant.must('.vb').style.getPropertyValue('--vb-accent')).toBe('#c2410c');
  });
});

describe('credentials and identifiers travel whole', () => {
  it.each([
    ['215 characters, a real key with its origins', FAKE_PK_215],
    ['600 characters, a key with many domains', FAKE_PK_600],
  ])('sends the publishable key uncut on every request (%s)', async (_name, key) => {
    expect(key.length).toBeGreaterThan(200);
    const m = await mount({ publicKey: `  ${key}\n` });
    expect(m.el.getAttribute('data-vitrina-state')).toBe('ready');
    await book(m);
    const sent = [...server.to('config'), ...server.to('availability'), ...server.to('book')];
    expect(sent).toHaveLength(3);
    for (const call of sent) {
      expect(call.headers.Authorization).toBe(`Bearer ${key}`);
      expect(call.url.searchParams.get('siteKey')).toBe(key);
    }
    // The keyring and the config cache are the chat's own entries, named by the whole key.
    expect(localStorage.getItem(`vtr:widget:${key}:bookings`)).toContain(TOKEN);
    expect(localStorage.getItem(`vtr:widget:${key}:config`)).not.toBeNull();
    expect(Object.keys(localStorage).every((k) => !k.startsWith('vtr:widget:') || k.includes(key))).toBe(true);

    m.must<HTMLButtonElement>('.vb-aux .vb-actions .vb-link').click();
    await vi.waitFor(() => expect(server.to('lookup')).toHaveLength(1));
    expect(server.last('lookup').headers.Authorization).toBe(`Bearer ${key}`);
    expect(server.last('lookup').url.searchParams.get('siteKey')).toBe(key);
  });

  it('refuses a key it would have to cut or repair, instead of sending part of it', async () => {
    for (const key of [`pk_${'x'.repeat(9000)}`, `${FAKE_PK_215.slice(0, 100)} ${FAKE_PK_215.slice(100)}`]) {
      const m = await mount({ publicKey: key });
      expect(m.el.getAttribute('data-vitrina-state')).toBe('unavailable');
      expect(m.el.shadowRoot).toBeNull();
    }
    expect(server.calls).toHaveLength(0);
  });

  it.each([
    ['a patente as people write it, with a dot and a space', 'plate:zz.bb 13'],
    ['a patente with dashes', 'plate:ZZ-BB-13'],
    ['a provider reference', 'veekls:680aa5b4ee7654137a594df5'],
    ['exactly the server limit of 200 characters', `veekls:${'a'.repeat(193)}`],
  ])('sends the vehicle reference untouched: %s', async (_name, reference) => {
    expect(reference.length).toBeLessThanOrEqual(200);
    const m = await mount({ vehicleId: `  ${reference}  ` });
    // The server normalises a patente (spaces, dots, dashes, case); the embed sends what the page wrote.
    expect(server.last('availability').url.searchParams.get('vehicle_id')).toBe(reference);
    await book(m);
    expect(server.last('book').body!.vehicle_id).toBe(reference);
  });

  it.each([
    ['201 characters, one over the server limit', `veekls:${'a'.repeat(194)}`],
    ['a tab inside', 'plate:ZZ\tBB13'],
    ['a line break inside', 'plate:ZZBB\n13'],
  ])('sends no reference at all rather than a repaired one: %s', async (_name, reference) => {
    const m = await mount({ vehicleId: reference });
    expect(server.last('availability').url.searchParams.has('vehicle_id')).toBe(false);
    await book(m);
    // Booked without a car, with the title and the page: the server's own path for a reference it cannot match.
    expect(server.last('book').body).not.toHaveProperty('vehicle_id');
    expect(server.last('book').body).toMatchObject({ vehicle_label: LABEL, page_url: PAGE });
  });

  it('setVehicle follows the same rule', async () => {
    const m = await mount();
    m.handle.setVehicle('plate:zz.bb 13', 'Con espacio');
    await vi.waitFor(() => expect(server.to('availability')).toHaveLength(2));
    expect(server.last('availability').url.searchParams.get('vehicle_id')).toBe('plate:zz.bb 13');
    m.handle.setVehicle(`veekls:${'a'.repeat(194)}`, 'Demasiado larga');
    await vi.waitFor(() => expect(server.to('availability')).toHaveLength(3));
    expect(server.last('availability').url.searchParams.has('vehicle_id')).toBe(false);
  });

  it('shortens only the title people read, to what the server stores', async () => {
    const long = `Chevrolet Traverse 2020 ${'LT Premier AWD '.repeat(20)}`;
    expect(long.length).toBeGreaterThan(200);
    const m = await mount({ vehicleLabel: long });
    await book(m);
    const sent = String(server.last('book').body!.vehicle_label);
    expect(sent.length).toBeLessThanOrEqual(200);
    expect(long.startsWith(sent)).toBe(true);
    expect(server.last('book').body!.vehicle_id).toBe(VEHICLE);
  });

  it('leaves the page out when its URL is over the limit, and still books', async () => {
    setPageUrl(`https://autos.example.cl/autos/1?fbclid=${'x'.repeat(2100)}`);
    const m = await mount();
    await book(m);
    expect(server.last('book').body).not.toHaveProperty('page_url');
    expect(server.last('book').body).toMatchObject({ vehicle_id: VEHICLE, vehicle_label: LABEL });
  });
});

describe('page_url', () => {
  it('is http(s) only, without the hash, and bounded', () => {
    expect(bookingPageUrl('https://a.cl/autos/1?x=1#fotos')).toBe('https://a.cl/autos/1?x=1');
    expect(bookingPageUrl('http://a.cl/')).toBe('http://a.cl/');
    expect(bookingPageUrl('about:blank')).toBeNull();
    expect(bookingPageUrl('file:///etc/passwd')).toBeNull();
    expect(bookingPageUrl('javascript:alert(1)')).toBeNull();
    expect(bookingPageUrl(null)).toBeNull();
    // Over the server's limit it is left out, never trimmed: a shortened URL is another URL.
    const atLimit = `https://a.cl/autos/1?q=${'x'.repeat(2000 - 'https://a.cl/autos/1?q='.length)}`;
    expect(atLimit).toHaveLength(2000);
    expect(bookingPageUrl(atLimit)).toBe(atLimit);
    expect(bookingPageUrl(`${atLimit}x`)).toBeNull();
    expect(bookingPageUrl(`https://a.cl/${'x'.repeat(2100)}`)).toBeNull();
  });
});

describe('inline copy', () => {
  it('has the same keys in both languages, all filled', () => {
    const es = INLINE_BOOKING_STRINGS.es as unknown as Record<string, string>;
    const en = INLINE_BOOKING_STRINGS.en as unknown as Record<string, string>;
    expect(Object.keys(en).sort()).toEqual(Object.keys(es).sort());
    for (const table of [es, en]) {
      for (const [key, value] of Object.entries(table)) {
        expect(value.trim(), key).not.toBe('');
      }
    }
  });

  it('keeps the same placeholders across languages and uses no em dashes', () => {
    const es = INLINE_BOOKING_STRINGS.es as unknown as Record<string, string>;
    const en = INLINE_BOOKING_STRINGS.en as unknown as Record<string, string>;
    const holes = (text: string): string[] => (text.match(/\{\w+\}/g) ?? []).sort();
    for (const key of Object.keys(es)) {
      expect(holes(en[key]!), key).toEqual(holes(es[key]!));
      expect(es[key], key).not.toMatch(/[—–]/);
      expect(en[key], key).not.toMatch(/[—–]/);
    }
  });
});
