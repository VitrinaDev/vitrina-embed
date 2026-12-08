// Shared fixtures for the lead form suites (embed#53). Not a test file.
import { vi } from 'vitest';

import { mountLeadForm, type MountLeadFormOptions } from '../src/lead-form';
import type { LeadFormContent, LeadFormSubmission, LeadFormSubmitResult, PublicLeadForm } from '../src/lead-form/wire';

/** One question of every type, all required, in a fixed order. */
export function allTypesContent(over: Partial<LeadFormContent> = {}): LeadFormContent {
  return {
    title: 'Agenda tu evaluación',
    intro: 'Te respondemos por WhatsApp.',
    email: 'optional',
    questions: [
      { id: 'q_short', type: 'short_text', label: 'Comuna', required: true },
      { id: 'q_long', type: 'long_text', label: 'Cuéntanos más', required: true },
      { id: 'q_num', type: 'number', label: 'Presupuesto', required: true, min: 0, max: 100000 },
      { id: 'q_date', type: 'date', label: 'Fecha preferida', required: true },
      { id: 'q_single', type: 'single_choice', label: 'Tratamiento', required: true, options: ['Implantes', 'Ortodoncia'] },
      { id: 'q_multi', type: 'multiple_choice', label: 'Horario', required: true, options: ['Mañana', 'Tarde', 'Noche'] },
      { id: 'q_drop', type: 'dropdown', label: 'Sede', required: true, options: ['Maipú', 'Providencia'] },
      { id: 'q_yes', type: 'yes_no', label: '¿Tienes Isapre?', required: true },
    ],
    consent: { mode: 'checkbox', text: 'Acepto que me contacten.', version: 'v1' },
    submit_label: 'Quiero mi evaluación',
    mode: 'single',
    success_message: 'Gracias, te escribimos hoy.',
    not_qualified_message: null,
    redirect_url: null,
    look: null,
    ...over,
  };
}

export function definition(content: LeadFormContent = allTypesContent(), extra: Partial<PublicLeadForm> = {}): PublicLeadForm {
  return { public_id: 'fm_abcDEF123456', version_id: 'ver_1', content, brand: { accent: '#0a7d5a', font: 'system', radius: 12, scheme: 'light' }, ...extra };
}

export interface Mounted {
  host: HTMLElement;
  root: ShadowRoot;
  submit: ReturnType<typeof vi.fn>;
  onDone: ReturnType<typeof vi.fn>;
  navigate: ReturnType<typeof vi.fn>;
  $: <T extends Element = HTMLElement>(sel: string) => T;
  $$: <T extends Element = HTMLElement>(sel: string) => T[];
}

export async function mount(
  def: PublicLeadForm = definition(),
  result: LeadFormSubmitResult | (() => Promise<LeadFormSubmitResult>) = { ok: true, status: 'received', qualified: null },
  over: Partial<MountLeadFormOptions> = {},
): Promise<Mounted> {
  const host = document.createElement('div');
  document.body.append(host);
  const submit = vi.fn(async (_body: LeadFormSubmission) => (typeof result === 'function' ? result() : result));
  const onDone = vi.fn();
  const navigate = vi.fn();
  const handle = mountLeadForm(host, { definition: def, submit, onDone, navigate, ...over });
  await handle.ready;
  const root = host.shadowRoot!;
  return {
    host,
    root,
    submit,
    onDone,
    navigate,
    $: (sel) => {
      const el = root.querySelector(sel);
      if (!el) throw new Error(`not found: ${sel}`);
      return el as never;
    },
    $$: (sel) => Array.from(root.querySelectorAll(sel)) as never,
  };
}

export function type(el: HTMLInputElement | HTMLTextAreaElement, value: string): void {
  el.value = value;
  el.dispatchEvent(new Event('input', { bubbles: true }));
}

export function pick(el: HTMLInputElement | HTMLSelectElement, value?: string): void {
  if (el instanceof HTMLSelectElement) el.value = value ?? '';
  else el.checked = true;
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

export const flush = async (): Promise<void> => {
  for (let i = 0; i < 5; i += 1) await new Promise((r) => setTimeout(r, 0));
};

export function submitForm(m: Mounted): void {
  m.$<HTMLFormElement>('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
}

/** Fill every field of `allTypesContent` with valid answers. */
export function fillAll(m: Mounted): void {
  type(m.$('input[name="name"]'), 'Ana  Pérez');
  type(m.$('input[name="phone"]'), '912345678');
  type(m.$('input[name="email"]'), 'ana@correo.cl');
  type(m.$('input[name="q:q_short"]'), ' Maipú ');
  type(m.$('textarea[name="q:q_long"]'), 'Me duele una muela.');
  type(m.$('input[name="q:q_num"]'), '1.500');
  const date = m.$<HTMLInputElement>('input[name="q:q_date"]');
  date.value = '2026-12-24';
  date.dispatchEvent(new Event('change', { bubbles: true }));
  pick(m.$('[data-field="q:q_single"] input[value="Ortodoncia"]'));
  pick(m.$('[data-field="q:q_multi"] input[value="Noche"]'));
  pick(m.$('[data-field="q:q_multi"] input[value="Mañana"]'));
  pick(m.$('select[name="q:q_drop"]'), 'Providencia');
  pick(m.$('[data-field="q:q_yes"] input[value="yes"]'));
  pick(m.$('input[name="consent"]'));
}
