// THE WIRE CONTRACT of the standalone lead form (embed#53) with vitrina-app's
// public doors (app#10805). Every shape the browser reads from or sends to the
// API lives in THIS file, so a change agreed with the app is one edit here.
//
//   GET  {apiBaseUrl}/public/forms/{public_id}               → PublicLeadForm
//   POST {apiBaseUrl}/public/forms/{public_id}/submissions   ← LeadFormSubmission
//                                                            → LeadFormSubmitAnswer
//
// No key: the doors are public and origin-gated per form (`allowed_origins`).
// `credentials: 'omit'` on both calls: no cookie of the host page or of the API
// travels. Everything read here is treated as hostile: coerced, capped, and
// only ever painted with textContent.

export type LeadFormQuestionType =
  | 'short_text'
  | 'long_text'
  | 'number'
  | 'date'
  | 'single_choice'
  | 'multiple_choice'
  | 'dropdown'
  | 'yes_no';

export const QUESTION_TYPES: readonly LeadFormQuestionType[] = [
  'short_text',
  'long_text',
  'number',
  'date',
  'single_choice',
  'multiple_choice',
  'dropdown',
  'yes_no',
];

export interface LeadFormQuestion {
  id: string;
  type: LeadFormQuestionType;
  label: string;
  required?: boolean;
  /** `single_choice`, `multiple_choice`, `dropdown`: the options, as shown and as sent. */
  options?: string[];
  /** Text types and `number`: the grey example inside the box. */
  placeholder?: string | null;
  /** A line under the label. */
  help?: string | null;
  /** `number` only: inclusive bounds. */
  min?: number | null;
  max?: number | null;
}

/** The form's own look; each value beats the workspace brand. Custom CSS: slice S11 (embed#56). */
export interface LeadFormLook {
  accent?: string | null;
  /** Button and field corner, px (0–32). */
  radius?: number | null;
  scheme?: 'light' | 'dark' | null;
  custom_css?: string | null;
}

/** The published content of one form version (`lead_form_version.content`, answer key removed). */
export interface LeadFormContent {
  title: string;
  intro?: string | null;
  email: 'required' | 'optional' | 'hidden';
  questions: LeadFormQuestion[];
  consent: { mode: 'notice' | 'checkbox'; text: string; version: string };
  submit_label?: string | null;
  /** `steps` lands with embed#55; until then it renders as `single`. */
  mode?: 'single' | 'steps';
  success_message?: string | null;
  not_qualified_message?: string | null;
  redirect_url?: string | null;
  look?: LeadFormLook | null;
}

/** The workspace brand tokens served with the form. */
export interface LeadFormBrand {
  accent?: string | null;
  /** A widget font key (`system`, `dmSans`, `poppins`, …); unknown = system. */
  font?: string | null;
  radius?: number | null;
  scheme?: 'light' | 'dark' | null;
}

/** `GET /public/forms/{public_id}` (200). */
export interface PublicLeadForm {
  public_id: string;
  /** The `lead_form_version` id rendered; sent back with the submission. */
  version_id: string;
  content: LeadFormContent;
  brand?: LeadFormBrand | null;
}

/** One ad touch, as website-leads already accepts it. */
export type LeadFormTouch = Partial<
  Record<
    | 'utm_source'
    | 'utm_medium'
    | 'utm_campaign'
    | 'utm_content'
    | 'utm_term'
    | 'utm_id'
    | 'fbclid'
    | 'gclid'
    | 'anonymous_id'
    | 'fbp'
    | 'fbc',
    string
  >
>;

/**
 * Answers by question id; only answered questions are present.
 * text types → trimmed string; `number` → canonical decimal string («1500», «2.5»);
 * `date` → `YYYY-MM-DD`; `single_choice`/`dropdown` → one option;
 * `multiple_choice` → options in the form's order; `yes_no` → `'yes'` | `'no'`.
 */
export type LeadFormAnswers = Record<string, string | string[]>;

/** `POST /public/forms/{public_id}/submissions` body. */
export interface LeadFormSubmission {
  version_id: string;
  name: string;
  /** E.164. */
  phone: string;
  email?: string;
  answers: LeadFormAnswers;
  /** Notice mode: sending is the consent. Checkbox mode: the ticked box. */
  consent: { granted: true; text_version: string; source_url: string };
  /** The honeypot's content; present only when a bot filled it. */
  hp_website?: string;
  attribution?: { first_touch?: LeadFormTouch; last_touch?: LeadFormTouch };
  /** uuid v4 minted once per form view: a retry of the same view is one lead. */
  source_ref: string;
  /** uuid v4 minted once per form view: the lead flow id. */
  event_id: string;
}

/** The 2xx answer of the submit door. `qualified` is null when the form has no qualifying question. */
export interface LeadFormSubmitAnswer {
  status: 'received' | 'duplicate';
  qualified: boolean | null;
}

/**
 * What a submit (the default POST or a host's `submit` adapter) resolves to.
 * `invalid` = 422 `{ error: 'invalid_submission', fields?: string[] }` where a
 * field is `name` | `phone` | `email` | `consent` | `q:<question id>`.
 */
export type LeadFormSubmitResult =
  | ({ ok: true } & LeadFormSubmitAnswer)
  | { ok: false; reason: 'invalid'; fields: string[] }
  | { ok: false; reason: 'unavailable' };

// ---------------------------------------------------------------------------
// Parsing (the served JSON is untrusted)

const MAX_QUESTIONS = 8;
const MAX_OPTIONS = 30;

const str = (v: unknown, max: number): string => (typeof v === 'string' ? v.trim().slice(0, max) : '');
/** The longest custom CSS drawn (the app stores at most 20 000 characters). */
export const CUSTOM_CSS_MAX = 20_000;
const optStr = (v: unknown, max: number): string | null => str(v, max) || null;
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const scheme = (v: unknown): 'light' | 'dark' | null => (v === 'light' || v === 'dark' ? v : null);
const obj = (v: unknown): Record<string, unknown> | null =>
  typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : null;

function parseQuestion(raw: unknown): LeadFormQuestion | null {
  const q = obj(raw);
  if (!q) return null;
  const type = q.type as LeadFormQuestionType;
  const id = str(q.id, 64);
  const label = str(q.label, 200);
  if (!id || !label || !QUESTION_TYPES.includes(type)) return null;
  const out: LeadFormQuestion = { id, type, label, required: q.required === true };
  if (Array.isArray(q.options)) {
    const options: string[] = [];
    for (const raw of q.options) {
      const o = str(raw, 120);
      if (o && !options.includes(o) && options.length < MAX_OPTIONS) options.push(o);
    }
    out.options = options;
  }
  out.placeholder = optStr(q.placeholder, 120);
  out.help = optStr(q.help, 300);
  out.min = num(q.min);
  out.max = num(q.max);
  return out;
}

/** The served form, coerced; null when it is not a usable form. */
export function parsePublicLeadForm(raw: unknown): PublicLeadForm | null {
  const r = obj(raw);
  const c = obj(r?.content);
  if (!r || !c) return null;
  const versionId = str(r.version_id, 100);
  const title = str(c.title, 200);
  const consent = obj(c.consent);
  if (!versionId || !consent) return null;
  const email = c.email === 'required' || c.email === 'hidden' ? c.email : 'optional';
  const questions = (Array.isArray(c.questions) ? c.questions : [])
    .map(parseQuestion)
    .filter((q): q is LeadFormQuestion => q !== null)
    .slice(0, MAX_QUESTIONS);
  const look = obj(c.look);
  const brand = obj(r.brand);
  return {
    public_id: str(r.public_id, 64),
    version_id: versionId,
    content: {
      title,
      intro: optStr(c.intro, 1000),
      email,
      questions,
      consent: {
        mode: consent.mode === 'checkbox' ? 'checkbox' : 'notice',
        text: str(consent.text, 1500),
        version: str(consent.version, 100),
      },
      submit_label: optStr(c.submit_label, 60),
      mode: c.mode === 'steps' ? 'steps' : 'single',
      success_message: optStr(c.success_message, 1000),
      not_qualified_message: optStr(c.not_qualified_message, 1000),
      redirect_url: optStr(c.redirect_url, 2000),
      look: look
        ? {
            accent: optStr(look.accent, 64),
            radius: num(look.radius),
            scheme: scheme(look.scheme),
            // Sanitized by the app (vitrina-app#10810) and drawn inside the shadow
            // root only (embed#56); a blank value is none.
            custom_css: typeof look.custom_css === 'string' && look.custom_css.trim() ? look.custom_css.slice(0, CUSTOM_CSS_MAX) : null,
          }
        : null,
    },
    brand: brand
      ? { accent: optStr(brand.accent, 64), font: optStr(brand.font, 40), radius: num(brand.radius), scheme: scheme(brand.scheme) }
      : null,
  };
}

// ---------------------------------------------------------------------------
// HTTP

const formUrl = (apiBaseUrl: string, publicId: string): string =>
  `${apiBaseUrl.replace(/\/+$/, '')}/public/forms/${encodeURIComponent(publicId)}`;

/** Read the published form; null on any failure (unknown, unpublished, network, malformed). */
export async function fetchLeadForm(apiBaseUrl: string, publicId: string): Promise<PublicLeadForm | null> {
  try {
    const res = await fetch(formUrl(apiBaseUrl, publicId), {
      method: 'GET',
      credentials: 'omit',
      cache: 'no-cache',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;
    const form = parsePublicLeadForm(await res.json());
    if (form && !form.public_id) form.public_id = publicId;
    return form;
  } catch {
    return null;
  }
}

/** Send one submission. Never throws. */
export async function postLeadFormSubmission(
  apiBaseUrl: string,
  publicId: string,
  body: LeadFormSubmission,
): Promise<LeadFormSubmitResult> {
  try {
    const res = await fetch(`${formUrl(apiBaseUrl, publicId)}/submissions`, {
      method: 'POST',
      credentials: 'omit',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(body),
    });
    let json: Record<string, unknown> | null = null;
    try {
      json = obj(await res.json());
    } catch {
      /* empty or non-JSON body */
    }
    if (res.ok) {
      return {
        ok: true,
        status: json?.status === 'duplicate' ? 'duplicate' : 'received',
        qualified: typeof json?.qualified === 'boolean' ? json.qualified : null,
      };
    }
    if (res.status === 422) {
      const fields = Array.isArray(json?.fields)
        ? (json!.fields as unknown[]).filter((f): f is string => typeof f === 'string').slice(0, 20)
        : [];
      return { ok: false, reason: 'invalid', fields };
    }
    return { ok: false, reason: 'unavailable' };
  } catch {
    return { ok: false, reason: 'unavailable' };
  }
}
