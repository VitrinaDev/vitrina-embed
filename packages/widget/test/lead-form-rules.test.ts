// The lead form's pure rules (embed#53): phone, numbers, dates, every question
// type's clean answer, the whole-form check, and the parser of the served form.
import { describe, expect, it } from 'vitest';

import { formatPhoneInput, normalizePhone } from '../src/lead-form/phone';
import { answerOf, canonicalNumber, checkLead, fieldOrder, isIsoDate, renderableQuestions } from '../src/lead-form/validate';
import { parsePublicLeadForm, type LeadFormQuestion } from '../src/lead-form/wire';
import { allTypesContent } from './lead-form-helpers';

const q = (over: Partial<LeadFormQuestion>): LeadFormQuestion => ({ id: 'x', type: 'short_text', label: 'X', required: true, ...over });

describe('phone (same rules as the template clinic form)', () => {
  it.each([
    ['9 1234 5678', '+56912345678'],
    ['912345678', '+56912345678'],
    ['+56 9 1234 5678', '+56912345678'],
    ['56912345678', '+56912345678'],
    ['+54 9 11 2345 6789', '+5491123456789'],
    ['0034 612 345 678', '+34612345678'],
  ])('%s → %s', (raw, e164) => {
    expect(normalizePhone(raw)).toEqual({ ok: true, e164 });
  });

  it('refuses a Chilean landline, a short international number and an empty box', () => {
    expect(normalizePhone('22 123 4567')).toEqual({ ok: false, reason: 'chile_mobile' });
    expect(normalizePhone('+1 234')).toEqual({ ok: false, reason: 'international' });
    expect(normalizePhone('  ')).toEqual({ ok: false, reason: 'empty' });
  });

  it('formats a Chilean mobile while typing and leaves an international one alone', () => {
    expect(formatPhoneInput('912345678')).toBe('9 1234 5678');
    expect(formatPhoneInput('+54 911')).toBe('+54 911');
  });
});

describe('numbers and dates', () => {
  it('reads Chilean thousands and decimal commas', () => {
    expect(canonicalNumber('1.500')).toBe('1500');
    expect(canonicalNumber('2,5')).toBe('2.5');
    expect(canonicalNumber('1.234,75')).toBe('1234.75');
    expect(canonicalNumber('-007')).toBe('-7');
    expect(canonicalNumber('12 000')).toBe('12000');
  });
  it('refuses what is not a number', () => {
    for (const bad of ['abc', '1e5', '1..2', '', '--1']) expect(canonicalNumber(bad)).toBeNull();
  });
  it('accepts only real calendar days', () => {
    expect(isIsoDate('2026-02-28')).toBe(true);
    expect(isIsoDate('2026-02-30')).toBe(false);
    expect(isIsoDate('28-02-2026')).toBe(false);
  });
});

describe('answerOf, one case per type', () => {
  it('short_text trims and collapses spaces', () => {
    expect(answerOf(q({ type: 'short_text' }), '  hola   mundo ')).toEqual({ value: 'hola mundo' });
    expect(answerOf(q({ type: 'short_text' }), '  ')).toEqual({ error: 'Completa esta respuesta.' });
  });
  it('long_text keeps line breaks', () => {
    expect(answerOf(q({ type: 'long_text' }), 'uno\ndos  tres\n\n\n\ncuatro')).toEqual({ value: 'uno\ndos tres\n\ncuatro' });
  });
  it('number: canonical, bounded', () => {
    const n = q({ type: 'number', min: 1, max: 10 });
    expect(answerOf(n, '2,5')).toEqual({ value: '2.5' });
    expect(answerOf(n, 'diez')).toEqual({ error: 'Escribe solo un número.' });
    expect(answerOf(n, '0')).toEqual({ error: 'Escribe un número igual o mayor que 1.' });
    expect(answerOf(n, '11')).toEqual({ error: 'Escribe un número igual o menor que 10.' });
    expect(answerOf(n, '')).toEqual({ error: 'Escribe un número.' });
  });
  it('date: YYYY-MM-DD', () => {
    expect(answerOf(q({ type: 'date' }), '2026-12-24')).toEqual({ value: '2026-12-24' });
    expect(answerOf(q({ type: 'date' }), '')).toEqual({ error: 'Elige una fecha.' });
    expect(answerOf(q({ type: 'date' }), '2026-13-01')).toEqual({ error: 'Revisa la fecha.' });
  });
  it('single_choice and dropdown: only a real option survives', () => {
    for (const type of ['single_choice', 'dropdown'] as const) {
      const c = q({ type, options: ['A', 'B'] });
      expect(answerOf(c, 'B')).toEqual({ value: 'B' });
      expect(answerOf(c, 'Z')).toEqual({ error: 'Elige una opción.' });
    }
  });
  it('multiple_choice: options order, unknowns dropped', () => {
    const c = q({ type: 'multiple_choice', options: ['A', 'B', 'C'] });
    expect(answerOf(c, ['C', 'Z', 'A'])).toEqual({ value: ['A', 'C'] });
    expect(answerOf(c, [])).toEqual({ error: 'Elige al menos una opción.' });
  });
  it('yes_no: yes or no', () => {
    expect(answerOf(q({ type: 'yes_no' }), 'no')).toEqual({ value: 'no' });
    expect(answerOf(q({ type: 'yes_no' }), 'maybe')).toEqual({ error: 'Elige una opción.' });
  });
  it('an optional unanswered question is no error', () => {
    for (const type of ['short_text', 'long_text', 'number', 'date', 'yes_no', 'dropdown'] as const) {
      expect(answerOf(q({ type, required: false, options: ['A', 'B'] }), '')).toEqual({ value: '' });
    }
  });
});

describe('checkLead', () => {
  it('lists every error at once, in field order', () => {
    const content = allTypesContent({ email: 'required' });
    const check = checkLead(content, { name: 'A', phone: '123', email: 'x@', answers: {}, consent: false });
    expect(check.ok).toBe(false);
    if (check.ok) return;
    expect(Object.keys(check.errors).sort()).toEqual(fieldOrder(content).slice().sort());
    expect(check.errors.name).toBe('Escribe tu nombre.');
    expect(check.errors.phone).toBe('Revisa tu número: son 9 dígitos y parte con 9.');
    expect(check.errors.email).toBe('Revisa tu correo.');
    expect(check.errors.consent).toBe('Para enviar necesitamos tu autorización.');
  });

  it('hidden email is never asked, notice consent needs no box', () => {
    const content = allTypesContent({ email: 'hidden', questions: [], consent: { mode: 'notice', text: 'Al enviar aceptas.', version: 'v2' } });
    const check = checkLead(content, { name: 'Ana', phone: '912345678', email: 'ignored', answers: {}, consent: false });
    expect(check).toEqual({ ok: true, lead: { name: 'Ana', phone: '+56912345678', email: '', answers: {} } });
    expect(fieldOrder(content)).toEqual(['name', 'phone', 'consent']);
  });

  it('drops a list question with fewer than two options', () => {
    const content = allTypesContent({ questions: [q({ id: 'a', type: 'dropdown', options: ['solo'] }), q({ id: 'b', type: 'yes_no' })] });
    expect(renderableQuestions(content).map((x) => x.id)).toEqual(['b']);
  });
});

describe('parsePublicLeadForm (the served JSON is untrusted)', () => {
  it('keeps the eight types, drops unknown ones, caps at 8 and coerces the rest', () => {
    const parsed = parsePublicLeadForm({
      public_id: 'fm_abcDEF123456',
      version_id: 'ver_9',
      content: {
        title: '<b>Hola</b>',
        email: 'weird',
        consent: { mode: 'checkbox', text: 'Ok', version: 'v1' },
        questions: [
          { id: 'a', type: 'file_upload', label: 'Sube' },
          ...Array.from({ length: 10 }, (_, i) => ({ id: `q${i}`, type: 'short_text', label: `P${i}` })),
        ],
        mode: 'carousel',
        look: { accent: 'red;}body{display:none', custom_css: 'body{}' },
      },
      brand: { font: 'poppins', radius: '12' },
    });
    expect(parsed).not.toBeNull();
    expect(parsed!.content.questions).toHaveLength(8);
    expect(parsed!.content.questions.every((x) => x.type === 'short_text')).toBe(true);
    expect(parsed!.content.email).toBe('optional');
    expect(parsed!.content.mode).toBe('single');
    expect(parsed!.content.title).toBe('<b>Hola</b>'); // painted as text, never HTML
    // embed#56 (0.31.0): the served CSS is read as given (the app sanitizes it; the shadow root confines it).
    expect(parsed!.content.look?.custom_css).toBe('body{}');
    expect(parsed!.brand?.radius).toBeNull();
  });

  it('refuses a form without a version or consent', () => {
    expect(parsePublicLeadForm({ content: { consent: {} } })).toBeNull();
    expect(parsePublicLeadForm({ version_id: 'v', content: {} })).toBeNull();
    expect(parsePublicLeadForm('nope')).toBeNull();
  });
});
