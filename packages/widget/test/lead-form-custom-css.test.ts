// embed#56: the form's custom CSS lives only inside its shadow root, after the
// base and theme styles, followed by the protected layer; a hostile host-page
// stylesheet cannot reach the form, and the form's CSS cannot reach the page.
// (The real-browser proof of both directions, computed styles in Chrome, is in
// vitrina-app#10810's PR: happy-dom's cascade is not a browser's.)
import { afterEach, describe, expect, it } from 'vitest';

import { allTypesContent, definition, mount } from './lead-form-helpers';
import { PROTECTED_CSS, customCssText } from '../src/lead-form/styles';
import { parsePublicLeadForm } from '../src/lead-form/wire';

afterEach(() => {
  document.body.innerHTML = '';
  document.head.innerHTML = '';
});

const CSS = ':host{--vf-accent:#0f766e}.vf{border-radius:2px}.submit{letter-spacing:.04em}';

describe('custom CSS in the shadow root', () => {
  it('is the last style of the shadow root, after base and theme, then the protected layer', async () => {
    const m = await mount(definition(allTypesContent({ look: { custom_css: CSS } })));
    const styles = Array.from(m.root.querySelectorAll('style'));
    expect(styles).toHaveLength(3);
    const custom = styles[2]!;
    expect(custom.hasAttribute('data-vf-custom')).toBe(true);
    expect(custom.textContent).toBe(`${CSS}\n${PROTECTED_CSS}`);
    expect(styles.indexOf(custom)).toBeGreaterThan(styles.findIndex((s) => s.textContent!.includes('.vf{all:initial')));
  });

  it('never reaches the host document', async () => {
    await mount(definition(allTypesContent({ look: { custom_css: CSS } })));
    const outside = Array.from(document.querySelectorAll('style')).map((s) => s.textContent ?? '');
    expect(outside.some((t) => t.includes('letter-spacing:.04em'))).toBe(false);
    expect(document.head.innerHTML).not.toContain('--vf-accent:#0f766e');
    // The page cannot select inside the form either.
    expect(document.querySelectorAll('.vf, form, .submit').length).toBe(0);
  });

  it('a </style> in the CSS stays text inside the style element', async () => {
    const evil = '.vf{color:red}</style><img src=x onerror="window.__pwned=1"><style>';
    const m = await mount(definition(allTypesContent({ look: { custom_css: evil } })));
    expect(m.root.querySelectorAll('img').length).toBe(0);
    expect(m.root.querySelectorAll('style')).toHaveLength(3);
    expect((window as { __pwned?: number }).__pwned).toBeUndefined();
  });

  it('a hostile host stylesheet does not get into the shadow root', async () => {
    const host = document.createElement('style');
    host.textContent = '.vf,form,.submit,.f,input{display:none!important;color:#ff00ff!important} *{font-size:1px!important}';
    document.head.append(host);
    const m = await mount(definition(allTypesContent()));
    // The page's rules are not among the shadow root's styles …
    expect(Array.from(m.root.querySelectorAll('style')).some((s) => s.textContent!.includes('#ff00ff'))).toBe(false);
    // … and the form still draws its own: no inline style was forced onto it.
    expect(m.$<HTMLButtonElement>('.submit').getAttribute('style')).toBeNull();
    expect(m.$('form')).toBeTruthy();
  });

  it('the protected layer keeps consent, submit and alert visible and the honeypot off screen', () => {
    expect(PROTECTED_CSS).toContain('.f.consent');
    expect(PROTECTED_CSS).toContain('form>.note');
    expect(PROTECTED_CSS).toContain('.submit');
    expect(PROTECTED_CSS).toMatch(/visibility:visible!important;opacity:1!important/);
    expect(PROTECTED_CSS).toMatch(/\.hp\{position:absolute!important;left:-10000px!important/);
    expect(customCssText(null)).toBe('');
    expect(customCssText('  \n ')).toBe('');
  });

  it('look tokens and custom CSS together: tokens on :host, CSS after them', async () => {
    const m = await mount(definition(allTypesContent({ look: { accent: '#7c3aed', radius: 0, scheme: 'dark', custom_css: CSS } })));
    const [, theme, custom] = Array.from(m.root.querySelectorAll('style'));
    expect(theme!.textContent).toContain('--vf-accent:#7c3aed');
    expect(theme!.textContent).toContain('--vf-radius:0px');
    expect(theme!.textContent).toContain('--vf-bg:#16181d');
    expect(custom!.textContent!.startsWith(CSS)).toBe(true);
  });
});

describe('wire: custom_css', () => {
  const raw = (look: unknown) => ({ public_id: 'fm_abcDEF123456', version_id: 'v1', content: { ...allTypesContent(), look } });

  it('reads the sanitized CSS the app serves; blank or non-string is none', () => {
    expect(parsePublicLeadForm(raw({ custom_css: CSS }))!.content.look!.custom_css).toBe(CSS);
    expect(parsePublicLeadForm(raw({ custom_css: '   ' }))!.content.look!.custom_css).toBeNull();
    expect(parsePublicLeadForm(raw({ custom_css: 42 }))!.content.look!.custom_css).toBeNull();
  });

  it('caps it at 20 000 characters', () => {
    const long = `.vf{color:red}${' '.repeat(30_000)}.x{}`;
    expect(parsePublicLeadForm(raw({ custom_css: long }))!.content.look!.custom_css!.length).toBe(20_000);
  });
});
