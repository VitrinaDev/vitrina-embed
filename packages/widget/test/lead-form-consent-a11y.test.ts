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
  it('radio groups: radiogroup + aria-required, required radios, no visible mark (required is the default); the error is tied to the group', async () => {
    const m = await mount();
    for (const key of ['q:q_single', 'q:q_yes']) {
      const g = m.$(`fieldset[data-field="${key}"]`);
      expect(g.getAttribute('role')).toBe('radiogroup');
      expect(g.getAttribute('aria-required')).toBe('true');
      expect(g.querySelector('legend small')).toBeNull();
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
    expect(g.querySelector('legend small')).toBeNull();
  });

  it('an optional choice question is not marked or required', async () => {
    const m = await mount(definition(allTypesContent({
      questions: [{ id: 'q_s', type: 'single_choice', label: 'Tratamiento', required: false, options: ['A', 'B'] }],
    })));
    const g = m.$('fieldset[data-field="q:q_s"]');
    expect(g.hasAttribute('aria-required')).toBe(false);
    expect(g.querySelector('legend small')!.textContent).toContain('opcional');
    expect(g.querySelector('input')!.hasAttribute('required')).toBe(false);
  });
});

describe('chips on wide screens', () => {
  const wide = /@media \(min-width:640px\)\{([\s\S]*?)\}\}\n/.exec(BASE_CSS)![1]! + '}';
  it('default look only: 4 columns by default, then by option count; the card look is untouched', () => {
    expect(wide).toContain('.vf:not(.card) .opts{display:grid;grid-template-columns:repeat(4,minmax(0,1fr))}');
    const rule = (sel: string, cols: string): string => `.vf:not(.card) .opts:has(${sel}){grid-template-columns:${cols}}`;
    expect(wide).toContain(rule('.opt:nth-child(1):last-child', '1fr'));
    expect(wide).toContain(rule('.opt:nth-child(2):last-child', 'repeat(2,minmax(0,1fr))'));
    expect(wide).toContain('.vf:not(.card) .opts:has(.opt:nth-child(3):last-child),.vf:not(.card) .opts:has(.opt:nth-child(5)){grid-template-columns:repeat(3,minmax(0,1fr))}');
    expect(wide).toContain(rule('.opt:nth-child(7)', 'repeat(4,minmax(0,1fr))'));
    expect(wide).not.toContain('.card .opts{');
    expect(CARD_CSS).toContain('.card .opts{display:grid;gap:8px}');
  });
});
