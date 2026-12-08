// The one-line script (embed#53): `lead-form.global.js` auto-mounts on every
// [data-vitrina-form], takes its API from its own origin or `data-api`, skips
// what is not a form id, and never mounts the same element twice.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { definition, flush } from './lead-form-helpers';

let fetchMock: ReturnType<typeof vi.fn>;

function withCurrentScript(src: string, attrs: Record<string, string> = {}): void {
  const s = document.createElement('script');
  s.src = src;
  for (const [k, v] of Object.entries(attrs)) s.setAttribute(k, v);
  Object.defineProperty(document, 'currentScript', { value: s, configurable: true });
}

/** Whatever readyState the environment reports, the page has loaded now (a no-op when the script already scanned). */
function booted(): void {
  document.dispatchEvent(new Event('DOMContentLoaded'));
}

beforeEach(() => {
  vi.resetModules();
  delete (window as { __vitrinaLeadForms?: unknown }).__vitrinaLeadForms;
  fetchMock = vi.fn(async () => new Response(JSON.stringify(definition()), { status: 200 }));
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  document.body.innerHTML = '';
  Object.defineProperty(document, 'currentScript', { value: null, configurable: true });
  vi.unstubAllGlobals();
});

describe('lead-form script', () => {
  it('mounts every [data-vitrina-form] with the API at its own origin', async () => {
    document.body.innerHTML = '<div id="a" data-vitrina-form="fm_abcDEF123456"></div><div id="b" data-vitrina-form="fm_zzzZZZ999999"></div>';
    withCurrentScript('https://api.vitrinadev.com/lead-form.js');
    await import('../src/lead-form-tag');
    booted();
    await flush();
    expect(fetchMock.mock.calls.map((c) => c[0])).toEqual([
      'https://api.vitrinadev.com/api/v1/public/forms/fm_abcDEF123456',
      'https://api.vitrinadev.com/api/v1/public/forms/fm_zzzZZZ999999',
    ]);
    expect(document.getElementById('a')!.shadowRoot!.querySelector('form')).toBeTruthy();
    expect(document.getElementById('b')!.shadowRoot!.querySelector('form')).toBeTruthy();
  });

  it('takes data-api from the element first, then from the script tag', async () => {
    document.body.innerHTML =
      '<div data-vitrina-form="fm_abcDEF123456" data-api="https://staging.example.com/api/v1/"></div><div data-vitrina-form="fm_zzzZZZ999999"></div>';
    withCurrentScript('https://api.vitrinadev.com/lead-form.js', { 'data-api': 'https://other.example.com/api/v1' });
    await import('../src/lead-form-tag');
    booted();
    await flush();
    expect(fetchMock.mock.calls.map((c) => c[0])).toEqual([
      'https://staging.example.com/api/v1/public/forms/fm_abcDEF123456',
      'https://other.example.com/api/v1/public/forms/fm_zzzZZZ999999',
    ]);
  });

  it('skips what is not a form id and a non-http data-api', async () => {
    document.body.innerHTML =
      '<div data-vitrina-form="not-a-form"></div><div data-vitrina-form="fm_abcDEF123456" data-api="javascript:alert(1)"></div>';
    withCurrentScript('https://api.vitrinadev.com/lead-form.js');
    await import('../src/lead-form-tag');
    booted();
    await flush();
    // The bad data-api falls back to the script's origin; the bad id is never fetched.
    expect(fetchMock.mock.calls.map((c) => c[0])).toEqual(['https://api.vitrinadev.com/api/v1/public/forms/fm_abcDEF123456']);
  });

  it('scan() mounts elements added later and never the same element twice', async () => {
    withCurrentScript('https://api.vitrinadev.com/lead-form.js');
    const mod = await import('../src/lead-form-tag');
    const el = document.createElement('div');
    el.setAttribute('data-vitrina-form', 'fm_abcDEF123456');
    document.body.append(el);
    expect(mod.scan()).toBe(1);
    expect(mod.scan()).toBe(0);
    await flush();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
