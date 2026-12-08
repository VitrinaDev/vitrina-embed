// Step-by-step layout of the lead form (embed#55, decision W4). The fields are
// the same FieldViews the single screen draws (`fields.ts`), the rules the
// same `checkLead`, the submit the same controller: this file only arranges.
//
//   - one question per screen, then ONE last screen with the contact fields
//     (name, WhatsApp, email by the form's setting) and the consent, where the
//     submit button lives. The easy qualifying questions come first;
//   - a progress line («Pregunta 2 de 4» / «Último paso: tus datos») and bar;
//   - «Siguiente» validates the screen's fields with the usual messages; Enter
//     in an input does the same; «Atrás» never validates;
//   - a single-answer choice (single_choice, dropdown, yes_no) moves on by
//     itself a short beat after it is picked with the pointer, Space or a tap.
//     Arrow keys only browse (a radio group or a closed select changes value
//     on arrows): Enter or «Siguiente» then moves on;
//   - a step change announces the new position and focuses its first control;
//   - motion: the incoming screen slides in and the card's height follows
//     (CSS, 200 ms), both off under prefers-reduced-motion.

import { COPY } from './copy';
import { h, type FieldView } from './fields';
import type { FieldErrors, FieldKey } from './validate';

/** How a layout answers the controller. `single` is the trivial one. */
export interface Arrangement {
  /** The order errors are looked at in: the first one gets the focus. */
  order: FieldKey[];
  /** Brings the screen holding `key` into view, without announcing or focusing. */
  reveal(key: FieldKey): void;
  /** The form's submit event: true = send now; false = it was a «Siguiente». */
  submitting(): boolean;
  setBusy(busy: boolean): void;
  destroy(): void;
}

export interface StepsEnv {
  form: HTMLFormElement;
  /** One screen each, in the form's order. Never empty (an empty list draws a single screen). */
  questions: FieldView[];
  /** The last screen: name, phone, email unless hidden, consent in checkbox mode. */
  contact: FieldView[];
  /** Keys of the questions that move on by themselves once answered. */
  autoAdvance: Set<FieldKey>;
  honeypot: HTMLElement;
  alert: HTMLElement;
  button: HTMLButtonElement;
  /** The consent notice (notice mode), shown under the button on the last screen. */
  notice: HTMLElement | null;
  /** The screen to open on (a restored draft); clamped. */
  start: number;
  /** Runs the rules for `keys`, shows their errors from now on, returns them. */
  check(keys: FieldKey[]): FieldErrors;
  announce(text: string): void;
  /** The visitor moved to screen `index` (not called for the first screen drawn). */
  onStep(index: number): void;
}

/** The pause between a pick and the next screen: long enough to see the pick land. */
export const AUTO_ADVANCE_MS = 350;
/** The CSS motion lasts 200 ms; the inline height is released just after. */
const SETTLE_MS = 230;
const BROWSE_KEY = /^(Arrow|Page|Home$|End$)/;

function prefersReducedMotion(): boolean {
  try {
    return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
  } catch {
    return false;
  }
}

function focusOn(el: HTMLElement | null | undefined): void {
  try {
    el?.focus();
  } catch {
    /* not focusable in this environment */
  }
}

export function stepsLayout(env: StepsEnv): Arrangement {
  const { form, questions, contact } = env;
  const last = questions.length;
  const total = last + 1;

  const screens: HTMLElement[] = questions.map((v, i) => h('div', { class: 'step', 'data-step': i, hidden: true }, v.root));
  screens.push(h('div', { class: 'step', 'data-step': last, hidden: true }, ...contact.map((v) => v.root), env.alert));
  const viewsOn = (i: number): FieldView[] => (i < last ? [questions[i]!] : contact);
  const keysOn = (i: number): FieldKey[] => viewsOn(i).map((v) => v.key);
  const order: FieldKey[] = [...questions.map((v) => v.key), ...contact.map((v) => v.key)];

  const label = h('p', { class: 'steps-label' });
  const fill = h('span');
  const top = h('div', { class: 'steps-top' }, label, h('div', { class: 'bar', 'aria-hidden': 'true' }, fill));
  const stage = h('div', { class: 'stage' }, ...screens);
  const back = h('button', { type: 'button', class: 'back', text: COPY.back });
  const next = h('button', { type: 'button', class: 'submit next', text: COPY.next });
  form.classList.add('steps');
  form.append(top, stage, env.honeypot, h('div', { class: 'nav' }, back, next, env.button));
  if (env.notice) form.append(env.notice);

  let at = -1;
  let busy = false;
  let browsing = false;
  let pending: ReturnType<typeof setTimeout> | undefined;
  let settle: ReturnType<typeof setTimeout> | undefined;

  const position = (i: number): string => (i < last ? COPY.stepQuestion(i + 1, last) : COPY.stepContact);

  const firstControl = (i: number): HTMLElement | undefined => {
    const v = viewsOn(i)[0];
    return v ? (v.root.querySelector<HTMLElement>('input:checked') ?? v.focusEl) : undefined;
  };

  const show = (target: number, how: 'start' | 'forward' | 'back' | 'quiet'): void => {
    const i = Math.min(Math.max(0, Math.trunc(target) || 0), last);
    clearTimeout(pending);
    if (i === at) return;
    const from = screens[at];
    const to = screens[i]!;
    const animate = how === 'forward' || how === 'back' ? !prefersReducedMotion() : false;
    const startHeight = animate ? stage.offsetHeight : 0;

    if (from) from.hidden = true;
    to.hidden = false;
    at = i;
    label.textContent = position(i);
    fill.style.transform = `scaleX(${(i + 1) / total})`;
    back.hidden = i === 0;
    next.hidden = i === last;
    env.button.hidden = i !== last;
    if (env.notice) env.notice.hidden = i !== last;
    if (how === 'start') return;

    to.classList.remove('in-fwd', 'in-back');
    clearTimeout(settle);
    stage.style.height = '';
    stage.classList.remove('anim');
    if (animate) {
      void to.offsetWidth; // restart the keyframes when the same screen comes back quickly
      to.classList.add(how === 'forward' ? 'in-fwd' : 'in-back');
      const endHeight = stage.offsetHeight;
      if (startHeight > 0 && endHeight > 0 && startHeight !== endHeight) {
        // The host page below the form follows the card smoothly instead of jumping.
        stage.style.height = `${startHeight}px`;
        stage.classList.add('anim');
        void stage.offsetHeight;
        stage.style.height = `${endHeight}px`;
      }
      settle = setTimeout(() => {
        stage.style.height = '';
        stage.classList.remove('anim');
        to.classList.remove('in-fwd', 'in-back');
      }, SETTLE_MS);
    }
    env.onStep(i);
    if (how === 'quiet') return;
    env.announce(position(i));
    focusOn(firstControl(i));
  };

  const advance = (): void => {
    clearTimeout(pending);
    if (busy || at >= last) return;
    const keys = keysOn(at);
    const errors = env.check(keys);
    const bad = keys.filter((k) => errors[k]);
    if (bad.length > 0) {
      env.announce(bad.length === 1 ? COPY.statusOneBad : COPY.statusManyBad(bad.length));
      focusOn(viewsOn(at).find((v) => v.key === bad[0])?.focusEl);
      return;
    }
    show(at + 1, 'forward');
  };

  back.addEventListener('click', () => {
    if (!busy && at > 0) show(at - 1, 'back');
  });
  next.addEventListener('click', advance);

  // Enter in a box, a radio or a checkbox is «Siguiente» before the last screen
  // (a textarea keeps its new line; on the last screen Enter submits as usual).
  form.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.isComposing || at >= last) return;
    const t = e.target as HTMLElement | null;
    if (t?.tagName !== 'INPUT') return;
    e.preventDefault();
    advance();
  });

  for (const [i, v] of questions.entries()) {
    if (!env.autoAdvance.has(v.key)) continue;
    const screen = screens[i]!;
    screen.addEventListener('pointerdown', () => {
      browsing = false;
    });
    screen.addEventListener('keydown', (e) => {
      // Arrows (and a select's type-ahead) only browse the options.
      browsing = BROWSE_KEY.test(e.key) || (e.key.length === 1 && e.key !== ' ');
    });
    // Runs after the field's own listener (which stores the answer): it sits higher.
    screen.addEventListener('change', (e) => {
      const browsed = browsing;
      browsing = false;
      const value = (e.target as HTMLInputElement | HTMLSelectElement | null)?.value ?? '';
      if (browsed || busy || at !== i || !value) return;
      clearTimeout(pending);
      pending = setTimeout(() => {
        if (at === i) advance();
      }, AUTO_ADVANCE_MS);
    });
  }

  show(env.start, 'start');

  return {
    order,
    reveal(key) {
      const i = screens.findIndex((_, n) => keysOn(n).includes(key));
      if (i >= 0 && i !== at) show(i, 'quiet');
    },
    submitting() {
      if (at >= last) return true;
      advance();
      return false;
    },
    setBusy(b) {
      busy = b;
      back.disabled = b;
      if (b) clearTimeout(pending);
    },
    destroy() {
      clearTimeout(pending);
      clearTimeout(settle);
    },
  };
}
