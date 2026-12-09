// embed#56: what changed against 0.30.0, and what did not.
// The file snapshots under __fixtures__/look-parity/ were written from the
// unmodified v0.30.0 code (d7cbd31) before this change.
//   - STEPS mode: byte for byte what 0.30.0 drew.
//   - SINGLE screen (2026-12-09, José: the default look becomes the card of
//     his reference): the same markup, plus the `card` class on the form's
//     card and the card stylesheet after the base styles. Nothing else.
//   - Custom CSS and the look controls layer on top: the custom style comes
//     after the base (card) style, so an equal-specificity rule of the form's
//     own CSS wins (the computed-style proof is in vitrina-app#10810's PR).
import { afterEach, describe, expect, it } from 'vitest';

import { allTypesContent, definition, mount } from './lead-form-helpers';
import { BASE_CSS, CARD_CSS } from '../src/lead-form/styles';
import type { LeadFormContent, PublicLeadForm } from '../src/lead-form/wire';

afterEach(() => {
  document.body.innerHTML = '';
  document.head.innerHTML = '';
});

async function html(def: PublicLeadForm): Promise<string> {
  const m = await mount(def);
  // Instance counters differ per mount: normalise the generated ids.
  return `${document.head.innerHTML}\n---\n${m.root.innerHTML}`.replace(/vf\d+/g, 'vfN');
}

/** A single-screen form's markup with the new default look taken out again. */
const withoutCard = (s: string) => s.replace('<div class="vf card">', '<div class="vf">').replace(CARD_CSS, '');

const plain = (over: Partial<LeadFormContent> = {}) => definition(allTypesContent(over));

describe('steps mode: byte-identical to 0.30.0', () => {
  it('steps mode', async () => {
    await expect(await html(plain({ mode: 'steps' }))).toMatchFileSnapshot('./__fixtures__/look-parity/steps.html');
  });

  it('steps mode carries no card look', async () => {
    const out = await html(plain({ mode: 'steps' }));
    expect(out).not.toContain('class="vf card"');
    expect(out).not.toContain(CARD_CSS.trim().slice(0, 40));
  });
});

describe('single screen: the new default look, nothing else changed', () => {
  it.each([
    ['no look at all', () => plain(), 'no-look'],
    ['look tokens only (accent, radius, dark)', () => plain({ look: { accent: '#7c3aed', radius: 2, scheme: 'dark' } }), 'tokens-only'],
    ['no brand', () => definition(allTypesContent(), { brand: null }), 'no-brand'],
  ])('%s', async (_name, def, fixture) => {
    const out = await html(def());
    expect(out).toContain('<div class="vf card">');
    expect(out).toContain(`<style>${BASE_CSS}${CARD_CSS}</style>`);
    await expect(withoutCard(out)).toMatchFileSnapshot(`./__fixtures__/look-parity/${fixture}.html`);
  });

  it('custom_css null or blank draws the plain single-screen form', async () => {
    const base = await html(plain());
    document.head.innerHTML = '';
    document.body.innerHTML = '';
    expect(await html(plain({ look: { custom_css: null } }))).toBe(base);
    document.head.innerHTML = '';
    document.body.innerHTML = '';
    expect(await html(plain({ look: { custom_css: '   ' } }))).toBe(base);
  });
});

describe('the look controls and custom CSS layer on top of the default', () => {
  it('order: base + card first, theme tokens next, the form’s custom CSS last', async () => {
    const css = ':host .opt span{border-radius:2px}';
    const m = await mount(plain({ look: { accent: '#0f766e', custom_css: css } }));
    const [base, theme, custom] = Array.from(m.root.querySelectorAll('style')).map((s) => s.textContent ?? '');
    expect(base!.endsWith(CARD_CSS)).toBe(true);
    expect(theme).toContain('--vf-accent:#0f766e');
    expect(custom!.startsWith(css)).toBe(true);
  });

  it('every card rule is no more specific than a scoped custom rule on the same element', () => {
    // `.card .opt span` (0,2,1) = `:host .opt span` (0,2,1): equal, so the later (custom) style wins by order.
    expect(CARD_CSS).toContain('.card .opt span{');
    // No id selectors, and no !important on what a form restyles (colours, edges, backgrounds, corners).
    expect(CARD_CSS).not.toMatch(/#[a-z]/i);
    expect(CARD_CSS).not.toMatch(/(color|background|border|radius|shadow)[^;{}]*!important/);
  });
});
