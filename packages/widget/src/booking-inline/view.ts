// The inline booking painter: a SECOND view over the booking state machine
// (booking-controller.ts). booking-ui.ts paints that machine as an overlay in
// the chat panel; this paints it as a block in a car's page: intro, a strip of
// days, the hours of the chosen day, the short form in place, the summary, the
// confirmation.
//
// PRESENTATION ONLY, the same split as booking-ui.ts: this module reads a
// BookingViewState and reports intents through BookingCallbacks. It decides no
// step, holds no availability and makes no call.
//
// XSS SAFETY, the same rule too: every node is built with createElement /
// createElementNS and text reaches the DOM as text nodes. No innerHTML, no
// eval, no remote asset. A visit is addressed by its opaque session `ref`; the
// `bkt_` management token never enters this file.
//
// NOTHING THAT HOLDS FOCUS IS REBUILT WHILE IT HOLDS IT. The strip, the hour
// chips and the form are built once per data change and patched in place
// otherwise, so arrow keys, a typed character or a repaint never move the caret
// or drop the focus ring.

import { formatDayLong } from '../booking-ui';
import type { BookingCallbacks, BookingStep, BookingViewState, BookingVisitView } from '../booking-ui';
import type { InlineTranslate, StringKey, Translate } from '../i18n';
import type { WidgetLocale } from '../types';

export interface InlineViewOptions {
  getT(): Translate;
  getIT(): InlineTranslate;
  getLocale(): WidgetLocale;
  callbacks: BookingCallbacks;
  /** The car's title, or null for a general visit. */
  getVehicleLabel(): string | null;
  /** Whether a chat widget is on the page to hand the visitor to. */
  hasChat(): boolean;
  /**
   * The coordination state's contact paths besides the chat: a wa.me link with
   * the car-naming draft, and the dealership's phone. Both null ⇒ the message alone.
   */
  getCoordinationContact(): { whatsappHref: string | null; phone: string | null };
  onOpenVisits(): void;
  onBackToAgenda(): void;
  /** «Cancelar visita» on the confirmation. */
  onCancelBooked(): void;
}

export interface InlineView {
  readonly root: HTMLElement;
  render(state: BookingViewState): void;
  /** The keyring's count, for the «Mis visitas (n)» link. */
  setVisits(info: { hasBookings: boolean; upcoming: number }): void;
  /** Repaint with the last state (the car, the language or the chat changed). */
  refresh(): void;
  destroy(): void;
}

type Screen = 'picker' | 'resumen' | 'ok' | 'mis' | 'cancelar' | 'cancelado';
type PickerMode = 'skeleton' | 'ready' | 'failed' | 'notConfigured' | 'empty' | 'coordination';

const INTL_LOCALE: Record<WidgetLocale, string> = { es: 'es-CL', en: 'en-US' };
const SVG_NS = 'http://www.w3.org/2000/svg';
const LOOKS_LIKE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** The server's own floor for a phone (`phoneField.min(5)`). */
const MIN_PHONE_LENGTH = 5;
const SKELETON_DAYS = 14;
const SKELETON_HOURS = 6;

const APPT_STATUS_STRING: Record<string, StringKey> = {
  scheduled: 'statusScheduled',
  confirmed: 'statusScheduled',
  cancelled: 'statusCancelled',
  canceled: 'statusCancelled',
  completed: 'statusCompleted',
};

let instances = 0;

function h(tag: string, className?: string, text?: string): HTMLElement {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function button(className: string, text?: string): HTMLButtonElement {
  const node = document.createElement('button');
  node.type = 'button';
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function icon(paths: string[], strokeWidth = '2'): SVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', strokeWidth);
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  for (const d of paths) {
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', d);
    svg.appendChild(path);
  }
  return svg;
}
const chevronIcon = (): SVGElement => icon(['M15 5l-7 7 7 7']);
const checkIcon = (): SVGElement => icon(['M4 12.5l5.2 5.2L20 7'], '2.4');
const calendarIcon = (): SVGElement =>
  icon(['M7 3v3M17 3v3M4 9h16', 'M6 5h12a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z']);
const alertIcon = (): SVGElement => icon(['M12 8v5M12 16.5v.5', 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z']);

function screenOf(step: BookingStep): Screen {
  if (step === 'resumen' || step === 'ok' || step === 'mis' || step === 'cancelar' || step === 'cancelado') return step;
  return 'picker';
}

/** "mar" / "22" / "dic" for a 'YYYY-MM-DD' key, in the chrome language. */
function dayParts(key: string, locale: WidgetLocale): { weekday: string; day: string; month: string } {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (!m) return { weekday: '', day: key, month: '' };
  const date = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12));
  const part = (opts: Intl.DateTimeFormatOptions): string => {
    try {
      // Some locales abbreviate with a full stop ("dic."); the tile has no room for it.
      return new Intl.DateTimeFormat(INTL_LOCALE[locale], { ...opts, timeZone: 'UTC' }).format(date).replace(/\./g, '');
    } catch {
      return '';
    }
  };
  return { weekday: part({ weekday: 'short' }), day: String(Number(m[3])), month: part({ month: 'short' }) || m[2]! };
}

/** `template` with `{name}` drawn as a <strong>; the rest as text. */
function fillStrong(target: HTMLElement, template: string, name: string, value: string): void {
  const marker = `{${name}}`;
  const at = template.indexOf(marker);
  if (at < 0) {
    target.textContent = template;
    return;
  }
  const strong = h('strong', undefined, value);
  target.replaceChildren(
    document.createTextNode(template.slice(0, at)),
    strong,
    document.createTextNode(template.slice(at + marker.length)),
  );
}

export function createInlineView(opts: InlineViewOptions): InlineView {
  const { callbacks } = opts;
  const t = (key: StringKey): string => opts.getT()(key);
  const it: InlineTranslate = (key, vars) => opts.getIT()(key, vars);
  const locale = (): WidgetLocale => opts.getLocale();
  const uid = `vb${(instances += 1)}`;

  const offs: Array<() => void> = [];
  function on(target: EventTarget, type: string, handler: EventListener, options?: AddEventListenerOptions): void {
    target.addEventListener(type, handler, options);
    offs.push(() => target.removeEventListener(type, handler, options));
  }

  // --- Skeleton of the block (built once) -----------------------------------
  const root = h('div', 'vb-root');
  const vb = h('div', 'vb');
  vb.setAttribute('role', 'group');
  root.appendChild(vb);

  const intro = h('p', 'vb-intro');
  const live = h('div', 'vb-sr');
  live.setAttribute('role', 'status');
  live.setAttribute('aria-live', 'polite');

  // Picker: alert, stage (days + hours, or a dead-end panel), form, footer.
  const pickerScreen = h('div', 'vb-screen');
  const pickerAlert = h('div', 'vb-alert');
  pickerAlert.setAttribute('role', 'alert');
  pickerAlert.hidden = true;

  const stage = h('div', 'vb-stage');
  const daySection = h('div', 'vb-section');
  const dayLabel = h('div', 'vb-label');
  const dayLabelText = h('span', 'vb-label-text');
  dayLabelText.id = `${uid}-day`;
  const stripNav = h('div', 'vb-strip-nav');
  stripNav.setAttribute('aria-hidden', 'true');
  stripNav.hidden = true;
  const prevBtn = button('vb-navbtn');
  prevBtn.dataset.dir = 'prev';
  prevBtn.tabIndex = -1;
  prevBtn.appendChild(chevronIcon());
  const nextBtn = button('vb-navbtn');
  nextBtn.dataset.dir = 'next';
  nextBtn.tabIndex = -1;
  nextBtn.appendChild(chevronIcon());
  stripNav.append(prevBtn, nextBtn);
  dayLabel.append(dayLabelText, stripNav);
  const strip = h('div', 'vb-strip');
  strip.setAttribute('role', 'radiogroup');
  strip.setAttribute('aria-labelledby', dayLabelText.id);
  daySection.append(dayLabel, strip);

  const hourSection = h('div', 'vb-section');
  const hourLabel = h('div', 'vb-label');
  const hourLabelText = h('span', 'vb-label-text');
  const hourLabelMain = h('span');
  const hourLabelAside = h('span', 'vb-label-aside');
  hourLabelText.append(hourLabelMain, hourLabelAside);
  hourLabel.appendChild(hourLabelText);
  const hours = h('div', 'vb-hours');
  hours.setAttribute('role', 'radiogroup');
  hourSection.append(hourLabel, hours);

  const statePanel = h('div', 'vb-state');
  statePanel.hidden = true;
  stage.append(daySection, hourSection, statePanel);

  // The form: built ONCE. A repaint fires on every keystroke.
  const form = document.createElement('form');
  form.className = 'vb-form';
  form.noValidate = true;
  form.hidden = true;
  const whenLine = h('p', 'vb-when');
  const fields = h('div', 'vb-fields');

  interface Field {
    wrap: HTMLElement;
    label: HTMLLabelElement;
    input: HTMLInputElement;
    error: HTMLElement;
  }
  function field(name: string, type: string, autocomplete: string, inputMode?: string): Field {
    const wrap = h('div', 'vb-field');
    const label = document.createElement('label');
    const input = document.createElement('input');
    input.className = 'vb-input';
    input.type = type;
    input.name = name;
    input.id = `${uid}-${name}`;
    input.autocomplete = autocomplete as AutoFill;
    if (inputMode) input.inputMode = inputMode;
    label.htmlFor = input.id;
    const error = h('div', 'vb-err');
    error.id = `${uid}-${name}-err`;
    error.hidden = true;
    wrap.append(label, input, error);
    return { wrap, label, input, error };
  }
  const nameField = field('name', 'text', 'name');
  nameField.input.maxLength = 200;
  nameField.input.required = true;
  const phoneField = field('phone', 'tel', 'tel', 'tel');
  phoneField.input.maxLength = 40;
  phoneField.input.required = true;
  const emailField = field('email', 'email', 'email', 'email');
  emailField.input.maxLength = 254;
  emailField.wrap.dataset.wide = '1';
  fields.append(nameField.wrap, phoneField.wrap, emailField.wrap);

  const consentWrap = h('div', 'vb-consent-wrap');
  const consentLabel = document.createElement('label');
  consentLabel.className = 'vb-consent';
  const consentInput = document.createElement('input');
  consentInput.type = 'checkbox';
  consentInput.className = 'vb-check';
  consentInput.id = `${uid}-consent`;
  consentInput.required = true;
  const consentText = h('span');
  consentLabel.htmlFor = consentInput.id;
  consentLabel.append(consentInput, consentText);
  const consentError = h('div', 'vb-err');
  consentError.id = `${uid}-consent-err`;
  consentError.hidden = true;
  const privacyNote = h('p', 'vb-note');
  consentWrap.append(consentLabel, consentError, privacyNote);

  const formActions = h('div', 'vb-actions');
  const continueBtn = document.createElement('button');
  continueBtn.type = 'submit';
  continueBtn.className = 'vb-btn';
  continueBtn.dataset.variant = 'primary';
  formActions.appendChild(continueBtn);
  form.append(whenLine, fields, consentWrap, formActions);

  const foot = h('div', 'vb-foot');
  foot.hidden = true;
  const visitsLink = button('vb-link');
  visitsLink.dataset.quiet = '1';
  foot.appendChild(visitsLink);

  pickerScreen.append(pickerAlert, stage, form, foot);

  // Summary / confirmation / visits: a body rebuilt per data change, and
  // PERSISTENT actions under it, so a repaint never takes the focus off a CTA.
  const auxScreen = h('div', 'vb-aux');
  auxScreen.hidden = true;
  const auxBody = h('div', 'vb-screen');
  const auxAlert = h('div', 'vb-alert');
  auxAlert.setAttribute('role', 'alert');
  auxAlert.hidden = true;
  const auxActions = h('div', 'vb-actions');
  const btnA = button('vb-btn');
  const btnB = button('vb-btn');
  const linkC = button('vb-link');
  linkC.dataset.quiet = '1';
  auxActions.append(btnA, btnB, linkC);
  auxScreen.append(auxBody, auxAlert, auxActions);

  vb.append(intro, live, pickerScreen, auxScreen);

  // --- View memory -----------------------------------------------------------
  let current: BookingViewState | null = null;
  let chip = { hasBookings: false, upcoming: 0 };
  let lastScreen: Screen | null = null;
  let lastSubmitting = false;
  let lastSelectedDay: string | null = null;
  let stripSig = '';
  let hoursSig = '';
  let panelSig = '';
  let auxSig = '';
  /** Bumped when a confirm fails on the summary: its Turnstile token is spent. */
  let failures = 0;
  let announcedOnce = false;
  let focusAfterLoad = false;
  let introSig = '';
  let destroyed = false;

  /** The focused node when it is ours, else null. */
  function activeNode(): Element | null {
    try {
      const active = (root.getRootNode() as Document | ShadowRoot).activeElement;
      return active && root.contains(active) ? active : null;
    } catch {
      return null;
    }
  }
  const focusInside = (): boolean => activeNode() !== null;

  function focusQuietly(node: HTMLElement | null | undefined): void {
    try {
      node?.focus({ preventScroll: true });
    } catch {
      /* a node that will not take focus is not worth an exception */
    }
  }

  // --- Intro -----------------------------------------------------------------
  function paintIntro(): void {
    const vehicle = opts.getVehicleLabel();
    const sig = `${locale()}|${vehicle ?? ''}`;
    if (sig === introSig) return;
    introSig = sig;
    vb.setAttribute('aria-label', it('regionLabel'));
    if (vehicle) fillStrong(intro, it('introVehicle'), 'vehicle', vehicle);
    else intro.textContent = it('intro');
  }

  // --- Day strip -------------------------------------------------------------
  function radios(group: HTMLElement): HTMLButtonElement[] {
    return Array.from(group.querySelectorAll<HTMLButtonElement>('button[role="radio"]'));
  }

  /** Roving tabindex: the checked radio takes Tab; none checked ⇒ the first enabled one. */
  function rove(group: HTMLElement): void {
    const all = radios(group);
    const enabled = all.filter((r) => !r.disabled);
    const stop = enabled.find((r) => r.getAttribute('aria-checked') === 'true') ?? enabled[0] ?? null;
    for (const r of all) r.tabIndex = r === stop ? 0 : -1;
  }

  function updateFade(): void {
    const max = strip.scrollWidth - strip.clientWidth;
    const atStart = strip.scrollLeft <= 2;
    const atEnd = strip.scrollLeft >= max - 2;
    const overflow = max > 2 && !strip.hasAttribute('data-skeleton');
    if (!overflow) strip.removeAttribute('data-fade');
    else strip.dataset.fade = atStart ? 'end' : atEnd ? 'start' : 'both';
    stripNav.hidden = !overflow;
    prevBtn.disabled = atStart;
    nextBtn.disabled = atEnd;
  }

  function scrollStrip(left: number, smooth: boolean): void {
    const target = Math.max(0, left);
    try {
      if (typeof strip.scrollTo === 'function') strip.scrollTo({ left: target, behavior: smooth ? 'smooth' : 'auto' });
      else strip.scrollLeft = target;
    } catch {
      strip.scrollLeft = target;
    }
  }

  /** Bring the chosen day into the strip's window (the strip scrolls, never the page). */
  function revealSelected(smooth: boolean): void {
    const tile = strip.querySelector<HTMLElement>('[aria-checked="true"]');
    if (!tile) return;
    const left = tile.offsetLeft;
    const right = left + tile.offsetWidth;
    const edge = 56;
    if (left < strip.scrollLeft + edge || right > strip.scrollLeft + strip.clientWidth - edge) {
      // One tile of context before it, so "there are earlier days" stays visible.
      scrollStrip(left - tile.offsetWidth - 12, smooth);
    }
  }

  function paintSkeleton(): void {
    if (!strip.hasAttribute('data-skeleton')) {
      strip.dataset.skeleton = '1';
      strip.removeAttribute('data-fade');
      const tiles: HTMLElement[] = [];
      for (let i = 0; i < SKELETON_DAYS; i += 1) tiles.push(h('div', 'vb-day vb-skel'));
      strip.replaceChildren(...tiles);
      const chips: HTMLElement[] = [];
      for (let i = 0; i < SKELETON_HOURS; i += 1) chips.push(h('div', 'vb-hour vb-skel'));
      hours.replaceChildren(...chips);
      stripSig = '';
      hoursSig = '';
      stripNav.hidden = true;
    }
    hourLabelAside.textContent = '';
    stage.setAttribute('aria-busy', 'true');
  }

  function paintStrip(state: BookingViewState): void {
    const days = state.horizonDays ?? [];
    const loc = locale();
    const sig = `${loc}|${days.map((d) => `${d}${(state.dayCounts[d] ?? 0) > 0 ? '+' : '-'}`).join(',')}`;
    const rebuilt = sig !== stripSig;
    const held = rebuilt && strip.contains(activeNode());
    if (rebuilt) {
      stripSig = sig;
      strip.removeAttribute('data-skeleton');
      const tiles: HTMLElement[] = [];
      days.forEach((key, index) => {
        const parts = dayParts(key, loc);
        const free = (state.dayCounts[key] ?? 0) > 0;
        const tile = button('vb-day');
        tile.setAttribute('role', 'radio');
        tile.dataset.day = key;
        tile.disabled = !free;
        const long = formatDayLong(key, loc);
        tile.setAttribute('aria-label', free ? long : `${long}, ${it('dayClosed')}`);
        const wd = h('span', 'vb-wd', index === 0 ? it('today') : parts.weekday);
        const dn = h('span', 'vb-dn', parts.day);
        const mo = h('span', 'vb-mo', parts.month);
        for (const s of [wd, dn, mo]) s.setAttribute('aria-hidden', 'true');
        tile.append(wd, dn, mo);
        tiles.push(tile);
      });
      strip.replaceChildren(...tiles);
    }
    for (const tile of radios(strip)) {
      tile.setAttribute('aria-checked', tile.dataset.day === state.selectedDay ? 'true' : 'false');
    }
    rove(strip);
    // A rebuild replaced the tile that held the focus: hand it to its successor.
    if (held) focusQuietly(strip.querySelector<HTMLElement>('[tabindex="0"]'));
    if (rebuilt || state.selectedDay !== lastSelectedDay) revealSelected(!rebuilt);
    updateFade();
  }

  // --- Hours -----------------------------------------------------------------
  function paintHours(state: BookingViewState): void {
    const loc = locale();
    const day = state.selectedDay;
    const sig = `${loc}|${day ?? ''}|${state.daySlots.map((s) => `${s.startsAt}${s.available ? '+' : '-'}`).join(',')}`;
    hourLabelMain.textContent = t('stepTimeTitle');
    hourLabelAside.textContent = day ? formatDayLong(day, loc) : '';
    if (day) hours.setAttribute('aria-label', it('hoursFor', { day: formatDayLong(day, loc, 'inline') }));
    else hours.setAttribute('aria-label', t('stepTimeTitle'));

    const rebuilt = sig !== hoursSig;
    const held = rebuilt && hours.contains(activeNode());
    if (rebuilt) {
      hoursSig = sig;
      const nodes: HTMLElement[] = [];
      let free = 0;
      for (const slot of state.daySlots) {
        const chipEl = button('vb-hour', slot.time);
        chipEl.setAttribute('role', 'radio');
        chipEl.dataset.slot = slot.startsAt;
        if (slot.available) {
          free += 1;
        } else {
          // Dimmed, never removed: a day that shows three hours all week reads
          // as "they never open".
          chipEl.disabled = true;
          chipEl.dataset.taken = '1';
          chipEl.setAttribute('aria-label', `${slot.time}, ${t('slotTaken')}`);
        }
        nodes.push(chipEl);
      }
      if (day && free === 0) nodes.push(h('p', 'vb-hours-note', it('noHoursDay')));
      hours.replaceChildren(...nodes);
      // Said aloud when the visitor changes the day, not when the block loads.
      if (day && announcedOnce) {
        const spoken = formatDayLong(day, loc, 'inline');
        live.textContent =
          free === 1 ? it('hoursAnnounceOne', { day: spoken }) : it('hoursAnnounceMany', { n: free, day: spoken });
      }
      announcedOnce = true;
    }
    for (const chipEl of radios(hours)) {
      chipEl.setAttribute('aria-checked', chipEl.dataset.slot === state.selectedSlot?.startsAt ? 'true' : 'false');
    }
    rove(hours);
    if (held) focusQuietly(hours.querySelector<HTMLElement>('[tabindex="0"]'));
  }

  // --- Dead ends -------------------------------------------------------------
  function paintPanel(mode: PickerMode): void {
    const chat = opts.hasChat();
    const contact = opts.getCoordinationContact();
    const sig = `${mode}|${locale()}|${chat ? 1 : 0}|${contact.whatsappHref ?? ''}|${contact.phone ?? ''}`;
    if (sig === panelSig) return;
    panelSig = sig;
    if (mode === 'ready' || mode === 'skeleton') {
      statePanel.replaceChildren();
      return;
    }
    if (mode === 'coordination') {
      const icon = h('div', 'vb-state-icon');
      icon.appendChild(calendarIcon());
      // The sentence names the path the page really has: a chat takes a name and
      // phone; a WhatsApp number or a phone cannot, so they say what to do.
      const key = chat
        ? 'coordinateMessage'
        : contact.whatsappHref
          ? 'coordinateMessageWhatsapp'
          : contact.phone
            ? 'coordinateMessagePhone'
            : 'coordinateNoPath';
      const message = h('div', 'vb-state-title', t(key));
      statePanel.replaceChildren(icon, message);
      // Always something to click: the chat when the page has one, else the
      // dealership's WhatsApp, else its phone. The phone is also shown when it
      // is the only path, as a tel: link the visitor can read and tap.
      const actions = h('div', 'vb-state-actions');
      actions.dataset.stack = '';
      // The widget's own buttons: the first action primary, the others secondary.
      const variant = (): string => (actions.childNodes.length === 0 ? 'primary' : 'ghost');
      if (chat) {
        const write = button('vb-btn', t('coordinateCta'));
        write.dataset.variant = variant();
        write.dataset.act = 'coordinate';
        actions.appendChild(write);
      }
      if (contact.whatsappHref) {
        const wa = h('a', 'vb-btn', t('coordinateWhatsappCta')) as HTMLAnchorElement;
        wa.dataset.variant = variant();
        wa.href = contact.whatsappHref;
        wa.target = '_blank';
        wa.rel = 'noopener noreferrer';
        wa.dataset.act = 'coordinate-whatsapp';
        actions.appendChild(wa);
      }
      if (contact.phone) {
        const call = h('a', 'vb-btn', t('coordinatePhoneCta').replace('{phone}', contact.phone)) as HTMLAnchorElement;
        call.dataset.variant = variant();
        call.href = `tel:${contact.phone.replace(/[^\d+]/g, '')}`;
        call.dataset.act = 'coordinate-phone';
        actions.appendChild(call);
      }
      if (actions.childNodes.length > 0) statePanel.appendChild(actions);
      return;
    }
    const failed = mode === 'failed';
    const iconWrap = h('div', 'vb-state-icon');
    iconWrap.appendChild(failed ? alertIcon() : calendarIcon());
    const title = h(
      'div',
      'vb-state-title',
      it(failed ? 'loadFailedTitle' : mode === 'notConfigured' ? 'notConfiguredTitle' : 'emptyTitle'),
    );
    const body = h(
      'p',
      'vb-state-body',
      it(failed ? 'loadFailedBody' : mode === 'notConfigured' ? 'notConfiguredBody' : 'emptyBody'),
    );
    const actions = h('div', 'vb-state-actions');
    if (failed) {
      const retry = button('vb-btn', t('retry'));
      retry.dataset.variant = 'ghost';
      retry.dataset.act = 'retry';
      actions.appendChild(retry);
    }
    if (chat) {
      const write = button('vb-link', it('writeUsCta'));
      write.dataset.act = 'chat';
      actions.appendChild(write);
    }
    statePanel.replaceChildren(iconWrap, title, body);
    if (actions.childNodes.length > 0) statePanel.appendChild(actions);
  }

  // --- Form ------------------------------------------------------------------
  function setFieldError(target: { input: HTMLInputElement; error: HTMLElement }, message: string | null): void {
    target.error.hidden = message === null;
    target.error.textContent = message ?? '';
    if (message === null) {
      target.input.removeAttribute('aria-invalid');
      target.input.removeAttribute('aria-describedby');
    } else {
      target.input.setAttribute('aria-invalid', 'true');
      target.input.setAttribute('aria-describedby', target.error.id);
    }
  }
  const consentTarget = { input: consentInput, error: consentError };

  function clearFieldErrors(): void {
    for (const f of [nameField, phoneField, emailField, consentTarget]) setFieldError(f, null);
  }

  function paintForm(state: BookingViewState, show: boolean): void {
    if (form.hidden === show) {
      form.hidden = !show;
      if (!show) clearFieldErrors();
    }
    nameField.label.textContent = t('fieldName');
    nameField.input.placeholder = t('fieldNamePlaceholder');
    phoneField.label.textContent = t('fieldPhone');
    phoneField.input.placeholder = t('fieldPhonePlaceholder');
    emailField.label.textContent = t('fieldEmail');
    emailField.input.placeholder = t('fieldEmailPlaceholder');
    consentText.textContent = t('consentLabel');
    privacyNote.textContent = t('privacyNote');
    continueBtn.textContent = t('continueCta');
    // Assign only on a real difference: an identical write still resets the
    // caret in some engines, and this runs on every keystroke.
    if (nameField.input.value !== state.form.name) nameField.input.value = state.form.name;
    if (phoneField.input.value !== state.form.phone) phoneField.input.value = state.form.phone;
    if (emailField.input.value !== state.form.email) emailField.input.value = state.form.email;
    if (consentInput.checked !== state.form.consent) consentInput.checked = state.form.consent;
    if (show) fillStrong(whenLine, it('yourVisit'), 'when', whenText(state));
  }

  /** "martes, 22 de diciembre a las 10:30", for the sentence over the form. */
  function whenText(state: BookingViewState): string {
    if (!state.selectedDay || !state.selectedSlot) return '';
    return it('whenAt', { day: formatDayLong(state.selectedDay, locale(), 'inline'), time: state.selectedSlot.time });
  }

  /** "Martes, 22 de diciembre · 10:30": the receipt's form, as the confirmation writes it. */
  function whenRow(state: BookingViewState): string {
    if (!state.selectedDay || !state.selectedSlot) return '';
    return `${formatDayLong(state.selectedDay, locale())} · ${state.selectedSlot.time}`;
  }

  function submitForm(): void {
    const state = current;
    if (!state || state.step !== 'datos') return;
    clearFieldErrors();
    const invalid: Array<{ input: HTMLInputElement }> = [];
    const flag = (target: { input: HTMLInputElement; error: HTMLElement }, message: string): void => {
      setFieldError(target, message);
      invalid.push(target);
    };
    const phone = state.form.phone.trim();
    const email = state.form.email.trim();
    if (state.form.name.trim() === '') flag(nameField, it('errName'));
    // A phone the server would refuse for its length gets the field's message
    // here, instead of a generic refusal after the confirm.
    if (phone.length < MIN_PHONE_LENGTH) flag(phoneField, it('errPhone'));
    if (email !== '' && !LOOKS_LIKE_EMAIL.test(email)) flag(emailField, it('errEmail'));
    if (!state.form.consent) flag(consentTarget, it('errConsent'));
    if (invalid.length > 0) {
      focusQuietly(invalid[0]!.input);
      return;
    }
    // The controller owns the gate; a refusal leaves the step where it was.
    callbacks.onSubmitForm();
  }

  // --- Picker ----------------------------------------------------------------
  function pickerMode(state: BookingViewState): PickerMode {
    const days = state.horizonDays ?? [];
    if (state.loading && (days.length === 0 || !state.selectedDay)) return 'skeleton';
    if (state.error === 'loadFailed') return 'failed';
    if (state.configured === false) return 'notConfigured';
    if (state.horizonDays === undefined) return 'skeleton';
    if (state.coordinationRequired) return 'coordination';
    return days.some((d) => (state.dayCounts[d] ?? 0) > 0) ? 'ready' : 'empty';
  }

  function paintPicker(state: BookingViewState): void {
    const mode = pickerMode(state);
    vb.dataset.mode = mode;
    dayLabelText.textContent = t('stepDateTitle');
    hourLabelMain.textContent = t('stepTimeTitle');
    const showPicker = mode === 'ready' || mode === 'skeleton';
    daySection.hidden = !showPicker;
    hourSection.hidden = !showPicker;
    statePanel.hidden = showPicker;
    paintPanel(mode);

    if (mode === 'skeleton') {
      paintSkeleton();
    } else if (mode === 'ready') {
      if (state.loading) stage.setAttribute('aria-busy', 'true');
      else stage.removeAttribute('aria-busy');
      paintStrip(state);
      paintHours(state);
    } else {
      stage.removeAttribute('aria-busy');
    }

    const message = state.error && state.error !== 'loadFailed' ? t(state.error) : null;
    pickerAlert.hidden = message === null;
    if (message === null) pickerAlert.replaceChildren();
    else if (pickerAlert.textContent !== message) pickerAlert.replaceChildren(alertIcon(), h('span', undefined, message));

    paintForm(state, mode === 'ready' && state.step === 'datos');
    paintFoot();

    if (focusAfterLoad && !state.loading) {
      focusAfterLoad = false;
      if (mode === 'ready') focusQuietly(strip.querySelector<HTMLElement>('[tabindex="0"]'));
      else focusQuietly(statePanel.querySelector<HTMLElement>('button'));
    }
  }

  function paintFoot(): void {
    foot.hidden = !chip.hasBookings;
    visitsLink.textContent = chip.upcoming > 0 ? `${it('myVisits')} (${chip.upcoming})` : it('myVisits');
  }

  // --- Summary / confirmation / visits ---------------------------------------
  /** One receipt line. A list of values stacks, so a narrow column never breaks a phone in two. */
  function row(key: string, value: string | string[], mark?: 'code' | 'struck'): HTMLElement {
    const el = h('div', 'vb-row');
    const val = h('span', 'vb-rowval', typeof value === 'string' ? value : undefined);
    if (typeof value !== 'string') for (const line of value) val.appendChild(h('span', 'vb-rowline', line));
    if (mark === 'code') val.dataset.code = '1';
    if (mark === 'struck') val.dataset.struck = '1';
    el.append(h('span', 'vb-rowkey', key), val);
    return el;
  }

  function title(text: string): HTMLElement {
    const el = h('h3', 'vb-title', text);
    el.tabIndex = -1;
    el.dataset.title = '1';
    return el;
  }

  function vehicleRow(): HTMLElement | null {
    const vehicle = opts.getVehicleLabel();
    return vehicle ? row(t('summaryVehicle'), vehicle) : null;
  }

  function visitRow(visit: BookingVisitView, withCancel: boolean): HTMLElement {
    const el = h('div', 'vb-visit');
    el.dataset.status = visit.status;
    const main = h('div', 'vb-visit-main');
    const when = h('div', 'vb-visit-when', visit.when);
    const statusKey = APPT_STATUS_STRING[visit.status] ?? 'statusScheduled';
    if (!visit.upcoming && statusKey === 'statusCancelled') when.dataset.struck = '1';
    main.append(when, h('div', 'vb-visit-meta', `${visit.displayId} · ${t(statusKey)}`));
    el.appendChild(main);
    if (withCancel) {
      const cancel = button('vb-link', it('cancelVisitCta'));
      // An opaque session ref, never the bkt_ token.
      cancel.dataset.cancel = visit.ref;
      el.appendChild(cancel);
    }
    return el;
  }

  function buildAux(state: BookingViewState, screen: Screen): Node[] {
    const out: Node[] = [];
    if (screen === 'resumen') {
      out.push(title(t('stepSummaryTitle')));
      const card = h('div', 'vb-card');
      card.appendChild(row(it('summaryWhen'), whenRow(state)));
      const vehicle = vehicleRow();
      if (vehicle) card.appendChild(vehicle);
      card.appendChild(
        row(
          t('summaryYourDetails'),
          [state.form.name.trim(), state.form.phone.trim(), state.form.email.trim()].filter(Boolean),
        ),
      );
      out.push(card);
      if (state.turnstileRequired) {
        const slot = h('div', 'vb-turnstile');
        slot.dataset.turnstile = '1';
        out.push(slot);
      }
      out.push(h('p', 'vb-note', t('trustLine')));
    } else if (screen === 'ok') {
      const head = h('div', 'vb-head');
      const badge = h('div', 'vb-badge');
      badge.appendChild(checkIcon());
      const text = h('div', 'vb-head-text');
      text.append(title(it('doneTitle')), h('p', 'vb-sub', it('doneBody')));
      head.append(badge, text);
      out.push(head);
      if (state.booked) {
        const card = h('div', 'vb-card');
        card.appendChild(row(it('summaryWhen'), state.booked.when));
        const vehicle = vehicleRow();
        if (vehicle) card.appendChild(vehicle);
        // The dealer's OWN reference: a second id would give one visit two names.
        card.appendChild(row(it('codeLabel'), state.booked.displayId, 'code'));
        out.push(card);
      }
      out.push(h('p', 'vb-note', t('saveCodeNote')));
    } else if (screen === 'mis') {
      out.push(title(it('myVisits')));
      if (state.loading) {
        const list = h('div', 'vb-visits');
        list.setAttribute('aria-busy', 'true');
        for (let i = 0; i < 2; i += 1) {
          const ghost = h('div', 'vb-visit vb-skel');
          ghost.style.minHeight = '66px';
          list.appendChild(ghost);
        }
        out.push(list, h('span', 'vb-sr', t('loading')));
      } else {
        const upcoming = state.visits.filter((v) => v.upcoming);
        const past = state.visits.filter((v) => !v.upcoming);
        if (upcoming.length === 0 && past.length === 0) out.push(h('p', 'vb-sub', it('noVisits')));
        if (upcoming.length > 0) {
          const list = h('div', 'vb-visits');
          list.appendChild(h('div', 'vb-group-title', t('upcoming')));
          for (const v of upcoming) list.appendChild(visitRow(v, true));
          out.push(list);
        }
        if (past.length > 0) {
          const list = h('div', 'vb-visits');
          list.appendChild(h('div', 'vb-group-title', t('history')));
          for (const v of past) list.appendChild(visitRow(v, false));
          out.push(list);
        }
      }
      const links = h('div', 'vb-state-actions');
      const back = button('vb-link', it('backToAgenda'));
      back.dataset.act = 'agenda';
      links.appendChild(back);
      // The cross-device case: a token in THIS browser is the whole identity,
      // so whoever booked elsewhere gets a person, when there is a chat to ask.
      if (opts.hasChat()) {
        const other = button('vb-link', it('otherDeviceQ'));
        other.dataset.quiet = '1';
        other.dataset.act = 'chat-other';
        links.appendChild(other);
      }
      out.push(links);
    } else if (screen === 'cancelar') {
      out.push(title(it('cancelTitle')));
      if (state.target) {
        const card = h('div', 'vb-card');
        card.append(row(it('summaryWhen'), state.target.when), row(it('codeLabel'), state.target.displayId, 'code'));
        out.push(card);
      }
      out.push(h('p', 'vb-warn', t('cancelWarning')));
    } else if (screen === 'cancelado') {
      out.push(title(it('cancelledTitle')));
      if (state.target) {
        const card = h('div', 'vb-card');
        card.appendChild(row(it('summaryWhen'), state.target.when, 'struck'));
        out.push(card);
      }
      out.push(h('p', 'vb-sub', t('cancelledNote')));
    }
    return out;
  }

  function auxSignature(state: BookingViewState, screen: Screen): string {
    const base = `${screen}|${locale()}|${opts.getVehicleLabel() ?? ''}`;
    if (screen === 'resumen') {
      return `${base}|${state.selectedSlot?.startsAt ?? ''}|${state.turnstileRequired ? 1 : 0}|${failures}`;
    }
    if (screen === 'ok') return `${base}|${state.booked?.displayId ?? ''}|${state.booked?.when ?? ''}`;
    if (screen === 'mis') {
      const visits = state.visits.map((v) => `${v.ref}:${v.status}:${v.upcoming ? 1 : 0}`).join(',');
      return `${base}|${state.loading ? 1 : 0}|${visits}|${opts.hasChat() ? 1 : 0}`;
    }
    return `${base}|${state.target?.ref ?? ''}|${state.target?.status ?? ''}`;
  }

  function setButton(
    btn: HTMLButtonElement,
    text: string | null,
    variant: 'primary' | 'ghost' | 'danger' = 'primary',
    state: { busy?: boolean; off?: boolean } = {},
  ): void {
    btn.hidden = text === null;
    if (text === null) return;
    if (btn.textContent !== text) btn.textContent = text;
    btn.dataset.variant = variant;
    // aria-disabled, not `disabled`: a disabled button drops the focus it holds,
    // and the next thing a keyboard visitor hears should be the outcome.
    if (state.busy || state.off) btn.setAttribute('aria-disabled', 'true');
    else btn.removeAttribute('aria-disabled');
    if (state.busy) btn.setAttribute('aria-busy', 'true');
    else btn.removeAttribute('aria-busy');
  }

  function paintAux(state: BookingViewState, screen: Screen): void {
    if (lastSubmitting && !state.submitting && screen === 'resumen' && state.error) failures += 1;
    const sig = auxSignature(state, screen);
    if (sig !== auxSig) {
      auxSig = sig;
      auxBody.replaceChildren(...buildAux(state, screen));
      // The challenge is mounted once per summary and again after a refusal
      // (a token is single-use), never on a plain repaint.
      const slot = auxBody.querySelector<HTMLElement>('[data-turnstile]');
      if (slot) callbacks.onTurnstileSlot(slot);
    }

    const message = state.error && state.error !== 'loadFailed' ? t(state.error) : null;
    auxAlert.hidden = message === null;
    if (message === null) auxAlert.replaceChildren();
    else if (auxAlert.textContent !== message) auxAlert.replaceChildren(alertIcon(), h('span', undefined, message));

    const busy = state.submitting;
    linkC.hidden = true;
    if (screen === 'resumen') {
      setButton(btnA, busy ? t('confirming') : it('confirmCta'), 'primary', { busy });
      setButton(btnB, t('back'), 'ghost', { off: busy });
    } else if (screen === 'ok') {
      setButton(btnA, it('bookAnotherCta'), 'ghost');
      setButton(btnB, null);
      linkC.hidden = false;
      linkC.textContent = it('cancelVisitCta');
    } else if (screen === 'cancelar') {
      // The soft path carries the weight; cancelling is never the easy accident.
      setButton(btnA, it('keepVisitCta'), 'primary', { off: busy });
      setButton(btnB, busy ? t('cancelling') : t('confirmCancelCta'), 'danger', { busy });
    } else if (screen === 'cancelado') {
      setButton(btnA, it('bookAnotherCta'), 'primary');
      setButton(btnB, null);
    } else {
      setButton(btnA, null);
      setButton(btnB, null);
    }
    auxActions.hidden = btnA.hidden && btnB.hidden && linkC.hidden;

    if (busy && !lastSubmitting && screen === 'resumen') live.textContent = it('confirmingAnnounce');
  }

  // --- Screen changes --------------------------------------------------------
  function afterScreenChange(state: BookingViewState, screen: Screen, hadFocus: boolean): void {
    if (hadFocus) {
      if (screen !== 'picker') focusQuietly(auxBody.querySelector<HTMLElement>('[data-title]'));
      else if (state.step === 'datos') focusQuietly(nameField.input);
      else {
        focusQuietly(
          hours.querySelector<HTMLElement>('[tabindex="0"]') ?? strip.querySelector<HTMLElement>('[tabindex="0"]'),
        );
      }
    }
    // The block just changed height. If its top is above the window the visitor
    // would be left looking at whatever sits under it.
    try {
      const host = (root.getRootNode() as ShadowRoot).host ?? root;
      const rect = host.getBoundingClientRect();
      if (rect.top < 0 && typeof host.scrollIntoView === 'function') {
        const calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
        host.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' });
      }
    } catch {
      /* layout that cannot be read is layout that is left alone */
    }
  }

  function render(state: BookingViewState): void {
    if (destroyed) return;
    current = state;
    const screen = screenOf(state.step);
    const hadFocus = focusInside();
    vb.dataset.step = state.step;
    paintIntro();
    if (screen === 'picker') paintPicker(state);
    else paintAux(state, screen);
    // The intro invites a choice: over a receipt, or where there is nothing to choose, it is noise.
    intro.hidden = screen !== 'picker' || vb.dataset.mode === 'empty' ||
      vb.dataset.mode === 'notConfigured' ||
      vb.dataset.mode === 'coordination';
    pickerScreen.hidden = screen !== 'picker';
    auxScreen.hidden = screen === 'picker';
    if (lastScreen !== null && screen !== lastScreen) afterScreenChange(state, screen, hadFocus);
    lastScreen = screen;
    lastSubmitting = state.submitting;
    lastSelectedDay = state.selectedDay;
  }

  // --- Wiring ----------------------------------------------------------------
  on(strip, 'click', (e) => {
    const tile = (e.target as HTMLElement | null)?.closest?.('[data-day]') as HTMLButtonElement | null;
    const key = tile?.dataset.day;
    // Re-picking the chosen day would clear the hour and fold the form away.
    if (!tile || tile.disabled || !key || key === current?.selectedDay) return;
    callbacks.onPickDay(key);
  });
  on(hours, 'click', (e) => {
    const chipEl = (e.target as HTMLElement | null)?.closest?.('[data-slot]') as HTMLButtonElement | null;
    const startsAt = chipEl?.dataset.slot;
    if (!chipEl || chipEl.disabled || !startsAt || current?.loading) return;
    if (startsAt === current?.selectedSlot?.startsAt && current.step === 'datos') return;
    callbacks.onPickSlot(startsAt);
  });

  /** Arrow keys walk a radio group and choose as they go; Home/End jump. */
  function radioKeys(group: HTMLElement): void {
    on(group, 'keydown', (event) => {
      const e = event as KeyboardEvent;
      const from = (e.target as HTMLElement | null)?.closest?.('button[role="radio"]') as HTMLButtonElement | null;
      if (!from) return;
      const enabled = radios(group).filter((r) => !r.disabled);
      const index = enabled.indexOf(from);
      if (index < 0 || enabled.length === 0) return;
      let next: HTMLButtonElement | undefined;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = enabled[(index + 1) % enabled.length];
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = enabled[(index - 1 + enabled.length) % enabled.length];
      else if (e.key === 'Home') next = enabled[0];
      else if (e.key === 'End') next = enabled[enabled.length - 1];
      else return;
      e.preventDefault();
      if (!next || next === from) return;
      next.focus();
      next.click();
    });
  }
  radioKeys(strip);
  radioKeys(hours);

  on(strip, 'scroll', () => updateFade(), { passive: true });
  on(prevBtn, 'click', () => scrollStrip(strip.scrollLeft - strip.clientWidth * 0.8, true));
  on(nextBtn, 'click', () => scrollStrip(strip.scrollLeft + strip.clientWidth * 0.8, true));
  let resizeObserver: ResizeObserver | null = null;
  if (typeof ResizeObserver === 'function') {
    resizeObserver = new ResizeObserver(() => {
      if (!destroyed) updateFade();
    });
    resizeObserver.observe(strip);
  }

  on(form, 'submit', (e) => {
    e.preventDefault();
    submitForm();
  });
  on(nameField.input, 'input', () => {
    setFieldError(nameField, null);
    callbacks.onFormChange({ name: nameField.input.value });
  });
  on(phoneField.input, 'input', () => {
    setFieldError(phoneField, null);
    callbacks.onFormChange({ phone: phoneField.input.value });
  });
  on(emailField.input, 'input', () => {
    setFieldError(emailField, null);
    callbacks.onFormChange({ email: emailField.input.value });
  });
  on(consentInput, 'change', () => {
    setFieldError(consentTarget, null);
    callbacks.onFormChange({ consent: consentInput.checked });
  });

  on(statePanel, 'click', (e) => {
    const act = ((e.target as HTMLElement | null)?.closest?.('[data-act]') as HTMLElement | null)?.dataset.act;
    if (act === 'retry') {
      focusAfterLoad = true;
      callbacks.onRetry();
    } else if (act === 'chat') {
      callbacks.onChatFallback('writeUsDraft');
    } else if (act === 'coordinate') {
      callbacks.onChatFallback('coordinateDraft');
    }
  });
  on(visitsLink, 'click', () => opts.onOpenVisits());

  const idle = (btn: HTMLButtonElement): boolean => btn.getAttribute('aria-disabled') !== 'true';
  on(btnA, 'click', () => {
    if (!current || !idle(btnA)) return;
    if (current.step === 'resumen') callbacks.onConfirm();
    else if (current.step === 'ok' || current.step === 'cancelado') callbacks.onBookAgain();
    else if (current.step === 'cancelar') callbacks.onKeepVisit();
  });
  on(btnB, 'click', () => {
    if (!current || !idle(btnB)) return;
    if (current.step === 'resumen') callbacks.onBack();
    else if (current.step === 'cancelar') callbacks.onConfirmCancel();
  });
  on(linkC, 'click', () => {
    if (current?.step === 'ok') opts.onCancelBooked();
  });
  on(auxBody, 'click', (e) => {
    const target = (e.target as HTMLElement | null)?.closest?.('[data-cancel],[data-act]') as HTMLElement | null;
    if (!target) return;
    if (target.dataset.cancel) callbacks.onAskCancel(target.dataset.cancel);
    else if (target.dataset.act === 'agenda') opts.onBackToAgenda();
    else if (target.dataset.act === 'chat-other') callbacks.onChatFallback('otherDeviceDraft');
  });

  // First paint: the skeleton, before the controller has said anything.
  paintIntro();
  dayLabelText.textContent = t('stepDateTitle');
  hourLabelMain.textContent = t('stepTimeTitle');
  vb.dataset.mode = 'skeleton';
  paintSkeleton();

  return {
    root,
    render,
    setVisits(info): void {
      chip = { hasBookings: info.hasBookings, upcoming: info.upcoming };
      if (!destroyed) paintFoot();
    },
    refresh(): void {
      if (destroyed) return;
      if (current) render(current);
      else paintIntro();
    },
    destroy(): void {
      destroyed = true;
      for (const off of offs.splice(0, offs.length)) off();
      resizeObserver?.disconnect();
      resizeObserver = null;
      current = null;
      root.replaceChildren();
    },
  };
}
