// Sending the lead form (embed#53): the body for every type, validation on
// submit then live, focus, honeypot, both thank-you paths, redirect, failure
// and retry, server field errors, the draft, attribution, and the default
// fetch path against the public doors.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { mountLeadForm } from '../src/lead-form';
import type { LeadFormSubmission } from '../src/lead-form/wire';
import { allTypesContent, definition, fillAll, flush, mount, pick, submitForm, type } from './lead-form-helpers';

const bodyOf = (fn: ReturnType<typeof vi.fn>, call = 0): LeadFormSubmission => fn.mock.calls[call]![0] as LeadFormSubmission;

beforeEach(() => {
  window.history.replaceState({}, '', '/');
});

afterEach(() => {
  document.body.innerHTML = '';
  document.cookie = '_fbp=; expires=Thu, 01 Jan 1970 00:00:00 GMT';
  window.sessionStorage.clear();
  window.localStorage.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('lead form: submitting', () => {
  it('sends every type in its wire form, with the version it rendered', async () => {
    const m = await mount();
    fillAll(m);
    submitForm(m);
    await flush();
    expect(m.submit).toHaveBeenCalledTimes(1);
    const body = bodyOf(m.submit);
    expect(body).toMatchObject({
      version_id: 'ver_1',
      name: 'Ana Pérez',
      phone: '+56912345678',
      email: 'ana@correo.cl',
      answers: {
        q_short: 'Maipú',
        q_long: 'Me duele una muela.',
        q_num: '1500',
        q_date: '2026-12-24',
        q_single: 'Ortodoncia',
        q_multi: ['Mañana', 'Noche'],
        q_drop: 'Providencia',
        q_yes: 'yes',
      },
      consent: { granted: true, text_version: 'v1' },
    });
    expect(body.consent.source_url).toMatch(/^http/);
    expect(body.source_ref).toMatch(/^[0-9a-f-]{36}$/);
    expect(body.event_id).toMatch(/^[0-9a-f-]{36}$/);
    expect(body.hp_website).toBeUndefined();
  });

  it('leaves out unanswered optional questions and a blank optional email', async () => {
    const content = allTypesContent({
      questions: allTypesContent().questions.map((q) => ({ ...q, required: false })),
      consent: { mode: 'notice', text: 'Al enviar aceptas.', version: 'v3' },
    });
    const m = await mount(definition(content));
    type(m.$('input[name="name"]'), 'Ana');
    type(m.$('input[name="phone"]'), '+54 9 11 2345 6789');
    pick(m.$('[data-field="q:q_yes"] input[value="no"]'));
    submitForm(m);
    await flush();
    const body = bodyOf(m.submit);
    expect(body.answers).toEqual({ q_yes: 'no' });
    expect(body).not.toHaveProperty('email');
    expect(body.phone).toBe('+5491123456789');
    expect(body.consent.text_version).toBe('v3');
  });

  it('validates on submit, focuses the first bad field, then re-validates live', async () => {
    const m = await mount();
    submitForm(m);
    await flush();
    expect(m.submit).not.toHaveBeenCalled();
    const name = m.$<HTMLInputElement>('input[name="name"]');
    expect(m.root.activeElement).toBe(name);
    expect(name.getAttribute('aria-invalid')).toBe('true');
    const err = m.$('[data-field="name"] .err');
    expect(err.textContent).toBe('Escribe tu nombre.');
    expect(name.getAttribute('aria-describedby')).toContain(err.id);
    expect(m.$('[role="status"]').textContent).toBe('Revisa los 11 campos marcados.');
    expect(m.$('[data-field="q:q_multi"]').classList.contains('bad')).toBe(true);

    type(name, 'Ana');
    expect(name.hasAttribute('aria-invalid')).toBe(false);
    expect(m.$<HTMLElement>('[data-field="name"] .err').hidden).toBe(true);
    expect(m.$('[data-field="phone"] .err').textContent).toBe('Escribe tu número de WhatsApp.');
  });

  it('does not validate while typing before the first attempt', async () => {
    const m = await mount();
    type(m.$('input[name="phone"]'), '22');
    expect(m.$<HTMLElement>('[data-field="phone"] .err').hidden).toBe(true);
  });

  it('formats a Chilean mobile as it is typed and drops the +56 for an international one', async () => {
    const m = await mount();
    const phone = m.$<HTMLInputElement>('input[name="phone"]');
    type(phone, '912345678');
    expect(phone.value).toBe('9 1234 5678');
    type(phone, '+34 612');
    expect(m.$('.tel').classList.contains('intl')).toBe(true);
  });

  it('sends the honeypot when a bot fills it (the server answers as if real)', async () => {
    const m = await mount();
    fillAll(m);
    m.$<HTMLInputElement>('input[name="hp_website"]').value = 'http://spam.example';
    submitForm(m);
    await flush();
    expect(bodyOf(m.submit).hp_website).toBe('http://spam.example');
    expect(m.$('.done p').textContent).toBe('Gracias, te escribimos hoy.');
  });

  it('ignores a second submit while sending', async () => {
    let release: () => void = () => {};
    const m = await mount(definition(), () => new Promise((r) => (release = () => r({ ok: true, status: 'received', qualified: null }))));
    fillAll(m);
    submitForm(m);
    await flush();
    expect(m.$<HTMLButtonElement>('.submit').disabled).toBe(true);
    expect(m.$('.submit').textContent).toBe('Enviando…');
    submitForm(m);
    await flush();
    expect(m.submit).toHaveBeenCalledTimes(1);
    release();
    await flush();
  });
});

describe('lead form: after sending', () => {
  it('shows the success message inline and reports it', async () => {
    const m = await mount();
    fillAll(m);
    submitForm(m);
    await flush();
    expect(m.root.querySelector('form')).toBeNull();
    const done = m.$('.done');
    expect(done.textContent).toBe('Gracias, te escribimos hoy.');
    expect(m.root.activeElement).toBe(done);
    expect(m.$('[role="status"]').textContent).toBe('Gracias, te escribimos hoy.');
    expect(m.onDone).toHaveBeenCalledWith({ status: 'received', qualified: null, shown: 'success', redirect: null });
    expect(m.navigate).not.toHaveBeenCalled();
  });

  it('uses the default success message when the form has none', async () => {
    const m = await mount(definition(allTypesContent({ success_message: null })));
    fillAll(m);
    submitForm(m);
    await flush();
    expect(m.$('.done').textContent).toBe('Listo, recibimos tus datos. Te contactaremos lo antes posible.');
  });

  it('not qualified + an alternative message: shows it and does not redirect', async () => {
    const content = allTypesContent({ not_qualified_message: 'Por ahora no tenemos cupos para ese tratamiento.', redirect_url: 'https://clinica.example/gracias' });
    const m = await mount(definition(content), { ok: true, status: 'received', qualified: false });
    fillAll(m);
    submitForm(m);
    await flush();
    expect(m.$('.done').textContent).toBe('Por ahora no tenemos cupos para ese tratamiento.');
    expect(m.navigate).not.toHaveBeenCalled();
    expect(m.onDone.mock.calls[0]![0]).toMatchObject({ qualified: false, shown: 'not_qualified', redirect: null });
  });

  it('not qualified without an alternative message: the same thank-you as everyone', async () => {
    const m = await mount(definition(), { ok: true, status: 'received', qualified: false });
    fillAll(m);
    submitForm(m);
    await flush();
    expect(m.$('.done').textContent).toBe('Gracias, te escribimos hoy.');
    expect(m.onDone.mock.calls[0]![0]).toMatchObject({ shown: 'success' });
  });

  it('qualified + an alternative message defined: the normal thank-you', async () => {
    const m = await mount(definition(allTypesContent({ not_qualified_message: 'No calificas.' })), { ok: true, status: 'received', qualified: true });
    fillAll(m);
    submitForm(m);
    await flush();
    expect(m.$('.done').textContent).toBe('Gracias, te escribimos hoy.');
  });

  it('follows a valid redirect, and never a javascript: one', async () => {
    const ok = await mount(definition(allTypesContent({ redirect_url: 'https://clinica.example/gracias' })));
    fillAll(ok);
    submitForm(ok);
    await flush();
    expect(ok.navigate).toHaveBeenCalledWith('https://clinica.example/gracias');
    expect(ok.onDone.mock.calls[0]![0]).toMatchObject({ redirect: 'https://clinica.example/gracias' });

    const bad = await mount(definition(allTypesContent({ redirect_url: 'javascript:alert(1)' })));
    fillAll(bad);
    submitForm(bad);
    await flush();
    expect(bad.navigate).not.toHaveBeenCalled();
    expect(bad.$('.done').textContent).toBe('Gracias, te escribimos hoy.');
  });

  it('emits vitrina-form:done on the host element', async () => {
    const m = await mount();
    const seen: unknown[] = [];
    m.host.addEventListener('vitrina-form:done', (e) => seen.push((e as CustomEvent).detail));
    fillAll(m);
    submitForm(m);
    await flush();
    expect(seen).toEqual([{ public_id: 'fm_abcDEF123456', status: 'received', qualified: null, shown: 'success', redirect: null }]);
  });
});

describe('lead form: failures', () => {
  it('keeps the answers on a failure and retries with the same source_ref', async () => {
    let n = 0;
    const m = await mount(definition(), async () => (++n === 1 ? { ok: false, reason: 'unavailable' } : { ok: true, status: 'duplicate', qualified: null }));
    fillAll(m);
    submitForm(m);
    await flush();
    const alert = m.$<HTMLElement>('[role="alert"]');
    expect(alert.hidden).toBe(false);
    expect(alert.textContent).toBe('No pudimos enviar tus datos. Tus respuestas siguen aquí: vuelve a intentarlo en un momento.');
    expect(m.$('.submit').textContent).toBe('Intentar de nuevo');
    expect(m.$<HTMLInputElement>('input[name="name"]').value).toBe('Ana  Pérez');
    submitForm(m);
    await flush();
    expect(bodyOf(m.submit, 1).source_ref).toBe(bodyOf(m.submit, 0).source_ref);
    expect(bodyOf(m.submit, 1).event_id).toBe(bodyOf(m.submit, 0).event_id);
    expect(m.$('.done')).toBeTruthy();
  });

  it('a throwing submit adapter is a failure, not an exception', async () => {
    const m = await mount(definition(), async () => {
      throw new Error('boom');
    });
    fillAll(m);
    submitForm(m);
    await flush();
    expect(m.$<HTMLElement>('[role="alert"]').hidden).toBe(false);
  });

  it('marks the fields the server refused (422)', async () => {
    const m = await mount(definition(), { ok: false, reason: 'invalid', fields: ['q:q_drop', 'nonsense'] });
    fillAll(m);
    submitForm(m);
    await flush();
    expect(m.$('[data-field="q:q_drop"] .err').textContent).toBe('Revisa esta respuesta.');
    expect(m.root.activeElement).toBe(m.$('select[name="q:q_drop"]'));
    expect(m.$('[role="status"]').textContent).toBe('Revisa los campos marcados.');
    expect(m.$<HTMLElement>('[role="alert"]').hidden).toBe(true);
  });
});

describe('lead form: draft', () => {
  it('restores what was typed in this tab, but never the consent', async () => {
    const first = await mount();
    fillAll(first);
    first.host.remove();
    const again = await mount();
    expect(again.$<HTMLInputElement>('input[name="name"]').value).toBe('Ana  Pérez');
    expect(again.$<HTMLSelectElement>('select[name="q:q_drop"]').value).toBe('Providencia');
    expect(again.$<HTMLInputElement>('[data-field="q:q_multi"] input[value="Noche"]').checked).toBe(true);
    expect(again.$<HTMLInputElement>('input[name="consent"]').checked).toBe(false);
    expect(window.sessionStorage.getItem('vitrina:lead-form:draft:fm_abcDEF123456')).not.toContain('consent');
  });

  it('clears the draft once sent', async () => {
    const m = await mount();
    fillAll(m);
    submitForm(m);
    await flush();
    expect(window.sessionStorage.getItem('vitrina:lead-form:draft:fm_abcDEF123456')).toBeNull();
  });
});

describe('lead form: attribution', () => {
  it('sends UTMs and click ids, the tracker visitor id and the Meta cookies', async () => {
    window.history.replaceState({}, '', '/landing?utm_source=facebook&utm_campaign=implantes&utm_id=120210000000000002&fbclid=IwAR_abc');
    window.localStorage.setItem('atribu_anon_id', 'anon_1234567890');
    document.cookie = '_fbp=fb.1.1700000000000.123456';
    const m = await mount();
    fillAll(m);
    submitForm(m);
    await flush();
    const { attribution } = bodyOf(m.submit);
    const expected = {
      utm_source: 'facebook',
      utm_campaign: 'implantes',
      utm_id: '120210000000000002',
      fbclid: 'IwAR_abc',
      anonymous_id: 'anon_1234567890',
      fbp: 'fb.1.1700000000000.123456',
    };
    expect(attribution?.last_touch).toEqual(expected);
    expect(attribution?.first_touch).toEqual(expected);
  });

  it('keeps the first click of the tab as first_touch when a later page brings a new one', async () => {
    window.history.replaceState({}, '', '/?utm_source=google&gclid=G1');
    const a = await mount();
    a.host.remove();
    window.history.replaceState({}, '', '/otra?utm_source=facebook&fbclid=F2');
    const m = await mount();
    fillAll(m);
    submitForm(m);
    await flush();
    const { attribution } = bodyOf(m.submit);
    expect(attribution?.first_touch).toEqual({ utm_source: 'google', gclid: 'G1' });
    expect(attribution?.last_touch).toEqual({ utm_source: 'facebook', fbclid: 'F2' });
  });

  it('remembers the click for the tab when the form is on a later page without parameters', async () => {
    window.history.replaceState({}, '', '/?utm_source=facebook&fbclid=F3');
    (await mount()).host.remove();
    window.history.replaceState({}, '', '/contacto');
    const m = await mount();
    fillAll(m);
    submitForm(m);
    await flush();
    expect(bodyOf(m.submit).attribution?.last_touch).toEqual({ utm_source: 'facebook', fbclid: 'F3' });
  });

  it('sends no attribution when there is none', async () => {
    const m = await mount();
    fillAll(m);
    submitForm(m);
    await flush();
    expect(bodyOf(m.submit)).not.toHaveProperty('attribution');
  });
});

describe('lead form: the public doors (default fetch path)', () => {
  it('GETs the form and POSTs the submission without credentials', async () => {
    const calls: Array<[string, RequestInit | undefined]> = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        calls.push([url, init]);
        if (!init || init.method === 'GET') return new Response(JSON.stringify(definition()), { status: 200 });
        return new Response(JSON.stringify({ status: 'received', qualified: true }), { status: 201 });
      }),
    );
    const host = document.createElement('div');
    document.body.append(host);
    const onDone = vi.fn();
    const handle = mountLeadForm(host, { formId: 'fm_abcDEF123456', apiBaseUrl: 'https://api.example.com/api/v1/', onDone });
    expect(await handle.ready).toBe(true);
    const root = host.shadowRoot!;
    const m = { root, $: (s: string) => root.querySelector(s) as never, $$: (s: string) => Array.from(root.querySelectorAll(s)) as never } as never;
    fillAll(m);
    submitForm(m);
    await flush();
    expect(calls[0]![0]).toBe('https://api.example.com/api/v1/public/forms/fm_abcDEF123456');
    expect(calls[0]![1]).toMatchObject({ method: 'GET', credentials: 'omit' });
    expect(calls[1]![0]).toBe('https://api.example.com/api/v1/public/forms/fm_abcDEF123456/submissions');
    expect(calls[1]![1]).toMatchObject({ method: 'POST', credentials: 'omit' });
    expect(JSON.parse(String(calls[1]![1]!.body))).toMatchObject({ version_id: 'ver_1', phone: '+56912345678' });
    expect(onDone).toHaveBeenCalledWith(expect.objectContaining({ status: 'received', qualified: true }));
  });

  it('reads a 422 as field errors and a 429 or 500 as a failure', async () => {
    let answer: Response = new Response('{}', { status: 500 });
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: string, init?: RequestInit) =>
        !init || init.method === 'GET' ? new Response(JSON.stringify(definition()), { status: 200 }) : answer,
      ),
    );
    const host = document.createElement('div');
    document.body.append(host);
    await mountLeadForm(host, { formId: 'fm_abcDEF123456', apiBaseUrl: 'https://api.example.com/api/v1' }).ready;
    const root = host.shadowRoot!;
    const m = { root, $: (s: string) => root.querySelector(s) as never, $$: (s: string) => Array.from(root.querySelectorAll(s)) as never } as never;
    fillAll(m);
    answer = new Response('{}', { status: 429 });
    submitForm(m);
    await flush();
    expect((root.querySelector('[role="alert"]') as HTMLElement).hidden).toBe(false);
    answer = new Response(JSON.stringify({ error: 'invalid_submission', fields: ['email'] }), { status: 422 });
    submitForm(m);
    await flush();
    expect(root.querySelector('[data-field="email"] .err')!.textContent).toBe('Revisa esta respuesta.');
  });

  it('a form the API does not serve shows the unavailable line', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{"error":"not_found"}', { status: 404 })));
    const host = document.createElement('div');
    document.body.append(host);
    expect(await mountLeadForm(host, { formId: 'fm_abcDEF123456', apiBaseUrl: 'https://api.example.com/api/v1' }).ready).toBe(false);
    expect(host.shadowRoot!.textContent).toContain('Este formulario no está disponible en este momento.');
  });
});
