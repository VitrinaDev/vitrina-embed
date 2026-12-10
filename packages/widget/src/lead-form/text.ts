// A lead form's text markup, read exactly as vitrina-template reads a
// landing's (one form, two renderers: vitrina-app#10810, embed#56, 0.31.2).
//
// PORTED, not re-invented. The rules and their test vectors come from
// vitrina-template main c4e6186:
//   - `src/lib/landing/text.ts`  → splitEmphasis (titles), landingInline
//     (every other text field: `*italic*` inside the runs below)
//   - `src/lib/sitio/markdown.ts` → parseInline (`**bold**`, `[label](url)`)
//     and safeHref (the link allow-list)
//   - `src/components/landing/ClinicProse.tsx` → how a link is drawn
//     (`target="_blank" rel="noopener noreferrer"` on http(s) only)
// `test/lead-form-text.test.ts` carries the template's own vectors, so a
// change on one side shows as a red on the other. Change both together.
//
// Where the template uses them on a form section: the title (`SectionHead`
// → `Emphasis`) and the intro (`InlineText`). Question labels and options are
// plain text there, and so they are here. The consent line reads the intro's
// markup too (embed#64), so it can link to the privacy policy.
//
// Nothing here makes HTML from a string: the DOM is built from text nodes
// and elements this file creates, so markup in the text stays text.

export interface EmphasisPart {
  text: string;
  em: boolean;
}

export type InlineNode =
  | { t: 'text'; v: string }
  | { t: 'bold'; v: string }
  | { t: 'italic'; v: string }
  | { t: 'link'; v: string; href: string };

/** The first accent span: `**x**` or `*x*`. */
const ACCENT = /\*\*([^*\n]+)\*\*|\*([^*\n]+)\*/;

/**
 * A title's accent: ONE `*…*` span (or `**…**`, the same accent) renders as
 * the accent italic. A second pair, or a lone `*`, stays literal text.
 */
export function splitEmphasis(text: string): EmphasisPart[] {
  const m = ACCENT.exec(text);
  if (!m) return text ? [{ text, em: false }] : [];
  const inner = (m[1] ?? m[2] ?? '').trim();
  const before = text.slice(0, m.index);
  const after = text.slice(m.index + m[0].length);
  return [
    ...(before ? [{ text: before, em: false }] : []),
    ...(inner ? [{ text: inner, em: true }] : []),
    ...(after ? [{ text: after, em: false }] : []),
  ];
}

/** Only these hrefs become a real link; `javascript:`, `tel:`, `//host`, `/\host` and the rest stay text. */
export function safeHref(url: string): string | null {
  const u = url.trim();
  if (/^(https?:|mailto:)/i.test(u)) return u;
  if (/^#/.test(u)) return u;
  if (/^\/(?![/\\])/.test(u)) return u;
  return null;
}

/** `**bold**` and `[label](href)`; unmatched markup is literal text. */
export function parseInline(text: string): InlineNode[] {
  const nodes: InlineNode[] = [];
  const re = /\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g;
  let last = 0;
  let m: RegExpExecArray | null = re.exec(text);
  while (m !== null) {
    if (m.index > last) nodes.push({ t: 'text', v: text.slice(last, m.index) });
    if (m[1] !== undefined) {
      nodes.push({ t: 'bold', v: m[1] });
    } else {
      const href = safeHref(m[3] ?? '');
      if (href) nodes.push({ t: 'link', v: m[2] ?? '', href });
      else nodes.push({ t: 'text', v: m[2] ?? '' });
    }
    last = m.index + m[0].length;
    m = re.exec(text);
  }
  if (last < text.length) nodes.push({ t: 'text', v: text.slice(last) });
  return nodes.length > 0 ? nodes : [{ t: 'text', v: text }];
}

// The template's pattern is `(?<!\*)\*(?=[^\s*])([^*\n]*[^\s*])\*(?!\*)`. A
// lookbehind is a syntax error in Safari before 16.4 and would stop the whole
// bundle from parsing on a visitor's browser, so the `(?<!\*)` is checked by
// hand: a match right after a `*` is skipped and the search resumes one
// character later, which is what the engine does with the lookbehind.
const ITALIC = /\*(?=[^\s*])([^*\n]*[^\s*])\*(?!\*)/g;

function withItalics(text: string): InlineNode[] {
  const out: InlineNode[] = [];
  let last = 0;
  ITALIC.lastIndex = 0;
  let m: RegExpExecArray | null = ITALIC.exec(text);
  while (m !== null) {
    const at = m.index;
    if (at > 0 && text[at - 1] === '*') {
      ITALIC.lastIndex = at + 1;
    } else {
      if (at > last) out.push({ t: 'text', v: text.slice(last, at) });
      out.push({ t: 'italic', v: m[1] ?? '' });
      last = at + m[0].length;
    }
    m = ITALIC.exec(text);
  }
  if (last < text.length) out.push({ t: 'text', v: text.slice(last) });
  return out;
}

/** One line of text: `**bold**`, `*italic*`, `[label](url)`. */
export function landingInline(text: string): InlineNode[] {
  return parseInline(text).flatMap((n) => (n.t === 'text' ? withItalics(n.v) : [n]));
}

/** A title's children: its accent span as `<em>`, the rest text. */
export function titleChildren(text: string): Node[] {
  return splitEmphasis(text).map((p) => {
    if (!p.em) return document.createTextNode(p.text);
    const em = document.createElement('em');
    em.textContent = p.text;
    return em;
  });
}

/**
 * An intro's children. In frame mode a same-origin link (`#…`, `/…`) would
 * resolve against the frame's own host (the Vitrina API), not the page the
 * person pasted the code on, so there it stays text.
 */
export function inlineChildren(text: string, opts: { inFrame?: boolean } = {}): Node[] {
  return landingInline(text).map((n) => {
    if (n.t === 'bold' || n.t === 'italic') {
      const el = document.createElement(n.t === 'bold' ? 'strong' : 'em');
      el.textContent = n.v;
      return el;
    }
    if (n.t === 'link') {
      const external = /^https?:/i.test(n.href);
      if (opts.inFrame && !external && !/^mailto:/i.test(n.href)) return document.createTextNode(n.v);
      const a = document.createElement('a');
      a.setAttribute('href', n.href);
      if (external) {
        a.setAttribute('target', '_blank');
        a.setAttribute('rel', 'noopener noreferrer');
      }
      a.textContent = n.v;
      return a;
    }
    return document.createTextNode(n.v);
  });
}
