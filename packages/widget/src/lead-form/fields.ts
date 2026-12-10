// One builder per field. Each builds its DOM ONCE and returns a FieldView; the
// controller never rebuilds a field (that would drop focus and the caret on
// every keystroke), it only calls `setError`. A layout (single screen today,
// step-by-step in embed#55) arranges the views it is given.
//
// Every text from the form definition is painted with textContent, never HTML.

import { COPY } from './copy';
import { inlineChildren } from './text';
import { formatPhoneInput, isIntlInput } from './phone';
import type { FieldKey, LeadFormValues } from './validate';
import type { LeadFormContent, LeadFormQuestion } from './wire';

export interface FieldView {
  key: FieldKey;
  root: HTMLElement;
  /** What gets the focus when this field is the first one in error. */
  focusEl: HTMLElement;
  setError(message: string | undefined): void;
}

export interface FieldContext {
  /** Unique per mounted form: prefixes every id. */
  uid: string;
  values: LeadFormValues;
  /** A field changed `values` in place. */
  changed(): void;
}

type Kid = Node | string | null | undefined | false;

export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | number | boolean | null | undefined> = {},
  ...kids: Kid[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = String(v);
    else if (k === 'text') el.textContent = String(v);
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const kid of kids) if (kid) el.append(kid);
  return el;
}

const domId = (ctx: FieldContext, key: FieldKey): string => `${ctx.uid}-${key.replace(/[^a-zA-Z0-9_-]/g, '-')}`;

/** The error line + aria wiring shared by every field. */
function errorWiring(
  id: string,
  root: HTMLElement,
  controls: HTMLElement[],
  describedBy: HTMLElement,
  extraDescribed: string[] = [],
): { errEl: HTMLElement; setError: (m: string | undefined) => void } {
  const errEl = h('p', { class: 'err', id: `${id}-err`, hidden: true });
  const base = extraDescribed.join(' ');
  if (base) describedBy.setAttribute('aria-describedby', base);
  const setError = (message: string | undefined): void => {
    errEl.textContent = message ?? '';
    errEl.hidden = !message;
    root.classList.toggle('bad', !!message);
    for (const c of controls) {
      if (message) c.setAttribute('aria-invalid', 'true');
      else c.removeAttribute('aria-invalid');
    }
    const ids = [message ? errEl.id : '', base].filter(Boolean).join(' ');
    if (ids) describedBy.setAttribute('aria-describedby', ids);
    else describedBy.removeAttribute('aria-describedby');
  };
  return { errEl, setError };
}

function labelEl(forId: string, text: string, optional: boolean): HTMLLabelElement {
  return h('label', { for: forId }, text, optional && h('small', { text: COPY.optional }));
}

// ---------------------------------------------------------------------------
// Fixed fields

export function nameField(ctx: FieldContext): FieldView {
  const id = domId(ctx, 'name');
  const input = h('input', {
    id,
    class: 'box',
    type: 'text',
    name: 'name',
    autocomplete: 'name',
    autocapitalize: 'words',
    placeholder: COPY.namePlaceholder,
    maxlength: 200,
    required: true,
  });
  input.value = ctx.values.name;
  input.addEventListener('input', () => {
    ctx.values.name = input.value;
    ctx.changed();
  });
  const root = h('div', { class: 'f', 'data-field': 'name' }, labelEl(id, COPY.nameLabel, false), input);
  const { errEl, setError } = errorWiring(id, root, [input], input);
  root.append(errEl);
  return { key: 'name', root, focusEl: input, setError };
}

export function phoneField(ctx: FieldContext): FieldView {
  const id = domId(ctx, 'phone');
  const hintId = `${id}-hint`;
  const input = h('input', {
    id,
    class: 'box',
    type: 'tel',
    name: 'phone',
    inputmode: 'tel',
    autocomplete: 'tel',
    placeholder: COPY.phonePlaceholder,
    maxlength: 24,
    required: true,
  });
  input.value = ctx.values.phone;
  const wrap = h('div', { class: `tel${isIntlInput(ctx.values.phone) ? ' intl' : ''}` }, h('span', { 'aria-hidden': 'true', text: COPY.phonePrefix }), input);
  input.addEventListener('input', () => {
    const formatted = formatPhoneInput(input.value);
    if (formatted !== input.value) input.value = formatted;
    ctx.values.phone = input.value;
    wrap.classList.toggle('intl', isIntlInput(input.value));
    ctx.changed();
  });
  const root = h('div', { class: 'f', 'data-field': 'phone' }, labelEl(id, COPY.phoneLabel, false), wrap);
  const { errEl, setError } = errorWiring(id, root, [input], input, [hintId]);
  root.append(errEl, h('p', { class: 'hint', id: hintId, text: COPY.phoneHint }));
  return { key: 'phone', root, focusEl: input, setError };
}

export function emailField(ctx: FieldContext, mode: LeadFormContent['email']): FieldView {
  const id = domId(ctx, 'email');
  const input = h('input', {
    id,
    class: 'box',
    type: 'email',
    name: 'email',
    inputmode: 'email',
    autocomplete: 'email',
    autocapitalize: 'off',
    spellcheck: 'false',
    placeholder: COPY.emailPlaceholder,
    maxlength: 254,
    required: mode === 'required',
  });
  input.value = ctx.values.email;
  input.addEventListener('input', () => {
    ctx.values.email = input.value;
    ctx.changed();
  });
  const root = h('div', { class: 'f', 'data-field': 'email' }, labelEl(id, COPY.emailLabel, mode === 'optional'), input);
  const { errEl, setError } = errorWiring(id, root, [input], input);
  root.append(errEl);
  return { key: 'email', root, focusEl: input, setError };
}

export function consentField(ctx: FieldContext, text: string, inFrame = false): FieldView {
  const id = domId(ctx, 'consent');
  const box = h('input', { id, type: 'checkbox', name: 'consent', required: true });
  box.checked = ctx.values.consent;
  box.addEventListener('change', () => {
    ctx.values.consent = box.checked;
    ctx.changed();
  });
  const root = h('div', { class: 'f consent', 'data-field': 'consent' }, h('label', { for: id }, box, h('span', {}, ...inlineChildren(text, { inFrame }))));
  const { errEl, setError } = errorWiring(id, root, [box], box);
  root.append(errEl);
  return { key: 'consent', root, focusEl: box, setError };
}

// ---------------------------------------------------------------------------
// Questions

const current = (ctx: FieldContext, q: LeadFormQuestion): string | string[] | undefined => ctx.values.answers[q.id];

function setAnswer(ctx: FieldContext, q: LeadFormQuestion, v: string | string[]): void {
  ctx.values.answers[q.id] = v;
  ctx.changed();
}

/** A question whose control is one box: text, long text, number, date, dropdown. */
function boxQuestion(ctx: FieldContext, q: LeadFormQuestion): FieldView {
  const key = `q:${q.id}` as const;
  const id = domId(ctx, key);
  const helpId = q.help ? `${id}-help` : '';
  const now = current(ctx, q);
  const text = typeof now === 'string' ? now : '';
  let control: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
  if (q.type === 'long_text') {
    control = h('textarea', { id, class: 'box', name: key, rows: 4, maxlength: 2000, placeholder: q.placeholder, required: q.required });
  } else if (q.type === 'dropdown') {
    control = h(
      'select',
      { id, class: 'box', name: key, required: q.required },
      h('option', { value: '', text: COPY.dropdownPlaceholder }),
      ...(q.options ?? []).map((o) => h('option', { value: o, text: o })),
    );
  } else if (q.type === 'date') {
    control = h('input', { id, class: 'box', type: 'date', name: key, required: q.required });
  } else if (q.type === 'number') {
    control = h('input', {
      id,
      class: 'box',
      type: 'text',
      name: key,
      inputmode: 'decimal',
      autocomplete: 'off',
      maxlength: 30,
      placeholder: q.placeholder,
      required: q.required,
    });
  } else {
    control = h('input', { id, class: 'box', type: 'text', name: key, maxlength: 300, placeholder: q.placeholder, required: q.required });
  }
  control.value = text;
  const onEdit = (): void => setAnswer(ctx, q, control.value);
  control.addEventListener(q.type === 'dropdown' || q.type === 'date' ? 'change' : 'input', onEdit);
  if (q.type === 'date') control.addEventListener('input', onEdit);
  const root = h(
    'div',
    { class: 'f', 'data-field': key },
    labelEl(id, q.label, !q.required),
    q.help && h('p', { class: 'help', id: helpId, text: q.help }),
    control,
  );
  const { errEl, setError } = errorWiring(id, root, [control], control, helpId ? [helpId] : []);
  root.append(errEl);
  return { key, root, focusEl: control, setError };
}

/** A question answered by picking: single choice, multiple choice, yes/no. */
function pickQuestion(ctx: FieldContext, q: LeadFormQuestion): FieldView {
  const key = `q:${q.id}` as const;
  const id = domId(ctx, key);
  const multiple = q.type === 'multiple_choice';
  const choices: Array<[value: string, label: string]> =
    q.type === 'yes_no' ? [['yes', COPY.yes], ['no', COPY.no]] : (q.options ?? []).map((o) => [o, o]);
  const now = current(ctx, q);
  const picked = new Set(Array.isArray(now) ? now : typeof now === 'string' && now ? [now] : []);
  const inputs = choices.map(([value], i) => {
    const input = h('input', {
      type: multiple ? 'checkbox' : 'radio',
      name: `${id}-opt`,
      value,
      id: `${id}-${i}`,
      // a radio group is required natively; a checkbox is not allowed `required` (it would demand every box)
      required: q.required && !multiple,
      'aria-required': q.required && multiple ? 'true' : null,
    });
    input.checked = picked.has(value);
    input.addEventListener('change', () => {
      if (!multiple) return setAnswer(ctx, q, value);
      const prev = current(ctx, q);
      const list = Array.isArray(prev) ? prev.filter((p) => p !== value) : [];
      setAnswer(ctx, q, input.checked ? [...list, value] : list);
    });
    return input;
  });
  const extra: string[] = [];
  if (q.help) extra.push(`${id}-help`);
  if (multiple) extra.push(`${id}-hint`);
  const legend = h('legend', {}, q.label, q.required && h('span', { class: 'req', 'aria-hidden': 'true', text: ' *' }), !q.required && h('small', { text: COPY.optional }));
  const root = h(
    'fieldset',
    { class: 'f', 'data-field': key, id, role: multiple ? 'group' : 'radiogroup', 'aria-required': q.required && !multiple ? 'true' : null },
    legend,
    q.help && h('p', { class: 'help', id: `${id}-help`, text: q.help }),
    multiple && h('p', { class: 'help', id: `${id}-hint`, text: COPY.multipleHint }),
    h(
      'div',
      { class: 'opts' },
      ...inputs.map((input, i) => h('label', { class: 'opt', for: input.id }, input, h('span', { text: choices[i]![1] }))),
    ),
  );
  const { errEl, setError } = errorWiring(id, root, inputs, root, extra);
  root.append(errEl);
  return { key, root, focusEl: inputs[0]!, setError };
}

export function questionField(ctx: FieldContext, q: LeadFormQuestion): FieldView {
  return q.type === 'single_choice' || q.type === 'multiple_choice' || q.type === 'yes_no'
    ? pickQuestion(ctx, q)
    : boxQuestion(ctx, q);
}
