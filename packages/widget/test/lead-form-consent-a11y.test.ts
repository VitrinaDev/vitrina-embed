// Lead form: links in the consent text, required choice questions announced, even chips (embed#64).
import { describe, expect, it } from 'vitest';

import { BASE_CSS, CARD_CSS } from '../src/lead-form/styles';
import { allTypesContent, definition, mount } from './lead-form-helpers';

describe('consent text markup', () => {
  it.each([['single'], ['steps']] as const)('%s: a link opens in a new tab, bold is strong, hostile input stays text', async (mode) => {
    const m = await mount(definition(allTypesContent({
      mode,
      questions: [],
      consent: { mode: 'checkbox', text: 'Acepto la [política de privacidad](https://x.cl/p) y **todo**. [mal](javascript:alert(1)) <b>x</b>', version: 'v1' },
    })));
    const span = m.$('.consent label span');
    expect(span.querySelector('a')!.outerHTML).toBe('<a href="https://x.cl/p" target="_blank" rel="noopener noreferrer">política de privacidad</a>');
    expect(span.querySelector('strong')!.textContent).toBe('todo');
    expect(span.querySelectorAll('a')).toHaveLength(1);
    expect(span.textContent).toContain('<b>x</b>');
    expect(span.querySelector('b')).toBeNull();
  });

  it('plain consent text draws as before', async () => {
    const m = await mount(definition());
    expect(m.$('.consent label span').innerHTML).toBe('Acepto que me contacten.');
  });

  it('in the frame a same-origin link stays text', async () => {
    const m = await mount(
      definition(allTypesContent({ questions: [], consent: { mode: 'checkbox', text: 'Ver [política](/privacidad)', version: 'v1' } })),
      undefined,
      { inFrame: true },
    );
    expect(m.$('.consent label span').querySelector('a')).toBeNull();
  });
});

describe('required choice questions are announced', () => {
  it('radio groups: radiogroup + aria-required, required radios, mark in the legend; the error is tied to the group', async () => {
    const m = await mount();
    for (const key of ['q:q_single', 'q:q_yes']) {
      const g = m.$(`fieldset[data-field="${key}"]`);
      expect(g.getAttribute('role')).toBe('radiogroup');
      expect(g.getAttribute('aria-required')).toBe('true');
      expect(g.querySelector('legend .req')!.getAttribute('aria-hidden')).toBe('true');
      for (const r of g.querySelectorAll('input')) expect((r as HTMLInputElement).required).toBe(true);
    }
    m.$<HTMLButtonElement>('.submit').click();
    await Promise.resolve();
    const g = m.$('fieldset[data-field="q:q_single"]');
    const err = g.querySelector('.err')!;
    expect(err.hasAttribute('hidden')).toBe(false);
    expect(g.getAttribute('aria-describedby')!.split(' ')).toContain(err.id);
  });

  it('checkbox groups: group, each box aria-required (never required: that would demand every box)', async () => {
    const m = await mount();
    const g = m.$('fieldset[data-field="q:q_multi"]');
    expect(g.getAttribute('role')).toBe('group');
    expect(g.hasAttribute('aria-required')).toBe(false);
    for (const c of g.querySelectorAll('input')) {
      expect(c.getAttribute('aria-required')).toBe('true');
      expect((c as HTMLInputElement).required).toBe(false);
    }
    expect(g.querySelector('legend .req')).not.toBeNull();
  });

  it('an optional choice question is not marked or required', async () => {
    const m = await mount(definition(allTypesContent({
      questions: [{ id: 'q_s', type: 'single_choice', label: 'Tratamiento', required: false, options: ['A', 'B'] }],
    })));
    const g = m.$('fieldset[data-field="q:q_s"]');
    expect(g.hasAttribute('aria-required')).toBe(false);
    expect(g.querySelector('.req')).toBeNull();
    expect(g.querySelector('input')!.hasAttribute('required')).toBe(false);
  });
});

describe('chips on wide screens', () => {
  it('the default look fills the row evenly from 640px; the card look is untouched', () => {
    const m = /@media \(min-width:640px\)\{([^@]*)\}\n/.exec(BASE_CSS)!;
    expect(m[1]).toContain('.vf:not(.card) .opts{display:grid;grid-template-columns:repeat(auto-fit,minmax(max(120px,calc((100% - 24px)/4)),1fr))}');
    expect(m[1]).not.toContain('.card .opts{');
    expect(CARD_CSS).toContain('.card .opts{display:grid;gap:8px}');
  });
});
