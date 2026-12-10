// `mountLeadForm`: the standalone lead form (embed#53), drawn in a shadow root
// on any element. Three ways in, one component (decision W2):
//   - the one-line script (`lead-form.global.js`, auto-mounts on [data-vitrina-form]);
//   - npm (`mountLeadForm(el, { formId, apiBaseUrl })`, embed#54);
//   - a host that already holds the definition and its own submit (the
//     template, vitrina-template#136): `{ definition, submit }`, no fetch.
//
// Shape of the controller: the fields are built once as FieldViews
// (`fields.ts`), the rules are pure (`validate.ts`), and a LAYOUT arranges the
// views. `single` appends them all; `steps` (embed#55, `steps.ts`) shows one
// question per screen, then the contact fields, and validates each screen on
// «Siguiente»; both send through the same submit below, so the body is the same.
//
// Never throws into the host page: a bad definition, a dead network, a host
// callback that throws — each ends in a message inside the form, never an
// exception on the page.

import { inlineChildren, titleChildren } from './text';
import { validateHttpUrl } from '../theme';
import { captureFormClick, leadFormAttribution } from './attribution';
import { COPY } from './copy';
import { consentField, emailField, h, nameField, phoneField, questionField, type FieldContext, type FieldView } from './fields';
import { stepsLayout, type Arrangement } from './steps';
import { BASE_CSS, CARD_CSS, TEXT_CSS, customCssText, hostVarsCss, loadBrandFont, resolveLook } from './styles';
import { EMPTY_VALUES, checkLead, fieldOrder, renderableQuestions, type FieldErrors, type FieldKey, type LeadFormValues } from './validate';
import {
  fetchLeadForm,
  parsePublicLeadForm,
  postLeadFormSubmission,
  type LeadFormContent,
  type LeadFormSubmission,
  type LeadFormSubmitResult,
  type PublicLeadForm,
} from './wire';

export interface LeadFormDone {
  status: 'received' | 'duplicate';
  qualified: boolean | null;
  /** Which message the visitor saw. */
  shown: 'success' | 'not_qualified';
  /** The redirect the form was sent to, or null. */
  redirect: string | null;
}

export interface MountLeadFormOptions {
  /** The form's public id (`fm_…`): fetched from `apiBaseUrl`. */
  formId?: string;
  /** The served form, already in hand: drawn without a fetch. */
  definition?: PublicLeadForm;
  /** e.g. `https://api.vitrinadev.com/api/v1`. Needed unless `definition` + `submit` are both given. */
  apiBaseUrl?: string;
  /** Replaces the default POST (a host that submits through its own server). */
  submit?: (body: LeadFormSubmission) => Promise<LeadFormSubmitResult>;
  onDone?: (done: LeadFormDone) => void;
  /** How a redirect is followed (default `location.assign`). */
  navigate?: (url: string) => void;
  /** Drawn inside Vitrina's frame page: an intro link to `#…` or `/…` stays text (it would open on the API host). */
  inFrame?: boolean;
}

export interface LeadFormHandle {
  /** Resolves true once the form is drawn, false when it could not be. */
  ready: Promise<boolean>;
  destroy(): void;
}

type Phase = 'idle' | 'sending' | 'sent' | 'failed';

/** What a layout is handed: the built fields and the controller's parts. */
interface LayoutInput {
  form: HTMLFormElement;
  content: LeadFormContent;
  views: FieldView[];
  honeypot: HTMLElement;
  alert: HTMLElement;
  button: HTMLButtonElement;
  notice: HTMLElement | null;
  /** A restored draft's screen (steps). */
  start: number;
  check(keys: FieldKey[]): FieldErrors;
  announce(text: string): void;
  onStep(index: number): void;
}
type Layout = (input: LayoutInput) => Arrangement;

const AUTO_ADVANCE_TYPES = ['single_choice', 'dropdown', 'yes_no'];

/** `single`: every field on one screen (the default). */
const single: Layout = ({ form, content, views, honeypot, alert, button, notice }) => {
  for (const v of views) form.append(v.root);
  form.append(honeypot, alert, button);
  if (notice) form.append(notice);
  return { order: fieldOrder(content), reveal() {}, submitting: () => true, setBusy() {}, destroy() {} };
};

/** `steps`: one question per screen, the contact fields last. No question: one screen. */
const steps: Layout = (input) => {
  const questions = input.views.filter((v) => v.key.startsWith('q:'));
  if (questions.length === 0) return single(input);
  const auto = new Set<FieldKey>(
    renderableQuestions(input.content)
      .filter((q) => AUTO_ADVANCE_TYPES.includes(q.type))
      .map((q) => `q:${q.id}` as const),
  );
  return stepsLayout({ ...input, questions, contact: input.views.filter((v) => !v.key.startsWith('q:')), autoAdvance: auto });
};

const LAYOUTS: Record<string, Layout> = { single, steps };

let instances = 0;

function uuid(): string {
  const c = globalThis.crypto;
  if (c && typeof c.randomUUID === 'function') return c.randomUUID();
  const b = new Uint8Array(16);
  if (c && typeof c.getRandomValues === 'function') c.getRandomValues(b);
  else for (let i = 0; i < 16; i += 1) b[i] = Math.floor(Math.random() * 256);
  b[6] = (b[6]! & 15) | 64;
  b[8] = (b[8]! & 63) | 128;
  const x = Array.from(b, (n) => n.toString(16).padStart(2, '0')).join('');
  return `${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20)}`;
}

const draftKey = (publicId: string): string => `vitrina:lead-form:draft:${publicId || 'inline'}`;

function readDraft(publicId: string): { values: LeadFormValues; step: number } | null {
  try {
    const raw = window.sessionStorage?.getItem(draftKey(publicId));
    if (!raw) return null;
    const v = JSON.parse(raw) as Partial<LeadFormValues>;
    const answers: Record<string, string | string[]> = {};
    if (v.answers && typeof v.answers === 'object' && !Array.isArray(v.answers)) {
      for (const [k, a] of Object.entries(v.answers)) {
        if (typeof a === 'string') answers[k] = a.slice(0, 2000);
        else if (Array.isArray(a)) answers[k] = a.filter((x): x is string => typeof x === 'string').slice(0, 30);
      }
    }
    const s = (x: unknown, max: number): string => (typeof x === 'string' ? x.slice(0, max) : '');
    const step = (v as { step?: unknown }).step;
    // Consent is given again on every visit, never restored.
    return {
      values: { name: s(v.name, 200), phone: s(v.phone, 40), email: s(v.email, 254), answers, consent: false },
      step: typeof step === 'number' && Number.isInteger(step) && step > 0 ? Math.min(step, 8) : 0,
    };
  } catch {
    return null;
  }
}

/** `step`: the screen a step-by-step form was on; absent on a single screen. */
function saveDraft(publicId: string, values: LeadFormValues, step?: number): void {
  try {
    const { consent: _c, ...keep } = values;
    void _c;
    window.sessionStorage?.setItem(draftKey(publicId), JSON.stringify(step === undefined ? keep : { ...keep, step }));
  } catch {
    /* storage blocked: the form is simply not restored on reload */
  }
}

function clearDraft(publicId: string): void {
  try {
    window.sessionStorage?.removeItem(draftKey(publicId));
  } catch {
    /* nothing to clear */
  }
}

function buildViews(ctx: FieldContext, content: LeadFormContent, inFrame: boolean): FieldView[] {
  const views: FieldView[] = [nameField(ctx), phoneField(ctx)];
  if (content.email !== 'hidden') views.push(emailField(ctx, content.email));
  for (const q of renderableQuestions(content)) views.push(questionField(ctx, q));
  if (content.consent.mode === 'checkbox') views.push(consentField(ctx, content.consent.text, inFrame));
  return views;
}

export function mountLeadForm(el: HTMLElement, options: MountLeadFormOptions): LeadFormHandle {
  const root = el.shadowRoot ?? el.attachShadow({ mode: 'open' });
  while (root.firstChild) root.removeChild(root.firstChild);
  const themeStyle = h('style');
  // Injection point for the per-form custom CSS (embed#56): filled after the
  // base and theme styles, inside the shadow root, from the sanitized value.
  const customStyle = h('style', { 'data-vf-custom': true });
  const card = h('div', { class: 'vf' });
  const live = h('p', { class: 'sr', role: 'status', 'aria-live': 'polite' });
  const baseStyle = h('style', { text: BASE_CSS });
  root.append(baseStyle, themeStyle, customStyle, card);
  themeStyle.textContent = hostVarsCss(resolveLook(null, null));
  let destroyed = false;
  let arrangement: Arrangement | null = null;

  const announce = (text: string): void => {
    live.textContent = text;
  };

  const unavailable = (): false => {
    card.replaceChildren(h('p', { class: 'note', text: COPY.unavailable }), live);
    return false;
  };

  const draw = (def: PublicLeadForm): true => {
    const { content } = def;
    const publicId = def.public_id || options.formId || '';
    const look = resolveLook(def.brand, content.look);
    themeStyle.textContent = hostVarsCss(look);
    // Custom CSS (embed#56): left empty when the form has none, as in 0.30.0.
    const custom = customCssText(content.look?.custom_css);
    if (custom) customStyle.textContent = custom;
    loadBrandFont(def.brand);
    captureFormClick(window);

    const draft = readDraft(publicId);
    const values: LeadFormValues = draft?.values ?? { ...EMPTY_VALUES, answers: {} };
    // One source_ref + event_id per form VIEW: a retry after a failure reuses them.
    const ids = { source_ref: uuid(), event_id: uuid() };
    let phase: Phase = 'idle';
    let tried = false;
    // Steps: the fields of the screens already checked keep showing their errors live.
    const checked = new Set<FieldKey>();
    let step: number | undefined;
    let arr: Arrangement | null = null;

    const form = h('form', { novalidate: true });
    const alert = h('div', { class: 'alert', role: 'alert', hidden: true }, h('p', {}, h('b', { text: COPY.failTitle }), COPY.failText));
    const button = h('button', { class: 'submit', type: 'submit', text: content.submit_label || COPY.submit });
    const honeypot = h('input', { type: 'text', name: 'hp_website', tabindex: -1, autocomplete: 'off' });

    const setPhase = (next: Phase): void => {
      phase = next;
      const busy = next === 'sending' || next === 'sent';
      button.disabled = busy;
      arr?.setBusy(busy);
      form.setAttribute('aria-busy', busy ? 'true' : 'false');
      alert.hidden = next !== 'failed';
      button.textContent = busy ? COPY.sending : next === 'failed' ? COPY.retry : content.submit_label || COPY.submit;
    };

    let views: FieldView[] = [];
    const applyErrors = (errors: FieldErrors): void => {
      for (const v of views) v.setError(errors[v.key]);
    };
    const focusFirst = (errors: FieldErrors): void => {
      const first = (arr?.order ?? fieldOrder(content)).find((k) => errors[k]);
      if (first) arr?.reveal(first);
      views.find((v) => v.key === first)?.focusEl.focus();
    };
    const shownErrors = (): FieldErrors => {
      const check = checkLead(content, values);
      if (check.ok) return {};
      if (tried) return check.errors;
      const out: FieldErrors = {};
      for (const k of checked) if (check.errors[k]) out[k] = check.errors[k];
      return out;
    };

    const ctx: FieldContext = {
      uid: `vf${(instances += 1)}`,
      values,
      changed: () => {
        saveDraft(publicId, values, step);
        if (tried || checked.size > 0) applyErrors(shownErrors());
        if (phase === 'failed') setPhase('idle');
      },
    };
    views = buildViews(ctx, content, options.inFrame === true);
    const layout = LAYOUTS[content.mode ?? 'single'] ?? single;
    // The single-screen default look (2026-12-09): the card stylesheet, in the
    // base style. Steps mode keeps its own markup and styles untouched.
    // A steps form with no question is drawn as a single screen (0.29.0), so it takes the card too.
    if (layout === single || renderableQuestions(content).length === 0) {
      card.classList.add('card');
      baseStyle.textContent = BASE_CSS + CARD_CSS;
    }
    // The first screen of a restored draft: its saved one, or the first question left unanswered before it.
    let start = draft?.step ?? 0;
    const draftCheck = checkLead(content, values);
    if (!draftCheck.ok) {
      const firstBad = renderableQuestions(content).findIndex((q) => draftCheck.errors[`q:${q.id}`]);
      if (firstBad >= 0) start = Math.min(start, firstBad);
    }
    arr = layout({
      form,
      content,
      views,
      // Honeypot: off screen, out of the tab order; a human never fills it.
      honeypot: h('div', { class: 'hp', 'aria-hidden': 'true' }, h('label', {}, COPY.honeypotLabel, honeypot)),
      alert,
      button,
      notice: content.consent.mode === 'notice' && content.consent.text ? h('p', { class: 'note', text: content.consent.text }) : null,
      start,
      check: (keys) => {
        for (const k of keys) checked.add(k);
        const errors = shownErrors();
        applyErrors(errors);
        return errors;
      },
      announce,
      onStep: (i) => {
        step = i;
        saveDraft(publicId, values, step);
      },
    });
    arrangement = arr;
    // A step-by-step form remembers its screen with the draft from the first keystroke.
    const questionCount = renderableQuestions(content).length;
    if (layout === steps && questionCount > 0) step = Math.min(start, questionCount);

    const finish = (result: { status: 'received' | 'duplicate'; qualified: boolean | null }): void => {
      const alt = result.qualified === false ? content.not_qualified_message || null : null;
      const redirect = alt ? null : validateHttpUrl(content.redirect_url ?? null);
      const message = alt ?? (content.success_message || COPY.successDefault);
      const done = h('div', { class: 'done', tabindex: -1 }, h('p', { text: message }));
      form.replaceWith(done);
      announce(message);
      try {
        done.focus();
      } catch {
        /* not focusable in this environment */
      }
      const detail: LeadFormDone = { status: result.status, qualified: result.qualified, shown: alt ? 'not_qualified' : 'success', redirect };
      try {
        options.onDone?.(detail);
      } catch {
        /* a host callback never breaks the form */
      }
      try {
        el.dispatchEvent(new CustomEvent('vitrina-form:done', { bubbles: true, composed: true, detail: { public_id: publicId, ...detail } }));
      } catch {
        /* no CustomEvent: nothing to tell */
      }
      if (redirect) {
        try {
          (options.navigate ?? ((u: string) => window.location.assign(u)))(redirect);
        } catch {
          /* the inline message stays */
        }
      }
    };

    const onSubmit = async (): Promise<void> => {
      if (phase === 'sending' || phase === 'sent') return;
      if (arr && !arr.submitting()) return;
      tried = true;
      const check = checkLead(content, values);
      if (!check.ok) {
        applyErrors(check.errors);
        const n = Object.keys(check.errors).length;
        announce(n === 1 ? COPY.statusOneBad : COPY.statusManyBad(n));
        focusFirst(check.errors);
        return;
      }
      applyErrors({});
      setPhase('sending');
      announce(COPY.statusSending);
      const attribution = leadFormAttribution(window);
      const hp = honeypot.value.trim();
      const body: LeadFormSubmission = {
        version_id: def.version_id,
        name: check.lead.name,
        phone: check.lead.phone,
        ...(check.lead.email ? { email: check.lead.email } : {}),
        answers: check.lead.answers,
        consent: { granted: true, text_version: content.consent.version, source_url: String(window.location.href).slice(0, 2000) },
        ...(hp ? { hp_website: hp.slice(0, 500) } : {}),
        ...(attribution ? { attribution } : {}),
        source_ref: ids.source_ref,
        event_id: ids.event_id,
      };
      let result: LeadFormSubmitResult;
      try {
        if (options.submit) result = await options.submit(body);
        else if (options.apiBaseUrl && publicId) result = await postLeadFormSubmission(options.apiBaseUrl, publicId, body);
        else result = { ok: false, reason: 'unavailable' };
      } catch {
        result = { ok: false, reason: 'unavailable' };
      }
      if (destroyed) return;
      if (result.ok) {
        clearDraft(publicId);
        setPhase('sent');
        finish(result);
        return;
      }
      if (result.reason === 'invalid') {
        const order = fieldOrder(content);
        const errors: FieldErrors = {};
        for (const f of result.fields) if ((order as string[]).includes(f)) errors[f as FieldKey] = COPY.errServerField;
        if (Object.keys(errors).length > 0) {
          setPhase('idle');
          applyErrors(errors);
          announce(COPY.statusServerBad);
          focusFirst(errors);
          return;
        }
      }
      setPhase('failed');
      announce('');
    };

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      void onSubmit();
    });

    const title = content.title ? titleChildren(content.title) : [];
    const intro = content.intro ? inlineChildren(content.intro, { inFrame: options.inFrame === true }) : [];
    if ([...title, ...intro].some((n) => n.nodeType === 1) && !baseStyle.textContent?.includes(TEXT_CSS)) baseStyle.textContent += TEXT_CSS;
    card.replaceChildren(
      // The template's text rules (0.31.2): the title's one `*accent*`, the
      // intro's bold, italic and links. Text nodes only (lead-form/text.ts).
      ...(title.length ? [h('h2', {}, ...title)] : []),
      ...(intro.length ? [h('p', { class: 'intro' }, ...intro)] : []),
      form,
      live,
    );
    setPhase('idle');
    return true;
  };

  const ready = (async (): Promise<boolean> => {
    try {
      let def: PublicLeadForm | null = null;
      if (options.definition) def = parsePublicLeadForm(options.definition);
      else if (options.formId && options.apiBaseUrl) def = await fetchLeadForm(options.apiBaseUrl, options.formId);
      if (destroyed) return false;
      return def ? draw(def) : unavailable();
    } catch {
      return destroyed ? false : unavailable();
    }
  })();

  return {
    ready,
    destroy() {
      destroyed = true;
      arrangement?.destroy();
      while (root.firstChild) root.removeChild(root.firstChild);
    },
  };
}
