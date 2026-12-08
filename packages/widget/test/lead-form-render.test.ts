// What the lead form draws (embed#53): the eight question types, the fixed
// fields, email and consent modes, the honeypot, accessibility wiring, the
// brand look on :host and the isolation from the host page.
import { afterEach, describe, expect, it } from 'vitest';

import { BASE_CSS, resolveLook } from '../src/lead-form/styles';
import { allTypesContent, definition, mount } from './lead-form-helpers';

afterEach(() => {
  document.body.innerHTML = '';
  window.sessionStorage.clear();
});

describe('lead form: drawing', () => {
  it('draws title, intro and one control of the right kind for each of the eight types', async () => {
    const m = await mount();
    expect(m.$('h2').textContent).toBe('Agenda tu evaluación');
    expect(m.$('.intro').textContent).toBe('Te respondemos por WhatsApp.');
    expect(m.$<HTMLInputElement>('input[name="q:q_short"]').type).toBe('text');
    expect(m.$('textarea[name="q:q_long"]')).toBeTruthy();
    expect(m.$<HTMLInputElement>('input[name="q:q_num"]').getAttribute('inputmode')).toBe('decimal');
    expect(m.$<HTMLInputElement>('input[name="q:q_date"]').type).toBe('date');
    expect(m.$$('[data-field="q:q_single"] input[type="radio"]')).toHaveLength(2);
    expect(m.$$('[data-field="q:q_multi"] input[type="checkbox"]')).toHaveLength(3);
    expect(m.$('[data-field="q:q_multi"] .help').textContent).toBe('Puedes elegir más de una.');
    const options = m.$$<HTMLOptionElement>('select[name="q:q_drop"] option').map((o) => o.textContent);
    expect(options).toEqual(['Elige una opción', 'Maipú', 'Providencia']);
    const yesNo = m.$$('[data-field="q:q_yes"] .opt span').map((s) => s.textContent);
    expect(yesNo).toEqual(['Sí', 'No']);
    expect(m.$('.submit').textContent).toBe('Quiero mi evaluación');
  });

  it('binds every label to its control and every group to its legend', async () => {
    const m = await mount();
    for (const label of m.$$<HTMLLabelElement>('.f > label')) {
      const target = m.root.getElementById(label.htmlFor);
      expect(target, label.textContent ?? '').toBeTruthy();
    }
    for (const opt of m.$$<HTMLLabelElement>('label.opt')) {
      expect(m.root.getElementById(opt.htmlFor)).toBe(opt.querySelector('input'));
    }
    for (const fs of m.$$('fieldset.f')) expect(fs.querySelector('legend')?.textContent).toBeTruthy();
    expect(m.$('[role="status"][aria-live="polite"]')).toBeTruthy();
  });

  it('draws the fixed fields as the template does', async () => {
    const m = await mount();
    const name = m.$<HTMLInputElement>('input[name="name"]');
    expect(name.getAttribute('autocomplete')).toBe('name');
    expect(m.root.querySelector(`label[for="${name.id}"]`)?.textContent).toBe('Nombre completo');
    const phone = m.$<HTMLInputElement>('input[name="phone"]');
    expect(phone.type).toBe('tel');
    expect(phone.placeholder).toBe('9 1234 5678');
    expect(m.$('.tel > span').textContent).toBe('+56');
    expect(phone.getAttribute('aria-describedby')).toContain(`${phone.id}-hint`);
    expect(m.$('.hint').textContent).toBe('Si tu número no es de Chile, escríbelo con + y el código de tu país.');
  });

  it('email: optional says so, required does not, hidden draws nothing', async () => {
    const optional = await mount();
    expect(optional.$('[data-field="email"] label').textContent).toBe('Correo (opcional)');
    const required = await mount(definition(allTypesContent({ email: 'required' })));
    expect(required.$('[data-field="email"] label').textContent).toBe('Correo');
    expect(required.$<HTMLInputElement>('input[name="email"]').required).toBe(true);
    const hidden = await mount(definition(allTypesContent({ email: 'hidden' })));
    expect(hidden.root.querySelector('input[name="email"]')).toBeNull();
  });

  it('consent: a checkbox with its text, or a notice under the button', async () => {
    const box = await mount();
    expect(box.$('[data-field="consent"] span').textContent).toBe('Acepto que me contacten.');
    const notice = await mount(definition(allTypesContent({ consent: { mode: 'notice', text: 'Al enviar aceptas la política.', version: 'v1' } })));
    expect(notice.root.querySelector('input[name="consent"]')).toBeNull();
    const last = notice.$('form').lastElementChild!;
    expect(last.textContent).toBe('Al enviar aceptas la política.');
  });

  it('keeps the honeypot off screen, out of the tab order and hidden from assistive tech', async () => {
    const m = await mount();
    const hp = m.$<HTMLInputElement>('input[name="hp_website"]');
    expect(hp.tabIndex).toBe(-1);
    expect(hp.getAttribute('autocomplete')).toBe('off');
    expect(hp.closest('.hp')?.getAttribute('aria-hidden')).toBe('true');
    expect(BASE_CSS).toMatch(/\.hp\{position:absolute;left:-10000px/);
  });

  it('paints definition text as text, never HTML', async () => {
    const m = await mount(definition(allTypesContent({ title: '<img src=x onerror=alert(1)>' })));
    expect(m.root.querySelector('img')).toBeNull();
    expect(m.$('h2').textContent).toBe('<img src=x onerror=alert(1)>');
  });

  it('shows the unavailable line when there is no usable form', async () => {
    const m = await mount({ version_id: '' } as never);
    expect(m.root.querySelector('form')).toBeNull();
    expect(m.$('.note').textContent).toBe('Este formulario no está disponible en este momento.');
  });

  it('draws a `steps` form with every field, one screen at a time (embed#55)', async () => {
    const m = await mount(definition(allTypesContent({ mode: 'steps' })));
    expect(m.$$('form .f').length).toBe(12);
    expect(m.$$('.step:not([hidden])').length).toBe(1);
  });
});

describe('lead form: look and isolation', () => {
  it('puts the brand on :host as custom properties, the form look winning', async () => {
    const m = await mount(definition(allTypesContent({ look: { accent: '#ff0000', radius: 0, scheme: 'dark' } })));
    const css = m.$$('style').map((s) => s.textContent).join('\n');
    expect(css).toMatch(/:host\{--vf-accent:#ff0000;--vf-ink:[^;]+;--vf-radius:0px;/);
    expect(css).toContain('--vf-bg:#16181d');
  });

  it('falls back to the brand, then the defaults, and drops an unsafe colour', () => {
    expect(resolveLook({ accent: '#0a7d5a', radius: 99 }, null).vars).toMatchObject({ '--vf-accent': '#0a7d5a', '--vf-radius': '32px', '--vf-bg': '#ffffff' });
    expect(resolveLook({ accent: 'red;}body{display:none' }, null).vars['--vf-accent']).toBe('#111827');
    expect(resolveLook(null, null).vars['--vf-font']).toContain('-apple-system');
  });

  it('resets everything inherited from the host page and keeps 16 px inputs', () => {
    expect(BASE_CSS).toMatch(/\.vf\{all:initial;display:block/);
    expect(BASE_CSS).toMatch(/input,select,textarea,button\{font:inherit;font-size:16px/);
  });

  it('lives in a shadow root and leaves the host page untouched', async () => {
    const before = document.head.querySelectorAll('style').length;
    const m = await mount();
    expect(m.host.shadowRoot).toBe(m.root);
    expect(document.head.querySelectorAll('style').length).toBe(before);
    expect(document.querySelector('form')).toBeNull();
  });

  it('leaves the custom CSS injection point empty (embed#56)', async () => {
    const m = await mount();
    expect(m.$('style[data-vf-custom]').textContent).toBe('');
  });
});
