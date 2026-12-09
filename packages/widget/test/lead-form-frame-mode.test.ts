// The lead form INSIDE its iframe (embed#54): on the frame page vitrina-app
// serves (app#10809) the script draws `[data-vitrina-frame]` from the page's
// JSON definition without a fetch, posts its height to the parent on the first
// draw and on every content change, answers the helper's `hello`, and hands a
// redirect to the parent instead of navigating the frame.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { allTypesContent, definition, fillAll, flush, type Mounted } from './lead-form-helpers';

const API = 'https://api.vitrinadev.com';

let fetchMock: ReturnType<typeof vi.fn>;
let parent: { postMessage: ReturnType<typeof vi.fn> };
let realParent: Window;

function framePage(def: unknown, formId = 'fm_abcDEF123456'): HTMLElement {
  document.body.innerHTML =
    `<div id="vf" data-vitrina-form="${formId}" data-vitrina-frame></div>` +
    '<script type="application/json" id="vitrina-form-definition"></script>';
  document.getElementById('vitrina-form-definition')!.textContent = JSON.stringify(def);
  const s = document.createElement('script');
  s.src = `${API}/lead-form.js`;
  Object.defineProperty(document, 'currentScript', { value: s, configurable: true });
  return document.getElementById('vf')!;
}

/** The element's laid-out height, as the browser would report it. */
function setHeight(el: HTMLElement, height: number): void {
  el.getBoundingClientRect = () => ({ top: 0, left: 0, right: 0, bottom: height, width: 0, height, x: 0, y: 0, toJSON() {} }) as DOMRect;
}

const heights = (): number[] =>
  parent.postMessage.mock.calls.filter((c) => c[0]?.type === 'height').map((c) => c[0].height as number);

async function boot(): Promise<void> {
  await import('../src/lead-form-tag');
  document.dispatchEvent(new Event('DOMContentLoaded'));
  await flush();
  await new Promise((r) => setTimeout(r, 40));
}

function view(el: HTMLElement): Mounted {
  const root = el.shadowRoot!;
  return {
    host: el,
    root,
    submit: vi.fn(),
    onDone: vi.fn(),
    navigate: vi.fn(),
    $: (sel) => {
      const found = root.querySelector(sel);
      if (!found) throw new Error(`not found: ${sel}`);
      return found as never;
    },
    $$: (sel) => Array.from(root.querySelectorAll(sel)) as never,
  };
}

beforeEach(() => {
  vi.resetModules();
  delete (window as { __vitrinaLeadForms?: unknown }).__vitrinaLeadForms;
  window.sessionStorage.clear();
  fetchMock = vi.fn(async () => new Response(JSON.stringify({ status: 'received', qualified: null }), { status: 201 }));
  vi.stubGlobal('fetch', fetchMock);
  parent = { postMessage: vi.fn() };
  realParent = window.parent;
  Object.defineProperty(window, 'parent', { value: parent, configurable: true });
});

afterEach(() => {
  document.body.innerHTML = '';
  Object.defineProperty(document, 'currentScript', { value: null, configurable: true });
  Object.defineProperty(window, 'parent', { value: realParent, configurable: true });
  vi.unstubAllGlobals();
});

describe('lead form in frame mode', () => {
  it('draws from the page definition without fetching it, and posts its height', async () => {
    const el = framePage(definition());
    setHeight(el, 640);
    await boot();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(el.shadowRoot!.querySelector('form')).toBeTruthy();
    expect(heights()).toEqual([640]);
    expect(parent.postMessage.mock.calls[0]).toEqual([{ source: 'vitrina-form', type: 'height', height: 640 }, '*']);
  });

  it('posts the height again when the content changes, never the same height twice', async () => {
    const el = framePage(definition());
    setHeight(el, 640);
    await boot();
    // The visitor sends an empty form: every field shows its error, the form grows.
    setHeight(el, 910);
    el.shadowRoot!.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await flush();
    await new Promise((r) => setTimeout(r, 40));
    expect(heights()).toEqual([640, 910]);
    // A change that does not move the height says nothing.
    el.shadowRoot!.querySelector('h2')!.setAttribute('data-x', '1');
    await new Promise((r) => setTimeout(r, 40));
    expect(heights()).toEqual([640, 910]);
  });

  it('answers the helper hello from its parent with the height, and ignores one from elsewhere', async () => {
    const el = framePage(definition());
    setHeight(el, 500);
    await boot();
    window.dispatchEvent(new MessageEvent('message', { data: { source: 'vitrina-form', type: 'hello' }, source: {} as Window }));
    expect(heights()).toEqual([500]);
    window.dispatchEvent(new MessageEvent('message', { data: { source: 'vitrina-form', type: 'hello' }, source: parent as unknown as Window }));
    expect(heights()).toEqual([500, 500]);
  });

  it('submits to its own origin and hands the redirect to the parent page', async () => {
    const el = framePage(definition(allTypesContent({ redirect_url: 'https://clinica.cl/gracias' })));
    setHeight(el, 640);
    const assign = vi.spyOn(window.location, 'assign').mockImplementation(() => {});
    await boot();
    const m = view(el);
    fillAll(m);
    m.$<HTMLFormElement>('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await flush();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]![0]).toBe(`${API}/api/v1/public/forms/fm_abcDEF123456/submissions`);
    expect(parent.postMessage).toHaveBeenCalledWith({ source: 'vitrina-form', type: 'redirect', url: 'https://clinica.cl/gracias' }, '*');
    expect(assign).not.toHaveBeenCalled();
  });

  it('carries the frame URL attribution (utm_*, fbclid, gclid, vt_aid) on the submission', async () => {
    window.history.replaceState(null, '', '/forms/fm_abcDEF123456/frame?utm_source=facebook&utm_campaign=implantes&fbclid=FB.1&gclid=G.2&vt_aid=anon_12345678');
    try {
      const el = framePage(definition());
      setHeight(el, 640);
      await boot();
      const m = view(el);
      fillAll(m);
      m.$<HTMLFormElement>('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      await flush();
      const body = JSON.parse(String((fetchMock.mock.calls[0]![1] as RequestInit).body));
      expect(body.attribution.last_touch).toMatchObject({
        utm_source: 'facebook',
        utm_campaign: 'implantes',
        fbclid: 'FB.1',
        gclid: 'G.2',
        anonymous_id: 'anon_12345678',
      });
    } finally {
      window.history.replaceState(null, '', '/');
    }
  });

  it('a definition of another form is not used: the element fetches its own', async () => {
    fetchMock.mockImplementation(async () => new Response('{}', { status: 404 }));
    const el = framePage(definition(), 'fm_zzzZZZ999999');
    setHeight(el, 120);
    await boot();
    expect(fetchMock.mock.calls[0]![0]).toBe(`${API}/api/v1/public/forms/fm_zzzZZZ999999`);
    expect(el.shadowRoot!.textContent).toContain('no está disponible');
  });

  it('an element without data-vitrina-frame never posts to a parent', async () => {
    document.body.innerHTML = '<div id="plain" data-vitrina-form="fm_abcDEF123456"></div>';
    fetchMock.mockImplementation(async () => new Response(JSON.stringify(definition()), { status: 200 }));
    const s = document.createElement('script');
    s.src = `${API}/lead-form.js`;
    Object.defineProperty(document, 'currentScript', { value: s, configurable: true });
    await boot();
    expect(document.getElementById('plain')!.shadowRoot!.querySelector('form')).toBeTruthy();
    expect(parent.postMessage).not.toHaveBeenCalled();
  });
});
