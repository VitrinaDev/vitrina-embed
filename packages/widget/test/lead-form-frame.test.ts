// The iframe helper (embed#54): `lead-form-frame.global.js` on the HOST page
// appends the host's attribution to every frame of its own origin
// (`utm_*`, `fbclid`, `gclid`, `vt_aid`), sizes the iframe from the frame's
// height messages, and follows a redirect on the top page. Messages count
// only from the API's origin and from a managed iframe's window.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const API = 'https://api.vitrinadev.com';
const FRAME = `${API}/forms/fm_abcDEF123456/frame`;

function withCurrentScript(src: string): void {
  const s = document.createElement('script');
  s.src = src;
  Object.defineProperty(document, 'currentScript', { value: s, configurable: true });
}

function setHostUrl(search: string): void {
  window.history.replaceState(null, '', `/contacto${search}`);
}

/** An iframe on the page with a stand-in window we can be messaged from. */
function frame(src: string, id = 'f'): { iframe: HTMLIFrameElement; win: { postMessage: ReturnType<typeof vi.fn> } } {
  const iframe = document.createElement('iframe');
  iframe.id = id;
  iframe.setAttribute('src', src);
  const win = { postMessage: vi.fn() };
  Object.defineProperty(iframe, 'contentWindow', { value: win, configurable: true });
  document.body.append(iframe);
  return { iframe, win };
}

async function boot(): Promise<typeof import('../src/lead-form-frame')> {
  withCurrentScript(`${API}/lead-form-frame.js`);
  const mod = await import('../src/lead-form-frame');
  document.dispatchEvent(new Event('DOMContentLoaded'));
  return mod;
}

function message(data: unknown, source: unknown, origin = API): void {
  window.dispatchEvent(new MessageEvent('message', { data, origin, source: source as Window }));
}

beforeEach(() => {
  vi.resetModules();
  delete (window as { __vitrinaLeadFormFrame?: unknown }).__vitrinaLeadFormFrame;
  window.sessionStorage.clear();
  window.localStorage.clear();
  setHostUrl('');
});

afterEach(() => {
  document.body.innerHTML = '';
  Object.defineProperty(document, 'currentScript', { value: null, configurable: true });
  vi.restoreAllMocks();
});

describe('lead-form-frame helper: attribution into the frame URL', () => {
  it('adds utm_*, fbclid, gclid and the tracker visitor id as vt_aid', async () => {
    setHostUrl('?utm_source=facebook&utm_medium=paid&utm_campaign=implantes&utm_content=ad7&utm_term=muela&utm_id=123&fbclid=FB.1&gclid=G.2&other=x');
    window.localStorage.setItem('atribu_anon_id', 'anon_12345678');
    const { iframe } = frame(FRAME);
    await boot();
    const url = new URL(iframe.getAttribute('src')!);
    expect(url.origin + url.pathname).toBe(FRAME);
    expect([...url.searchParams.entries()]).toEqual([
      ['utm_source', 'facebook'],
      ['utm_medium', 'paid'],
      ['utm_campaign', 'implantes'],
      ['utm_content', 'ad7'],
      ['utm_term', 'muela'],
      ['utm_id', '123'],
      ['fbclid', 'FB.1'],
      ['gclid', 'G.2'],
      ['vt_aid', 'anon_12345678'],
    ]);
  });

  it('carries the click the tab remembered when this page URL has none', async () => {
    setHostUrl('?utm_source=google&gclid=G.9');
    const first = await import('../src/clinic-attribution');
    first.captureLandingClick(window);
    setHostUrl('');
    const { iframe } = frame(FRAME);
    await boot();
    const url = new URL(iframe.getAttribute('src')!);
    expect(url.searchParams.get('utm_source')).toBe('google');
    expect(url.searchParams.get('gclid')).toBe('G.9');
  });

  it('takes a vt_aid the host page itself arrived with when no tracker runs here', async () => {
    setHostUrl('?vt_aid=carried_123456');
    const { iframe } = frame(FRAME);
    await boot();
    expect(new URL(iframe.getAttribute('src')!).searchParams.get('vt_aid')).toBe('carried_123456');
  });

  it('leaves the src alone when there is nothing to add, and asks the frame for its height', async () => {
    const { iframe, win } = frame(FRAME);
    await boot();
    expect(iframe.getAttribute('src')).toBe(FRAME);
    // To any origin: the frame may still be on about:blank (a targeted message would warn on the host page).
    expect(win.postMessage).toHaveBeenCalledWith({ source: 'vitrina-form', type: 'hello' }, '*');
    win.postMessage.mockClear();
    iframe.dispatchEvent(new Event('load'));
    expect(win.postMessage).toHaveBeenCalledWith({ source: 'vitrina-form', type: 'hello' }, '*');
  });

  it('never overrides a value already on the frame URL', async () => {
    setHostUrl('?utm_source=facebook&fbclid=FB.1');
    const { iframe } = frame(`${FRAME}?utm_source=newsletter`);
    await boot();
    const url = new URL(iframe.getAttribute('src')!);
    expect(url.searchParams.getAll('utm_source')).toEqual(['newsletter']);
    expect(url.searchParams.get('fbclid')).toBe('FB.1');
  });

  it('touches no iframe of another origin or another path', async () => {
    setHostUrl('?utm_source=facebook');
    const other = frame('https://www.youtube.com/embed/xyz', 'yt').iframe;
    const wrongPath = frame(`${API}/reserva/abc`, 'res').iframe;
    const otherApi = frame('https://evil.example.com/forms/fm_abcDEF123456/frame', 'ev').iframe;
    await boot();
    expect(other.getAttribute('src')).toBe('https://www.youtube.com/embed/xyz');
    expect(wrongPath.getAttribute('src')).toBe(`${API}/reserva/abc`);
    expect(otherApi.getAttribute('src')).toBe('https://evil.example.com/forms/fm_abcDEF123456/frame');
  });

  it('rewrites a frame once, and takes frames added later through scan()', async () => {
    setHostUrl('?utm_source=facebook');
    const { iframe } = frame(FRAME);
    const mod = await boot();
    const once = iframe.getAttribute('src');
    expect(mod.scan()).toBe(0);
    expect(iframe.getAttribute('src')).toBe(once);
    const late = frame(FRAME, 'late').iframe;
    expect(mod.scan()).toBe(1);
    expect(new URL(late.getAttribute('src')!).searchParams.get('utm_source')).toBe('facebook');
  });
});

describe('lead-form-frame helper: size and redirect', () => {
  it('sets the iframe height from a height message of its frame', async () => {
    const { iframe, win } = frame(FRAME);
    await boot();
    message({ source: 'vitrina-form', type: 'height', height: 612.4 }, win);
    expect(iframe.style.height).toBe('613px');
    message({ source: 'vitrina-form', type: 'height', height: 380 }, win);
    expect(iframe.style.height).toBe('380px');
  });

  it('caps a runaway height and ignores zero', async () => {
    const { iframe, win } = frame(FRAME);
    await boot();
    message({ source: 'vitrina-form', type: 'height', height: 500 }, win);
    message({ source: 'vitrina-form', type: 'height', height: 0 }, win);
    expect(iframe.style.height).toBe('500px');
    message({ source: 'vitrina-form', type: 'height', height: 9_999_999 }, win);
    expect(iframe.style.height).toBe('20000px');
  });

  it('ignores a message from another origin, another window or of another shape', async () => {
    const { iframe, win } = frame(FRAME);
    await boot();
    message({ source: 'vitrina-form', type: 'height', height: 700 }, win, 'https://evil.example.com');
    message({ source: 'vitrina-form', type: 'height', height: 700 }, { postMessage() {} });
    message({ source: 'other', type: 'height', height: 700 }, win);
    message({ source: 'vitrina-form', type: 'height', height: '700' }, win);
    expect(iframe.style.height).toBe('');
  });

  it('sizes each frame from its own messages', async () => {
    const a = frame(FRAME, 'a');
    const b = frame(`${API}/forms/fm_zzzZZZ999999/frame`, 'b');
    await boot();
    message({ source: 'vitrina-form', type: 'height', height: 400 }, a.win);
    message({ source: 'vitrina-form', type: 'height', height: 900 }, b.win);
    expect(a.iframe.style.height).toBe('400px');
    expect(b.iframe.style.height).toBe('900px');
  });

  it('follows an http(s) redirect on the top page, never another scheme', async () => {
    const assign = vi.fn();
    const realLocation = window.location;
    Object.defineProperty(window, 'location', { value: { ...realLocation, href: realLocation.href, assign }, configurable: true });
    try {
      const { win } = frame(FRAME);
      await boot();
      message({ source: 'vitrina-form', type: 'redirect', url: 'javascript:alert(1)' }, win);
      message({ source: 'vitrina-form', type: 'redirect', url: 'https://clinica.cl/gracias' }, { postMessage() {} });
      expect(assign).not.toHaveBeenCalled();
      message({ source: 'vitrina-form', type: 'redirect', url: 'https://clinica.cl/gracias' }, win);
      expect(assign).toHaveBeenCalledWith('https://clinica.cl/gracias');
    } finally {
      Object.defineProperty(window, 'location', { value: realLocation, configurable: true });
    }
  });
});
