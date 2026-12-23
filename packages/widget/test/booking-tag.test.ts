// The one-line script: `booking.global.js` auto-mounts every
// [data-vitrina-booking], resolves the key and the API in a fixed order, mounts
// nothing twice (not even when the script is loaded twice) and never throws
// into the dealer's page.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { FAKE_PK_215, FAKE_PK_600, LABEL, PK, VEHICLE, installServer, type MockServer } from './booking-inline-helpers';

const SCRIPT = 'https://api.vitrinadev.com/booking.js';
let server: MockServer;

function withCurrentScript(src: string, attrs: Record<string, string> = {}): void {
  const s = document.createElement('script');
  s.src = src;
  for (const [k, v] of Object.entries(attrs)) s.setAttribute(k, v);
  Object.defineProperty(document, 'currentScript', { value: s, configurable: true });
}

/** Whatever readyState the environment reports, the page has loaded now. */
function booted(): void {
  document.dispatchEvent(new Event('DOMContentLoaded'));
}

function block(attrs: Record<string, string> = {}): HTMLElement {
  const el = document.createElement('div');
  el.setAttribute('data-vitrina-booking', '');
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  document.body.append(el);
  return el;
}

async function load(): Promise<typeof import('../src/booking-tag')> {
  const mod = await import('../src/booking-tag');
  booted();
  return mod;
}

const settled = (el: Element): Promise<void> =>
  vi.waitFor(() => expect(el.getAttribute('data-vitrina-state')).not.toBe('loading'));
const state = (el: Element): string | null => el.getAttribute('data-vitrina-state');

beforeEach(() => {
  vi.resetModules();
  localStorage.clear();
  delete (window as { __vitrinaBookings?: unknown }).__vitrinaBookings;
  delete (window as { vitrinaChat?: unknown }).vitrinaChat;
  server = installServer();
});

afterEach(() => {
  for (const el of Array.from(document.querySelectorAll('[data-vitrina-booking]'))) {
    window.__vitrinaBookings?.get(el)?.destroy();
  }
  document.body.replaceChildren();
  Object.defineProperty(document, 'currentScript', { value: null, configurable: true });
  delete (window as { vitrinaChat?: unknown }).vitrinaChat;
  vi.unstubAllGlobals();
});

describe('booking script', () => {
  it('mounts every [data-vitrina-booking], with the API at its own origin and the car from the attributes', async () => {
    const a = block({ 'data-key': PK, 'data-vehicle': VEHICLE, 'data-vehicle-label': LABEL });
    const b = block({ 'data-key': PK });
    withCurrentScript(SCRIPT);
    await load();
    await settled(a);
    await settled(b);
    expect(state(a)).toBe('ready');
    expect(state(b)).toBe('ready');
    expect(server.to('config').map((c) => c.url.origin + c.url.pathname)).toEqual([
      'https://api.vitrinadev.com/api/v1/widget/config',
      'https://api.vitrinadev.com/api/v1/widget/config',
    ]);
    const availability = server.to('availability');
    expect(availability[0]!.url.searchParams.get('vehicle_id')).toBe(VEHICLE);
    expect(availability[1]!.url.searchParams.has('vehicle_id')).toBe(false);
    expect(a.shadowRoot!.querySelector('.vb-intro strong')!.textContent).toBe(LABEL);
    expect(b.shadowRoot!.querySelector('.vb-intro strong')).toBeNull();
  });

  it('takes the key from the element, then the script tag, then the chat config on the page', async () => {
    (window as unknown as { vitrinaChat: unknown }).vitrinaChat = { publicKey: 'pk_chat' };
    const own = block({ 'data-key': 'pk_element' });
    const inherited = block();
    withCurrentScript(SCRIPT, { 'data-key': 'pk_script' });
    await load();
    await settled(own);
    await settled(inherited);
    expect(server.to('config').map((c) => c.headers.Authorization)).toEqual(['Bearer pk_element', 'Bearer pk_script']);
  });

  it('passes a key of real length whole, from the element, the script tag and the chat config', async () => {
    const CHAT_KEY = `${FAKE_PK_600.slice(0, -1)}c`;
    (window as unknown as { vitrinaChat: unknown }).vitrinaChat = { publicKey: CHAT_KEY };
    const own = block({ 'data-key': ` ${FAKE_PK_600} ` });
    const inherited = block();
    withCurrentScript(SCRIPT, { 'data-key': FAKE_PK_215 });
    await load();
    await settled(own);
    await settled(inherited);
    expect(state(own)).toBe('ready');
    expect(state(inherited)).toBe('ready');
    const [first, second] = server.to('config');
    expect(first!.headers.Authorization).toBe(`Bearer ${FAKE_PK_600}`);
    expect(first!.url.searchParams.get('siteKey')).toBe(FAKE_PK_600);
    expect(second!.headers.Authorization).toBe(`Bearer ${FAKE_PK_215}`);
    expect(second!.url.searchParams.get('siteKey')).toBe(FAKE_PK_215);

    vi.resetModules();
    delete (window as { __vitrinaBookings?: unknown }).__vitrinaBookings;
    const viaChat = block();
    withCurrentScript(SCRIPT);
    await load();
    await settled(viaChat);
    expect(server.last('config').headers.Authorization).toBe(`Bearer ${CHAT_KEY}`);
    expect(server.last('config').url.searchParams.get('siteKey')).toBe(CHAT_KEY);
  });

  it('falls back to the chat key when neither the element nor the script names one', async () => {
    (window as unknown as { vitrinaChat: unknown }).vitrinaChat = { publicKey: ' pk_chat ' };
    const el = block();
    withCurrentScript(SCRIPT);
    await load();
    await settled(el);
    expect(server.to('config')[0]!.headers.Authorization).toBe('Bearer pk_chat');
  });

  it('takes the API from the element, then the script tag, then the chat config, then its own origin', async () => {
    (window as unknown as { vitrinaChat: unknown }).vitrinaChat = { apiBaseUrl: 'https://chat.example.com/api/v1' };
    const own = block({ 'data-key': PK, 'data-api': 'https://staging.example.com/api/v1/' });
    const inherited = block({ 'data-key': PK });
    withCurrentScript(SCRIPT, { 'data-api': 'https://script.example.com/api/v1' });
    const mod = await load();
    await settled(own);
    await settled(inherited);
    expect(server.to('config').map((c) => c.url.origin + c.url.pathname)).toEqual([
      'https://staging.example.com/api/v1/widget/config',
      'https://script.example.com/api/v1/widget/config',
    ]);

    // No script attribute: the chat's API. A non-http data-api is skipped, never used.
    vi.resetModules();
    delete (window as { __vitrinaBookings?: unknown }).__vitrinaBookings;
    void mod;
    const third = block({ 'data-key': PK, 'data-api': 'javascript:alert(1)' });
    withCurrentScript(SCRIPT);
    await load();
    await settled(third);
    expect(server.last('config').url.origin).toBe('https://chat.example.com');

    // Nothing else: the script's own origin.
    vi.resetModules();
    delete (window as { __vitrinaBookings?: unknown }).__vitrinaBookings;
    delete (window as { vitrinaChat?: unknown }).vitrinaChat;
    const fourth = block({ 'data-key': PK });
    withCurrentScript('https://api.other.example/booking.js?v=3');
    await load();
    await settled(fourth);
    expect(server.last('config').url.origin).toBe('https://api.other.example');
  });

  it('leaves an element with no key alone, and a later scan picks it up', async () => {
    const el = block({ 'data-vehicle': VEHICLE });
    withCurrentScript(SCRIPT);
    const mod = await load();
    expect(state(el)).toBe('unavailable');
    expect(el.shadowRoot).toBeNull();
    expect(server.calls).toHaveLength(0);
    el.setAttribute('data-key', PK);
    expect(mod.scan()).toBe(1);
    await settled(el);
    expect(state(el)).toBe('ready');
  });

  it('scan() mounts elements added later, inside the root it is given, and never the same element twice', async () => {
    withCurrentScript(SCRIPT);
    const mod = await load();
    expect(mod.scan()).toBe(0);
    const section = document.createElement('section');
    document.body.append(section);
    const inside = document.createElement('div');
    inside.setAttribute('data-vitrina-booking', '');
    inside.setAttribute('data-key', PK);
    section.append(inside);
    const outside = block({ 'data-key': PK });
    expect(mod.scan(section)).toBe(1);
    expect(state(outside)).toBeNull();
    expect(mod.scan()).toBe(1);
    expect(mod.scan()).toBe(0);
    await settled(inside);
    await settled(outside);
    expect(server.to('config')).toHaveLength(2);
  });

  it('a second copy of the script mounts nothing again', async () => {
    const el = block({ 'data-key': PK });
    withCurrentScript(SCRIPT);
    await load();
    await settled(el);
    const first = window.__vitrinaBookings!.get(el);
    vi.resetModules();
    withCurrentScript(SCRIPT);
    const again = await load();
    expect(again.scan()).toBe(0);
    expect(window.__vitrinaBookings!.get(el)).toBe(first);
    expect(server.to('config')).toHaveLength(1);
    expect(el.shadowRoot!.querySelectorAll('.vb-strip')).toHaveLength(1);
  });

  it('reads data-locale and data-theme', async () => {
    const el = block({ 'data-key': PK, 'data-locale': 'en', 'data-theme': 'dark', 'data-accent': '#0057ff' });
    withCurrentScript(SCRIPT);
    await load();
    await settled(el);
    const vb = el.shadowRoot!.querySelector<HTMLElement>('.vb')!;
    expect(el.shadowRoot!.querySelector('.vb-intro')!.textContent).toContain('Pick the day and time');
    expect(vb.dataset.tone).toBe('dark');
    expect(vb.style.getPropertyValue('--vb-accent')).toBe('#0057ff');
  });

  it('sends data-vehicle as the page wrote it: a patente with a dot and a space reaches the server whole', async () => {
    const el = block({ 'data-key': PK, 'data-vehicle': ' plate:zz.bb 13 ', 'data-vehicle-label': LABEL });
    withCurrentScript(SCRIPT);
    await load();
    await settled(el);
    expect(server.last('availability').url.searchParams.get('vehicle_id')).toBe('plate:zz.bb 13');
    expect(server.last('availability').url.search).toContain('vehicle_id=plate%3Azz.bb+13');
  });

  it('reads the dealership contact from data-whatsapp and data-phone for the coordination screen', async () => {
    server.slots = [];
    server.reason = 'coordination_required';
    const el = block({
      'data-key': PK,
      'data-vehicle': VEHICLE,
      'data-vehicle-label': LABEL,
      'data-whatsapp': '+56 9 5163 8117',
      'data-phone': '+56 2 2345 6789',
    });
    withCurrentScript(SCRIPT);
    await load();
    await settled(el);
    const root = el.shadowRoot!;
    expect(root.querySelector<HTMLAnchorElement>('[data-act="coordinate-whatsapp"]')!.href).toContain('wa.me/56951638117');
    expect(root.querySelector('[data-act="coordinate-phone"]')!.getAttribute('href')).toBe('tel:+56223456789');
  });

  it('follows the car when a site swaps the attributes on a mounted element', async () => {
    const el = block({ 'data-key': PK, 'data-vehicle': VEHICLE, 'data-vehicle-label': LABEL });
    withCurrentScript(SCRIPT);
    await load();
    await settled(el);
    el.setAttribute('data-vehicle', 'plate:ABCD12');
    el.setAttribute('data-vehicle-label', 'Toyota RAV4 2022');
    await vi.waitFor(() =>
      expect(server.last('availability').url.searchParams.get('vehicle_id')).toBe('plate:ABCD12'),
    );
    expect(el.shadowRoot!.querySelector('.vb-intro strong')!.textContent).toBe('Toyota RAV4 2022');
  });

  it('never throws into a hostile page', async () => {
    Object.defineProperty(window, 'vitrinaChat', {
      configurable: true,
      get() {
        throw new Error('hostile getter');
      },
    });
    const noKey = block();
    // No script tag to take an origin from (an inlined or bundled copy), and no usable data-api.
    const badApi = block({ 'data-key': PK, 'data-api': 'ftp://nope' });
    let mod: typeof import('../src/booking-tag') | undefined;
    await expect(
      (async () => {
        mod = await load();
      })(),
    ).resolves.toBeUndefined();
    expect(() => mod!.scan()).not.toThrow();
    expect(() => mod!.scan(null as unknown as ParentNode)).not.toThrow();
    expect(state(noKey)).toBe('unavailable');
    expect(state(badApi)).toBe('unavailable');
    expect(server.calls).toHaveLength(0);
  });

  it('exposes mountBooking for a page that mounts by hand', async () => {
    withCurrentScript(SCRIPT);
    const mod = await load();
    const el = document.createElement('div');
    document.body.append(el);
    const handle = mod.mountBooking(el, { publicKey: PK, apiBaseUrl: 'https://api.vitrinadev.com/api/v1' });
    await handle.ready;
    expect(state(el)).toBe('ready');
    handle.destroy();
  });
});
