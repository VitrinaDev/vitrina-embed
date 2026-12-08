// Step-by-step mode of the lead form (embed#55): one question per screen, the
// contact fields last; per-screen validation, Enter, auto-advance on a
// single-answer pick, «Atrás», the draft remembering the screen, a server 422
// jumping to its screen, the zero-question fallback, reduced motion, and the
// submission body being the single screen's for the same answers.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AUTO_ADVANCE_MS } from '../src/lead-form/steps';
import { BASE_CSS } from '../src/lead-form/styles';
import type { LeadFormSubmission } from '../src/lead-form/wire';
import { allTypesContent, definition, fillAll, flush, mount, pick, submitForm, type, type Mounted } from './lead-form-helpers';

const steps = (over = {}) => definition(allTypesContent({ mode: 'steps', ...over }));
const bodyOf = (fn: ReturnType<typeof vi.fn>): LeadFormSubmission => fn.mock.calls[0]![0] as LeadFormSubmission;

const current = (m: Mounted): HTMLElement => {
  const shown = m.$$('.step:not([hidden])');
  expect(shown.length).toBe(1);
  return shown[0]!;
};
const at = (m: Mounted): number => Number(current(m).getAttribute('data-step'));
const label = (m: Mounted): string => m.$('.steps-label').textContent ?? '';
const status = (m: Mounted): string => m.$('[role="status"]').textContent ?? '';
const button = (m: Mounted, sel: '.back' | '.next' | 'button[type="submit"]'): HTMLButtonElement => m.$<HTMLButtonElement>(sel);
const next = (m: Mounted): void => button(m, '.next').click();
const back = (m: Mounted): void => button(m, '.back').click();
const enter = (el: HTMLElement): boolean => el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));

/** Answers one screen of `allTypesContent` the way a visitor would. */
function answer(m: Mounted, id: string): void {
  switch (id) {
    case 'q_short':
      return type(m.$('input[name="q:q_short"]'), ' Maipú ');
    case 'q_long':
      return type(m.$('textarea[name="q:q_long"]'), 'Me duele una muela.');
    case 'q_num':
      return type(m.$('input[name="q:q_num"]'), '1.500');
    case 'q_date': {
      const d = m.$<HTMLInputElement>('input[name="q:q_date"]');
      d.value = '2026-12-24';
      d.dispatchEvent(new Event('change', { bubbles: true }));
      return;
    }
    case 'q_single':
      return pick(m.$('[data-field="q:q_single"] input[value="Ortodoncia"]'));
    case 'q_multi':
      pick(m.$('[data-field="q:q_multi"] input[value="Noche"]'));
      return pick(m.$('[data-field="q:q_multi"] input[value="Mañana"]'));
    case 'q_drop':
      return pick(m.$('select[name="q:q_drop"]'), 'Providencia');
    case 'q_yes':
      return pick(m.$('[data-field="q:q_yes"] input[value="yes"]'));
  }
}

const ORDER = ['q_short', 'q_long', 'q_num', 'q_date', 'q_single', 'q_multi', 'q_drop', 'q_yes'];

/** Answers and leaves every question screen with «Siguiente». */
function walkQuestions(m: Mounted): void {
  for (const id of ORDER) {
    answer(m, id);
    next(m);
  }
}

function fillContact(m: Mounted): void {
  type(m.$('input[name="name"]'), 'Ana  Pérez');
  type(m.$('input[name="phone"]'), '912345678');
  type(m.$('input[name="email"]'), 'ana@correo.cl');
  pick(m.$('input[name="consent"]'));
}

beforeEach(() => {
  window.history.replaceState({}, '', '/');
});

afterEach(() => {
  vi.useRealTimers();
  document.body.innerHTML = '';
  window.sessionStorage.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('steps: drawing and moving', () => {
  it('opens on the first question with the progress line, no «Atrás» and no submit button', async () => {
    const m = await mount(steps());
    expect(at(m)).toBe(0);
    expect(current(m).querySelector('[data-field="q:q_short"]')).not.toBeNull();
    expect(label(m)).toBe('Pregunta 1 de 8');
    expect(m.$('.bar').getAttribute('aria-hidden')).toBe('true');
    expect(m.$<HTMLElement>('.bar>span').style.transform).toBe('scaleX(0.1111111111111111)');
    expect(button(m, '.back').hidden).toBe(true);
    expect(button(m, '.next').hidden).toBe(false);
    expect(button(m, '.next').textContent).toBe('Siguiente');
    expect(button(m, '.next').type).toBe('button');
    expect(button(m, 'button[type="submit"]').hidden).toBe(true);
    // Nothing is focused or announced on first draw: the host page keeps its focus.
    expect(m.root.activeElement).toBeNull();
    expect(status(m)).toBe('');
  });

  it('every question gets its own screen and the contact fields and consent share the last one', async () => {
    const m = await mount(steps());
    const screens = m.$$('.step');
    expect(screens.length).toBe(9);
    ORDER.forEach((id, i) => {
      expect(screens[i]!.querySelectorAll('.f').length).toBe(1);
      expect(screens[i]!.querySelector(`[data-field="q:${id}"]`)).not.toBeNull();
    });
    const lastFields = Array.from(screens[8]!.querySelectorAll('.f')).map((f) => f.getAttribute('data-field'));
    expect(lastFields).toEqual(['name', 'phone', 'email', 'consent']);
    expect(screens[8]!.querySelector('[role="alert"]')).not.toBeNull();
  });

  it('«Siguiente» on an empty required question shows its message, announces it, focuses it and stays', async () => {
    const m = await mount(steps());
    next(m);
    expect(at(m)).toBe(0);
    expect(m.$('[data-field="q:q_short"] .err').textContent).toBe('Completa esta respuesta.');
    expect(status(m)).toBe('Revisa el campo marcado.');
    expect(m.root.activeElement).toBe(m.$('input[name="q:q_short"]'));
    // Only this screen's field is marked; the error clears live once answered.
    expect(m.$<HTMLElement>('[data-field="q:q_long"] .err').hidden).toBe(true);
    answer(m, 'q_short');
    expect(m.$<HTMLElement>('[data-field="q:q_short"] .err').hidden).toBe(true);
  });

  it('a valid screen moves on: announces «Pregunta 2 de 8», focuses its control, shows «Atrás»', async () => {
    const m = await mount(steps());
    answer(m, 'q_short');
    next(m);
    expect(at(m)).toBe(1);
    expect(label(m)).toBe('Pregunta 2 de 8');
    expect(status(m)).toBe('Pregunta 2 de 8');
    expect(m.root.activeElement).toBe(m.$('textarea[name="q:q_long"]'));
    expect(button(m, '.back').hidden).toBe(false);
    expect(button(m, '.back').textContent).toBe('Atrás');
  });

  it('uses the same messages as the single screen for a bad number', async () => {
    const m = await mount(steps());
    answer(m, 'q_short');
    next(m);
    answer(m, 'q_long');
    next(m);
    type(m.$('input[name="q:q_num"]'), '999999');
    next(m);
    expect(at(m)).toBe(2);
    expect(m.$('[data-field="q:q_num"] .err').textContent).toBe('Escribe un número igual o menor que 100000.');
  });

  it('an optional question can be left empty', async () => {
    const content = allTypesContent({ mode: 'steps', questions: [{ id: 'q_opt', type: 'short_text', label: 'Comentario' }] });
    const m = await mount(definition(content));
    next(m);
    expect(at(m)).toBe(1);
    expect(label(m)).toBe('Último paso: tus datos');
  });

  it('Enter in an input is «Siguiente»; in a long text it is a new line', async () => {
    const m = await mount(steps());
    answer(m, 'q_short');
    const notDefault = enter(m.$('input[name="q:q_short"]'));
    expect(notDefault).toBe(false);
    expect(at(m)).toBe(1);
    answer(m, 'q_long');
    expect(enter(m.$('textarea[name="q:q_long"]'))).toBe(true);
    expect(at(m)).toBe(1);
  });

  it('a submit event before the last screen is a «Siguiente», never a send', async () => {
    const m = await mount(steps());
    answer(m, 'q_short');
    submitForm(m);
    await flush();
    expect(at(m)).toBe(1);
    expect(m.submit).not.toHaveBeenCalled();
  });

  it('«Atrás» never validates and keeps the answers', async () => {
    const m = await mount(steps());
    answer(m, 'q_short');
    next(m);
    back(m);
    expect(at(m)).toBe(0);
    expect(status(m)).toBe('Pregunta 1 de 8');
    expect(m.$<HTMLInputElement>('input[name="q:q_short"]').value).toBe(' Maipú ');
    expect(m.root.activeElement).toBe(m.$('input[name="q:q_short"]'));
    next(m);
    back(m);
    next(m);
    // Back on screen 2 with an empty required answer: «Atrás» still works.
    back(m);
    expect(at(m)).toBe(0);
    expect(m.$<HTMLElement>('[data-field="q:q_long"] .err').hidden).toBe(true);
  });

  it('the last screen: «Último paso: tus datos», full bar, the submit button and no «Siguiente»', async () => {
    const m = await mount(steps());
    walkQuestions(m);
    expect(at(m)).toBe(8);
    expect(label(m)).toBe('Último paso: tus datos');
    expect(status(m)).toBe('Último paso: tus datos');
    expect(m.$<HTMLElement>('.bar>span').style.transform).toBe('scaleX(1)');
    expect(m.root.activeElement).toBe(m.$('input[name="name"]'));
    expect(button(m, '.next').hidden).toBe(true);
    expect(button(m, 'button[type="submit"]').hidden).toBe(false);
    expect(button(m, 'button[type="submit"]').textContent).toBe('Quiero mi evaluación');
  });

  it('a radio question focuses its picked option when the visitor comes back', async () => {
    const m = await mount(steps());
    walkQuestions(m);
    for (let i = 0; i < 4; i += 1) back(m);
    expect(at(m)).toBe(4);
    expect(m.root.activeElement).toBe(m.$('[data-field="q:q_single"] input[value="Ortodoncia"]'));
  });
});

describe('steps: auto-advance on a single-answer pick', () => {
  async function onScreen(id: 'q_single' | 'q_drop' | 'q_yes' | 'q_multi'): Promise<Mounted> {
    const m = await mount(steps());
    for (const q of ORDER) {
      if (q === id) break;
      answer(m, q);
      next(m);
    }
    vi.useFakeTimers();
    return m;
  }

  it.each(['q_single', 'q_drop', 'q_yes'] as const)('%s moves on a short beat after the pick', async (id) => {
    const m = await onScreen(id);
    const here = at(m);
    answer(m, id);
    expect(at(m)).toBe(here);
    vi.advanceTimersByTime(AUTO_ADVANCE_MS - 1);
    expect(at(m)).toBe(here);
    vi.advanceTimersByTime(1);
    expect(at(m)).toBe(here + 1);
  });

  it('a multiple choice waits for «Siguiente»', async () => {
    const m = await onScreen('q_multi');
    answer(m, 'q_multi');
    vi.advanceTimersByTime(AUTO_ADVANCE_MS * 3);
    expect(at(m)).toBe(5);
  });

  it('arrow keys only browse the options; Enter then moves on', async () => {
    const m = await onScreen('q_yes');
    const no = m.$<HTMLInputElement>('[data-field="q:q_yes"] input[value="no"]');
    no.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    pick(no);
    vi.advanceTimersByTime(AUTO_ADVANCE_MS * 3);
    expect(at(m)).toBe(7);
    enter(no);
    expect(at(m)).toBe(8);
  });

  it('the placeholder of a dropdown does not move on', async () => {
    const m = await onScreen('q_drop');
    pick(m.$('select[name="q:q_drop"]'), '');
    vi.advanceTimersByTime(AUTO_ADVANCE_MS * 3);
    expect(at(m)).toBe(6);
  });

  it('«Atrás» during the beat cancels it', async () => {
    const m = await onScreen('q_single');
    answer(m, 'q_single');
    back(m);
    vi.advanceTimersByTime(AUTO_ADVANCE_MS * 3);
    expect(at(m)).toBe(3);
  });
});

describe('steps: sending', () => {
  it('sends exactly the single screen body for the same answers', async () => {
    const single = await mount(definition(allTypesContent({ mode: 'single' })));
    fillAll(single);
    submitForm(single);
    await flush();
    single.host.remove();
    window.sessionStorage.clear();

    const m = await mount(steps());
    walkQuestions(m);
    fillContact(m);
    submitForm(m);
    await flush();
    expect(m.submit).toHaveBeenCalledTimes(1);
    const a = bodyOf(single.submit);
    const b = bodyOf(m.submit);
    const strip = ({ source_ref: _s, event_id: _e, ...rest }: LeadFormSubmission) => rest;
    expect(strip(b)).toEqual(strip(a));
    expect(b.source_ref).not.toBe(a.source_ref);
    expect(m.$('.done').textContent).toBe('Gracias, te escribimos hoy.');
  });

  it('validates the contact screen on submit with the usual messages', async () => {
    const m = await mount(steps());
    walkQuestions(m);
    submitForm(m);
    await flush();
    expect(m.submit).not.toHaveBeenCalled();
    expect(m.$('[data-field="name"] .err').textContent).toBe('Escribe tu nombre.');
    expect(m.$('[data-field="consent"] .err').textContent).toBe('Para enviar necesitamos tu autorización.');
    expect(m.root.activeElement).toBe(m.$('input[name="name"]'));
    expect(at(m)).toBe(8);
  });

  it('a server 422 naming a question jumps to its screen and focuses it', async () => {
    const m = await mount(steps(), { ok: false, reason: 'invalid', fields: ['q:q_drop', 'phone'] });
    walkQuestions(m);
    fillContact(m);
    submitForm(m);
    await flush();
    expect(at(m)).toBe(6);
    expect(m.$('[data-field="q:q_drop"] .err').textContent).toBe('Revisa esta respuesta.');
    expect(m.root.activeElement).toBe(m.$('select[name="q:q_drop"]'));
    expect(status(m)).toBe('Revisa los campos marcados.');
    expect(label(m)).toBe('Pregunta 7 de 8');
  });

  it('keeps «Atrás» disabled while sending; the honeypot is sent as on one screen', async () => {
    let release: () => void = () => {};
    const m = await mount(steps(), () => new Promise((r) => (release = () => r({ ok: true, status: 'received', qualified: null }))));
    walkQuestions(m);
    fillContact(m);
    m.$<HTMLInputElement>('input[name="hp_website"]').value = 'http://spam.example';
    submitForm(m);
    await flush();
    expect(button(m, '.back').disabled).toBe(true);
    release();
    await flush();
    expect(bodyOf(m.submit).hp_website).toBe('http://spam.example');
  });

  it('the consent notice shows under the button on the last screen only', async () => {
    const m = await mount(steps({ consent: { mode: 'notice', text: 'Al enviar aceptas.', version: 'v3' } }));
    const note = m.$$('form > .note')[0]!;
    expect(note.textContent).toBe('Al enviar aceptas.');
    expect(note.hidden).toBe(true);
    walkQuestions(m);
    expect(note.hidden).toBe(false);
  });
});

describe('steps: draft', () => {
  it('reopens on the screen the visitor was on, with the answers', async () => {
    const first = await mount(steps());
    for (const id of ORDER.slice(0, 3)) {
      answer(first, id);
      next(first);
    }
    expect(at(first)).toBe(3);
    first.host.remove();
    const again = await mount(steps());
    expect(at(again)).toBe(3);
    expect(label(again)).toBe('Pregunta 4 de 8');
    expect(again.$<HTMLInputElement>('input[name="q:q_num"]').value).toBe('1.500');
    expect(again.root.activeElement).toBeNull();
    expect(JSON.parse(window.sessionStorage.getItem('vitrina:lead-form:draft:fm_abcDEF123456')!).step).toBe(3);
  });

  it('never reopens past a required question left unanswered', async () => {
    window.sessionStorage.setItem('vitrina:lead-form:draft:fm_abcDEF123456', JSON.stringify({ name: '', phone: '', email: '', answers: { q_short: 'Maipú' }, step: 6 }));
    const m = await mount(steps());
    expect(at(m)).toBe(1);
  });

  it('a single-screen form never writes a step', async () => {
    const m = await mount(definition(allTypesContent({ mode: 'single' })));
    type(m.$('input[name="name"]'), 'Ana');
    expect(window.sessionStorage.getItem('vitrina:lead-form:draft:fm_abcDEF123456')).toBe(
      JSON.stringify({ name: 'Ana', phone: '', email: '', answers: {} }),
    );
  });
});

describe('steps: fallbacks and motion', () => {
  it('a steps form with no question is drawn exactly as a single screen', async () => {
    const strip = (html: string) => html.replace(/vf\d+-/g, 'vfN-');
    const a = await mount(definition(allTypesContent({ mode: 'single', questions: [] })));
    const singleHtml = strip(a.root.innerHTML);
    a.host.remove();
    const b = await mount(definition(allTypesContent({ mode: 'steps', questions: [] })));
    expect(b.root.querySelector('.step')).toBeNull();
    expect(strip(b.root.innerHTML)).toBe(singleHtml);
  });

  it('a steps form whose only question has under two options is a single screen too', async () => {
    const m = await mount(steps({ questions: [{ id: 'q1', type: 'dropdown', label: 'Sede', options: ['Única'] }] }));
    expect(m.root.querySelector('.step')).toBeNull();
  });

  it('slides the incoming screen in, and not under prefers-reduced-motion', async () => {
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} }));
    const m = await mount(steps());
    answer(m, 'q_short');
    next(m);
    expect(current(m).classList.contains('in-fwd')).toBe(true);
    back(m);
    expect(current(m).classList.contains('in-back')).toBe(true);

    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce'), media: q, addEventListener() {}, removeEventListener() {} }));
    next(m);
    expect(at(m)).toBe(1);
    expect(current(m).classList.contains('in-fwd')).toBe(false);
    expect(m.$('.stage').getAttribute('style') ?? '').not.toContain('height');
  });

  it('the motion is CSS under 250 ms and switched off for reduced motion', () => {
    expect(BASE_CSS).toMatch(/\.step\.in-fwd\{animation:vf-fwd \.2s/);
    expect(BASE_CSS).toMatch(/\.stage\.anim\{transition:height \.2s/);
    expect(BASE_CSS).toMatch(/@media \(prefers-reduced-motion:reduce\)\{\.step\.in-fwd,\.step\.in-back\{animation:none\}\.stage\.anim,\.bar>span\{transition:none\}\}/);
    expect(BASE_CSS).toContain('.vf [hidden]{display:none!important}');
  });
});
