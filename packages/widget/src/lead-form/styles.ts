// The lead form's look. Everything lives inside the shadow root:
//   - `.vf` resets with `all: initial`, so nothing the host page sets on the
//     host element (colour, font, line-height, letter-spacing…) inherits in;
//   - selectors here cannot match the host page, and the page's cannot match in.
// The brand arrives as custom properties on `:host` (sanitized values only),
// so a later per-form custom CSS (embed#56) can restyle with `:host { --vf-… }`.

import { ensureFontLoaded, fontStack, resolveFont } from '../fonts';
import { DEFAULT_ACCENT, readableOn, sanitizeColor } from '../theme';
import type { LeadFormBrand, LeadFormLook } from './wire';

const DEFAULT_RADIUS = 10;

const SCHEMES = {
  light: { bg: '#ffffff', text: '#111827', muted: '#4b5563', border: '#d1d5db', field: '#ffffff', error: '#b42318' },
  dark: { bg: '#16181d', text: '#f3f4f6', muted: '#a1a7b3', border: '#3a3f4b', field: '#1f232a', error: '#ff8a80' },
} as const;

export interface ResolvedLook {
  vars: Record<string, string>;
  scheme: 'light' | 'dark';
}

/** The form's look over the workspace brand; every value sanitized or defaulted. */
export function resolveLook(brand: LeadFormBrand | null | undefined, look: LeadFormLook | null | undefined): ResolvedLook {
  const scheme = look?.scheme ?? brand?.scheme ?? 'light';
  const accent = sanitizeColor(look?.accent) ?? sanitizeColor(brand?.accent) ?? DEFAULT_ACCENT;
  const rawRadius = look?.radius ?? brand?.radius;
  const radius =
    typeof rawRadius === 'number' && Number.isFinite(rawRadius) ? Math.min(32, Math.max(0, Math.round(rawRadius))) : DEFAULT_RADIUS;
  const s = SCHEMES[scheme];
  return {
    scheme,
    vars: {
      '--vf-accent': accent,
      '--vf-ink': readableOn(accent),
      '--vf-radius': `${radius}px`,
      '--vf-font': fontStack(resolveFont(brand?.font)),
      '--vf-bg': s.bg,
      '--vf-text': s.text,
      '--vf-muted': s.muted,
      '--vf-border': s.border,
      '--vf-field': s.field,
      '--vf-error': s.error,
    },
  };
}

/** Declare the brand's web font in the host document (the one thing a shadow root cannot hold). */
export function loadBrandFont(brand: LeadFormBrand | null | undefined): void {
  ensureFontLoaded(resolveFont(brand?.font));
}

export function hostVarsCss(look: ResolvedLook): string {
  return `:host{${Object.entries(look.vars)
    .map(([k, v]) => `${k}:${v}`)
    .join(';')}}`;
}

export const BASE_CSS = `
:host{display:block}
.vf{all:initial;display:block;box-sizing:border-box;position:relative;font-family:var(--vf-font);font-size:16px;line-height:1.45;color:var(--vf-text);background:var(--vf-bg);border:1px solid var(--vf-border);border-radius:calc(var(--vf-radius) + 6px);padding:24px;max-width:560px;margin:0 auto;-webkit-text-size-adjust:100%;text-align:left}
.vf *,.vf *::before,.vf *::after{box-sizing:border-box}
.vf h2{font:inherit;font-size:22px;line-height:1.25;font-weight:700;margin:0 0 6px}
.vf p{margin:0}
.intro{color:var(--vf-muted);white-space:pre-line;margin:0 0 18px!important}
form{display:grid;gap:18px;margin:0}
.f{display:block;min-width:0;border:0;margin:0;padding:0}
.f>label,.f>legend{display:block;font-weight:600;font-size:15px;margin:0 0 6px;padding:0;color:var(--vf-text)}
.f small{font-weight:400;color:var(--vf-muted);font-size:14px}
.help,.hint{font-size:14px;color:var(--vf-muted);margin:6px 0 0!important}
.help{margin:-2px 0 8px!important}
input,select,textarea,button{font:inherit;font-size:16px;color:inherit;margin:0}
.box{display:block;width:100%;background:var(--vf-field);border:1px solid var(--vf-border);border-radius:var(--vf-radius);padding:11px 12px;min-height:46px;line-height:1.3}
textarea.box{min-height:110px;resize:vertical}
select.box{cursor:pointer}
.box::placeholder{color:var(--vf-muted);opacity:.8}
.tel{display:flex;align-items:stretch}
.tel>span{display:flex;align-items:center;padding:0 10px;border:1px solid var(--vf-border);border-right:0;border-radius:var(--vf-radius) 0 0 var(--vf-radius);color:var(--vf-muted);background:var(--vf-field)}
.tel .box{border-radius:0 var(--vf-radius) var(--vf-radius) 0}
.tel.intl>span{display:none}
.tel.intl .box{border-radius:var(--vf-radius)}
.opts{display:flex;flex-wrap:wrap;gap:8px}
.opt{position:relative;display:inline-flex}
.opt input{position:absolute;opacity:0;width:1px;height:1px;margin:0;pointer-events:none}
.opt span{display:inline-flex;align-items:center;min-height:44px;padding:10px 14px;border:1px solid var(--vf-border);border-radius:var(--vf-radius);background:var(--vf-field);cursor:pointer;font-size:15px;line-height:1.25}
@media (min-width:640px){.vf:not(.card) .opts{display:grid;grid-template-columns:repeat(4,minmax(0,1fr))}.vf:not(.card) .opt{display:flex}.vf:not(.card) .opt span{flex:1;min-width:0}
.vf:not(.card) .opts:has(.opt:nth-child(1):last-child){grid-template-columns:1fr}.vf:not(.card) .opts:has(.opt:nth-child(2):last-child){grid-template-columns:repeat(2,minmax(0,1fr))}.vf:not(.card) .opts:has(.opt:nth-child(3):last-child),.vf:not(.card) .opts:has(.opt:nth-child(5)){grid-template-columns:repeat(3,minmax(0,1fr))}.vf:not(.card) .opts:has(.opt:nth-child(7)){grid-template-columns:repeat(4,minmax(0,1fr))}}
.opt input:checked+span{background:var(--vf-accent);border-color:var(--vf-accent);color:var(--vf-ink)}
.opt input:focus-visible+span,.box:focus-visible,.submit:focus-visible,.consent input:focus-visible{outline:2px solid var(--vf-accent);outline-offset:2px}
.box:focus{border-color:var(--vf-accent);outline:none}
.bad .box,.bad .opt span,.bad .tel>span{border-color:var(--vf-error)}
.err{color:var(--vf-error);font-size:14px;margin:6px 0 0!important}
.consent label{display:flex;gap:10px;align-items:flex-start;font-size:14px;color:var(--vf-text);cursor:pointer}
.consent a,.consent a:visited{color:inherit;text-decoration:underline;text-underline-offset:2px}
.consent input{width:20px;height:20px;flex:none;margin:1px 0 0;accent-color:var(--vf-accent)}
.note{font-size:13px;color:var(--vf-muted);white-space:pre-line}
.submit{display:block;width:100%;min-height:48px;padding:13px 18px;border:0;border-radius:var(--vf-radius);background:var(--vf-accent);color:var(--vf-ink);font-weight:700;cursor:pointer}
.submit[disabled]{opacity:.7;cursor:default}
.alert{border:1px solid var(--vf-error);border-radius:var(--vf-radius);padding:12px;font-size:15px}
.done{padding:8px 0;outline:none}
.done p{font-size:17px;white-space:pre-line}
.vf [hidden]{display:none!important}
.steps-top{display:grid;gap:8px}
.steps-label{font-size:14px;font-weight:600;color:var(--vf-muted)}
.bar{height:6px;border-radius:999px;background:var(--vf-border);overflow:hidden}
.bar>span{display:block;height:100%;background:var(--vf-accent);transform-origin:0 50%;transform:scaleX(0);transition:transform .2s ease}
.stage{overflow:hidden;margin:-4px;padding:4px}
.stage.anim{transition:height .2s ease}
.step{display:grid;gap:18px}
.step.in-fwd{animation:vf-fwd .2s ease both}
.step.in-back{animation:vf-back .2s ease both}
@keyframes vf-fwd{from{opacity:0;transform:translateX(24px)}to{opacity:1;transform:none}}
@keyframes vf-back{from{opacity:0;transform:translateX(-24px)}to{opacity:1;transform:none}}
.nav{display:flex;gap:10px}
.nav .submit{flex:1 1 auto;width:auto;min-width:0}
.back{flex:none;min-height:48px;padding:13px 18px;border:1px solid var(--vf-border);border-radius:var(--vf-radius);background:transparent;color:var(--vf-text);font-weight:600;cursor:pointer}
.back:focus-visible{outline:2px solid var(--vf-accent);outline-offset:2px}
.back[disabled]{opacity:.6;cursor:default}
@media (prefers-reduced-motion:reduce){.step.in-fwd,.step.in-back{animation:none}.stage.anim,.bar>span{transition:none}}
.hp{position:absolute;left:-10000px;top:0;width:1px;height:1px;overflow:hidden}
.sr{position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0}
@media (max-width:480px){.vf{padding:18px}}
`;

/**
 * The form's custom CSS (embed#56, vitrina-app#10810), as the shadow root's
 * LAST style: after the base and the theme, so it restyles the form. It
 * arrives sanitized by the app (no at-rule but @media/@supports/@keyframes,
 * no url(), no fixed/absolute position, nothing that hides an element); the
 * shadow root is what keeps it in (its selectors cannot match the host page)
 * and keeps the host page's CSS out. Set as `textContent`, so a `</style>` in
 * it is text, never markup.
 *
 * PROTECTED, after it and only when there is custom CSS (a form without
 * custom CSS draws exactly what 0.30.0 drew): the consent (notice or
 * checkbox), the submit button and the error alert stay visible whatever the
 * custom CSS says, and the honeypot stays off screen.
 */
export const PROTECTED_CSS = `
.f.consent,.f.consent label,.f.consent label>*,form>.note,.submit,.alert{visibility:visible!important;opacity:1!important;clip-path:none!important;filter:none!important;transform:none!important}
.hp{position:absolute!important;left:-10000px!important;width:1px!important;height:1px!important;overflow:hidden!important}
`;

/** The text of the custom style element: empty without custom CSS. */
export function customCssText(css: string | null | undefined): string {
  const trimmed = typeof css === 'string' ? css.trim() : '';
  return trimmed ? `${trimmed}\n${PROTECTED_CSS}` : '';
}

/**
 * The DEFAULT look of a single-screen form (José, 2026-12-09: «que por
 * defecto los formularios de una pantalla se vean como el de auva»): a light
 * card with a large radius and generous padding, semibold question labels
 * with air above them, every choice its own full-width row (52 px, 1 px edge,
 * a radio circle or a check square at the left), text fields of the same
 * height and edge, a full-width primary button. Every colour comes from the
 * theme tokens (accent, text, surface, field) or is mixed from them; nothing
 * of the reference's own palette or fonts. Added to the base style only in
 * single-screen mode, under `.card`: steps mode draws exactly what it drew.
 * The form's look controls and custom CSS come after it and win.
 */
export const CARD_CSS = `
.vf.card{--vf-edge:color-mix(in srgb,var(--vf-text) 40%,var(--vf-field));--vf-tint:color-mix(in srgb,var(--vf-accent) 9%,var(--vf-field));--vf-r:calc(var(--vf-radius) + 3px);border:1px solid color-mix(in srgb,var(--vf-border) 70%,transparent);border-radius:calc(var(--vf-radius) + 10px);padding:36px 36px 32px;box-shadow:0 1px 2px rgba(16,24,40,.04),0 10px 28px rgba(16,24,40,.07)}
.card h2{font-size:24px;line-height:1.25;margin:0 0 8px}
.card .intro{font-size:16px;line-height:1.5;margin:0 0 26px!important}
.card form{gap:28px}
.card .f>label{font-size:16px;font-weight:600;margin:0 0 8px}
.card .f>legend{font-size:18px;font-weight:600;line-height:1.3;margin:0 0 12px}
.card .f small{font-size:14px}
.card .box{min-height:54px;padding:14px 16px;border-color:var(--vf-edge);border-radius:var(--vf-r);font-size:17px;transition:border-color .15s,box-shadow .15s}
.card textarea.box{min-height:120px;line-height:1.45}
.card .box:focus{border-color:var(--vf-accent);box-shadow:0 0 0 1px var(--vf-accent),0 0 0 4px color-mix(in srgb,var(--vf-accent) 22%,transparent)}
.card .tel>span{padding:0 14px;border-color:var(--vf-edge);border-radius:var(--vf-r) 0 0 var(--vf-r);font-size:17px}
.card .tel .box{border-radius:0 var(--vf-r) var(--vf-r) 0}
.card .tel.intl .box{border-radius:var(--vf-r)}
.card .opts{display:grid;gap:8px}
.card .opt{display:flex}
.card .opt span{flex:1 1 auto;gap:14px;min-height:52px;padding:12px 16px;border-color:var(--vf-edge);border-radius:var(--vf-r);font-size:17px;line-height:1.35;transition:border-color .15s,background-color .15s,box-shadow .15s}
.card .opt span::before{content:"";flex:none;width:22px;height:22px;border:1.5px solid var(--vf-edge);border-radius:50%;background:var(--vf-field);transition:border-color .15s,background-color .15s,box-shadow .15s}
.card .opt input[type=checkbox]+span::before{border-radius:6px}
.card .opt span:hover{border-color:var(--vf-accent)}
.card .opt input:checked+span{background:var(--vf-tint);border-color:var(--vf-accent);box-shadow:inset 0 0 0 1px var(--vf-accent);color:var(--vf-text);font-weight:500}
.card .opt input:checked+span::before{border-color:var(--vf-accent);background:var(--vf-accent);box-shadow:inset 0 0 0 5px var(--vf-field)}
.card .opt input[type=checkbox]:checked+span::before{box-shadow:inset 0 0 0 4px var(--vf-field)}
.card .bad .box,.card .bad .opt span,.card .bad .tel>span{border-color:var(--vf-error);box-shadow:inset 0 0 0 1px var(--vf-error)}
.card .err{display:flex;gap:8px;align-items:flex-start;font-size:15px;line-height:1.4;margin:8px 0 0!important}
.card .err::before{content:"!";flex:none;display:grid;place-items:center;width:18px;height:18px;margin-top:1px;border-radius:50%;background:var(--vf-error);color:var(--vf-field);font-size:12px;font-weight:700;line-height:1}
.card .hint,.card .help{font-size:14px;line-height:1.45}
.card .consent label{gap:12px;font-size:15px;line-height:1.45}
.card .consent input{width:22px;height:22px}
.card .note{font-size:14px;line-height:1.5}
.card .submit{min-height:56px;padding:16px 20px;border-radius:var(--vf-r);font-size:17px;font-weight:600;transition:filter .15s}
.card .submit:hover:not([disabled]){filter:brightness(1.06)}
.card .alert{border-radius:var(--vf-r);padding:14px 16px}
.card .done{padding:14px 0;text-align:center}
.card .done p{font-size:20px;line-height:1.4;font-weight:500}
@media (max-width:480px){.vf.card{padding:26px 18px 24px;border-radius:calc(var(--vf-radius) + 8px)}.card form{gap:24px}.card .f>legend{font-size:17px}}
@media (prefers-reduced-motion:reduce){.card .box,.card .opt span,.card .opt span::before,.card .submit{transition:none}}
`;

/** The title's accent and the intro's bold, italic and links (0.31.2). Added
 *  after the base only when the text carries that markup, so a form without
 *  it draws byte for byte what it drew before. */
export const TEXT_CSS = `.vf h2 em{font-style:italic;color:var(--vf-accent)}
.intro strong{font-weight:700;color:var(--vf-text)}
.intro em{font-style:italic}
.intro a{color:var(--vf-accent);text-decoration:underline;text-underline-offset:2px}
`;
