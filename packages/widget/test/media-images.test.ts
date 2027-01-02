// Attachment photos in the transcript — the images an agent sent with
// send_attachment, projected by the server as `mediaUrls` on a media row.
//
// Photos ride ABOVE the caption inside the same bubble (WhatsApp reading
// order), each linking out to its original. The image ENHANCES the caption;
// a row whose every URL fails validation is simply its caption — never a
// blank bubble, never a broken <img>, and never a javascript:/data: URI in
// the DOM of an anonymous third-party page.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { init } from '../src/index';

const BASE = 'https://api.example.com/api/v1';
const PK = 'pk_test_123';

interface Row {
  id: string;
  createdAt: string;
  content: string;
  direction: 'inbound' | 'outbound';
  type: string | null;
  mediaUrls?: string[];
}

function jsonRes(status: number, data: unknown): Response {
  return { ok: status >= 200 && status < 300, status, json: async () => ({ data }) } as unknown as Response;
}
function emptyRes(status: number): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => {
      throw new Error('no body');
    },
  } as unknown as Response;
}

let history: Row[];
let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  try {
    globalThis.localStorage?.clear();
  } catch {
    /* ignore */
  }
  history = [];
  fetchMock = vi.fn((url: string) => {
    const u = String(url);
    if (u.includes('/widget/conversations')) {
      return Promise.resolve(
        jsonRes(200, { visitorToken: 'vt_srv', conversationExternalId: 'web:a', expiresAt: 'x' }),
      );
    }
    if (u.includes('/widget/messages')) {
      return Promise.resolve(
        jsonRes(200, { messages: history, conversation: history.length ? { externalId: 'web:a' } : null }),
      );
    }
    if (u.includes('/widget/stream')) {
      return Promise.resolve(emptyRes(200));
    }
    return Promise.resolve(emptyRes(404));
  });
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  document.querySelectorAll('[data-vitrina-widget]').forEach((n) => n.remove());
});

const shadowOf = (): ShadowRoot =>
  (document.querySelector('[data-vitrina-widget]') as HTMLElement).shadowRoot!;

const mediaRow = (mediaUrls: string[], content = 'Jeep Wrangler 2020'): Row[] => [
  {
    id: 'srv_media',
    createdAt: '2026-08-04T00:00:00.000Z',
    content,
    direction: 'outbound',
    type: 'image',
    mediaUrls,
  },
];

describe('mediaUrls: attachment photos in the transcript', () => {
  it('renders each image above the caption, linked to its original', async () => {
    history = mediaRow([
      'https://pictures.veekls.com/abc',
      'https://pictures.veekls.com/def',
    ]);
    const w = init({ publicKey: PK, apiBaseUrl: BASE, locale: 'es' });
    w.open();

    await vi.waitFor(() => {
      expect(shadowOf().querySelector('.vtr-media')).toBeTruthy();
    });
    const bubble = shadowOf().querySelector('.vtr-msg[data-id="srv_media"]') as HTMLElement;
    // The caption is still there — the photos did not replace the message.
    expect(bubble.textContent).toContain('Jeep Wrangler 2020');
    // Photos come FIRST (reading order: image, then its caption).
    expect((bubble.firstElementChild as HTMLElement).classList.contains('vtr-media')).toBe(true);

    const imgs = [...bubble.querySelectorAll('.vtr-media-img')] as HTMLImageElement[];
    expect(imgs.map((i) => i.src)).toEqual([
      'https://pictures.veekls.com/abc',
      'https://pictures.veekls.com/def',
    ]);
    const link = imgs[0].closest('a') as HTMLAnchorElement;
    expect(link.getAttribute('rel')).toBe('noopener noreferrer');
    expect(link.getAttribute('target')).toBe('_blank');

    w.destroy();
  });

  it('skips non-http(s) URLs; a row with none left is just its caption', async () => {
    history = mediaRow([['javascript', 'alert(1)'].join(':'), 'data:text/html,x']);
    const w = init({ publicKey: PK, apiBaseUrl: BASE, locale: 'es' });
    w.open();

    await vi.waitFor(() => {
      expect(shadowOf().querySelector('.vtr-msg[data-id="srv_media"]')).toBeTruthy();
    });
    const bubble = shadowOf().querySelector('.vtr-msg[data-id="srv_media"]') as HTMLElement;
    expect(bubble.querySelector('.vtr-media')).toBeNull();
    expect(bubble.querySelector('img')).toBeNull();
    expect(bubble.textContent).toContain('Jeep Wrangler 2020');

    w.destroy();
  });

  it('a plain text row renders exactly as before — no media wrapper at all', async () => {
    history = [
      {
        id: 'srv_text',
        createdAt: '2026-08-04T00:00:00.000Z',
        content: 'hola',
        direction: 'outbound',
        type: 'text',
      },
    ];
    const w = init({ publicKey: PK, apiBaseUrl: BASE, locale: 'es' });
    w.open();

    await vi.waitFor(() => {
      expect(shadowOf().querySelector('.vtr-msg[data-id="srv_text"]')).toBeTruthy();
    });
    expect(shadowOf().querySelector('.vtr-media')).toBeNull();

    w.destroy();
  });

  it('a photo that fails is asked for again once, with its new link', async () => {
    history = mediaRow(['https://api.example.com/m/a?exp=1']);
    const w = init({ publicKey: PK, apiBaseUrl: BASE, locale: 'es' });
    w.open();
    const photo = () => shadowOf().querySelector('.vtr-media-img') as HTMLImageElement;
    const reads = () =>
      fetchMock.mock.calls.filter((c) => String(c[0]).includes('/widget/messages')).length;
    await vi.waitFor(() => expect(photo()).toBeTruthy());

    history = mediaRow(['https://api.example.com/m/a?exp=2']);
    const before = reads();
    photo().dispatchEvent(new Event('error'));
    await vi.waitFor(() => expect(photo().src).toBe('https://api.example.com/m/a?exp=2'));
    expect((photo().closest('a') as HTMLAnchorElement).href).toBe(
      'https://api.example.com/m/a?exp=2',
    );
    expect(reads()).toBe(before + 1);

    // It fails again: no loop.
    photo().dispatchEvent(new Event('error'));
    await new Promise((r) => setTimeout(r, 20));
    expect(reads()).toBe(before + 1);

    w.destroy();
  });
});

describe('an address past its hour', () => {
  const MIN = 60_000;
  const A = 'https://api.example.com/m/a';
  let now: number;
  beforeEach(() => {
    now = Date.now();
    vi.spyOn(Date, 'now').mockImplementation(() => now);
  });

  const reads = () =>
    fetchMock.mock.calls.filter((c) => String(c[0]).includes('/widget/messages')).length;
  const photos = () => [...shadowOf().querySelectorAll('.vtr-media-img')] as HTMLImageElement[];
  const fail = (img: HTMLImageElement) => img.dispatchEvent(new Event('error'));
  const load = (img: HTMLImageElement) => img.dispatchEvent(new Event('load'));
  const settle = () => new Promise((r) => setTimeout(r, 20));
  const fileRow = (url: string): Row[] => [
    { ...mediaRow([])[0], type: 'file', files: [{ url, filename: 'cotizacion.pdf' }] } as Row,
  ];
  async function opened(rows: Row[], selector: string) {
    history = rows;
    const w = init({ publicKey: PK, apiBaseUrl: BASE, locale: 'es' });
    w.open();
    await vi.waitFor(() => expect(shadowOf().querySelector(selector)).toBeTruthy());
    return w;
  }
  function tap(selector: string) {
    const tab = { opener: {}, location: { replace: vi.fn() } };
    const open = vi.spyOn(window, 'open').mockReturnValue(tab as unknown as Window);
    const event = new MouseEvent('click', { bubbles: true, composed: true, cancelable: true });
    // The browser's own step, seen here and kept from really opening the address.
    let handled = false;
    document.addEventListener(
      'click',
      (e) => {
        handled = e.defaultPrevented;
        e.preventDefault();
      },
      { once: true },
    );
    shadowOf().querySelector(selector)!.dispatchEvent(event);
    return { tab, open, handled };
  }

  it('a photo that does not load is asked for once; failing again, it is gone', async () => {
    const w = await opened(mediaRow([`${A}?exp=1`, 'https://api.example.com/m/b?exp=1']), '.vtr-media-img');
    history = mediaRow([`${A}?exp=2`, 'https://api.example.com/m/b?exp=2']);
    const before = reads();
    fail(photos()[0]);
    await vi.waitFor(() => expect(photos()[0].src).toBe(`${A}?exp=2`));
    expect(photos()[0].closest('a')?.querySelector('svg')).toBeNull();
    expect(photos()[0].closest('a')?.hasAttribute('aria-label')).toBe(false);
    expect((photos()[0].closest('a') as HTMLAnchorElement).href).toBe(`${A}?exp=2`);
    // The one that loaded is not loaded again, but opens at its new address.
    expect(photos()[1].src).toBe('https://api.example.com/m/b?exp=1');
    expect((photos()[1].closest('a') as HTMLAnchorElement).href).toBe('https://api.example.com/m/b?exp=2');

    fail(photos()[0]);
    await settle();
    expect(reads()).toBe(before + 1);
    expect(shadowOf().querySelector('.vtr-media-gone')?.textContent).toBe('Esta foto ya no está disponible');
    expect(photos()).toHaveLength(1);
    w.destroy();
  });

  const rows = (exp: number): Row[] =>
    [0, 1, 2].map((i) => ({
      ...mediaRow([`https://api.example.com/m/${i}?exp=${exp}`])[0],
      id: `srv_${i}`,
      createdAt: `2026-08-04T00:00:0${i}.000Z`,
    }));

  it('several old photos cost one read, also when it fails', async () => {
    const w = await opened(rows(1), '.vtr-media-img');
    history = rows(2);
    const before = reads();
    const answer = fetchMock.getMockImplementation()!;
    fetchMock.mockImplementation(() => Promise.resolve(emptyRes(500)));
    photos().forEach(fail);
    await settle();
    expect(reads()).toBe(before + 1);

    fetchMock.mockImplementation(answer);
    photos().forEach(fail);
    await vi.waitFor(() => expect(photos().every((p) => p.src.endsWith('exp=2'))).toBe(true));
    await settle();
    expect(reads()).toBe(before + 2);
    w.destroy();
  });

  it('a second hour later the photo is asked for again, not called gone', async () => {
    const w = await opened(mediaRow([`${A}?exp=1`]), '.vtr-media-img');
    for (const exp of [2, 3]) {
      now += 61 * MIN;
      history = mediaRow([`${A}?exp=${exp}`]);
      fail(photos()[0]);
      // eslint-disable-next-line no-await-in-loop
      await vi.waitFor(() => expect(photos()[0].src).toBe(`${A}?exp=${exp}`));
      load(photos()[0]);
    }
    expect(shadowOf().querySelector('.vtr-media-gone')).toBeNull();
    w.destroy();
  });

  it('a photo that loaded with its new address is not called gone when the connection drops', async () => {
    const w = await opened(mediaRow([`${A}?exp=1`]), '.vtr-media-img');
    history = mediaRow([`${A}?exp=2`]);
    fail(photos()[0]);
    await vi.waitFor(() => expect(photos()[0].src).toBe(`${A}?exp=2`));
    load(photos()[0]);
    fetchMock.mockImplementation(() => Promise.reject(new Error('offline')));
    now += 10 * MIN;
    fail(photos()[0]);
    await settle();
    expect(shadowOf().querySelector('.vtr-media-gone')).toBeNull();
    w.destroy();
  });

  it('two photos of one message fail together: one read, and only the missing one is gone', async () => {
    const B = 'https://api.example.com/m/b';
    const w = await opened(mediaRow([`${A}?exp=1`, `${B}?exp=1`]), '.vtr-media-img');
    history = mediaRow([`${A}?exp=2`, `${B}?exp=2`]);
    const before = reads();
    photos().forEach(fail);
    await vi.waitFor(() => expect(photos().map((p) => p.src)).toEqual([`${A}?exp=2`, `${B}?exp=2`]));
    load(photos()[0]);
    fail(photos()[1]);
    await settle();
    expect(reads()).toBe(before + 1);
    expect(shadowOf().querySelectorAll('.vtr-media-gone')).toHaveLength(1);
    expect(photos().map((p) => p.src)).toEqual([`${A}?exp=2`]);
    w.destroy();
  });

  it('a read that never answers does not hold up the next one', async () => {
    const w = await opened(rows(1), '.vtr-media-img');
    history = rows(2);
    const answer = fetchMock.getMockImplementation()!;
    fetchMock.mockImplementation(() => new Promise(() => {}));
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    fail(photos()[0]);
    await vi.advanceTimersByTimeAsync(15_000);
    vi.useRealTimers();
    fetchMock.mockImplementation(answer);
    fail(photos()[1]);
    await vi.waitFor(() => expect(photos()[1].src).toBe('https://api.example.com/m/1?exp=2'));
    expect(shadowOf().querySelector('.vtr-media-gone')).toBeNull();
    w.destroy();
  });

  it('no connection: nothing is called gone', async () => {
    const w = await opened(mediaRow([`${A}?exp=1`]), '.vtr-media-img');
    fetchMock.mockImplementation(() => Promise.reject(new Error('offline')));
    fail(photos()[0]);
    await settle();
    fail(photos()[0]);
    await settle();
    expect(shadowOf().querySelector('.vtr-media-gone')).toBeNull();
    const off = shadowOf().querySelector('.vtr-media-off') as HTMLElement;
    expect(off.querySelectorAll('svg')).toHaveLength(1);
    expect(off.getAttribute('aria-label')).toBe('Fotos');
    w.destroy();
  });

  it.each([
    ['a file', fileRow, '.vtr-file'],
    ['the full-size photo', (url: string) => mediaRow([url]), '.vtr-media a'],
  ])('%s opens as always while its address is new, and at a new one after', async (_name, rows, selector) => {
    const w = await opened(rows(`${A}?exp=1`), selector);
    const before = reads();
    now += 49 * MIN;
    const early = tap(selector);
    expect(early.handled).toBe(false);
    expect(early.open).not.toHaveBeenCalled();
    expect(reads()).toBe(before);

    now += 2 * MIN;
    history = rows(`${A}?exp=2`);
    const late = tap(selector);
    expect(late.handled).toBe(true);
    expect(late.open).toHaveBeenCalledTimes(1);
    expect(late.tab.opener).toBeNull();
    await vi.waitFor(() => expect(late.tab.location.replace).toHaveBeenCalledWith(`${A}?exp=2`));
    expect(reads()).toBe(before + 1);

    // Its address is new again.
    expect(tap(selector).handled).toBe(false);
    w.destroy();
  });

  it('no connection: the tap still opens the address it has', async () => {
    const w = await opened(fileRow(`${A}?exp=1`), '.vtr-file');
    now += 51 * MIN;
    fetchMock.mockImplementation(() => Promise.reject(new Error('offline')));
    const { tab } = tap('.vtr-file');
    await vi.waitFor(() => expect(tab.location.replace).toHaveBeenCalledWith(`${A}?exp=1`));
    w.destroy();
  });
});
