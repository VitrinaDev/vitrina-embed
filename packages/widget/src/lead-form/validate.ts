// The lead form's rules. PURE (no DOM): the controller runs them on submit and
// then on every change; the server validates again against the version it
// names (the browser is a suggestion, never the authority).

import { COPY } from './copy';
import { normalizePhone } from './phone';
import type { LeadFormAnswers, LeadFormContent, LeadFormQuestion } from './wire';

/** What the visitor has typed or picked. `answers[id]`: a string, or a list for `multiple_choice`. */
export interface LeadFormValues {
  name: string;
  phone: string;
  email: string;
  answers: Record<string, string | string[]>;
  /** The consent box (mode `checkbox`); never restored from a draft. */
  consent: boolean;
}

/** `name` | `phone` | `email` | `consent` | `q:<question id>`. */
export type FieldKey = 'name' | 'phone' | 'email' | 'consent' | `q:${string}`;
export type FieldErrors = Partial<Record<FieldKey, string>>;

export interface CleanLead {
  name: string;
  /** E.164. */
  phone: string;
  /** `''` when hidden or left blank. */
  email: string;
  answers: LeadFormAnswers;
}

export type LeadCheck = { ok: true; lead: CleanLead } | { ok: false; errors: FieldErrors };

export const EMPTY_VALUES: LeadFormValues = { name: '', phone: '', email: '', answers: {}, consent: false };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const SHORT_MAX = 300;
const LONG_MAX = 2000;
const CHOICE_TYPES = ['single_choice', 'multiple_choice', 'dropdown'];

/** The questions the form draws: a list question with fewer than 2 options is dropped. */
export function renderableQuestions(content: Pick<LeadFormContent, 'questions'>): LeadFormQuestion[] {
  return content.questions.filter((q) => !CHOICE_TYPES.includes(q.type) || (q.options?.length ?? 0) >= 2);
}

/**
 * «1.500» → «1500» (Chilean thousands), «2,5» → «2.5», «-3» → «-3». null when
 * it is not a number. Never scientific notation, never a locale guess beyond
 * «dots in groups of three are thousands».
 */
export function canonicalNumber(raw: string): string | null {
  let v = raw.replace(/\s/g, '');
  if (!v) return null;
  if (v.includes(',')) v = v.replace(/\./g, '').replace(',', '.');
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(v)) v = v.replace(/\./g, '');
  if (!/^-?\d+(\.\d+)?$/.test(v) || v.length > 30) return null;
  return v.replace(/^(-?)0+(?=\d)/, '$1');
}

/** `YYYY-MM-DD` that is a real calendar day. */
export function isIsoDate(v: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
  if (!m) return false;
  const d = new Date(Date.UTC(+m[1]!, +m[2]! - 1, +m[3]!));
  return d.getUTCFullYear() === +m[1]! && d.getUTCMonth() === +m[2]! - 1 && d.getUTCDate() === +m[3]!;
}

const fmtNum = (n: number): string => String(n).replace('.', ',');

/** One question's clean answer (`''` / `[]` = unanswered) or its error. */
export function answerOf(
  q: LeadFormQuestion,
  raw: string | string[] | undefined,
): { value: string | string[] } | { error: string } {
  const text = typeof raw === 'string' ? raw : '';
  const picked = Array.isArray(raw) ? raw : text ? [text] : [];
  switch (q.type) {
    case 'short_text': {
      const v = text.trim().replace(/\s+/g, ' ').slice(0, SHORT_MAX);
      return !v && q.required ? { error: COPY.errText } : { value: v };
    }
    case 'long_text': {
      const v = text.trim().replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').slice(0, LONG_MAX);
      return !v && q.required ? { error: COPY.errText } : { value: v };
    }
    case 'number': {
      if (!text.trim()) return q.required ? { error: COPY.errNumberEmpty } : { value: '' };
      const v = canonicalNumber(text);
      if (v === null) return { error: COPY.errNumberInvalid };
      if (q.min != null && Number(v) < q.min) return { error: COPY.errNumberMin(fmtNum(q.min)) };
      if (q.max != null && Number(v) > q.max) return { error: COPY.errNumberMax(fmtNum(q.max)) };
      return { value: v };
    }
    case 'date': {
      if (!text) return q.required ? { error: COPY.errDateEmpty } : { value: '' };
      return isIsoDate(text) ? { value: text } : { error: COPY.errDateInvalid };
    }
    case 'yes_no': {
      const v = text === 'yes' || text === 'no' ? text : '';
      return !v && q.required ? { error: COPY.errChoice } : { value: v };
    }
    case 'multiple_choice': {
      // The options' own order, whatever order they were ticked in; only real options survive.
      const v = (q.options ?? []).filter((o) => picked.includes(o));
      return !v.length && q.required ? { error: COPY.errMultiple } : { value: v };
    }
    default: {
      // single_choice, dropdown
      const v = picked.find((p) => (q.options ?? []).includes(p)) ?? '';
      return !v && q.required ? { error: COPY.errChoice } : { value: v };
    }
  }
}

export function phoneError(raw: string): string | undefined {
  const check = normalizePhone(raw);
  if (check.ok) return undefined;
  if (check.reason === 'empty') return COPY.errPhoneEmpty;
  if (check.reason === 'chile_mobile') return COPY.errPhoneChile;
  return COPY.errPhoneIntl;
}

/** Every error of the form at once (all are shown; the first in `fieldOrder` gets the focus). */
export function checkLead(content: LeadFormContent, values: LeadFormValues): LeadCheck {
  const errors: FieldErrors = {};
  const name = values.name.trim().replace(/\s+/g, ' ');
  if (name.length < 2) errors.name = COPY.errName;

  const phone = normalizePhone(values.phone);
  const pErr = phoneError(values.phone);
  if (pErr) errors.phone = pErr;

  const email = content.email === 'hidden' ? '' : values.email.trim();
  if (content.email === 'required' && !email) errors.email = COPY.errEmailRequired;
  else if (email && !EMAIL_RE.test(email)) errors.email = COPY.errEmailInvalid;

  const answers: LeadFormAnswers = {};
  for (const q of renderableQuestions(content)) {
    const a = answerOf(q, values.answers[q.id]);
    if ('error' in a) errors[`q:${q.id}`] = a.error;
    else if (a.value.length > 0) answers[q.id] = a.value;
  }

  if (content.consent.mode === 'checkbox' && !values.consent) errors.consent = COPY.errConsent;

  if (Object.keys(errors).length > 0 || !phone.ok) return { ok: false, errors };
  return { ok: true, lead: { name: name.slice(0, 200), phone: phone.e164, email: email.slice(0, 254), answers } };
}

/** The order fields are drawn, errors listed and focus moved in. */
export function fieldOrder(content: LeadFormContent): FieldKey[] {
  return [
    'name',
    'phone',
    ...(content.email === 'hidden' ? [] : (['email'] as const)),
    ...renderableQuestions(content).map((q) => `q:${q.id}` as const),
    'consent',
  ];
}
