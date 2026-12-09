// A lead form's title and intro read their markup exactly as vitrina-template
// reads a landing's (0.31.2): one form, drawn by two renderers.
//
// PART 1 is the template's own test vectors, copied from vitrina-template main
// c4e6186 (`tests/landing-text.test.ts`, «titles» and «every other text
// field»; `tests/sitio-markdown.test.ts`, «parseInline»). If one side changes
// its rule, these stop agreeing: change both repos together.
// PART 2 is how the widget draws them: text nodes and elements it creates,
// never HTML from a string, with hostile input.
import { afterEach, describe, expect, it } from 'vitest';

import { allTypesContent, definition, mount } from './lead-form-helpers';
import { TEXT_CSS } from '../src/lead-form/styles';
import { landingInline, parseInline, safeHref, splitEmphasis } from '../src/lead-form/text';

afterEach(() => {
  document.body.innerHTML = '';
  document.head.innerHTML = '';
});

describe('the template vectors: titles, one accent, *…* or **…**', () => {
  it('reads **…** as the accent too, with no stray asterisk', () => {
    expect(splitEmphasis('Reserva tu **evaluación**')).toEqual([
      { text: 'Reserva tu ', em: false },
      { text: 'evaluación', em: true },
    ]);
  });

  it('keeps the one-span rule', () => {
    expect(splitEmphasis('Tu piel, *con plan* y *otro*')).toEqual([
      { text: 'Tu piel, ', em: false },
      { text: 'con plan', em: true },
      { text: ' y *otro*', em: false },
    ]);
  });
});

describe('the template vectors: every other text field, bold, italic, links', () => {
  it('hero subtitle, offer bullet, FAQ answer and thank-you lede share one reading', () => {
    expect(landingInline('Parte con una **evaluación sin costo** y *sin apuro*')).toEqual([
      { t: 'text', v: 'Parte con una ' },
      { t: 'bold', v: 'evaluación sin costo' },
      { t: 'text', v: ' y ' },
      { t: 'italic', v: 'sin apuro' },
    ]);
  });

  it('a lone asterisk or a product stays literal', () => {
    expect(landingInline('Cuotas* sin interés')).toEqual([{ t: 'text', v: 'Cuotas* sin interés' }]);
    expect(landingInline('2 * 3 * 4')).toEqual([{ t: 'text', v: '2 * 3 * 4' }]);
  });

  it('an unsafe link is text, a safe one a link', () => {
    expect(landingInline('[aquí](javascript:alert)').some((n) => n.t === 'link')).toBe(false);
    expect(landingInline('[aquí](https://x.cl)')).toEqual([{ t: 'link', v: 'aquí', href: 'https://x.cl' }]);
  });
});

describe('the template vectors: parseInline', () => {
  it('parses bold and links', () => {
    expect(parseInline('hola **mundo** y [Vitrina](https://vitrina.app)')).toEqual([
      { t: 'text', v: 'hola ' },
      { t: 'bold', v: 'mundo' },
      { t: 'text', v: ' y ' },
      { t: 'link', v: 'Vitrina', href: 'https://vitrina.app' },
    ]);
  });

  it('drops an unsafe (javascript:) link to plain text — no XSS', () => {
    const nodes = parseInline('[click](javascript:alert(1))');
    expect(nodes.some((n) => n.t === 'link')).toBe(false);
    expect(nodes.map((n) => n.v).join('')).toContain('click');
  });

  it('allows relative and mailto links', () => {
    expect(parseInline('[ver](/autos)')).toContainEqual({ t: 'link', v: 'ver', href: '/autos' });
    expect(parseInline('[mail](mailto:a@b.cl)')).toContainEqual({ t: 'link', v: 'mail', href: 'mailto:a@b.cl' });
  });

  it('drops protocol-relative and backslash-tricked hrefs (off-site nav)', () => {
    expect(parseInline('[x](//evil.com)').some((n) => n.t === 'link')).toBe(false);
    expect(parseInline('[x](/\\evil.com)').some((n) => n.t === 'link')).toBe(false);
    expect(parseInline('[x](/autos/nuevos)')).toContainEqual({ t: 'link', v: 'x', href: '/autos/nuevos' });
  });
});

describe('the allow-list, as the template has it', () => {
  it('http, https, mailto, a fragment and a same-origin path; nothing else', () => {
    for (const ok of ['https://x.cl', 'http://x.cl', 'mailto:a@b.cl', '#formulario', '/precios']) expect(safeHref(ok)).toBe(ok);
    for (const bad of ['javascript:alert(1)', 'JaVaScRiPt:alert(1)', 'tel:+56912345678', 'data:text/html,x', 'vbscript:x', '//evil.com', '/\\evil.com', 'x.cl'])
      expect(safeHref(bad)).toBeNull();
  });

  it('the italic rule without a lookbehind reads like the template', () => {
    // `**x**` is bold (parseInline), never an italic around a stray `*`.
    expect(landingInline('**doble** y *simple*')).toEqual([
      { t: 'bold', v: 'doble' },
      { t: 'text', v: ' y ' },
      { t: 'italic', v: 'simple' },
    ]);
    // A `*` right after another `*` does not open an italic.
    expect(landingInline('a ***x* b')).toEqual([{ t: 'text', v: 'a ***x* b' }]);
    expect(landingInline('*hola')).toEqual([{ t: 'text', v: '*hola' }]);
    expect(landingInline('* espacios *')).toEqual([{ t: 'text', v: '* espacios *' }]);
  });
});

const html = (root: ShadowRoot, sel: string) => root.querySelector(sel)!.innerHTML;

describe('the widget draws them (single screen and steps)', () => {
  it.each([['single'], ['steps']] as const)('%s: the title accent is an <em>, the intro bold, italic and an external link', async (mode) => {
    const m = await mount(definition(allTypesContent({
      mode,
      title: 'Agenda tu *limpieza*',
      intro: 'Te escribimos *hoy mismo*, con **tu** horario. [Precios](https://clinica.cl/precios)',
    })));
    expect(html(m.root, 'h2')).toBe('Agenda tu <em>limpieza</em>');
    expect(html(m.root, '.intro')).toBe(
      'Te escribimos <em>hoy mismo</em>, con <strong>tu</strong> horario. <a href="https://clinica.cl/precios" target="_blank" rel="noopener noreferrer">Precios</a>',
    );
    expect(m.root.querySelector('style')!.textContent!.endsWith(TEXT_CSS)).toBe(true);
  });

  it('hostile input stays text: script URLs, tel, HTML, nested and unbalanced markers', async () => {
    const m = await mount(definition(allTypesContent({
      title: '<img src=x onerror="alert(1)"> **a *b* c**',
      intro: '[uno](javascript:alert(1)) [dos](tel:+56912345678) <script>alert(2)</script> *abierto [tres](//evil.com) ***x***',
    })));
    expect(m.root.querySelector('img, script:not([type]), a')).toBeNull();
    const h2 = m.root.querySelector('h2')!;
    // The HTML is text; the only element the title gets is the template's one accent span.
    expect(h2.textContent!.startsWith('<img src=x onerror="alert(1)"> ')).toBe(true);
    expect(Array.from(h2.querySelectorAll('*')).map((e) => e.tagName)).toEqual(['EM']);
    expect(h2.querySelector('em')!.textContent).toBe(splitEmphasis('<img src=x onerror="alert(1)"> **a *b* c**').find((p) => p.em)!.text);
    const intro = m.root.querySelector('.intro')!;
    expect(intro.textContent).toContain('uno');
    expect(intro.textContent).toContain('dos');
    expect(intro.textContent).toContain('<script>alert(2)</script>');
    expect(intro.textContent).toContain('*abierto');
    expect(intro.querySelectorAll('a')).toHaveLength(0);
  });

  it('a mailto link opens in place, as on the template', async () => {
    const m = await mount(definition(allTypesContent({ intro: 'Escríbenos a [contacto](mailto:hola@clinica.cl)' })));
    const a = m.root.querySelector('.intro a')!;
    expect(a.getAttribute('href')).toBe('mailto:hola@clinica.cl');
    expect(a.hasAttribute('target')).toBe(false);
  });

  it('in the frame, a same-origin link (`#…`, `/…`) stays text; https and mailto are links', async () => {
    const m = await mount(
      definition(allTypesContent({ intro: '[arriba](#top) [precios](/precios) [web](https://clinica.cl) [mail](mailto:a@b.cl)' })),
      undefined,
      { inFrame: true },
    );
    expect(Array.from(m.root.querySelectorAll('.intro a')).map((a) => a.getAttribute('href'))).toEqual(['https://clinica.cl', 'mailto:a@b.cl']);
    expect(m.root.querySelector('.intro')!.textContent).toBe('arriba precios web mail');
  });

  it('question labels, options and the consent stay plain, as on the template', async () => {
    const m = await mount(definition(allTypesContent({
      consent: { mode: 'notice', text: 'Acepto *todo* y **más**', version: 'c-1' },
    })));
    expect(m.root.querySelector('.note')!.textContent).toBe('Acepto *todo* y **más**');
    expect(m.root.querySelector('form em, form strong, form a')).toBeNull();
  });

  it('a form with no markup draws no text stylesheet (byte-identical to 0.31.1)', async () => {
    const m = await mount(definition(allTypesContent({ title: 'Agenda tu evaluación', intro: 'Sin marcas: 2 * 3.' })));
    expect(m.root.querySelector('style')!.textContent).not.toContain(TEXT_CSS);
    expect(html(m.root, 'h2')).toBe('Agenda tu evaluación');
  });
});
