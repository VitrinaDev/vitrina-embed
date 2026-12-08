// The WhatsApp number of the lead form: a Chilean mobile typed the way people
// type it, or any other country's number in international format. A port of
// vitrina-template `src/lib/clinic/phone.ts` (same rules, same results), so a
// number accepted on a Vitrina landing is accepted here and vice versa.
//
//   «9 1234 5678», «912345678», «+56 9 1234 5678», «56912345678» → +56912345678
//   «+54 9 11 2345 6789», «0034 612 345 678»                     → +5491123456789, +34612345678

export type PhoneCheck =
  | { ok: true; e164: string }
  | { ok: false; reason: 'empty' | 'chile_mobile' | 'international' };

const MIN_INTL_DIGITS = 8;
const MAX_INTL_DIGITS = 15;

export function normalizePhone(raw: string): PhoneCheck {
  const value = raw.trim();
  if (!value) return { ok: false, reason: 'empty' };
  const international = value.startsWith('+') || /^00[1-9]/.test(value.replace(/[\s().-]/g, ''));
  let digits = value.replace(/\D/g, '');
  if (international && digits.startsWith('00')) digits = digits.slice(2);

  if (!international || digits.startsWith('56')) {
    const national = international || (digits.length === 11 && digits.startsWith('56')) ? digits.slice(2) : digits;
    return /^9\d{8}$/.test(national) ? { ok: true, e164: `+56${national}` } : { ok: false, reason: 'chile_mobile' };
  }
  if (digits.length < MIN_INTL_DIGITS || digits.length > MAX_INTL_DIGITS || digits.startsWith('0')) {
    return { ok: false, reason: 'international' };
  }
  return { ok: true, e164: `+${digits}` };
}

/** «912345678» → «9 1234 5678» while typing a Chilean number; anything else is left as typed. */
export function formatPhoneInput(raw: string): string {
  if (raw.trimStart().startsWith('+') || raw.trimStart().startsWith('00')) return raw;
  const d = raw.replace(/\D/g, '').slice(0, 9);
  if (!d.startsWith('9')) return raw.replace(/[^\d\s]/g, '').slice(0, 14);
  return [d.slice(0, 1), d.slice(1, 5), d.slice(5, 9)].filter(Boolean).join(' ');
}

/** Whether the visitor is typing an international number (the +56 prefix hides). */
export const isIntlInput = (raw: string): boolean =>
  raw.trimStart().startsWith('+') || raw.trimStart().startsWith('00');
