// The inline booking block's colours.
//
// The chat panel paints its own surface, so its tokens only have to agree with
// each other. This block is TRANSPARENT: it sits on whatever the dealer's page
// painted behind it, and its ink has to read on that. So the one thing the chat
// never needed is decided here: is the ground under the block light or dark.
//
//   mode 'light' | 'dark'  → the host said so (`data-theme`, `theme.mode`).
//   mode 'auto' (default)  → the first opaque background up the element's
//                            ancestors; none found ⇒ the page's `color-scheme`,
//                            else light.
//
// Every colour that reaches the DOM went through `sanitizeColor` (theme.ts) and
// is set as a custom property value, never as a selector or a stylesheet string.

import { fontStack, resolveFont } from '../fonts';
import {
  DEFAULT_ACCENT,
  contrastRatio,
  readableOn,
  resolvePalette,
  resolveRadius,
  sanitizeColor,
} from '../theme';
import type { WidgetFont, WidgetPalette, WidgetRadius } from '../types';

export type BookingThemeMode = 'auto' | 'light' | 'dark';

/** What a host may pin on the inline block. Everything is optional. */
export interface BookingTheme {
  /** The ground under the block. Default `auto`: read from the page. */
  mode?: BookingThemeMode;
  /** Selected day and hour, the buttons. Default: the tenant's accent. */
  accent?: string;
  /**
   * The host brand's colours, the chat's palette shape. Read here: `surface`
   * (only to tell light from dark, never painted), `text`, `muted`, `border`,
   * `accent`, `accentText`.
   */
  palette?: WidgetPalette;
  /** Corner style, as in the chat. */
  radius?: WidgetRadius;
  /** Typeface. Default: the tenant's font, else the system stack. */
  font?: WidgetFont;
}

export interface InlineThemeResult {
  tone: 'light' | 'dark';
  radius: 'soft' | 'pill' | null;
  font: WidgetFont;
  /** Custom properties to set on the block's root. */
  vars: Record<string, string>;
}

/** The ink each tone falls back to; also what a low-contrast accent becomes. */
const INK = { light: '#111827', dark: '#f8fafc' } as const;
/** The ground assumed under each tone when the page's own could not be read. */
const GROUND = { light: '#ffffff', dark: '#111827' } as const;

/** A fill has to stand out from the ground it sits on to mean "selected". */
const MIN_FILL_CONTRAST = 2;

export function resolveThemeMode(input: unknown): BookingThemeMode {
  return input === 'light' || input === 'dark' ? input : 'auto';
}

/** `rgb()`/`rgba()` as computed style serializes it → channels, when opaque enough to be a ground. */
function opaqueRgb(value: string | null | undefined): string | null {
  const m = /^rgba?\(([^)]+)\)$/i.exec((value ?? '').trim());
  if (!m) return null;
  const parts = m[1]!.split(/[\s,/]+/).filter((p) => p !== '');
  if (parts.length < 3) return null;
  const rawAlpha = parts[3];
  const alpha =
    rawAlpha === undefined ? 1 : rawAlpha.endsWith('%') ? Number.parseFloat(rawAlpha) / 100 : Number.parseFloat(rawAlpha);
  if (!(alpha >= 0.5)) return null;
  const rgb = parts.slice(0, 3).map((p) => Number.parseFloat(p));
  if (!rgb.every((c) => Number.isFinite(c))) return null;
  return `rgb(${rgb.map((c) => Math.round(c)).join(', ')})`;
}

/**
 * The colour painted behind `el`: the first opaque `background-color` up its
 * ancestors (through shadow hosts too). null when nothing declares one.
 */
export function hostGround(el: Element): string | null {
  try {
    const view = el.ownerDocument?.defaultView;
    if (!view || typeof view.getComputedStyle !== 'function') return null;
    let node: Element | null = el;
    for (let depth = 0; node && depth < 64; depth += 1) {
      const ground = opaqueRgb(view.getComputedStyle(node).backgroundColor);
      if (ground) return ground;
      const parent: Element | null = node.parentElement;
      if (parent) {
        node = parent;
        continue;
      }
      const root = node.getRootNode?.();
      node = root && 'host' in root ? ((root as ShadowRoot).host ?? null) : null;
    }
  } catch {
    /* a page that will not be measured is a page on a light ground */
  }
  return null;
}

/** A page with no background of its own: does it ask the browser for a dark canvas? */
function pageWantsDark(el: Element): boolean {
  try {
    const view = el.ownerDocument?.defaultView;
    const rootEl = el.ownerDocument?.documentElement;
    if (!view || !rootEl) return false;
    const scheme = String(view.getComputedStyle(rootEl).colorScheme || '');
    if (!/\bdark\b/.test(scheme)) return false;
    if (!/\blight\b/.test(scheme)) return true;
    return typeof view.matchMedia === 'function' && view.matchMedia('(prefers-color-scheme: dark)').matches;
  } catch {
    return false;
  }
}

/**
 * Resolve the block's tokens. `remoteAccent` / `remoteFont` are the tenant's
 * (`GET /widget/config`); anything in `theme` wins over them, the chat's rule.
 */
export function resolveInlineTheme(
  el: Element,
  theme: BookingTheme | undefined,
  remoteAccent: string | null | undefined,
  remoteFont: unknown,
): InlineThemeResult {
  const mode = resolveThemeMode(theme?.mode);
  const palette = resolvePalette(theme?.palette, theme?.accent ?? remoteAccent);
  const paletteSurface = sanitizeColor(theme?.palette?.surface);

  const detected = mode === 'auto' && !paletteSurface ? hostGround(el) : null;
  let tone: 'light' | 'dark';
  if (mode !== 'auto') tone = mode;
  else if (paletteSurface && palette) tone = palette.tone;
  else if (detected) tone = readableOn(detected) === '#ffffff' ? 'dark' : 'light';
  else tone = pageWantsDark(el) ? 'dark' : 'light';

  const ground = paletteSurface ?? detected ?? GROUND[tone];
  const ink = sanitizeColor(theme?.palette?.text) ?? INK[tone];

  // A brand accent that all but disappears into the ground (the default
  // near-black on a dark page, a pale yellow on a white one) cannot say
  // "selected". The ink always can.
  let accent =
    sanitizeColor(theme?.palette?.accent) ??
    sanitizeColor(theme?.accent) ??
    sanitizeColor(remoteAccent) ??
    DEFAULT_ACCENT;
  const contrast = contrastRatio(accent, ground);
  const lowContrast = contrast !== null && contrast < MIN_FILL_CONTRAST;
  if (lowContrast) accent = ink;
  const onAccent = (lowContrast ? null : sanitizeColor(theme?.palette?.accentText)) ?? readableOn(accent);

  const font = resolveFont(theme?.font ?? remoteFont);
  const vars: Record<string, string> = {
    '--vb-accent': accent,
    '--vb-on-accent': onAccent,
    '--vb-font': fontStack(font),
  };
  // The palette's own ink, when the host gave one. Tokens it left out keep the
  // tone's defaults (translucent, so they sit on any ground).
  const text = sanitizeColor(theme?.palette?.text);
  const muted = sanitizeColor(theme?.palette?.muted);
  const border = sanitizeColor(theme?.palette?.border);
  if (text) vars['--vb-text'] = text;
  if (muted) vars['--vb-muted'] = muted;
  if (border) vars['--vb-border'] = border;

  return { tone, radius: resolveRadius(theme?.radius), font, vars };
}

/** Every custom property `resolveInlineTheme` may set: what a re-theme has to clear. */
export const INLINE_THEME_VARS = [
  '--vb-accent',
  '--vb-on-accent',
  '--vb-font',
  '--vb-text',
  '--vb-muted',
  '--vb-border',
] as const;
