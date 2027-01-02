# @vitrina/widget

## 0.32.3

**Photos and files open in a chat left open for more than an hour.** Patch; no change for whoever installs it.

- Before a file or a full-size photo is opened, an address read more than 50 minutes ago is asked for again. The tab
  opens with the tap and goes to the new address.
- A photo that does not load is asked for again, once. If it still does not load, its place says «Esta foto ya no está
  disponible» («This photo is no longer available») instead of showing the browser's broken icon.
- Without a connection nothing is called unavailable: a faint picture stands there until the chat is next painted.

## 0.32.2

**An hour the business closed says so** (vitrina-app#13234). Patch; no change for whoever installs it.

- When the API refuses a booking with `blocked` (the day was closed, or its hours changed, after the page read them),
  the visitor goes back to the hours, read again, with «Esa hora ya no está disponible. Elige otra.» («That time is no
  longer available. Pick another.») and the form as they left it. Before, they stayed on the summary with «No pudimos
  agendar. Reintenta.», and retrying the same hour failed again.
- Dealer booking (panel and `booking.js`) and clinic booking.

## 0.32.1

**A car whose visit the team arranges shows a coordination message, not «no hours».** Patch. When the availability
answer carries `reason: 'coordination_required'` with no hours (or a booking is refused with that same
`details.reason`), the booking overlay and the inline block show «Coordinamos la visita contigo: déjanos tu nombre y
teléfono y te confirmamos día y hora.» (English: «We will arrange the visit with you: leave us your name and phone
number and we will confirm the day and time.») with a button that opens the chat with a message naming the car
(«Hola, quiero coordinar una visita para ver el {vehicle}. Mi nombre y teléfono son: »). No calendar is drawn.

- Without `reason` (an older server), or with any other value, every screen is exactly as before: the code keys on
  `coordination_required` only, and only on an empty answer.
- The inline block always offers a way to reach the dealership: the chat button when the page has a chat; else
  «Escribir por WhatsApp» (wa.me with the same car-naming message) from `data-whatsapp` on the element, falling back to
  the number in the workspace's public config (`whatsapp.number`, set in the sidebar config); and «Llamar al {phone}»
  (a `tel:` link) from `data-phone`. The public config carries no phone or email, so a page with no chat and no
  WhatsApp number in the workspace config gives `data-phone` / `data-whatsapp` (or `contact: { whatsapp, phone }` to
  `mountBooking`). With none of them the block says only «La visita a este auto se coordina directamente con la
  automotora.» (English: «The visit to this car is arranged directly with the dealership.»): it never asks for a name
  and phone it cannot receive. A page without the chat should set `data-whatsapp` or `data-phone`.
- New strings: `coordinateMessage`, `coordinateCta`, `coordinateDraft`, `coordinateDraftVehicle`, `coordinateNoPath`,
  `coordinateWhatsappCta`, `coordinatePhoneCta` (es, en). New attributes: `data-whatsapp`, `data-phone`.

## 0.32.0

**Inline booking: the visit scheduler inside a car's page** (`booking.js`, `mountBooking`). Minor. Dealers with their
own website can put the scheduler in each car's page instead of only in the floating chat panel.

```html
<div data-vitrina-booking data-key="pk_XXXX" data-vehicle="veekls:680aa5b4ee7654137a594df5"
     data-vehicle-label="Chevrolet Traverse 2020"></div>
<script src="https://api.vitrinadev.com/booking.js" async></script>
```

- New script `dist/booking.global.js` (global `VitrinaBooking`, package export `./booking`): mounts every
  `[data-vitrina-booking]`, `VitrinaBooking.scan(root?)` for elements added later; mounting twice or loading the
  script twice does nothing. Key: `data-key` on the element, then on the script tag, then `window.vitrinaChat.publicKey`.
  API: `data-api` on the element, then on the script tag, then `window.vitrinaChat.apiBaseUrl`, then the script's own
  origin + `/api/v1`.
- npm: `mountBooking(el, { publicKey, apiBaseUrl, vehicleId?, vehicleLabel?, locale?, theme?, onBooked? })` returns
  `{ ready, setVehicle(id, label?), destroy() }`. Types exported: `MountBookingOptions`, `BookingHandle`,
  `BookingDone`, `BookingMountState`, `BookingTheme`, `BookingThemeMode`.
- The car is an opaque reference (`data-vehicle`: a Vitrina id, `<provider>:<external id>` or `plate:<patente>`) sent
  as `vehicle_id` on availability and on the booking. The inline booking also sends `vehicle_label` (shortened to 200
  characters) and `page_url` (http(s), no hash). The key, the reference and the URL are sent whole or not at all: a
  publishable key is never cut (real keys carry their allowed domains and pass 200 characters), a reference goes out
  as the page wrote it (`plate:zz.bb 13` keeps its dot and its space) unless it is over 200 characters or holds a
  control character, in which case it is not sent, and a page URL over 2000 characters is left out.
- Gate: with booking off for the workspace, or a config that cannot be read, nothing is drawn and the element carries
  `data-vitrina-state="unavailable"`; otherwise `loading`, then `ready`.
- Layout: a block with no card, in its own shadow root, transparent on light and dark pages. A day strip over the
  whole booking horizon (closed days dimmed, first open day preselected), hour chips, the form in place, review,
  confirmation with the visit's code, «Mis visitas (n)» and the cancel flow. Screens for loading, load failed, no
  hours, schedule not configured, slot taken and verification failed. Responsive by container width (280 to 1100 px),
  44 px targets, `prefers-reduced-motion`, radio groups with arrow keys, live regions.
- Host events: `vitrina-booking:done` on the element (bubbles) with
  `{ display_id, starts_at, ends_at, vehicle_id, vehicle_label }`, and the `onBooked` option.
- `data-locale` (`es` | `en`), `data-theme` (`light` | `dark` | `auto`) and `data-accent` override the workspace's
  appearance; changing `data-vehicle` on a mounted element points the block at the new car.

One booking flow: the inline block is a second painter over the chat's own booking state machine, transport, keyring
and Turnstile gate. What changed in the shared modules, all of it off unless the inline embed asks:

- `booking-controller.ts`: optional `horizon` (one availability read for the whole horizon, from today, capped at 92
  days; the server clamps to the workspace's horizon) and optional `getBookingContext()` (the two new body fields).
  `openBooking({ reload })` can force a fresh read. Without these options the controller does what 0.31.3 did.
- `transport.ts`: `bookAppointment` accepts `vehicleLabel` and `pageUrl` and sends them only when given. The chat
  never gives them, so its request body is byte for byte the same.
- `booking-store.ts`: the keyring reads `localStorage` on every use instead of once per instance. With the chat and
  the inline block on one page (or two tabs) there are two writers of the same list, and a copy cached at first read
  would write over the other's visit, losing the token that cancels it. With one writer nothing changes. The store
  also tells the other surface on the same page when the visits change (`subscribe` / `notify`, a `CustomEvent` on
  `window` with no token in it), so the chat's «Mis reservas» count and the inline «Mis visitas» count follow each
  other without a reload. A store never hears itself: on a page with only the chat nothing listens to the signal and
  the count is computed as before.
- `i18n.ts`: the inline copy is a separate table (`INLINE_BOOKING_STRINGS`), so the chat's scripts do not carry it.

Sizes (gzip -9): `loader.global.js` 80,612 B → 81,520 B (+908) and `tag.global.js` 82,447 B → 83,308 B (+861), the
controller, transport and keyring additions; `booking.global.js` is new at 38,432 B (37.5 KB, budget 40 KB in
`pnpm size`). The loader and tag budgets in `pnpm size` were already exceeded at 0.31.3 and are left as they were.
The floating widget draws the same pixels and sends the same requests as 0.31.3 (compared on a demo page with both
builds).

## 0.31.3

**Lead form: links in the consent text, required choice questions announced, even chips on wide screens** (embed#64).
Patch.

- Consent: the consent line reads the same markup as the intro (`[label](url)`, `**bold**`, `*italic*`), so
  «Acepto la [política de privacidad](…)» can link to the policy. http(s) links open in a new tab with
  `rel="noopener noreferrer"`; in the frame, `#…` and `/…` links stay text. A link takes the consent text's colour
  with an underline (visited too), in every look. A consent without markup draws as before.
- Required choice questions: a required single choice or yes/no group is a `radiogroup` with `aria-required` and
  required radios; a required multiple choice group gets `aria-required` on each box (never `required`, which would
  demand every box). No visible mark: required is the default and an optional question keeps its «(opcional)» in the
  legend. The error stays tied to the group with `aria-describedby`.
- Chips: in the default look (not the `.card` look), from 640 px the options of a choice question sit in equal
  columns by count: 1 → 1, 2 → 2, 3 → 3, 4 → 4, 5 or 6 → 3, 7 or more → 4 (CSS `:has()`; a browser without it draws 4
  equal columns). A long label wraps inside its chip.

## 0.31.2

**Lead form: the title's accent and the intro's markup, read as the landing template reads them** (vitrina-app#10810,
embed#56). Patch. A form's `title` and `intro` showed their markup literally («Agenda tu \*limpieza\*») while the
same form on a hosted landing draws the word as the accent. One form, two renderers: the rules are ported from
vitrina-template (`src/lib/landing/text.ts`, `src/lib/sitio/markdown.ts`, main c4e6186) with its own test vectors
(`test/lead-form-text.test.ts`), so the two cannot drift silently.

- Title: ONE `*x*` or `**x**` span is an `<em>` in the accent colour, italic; a second pair or a lone `*` stays text.
- Intro: `**bold**`, `*italic*` and `[label](url)`. Links only to `http:`, `https:`, `mailto:`, `#fragment` or a
  same-origin `/path` (not `//host`, not `/\host`); anything else (`javascript:`, `tel:`, `data:`) is its label as
  text. http(s) links open in a new tab with `rel="noopener noreferrer"`, as on the template. In the frame, `#…` and
  `/…` links stay text (they would open on the API host).
- Question labels, options and the consent stay plain text, as on the template.
- Built from text nodes and elements the widget creates, never HTML from a string. The italic rule is the template's
  without its lookbehind (Safari before 16.4 cannot parse one), with the same matches.
- A form whose title and intro carry no markup draws byte for byte what 0.31.1 drew (the few style rules are added
  only when there is markup).

## 0.31.1

The first published 0.31 release. 0.31.0 was tagged but never reached npm: its tree carried a machine-local symlink at
`packages/widget/node_modules`, and the publish run's `pnpm install` failed on it. 0.31.1 removes the symlink and makes
the root `.gitignore` ignore `node_modules` at every depth, whether a directory, a file or a symlink. The code is
0.31.0's, below.

## 0.31.0 (tagged, not published)

**Lead form: the single-screen card look by default, and custom CSS** (embed#56, decision W7). Minor.

- **Default look of a single-screen form** (and of a steps form with no question, which draws as one screen): a light
  card with a large radius and generous padding; question labels at 16 to 18 px and weight 600; every choice a
  full-width row, at least 52 px high, with a radio circle (a square for multiple choice) and an accent-tinted
  selected state; fields 54 px high; an error line with an «!» mark; a full-width button. Colours come from the theme
  tokens or are mixed from them. Steps mode draws byte for byte what 0.30.0 drew. A single-screen form draws 0.30.0's
  markup plus the `card` class and the card stylesheet after the base styles (file snapshots of 0.30.0,
  `test/__fixtures__/look-parity/`). The card uses no ids and no `!important` on colours, edges, backgrounds, corners
  or shadows, so look tokens and custom CSS layer on top.

- `content.look.custom_css` (sanitized by vitrina-app#10810) is drawn as the shadow root's last style, after the base
  and the theme (`:host` custom properties), so it restyles the form; set as `textContent`, so a `</style>` in it is
  text. Script, npm and frame mode alike (the frame page carries it in its JSON definition).
- Isolation is the shadow root's: the CSS's selectors cannot match the host page, and the page's cannot match the
  form. The app's sanitizer is not relied on for that.
- **Protected layer**, after the custom CSS and only when there is some: the consent (notice or checkbox), the submit
  button and the error alert stay visible (`visibility`, `opacity`, `clip-path`, `filter`, `transform` with
  `!important`), and the honeypot stays off screen.
- Look tokens (accent, radius, light/dark) were already applied since 0.28.0; unchanged.
- Iframe helper: the `hello` to a frame that loaded before the helper goes to any origin (`'*'`) and again on the
  iframe's `load`. In 0.30.0 a frame still on its initial about:blank got a targeted message that Chrome dropped
  with a console warning on the host page. `hello` carries nothing; the frame answers it only from its parent.

## 0.30.0

**Lead form: iframe helper and npm export** (embed#54, decision W2). Minor. A form with no frame attribute draws and
sends exactly what 0.29.0 does. The chat widget, `tag.js`, `boot.js` and `visor.js` import no file that changed.

- **npm**: `mountLeadForm` and the lead form types (`MountLeadFormOptions`, `LeadFormHandle`, `LeadFormDone`,
  `PublicLeadForm`, …) are exported from the package's main entry: `import { mountLeadForm } from '@vitrina/widget'`.
- **`lead-form-frame.global.js`** (export `./lead-form-frame`, served by vitrina-app at `/lead-form-frame.js`): the
  helper line next to the form's iframe. For every iframe pointing at `<its own origin>/forms/fm_…/frame` it appends
  the host page's `utm_*`, `fbclid`, `gclid` (live URL, else the tab's remembered click) and the Atribu visitor id as
  `vt_aid` (src rewritten once, only when there is something to add; a value already on the URL wins), sets the
  iframe's height from the frame's height messages, and follows the form's redirect on the top page (http/https).
  Messages are accepted only from the script's origin and from a managed iframe's window. `VitrinaLeadFormFrame.scan()`
  takes iframes added later.
- **Frame mode** in `lead-form.global.js`: an element with `data-vitrina-frame` (the frame page vitrina-app serves at
  `/forms/{public_id}/frame`) is drawn from the page's `<script type="application/json" id="vitrina-form-definition">`
  without a fetch, posts `{ source: 'vitrina-form', type: 'height', height }` to its parent on the first draw and on
  every layout change (shadow-root mutations, resize, web fonts; never the same height twice), answers the helper's
  `hello`, and hands a redirect to the parent instead of navigating the frame. The frame URL's `utm_*`, `fbclid`,
  `gclid` and `vt_aid` reach the submission through the existing `fromUrl` reading.
- Tests: happy-dom suites for the helper (params, resize, origin/window checks, redirect) and the frame mode (height on
  draw and on change, hello, redirect, attribution on the body); `disableIframePageLoading` in the test config so no
  suite loads a frame.
- Bundles: `lead-form.global.js` 14.9 KB gzip (15,207 B; 0.29.0: 14,408 B), budget 15 → 16 KB;
  `lead-form-frame.global.js` 2.0 KB gzip (2,029 B), budget 2.5 KB.

## 0.29.0

**Lead form: step-by-step mode** (embed#55, decision W4). Minor. Opt-in per form: `content.mode: 'steps'`; a form
without it, or with `'single'`, draws exactly the 0.28.0 form and sends exactly the 0.28.0 body. The chat widget,
`tag.js`, `boot.js` and `visor.js` import no file that changed. No wire change.

- **One question per screen**, in the form's order, then ONE last screen with the contact fields (name, WhatsApp,
  email by the form's setting) and the consent, where the submit button lives. A progress line («Pregunta 2 de 4»,
  then «Último paso: tus datos») and a bar in the brand accent.
- **«Siguiente»** validates the screen's fields with the single screen's messages (focus on the first bad one,
  «Revisa el campo marcado.» announced); Enter in an input does the same, a long text keeps its new line; a submit
  event before the last screen is a «Siguiente», never a send. **«Atrás»** never validates and keeps the answers.
- **Auto-advance**: `single_choice`, `dropdown` and `yes_no` move on 350 ms after a pick with the pointer, Space or a
  tap. Arrow keys only browse the options (a radio group or a closed select changes value on arrows), then Enter or
  «Siguiente» moves on. «Atrás» during the beat cancels it. Text, number, date and `multiple_choice` wait for
  «Siguiente».
- **Accessibility**: a step change announces the new position in the form's live region and focuses the new
  screen's first control (a picked radio when there is one); the first draw focuses nothing. Hidden screens are
  `hidden` (out of the tab order and the accessibility tree).
- **Draft**: the tab's draft also remembers the screen (`step`); it reopens there, never past a required question
  left unanswered, and never focuses on reopening. A single-screen draft is unchanged (no `step`).
- **Server 422**: a refused field brings its screen back and is focused («Revisa esta respuesta.»).
- **Same submit**: honeypot, attribution, `source_ref`/`event_id`, thank-you, alternative message and redirect are
  the single screen's code path; a test asserts the body is identical for the same answers.
- **Motion**: the incoming screen slides and fades in (200 ms) and the card's height follows (200 ms), so the host
  page below moves smoothly instead of jumping; both off under `prefers-reduced-motion`. CSS only, in the shadow root.
- **Fallback**: a `steps` form with no drawable question is drawn as a single screen.
- Bundle: `lead-form.global.js` 14.1 KB gzip (14,408 B; 0.28.0: 12,282 B), budget 13 → 15 KB.

## 0.28.0

**Standalone lead form** (embed#53). Minor. Additive: a new script and a new folder; the chat widget, `tag.js`,
`boot.js` and `visor.js` import no file that changed.

- **`lead-form.global.js`** (`@vitrina/widget/lead-form`, served by the API at `/lead-form.js`): auto-mounts on every
  `[data-vitrina-form="fm_…"]`, fetches `GET /public/forms/{id}` and posts `POST /public/forms/{id}/submissions`.
- **`src/lead-form/`**: `mountLeadForm(el, { formId | definition, apiBaseUrl, submit?, onDone?, navigate? })`. Name and
  WhatsApp number (Chilean mobile or international, formatted as typed), email required/optional/hidden, the eight
  question types (`short_text`, `long_text`, `number`, `date`, `single_choice`, `multiple_choice`, `dropdown`,
  `yes_no`), consent as a notice or a checkbox, honeypot `hp_website`, draft kept for the tab (never the consent).
  Validation on submit, then live; the first bad field gets the focus; errors are announced.
- After sending: the success message inline, the alternative message when `qualified === false` and the form has
  one, or the redirect. `onDone` and a `vitrina-form:done` event on the host element.
- Look: the workspace brand (accent, font, radius, light/dark) and the form's own look as custom properties on
  `:host`; `all: initial` inside, so the page's CSS neither reaches in nor out. The custom CSS slot is empty until
  embed#56. Single screen only; `mode: 'steps'` renders as one screen until embed#55.
- Attribution: `first_touch` / `last_touch` from the package's clinic attribution, the Atribu visitor id, `_fbp`/`_fbc`.

## 0.27.0

**Brand palette, heading face and host Home actions.** Minor. Additive and opt-in: a page that sets none of the
new fields gets exactly the 0.26.0 widget (same stylesheet, same DOM).

- **`theme.palette`**: the host brand's colours (`surface`, `surfaceAlt`, `text`, `muted`, `border`, `accent`,
  `accentText`, `bubbleIn`/`bubbleInText`, `bubbleOut`/`bubbleOutText`, `launcher`/`launcherIcon`). Each goes
  through the colour sanitizer; an unusable one counts as absent. With any usable entry the widget pins its
  surfaces in both colour schemes, and derives what was left out from what was given (text readable on the
  surface, ink readable on the accent, bubbles and launcher). The dark-ground logo follows the painted surface.
- **`theme.radius`**: `soft` or `pill` (fully round buttons) for a brand whose buttons are pills.
- **Fonts**: `jost` and `playfairDisplay` join the list, and **`headingFont`** sets a face for the titles only
  (Home greeting, header name, section titles), loaded the same way as `font`.
- **`home.actions`**: up to 4 host-defined Home cards (`id`, `title`, `subtitle?`, `icon?`, `href?`,
  `closeOnTap?`) above the built-in cards. A tap emits the new **`action { id }`** event; with `href` the card is a
  plain new-tab link, without it the panel closes after the event unless `closeOnTap: false`.
- **`booking: false`**: a page with its own booking step switches the in-widget booking off even when the tenant
  has it on (Home booking card, booking chip and «Mis visitas» gone, the pinned CTA hands off to the host,
  `openBooking()` falls back to the conversation). It can only turn booking off; booking stays server-gated.
- **`logoUrl: null`**: drops the logo the server sends, and its dark-ground variant. Unset keeps today's behaviour.
- All of these are inline-only: `GET /widget/config` does not send them, so no server change is needed.

## 0.26.0

**Chat messages carry the visitor id, `_fbp` and `_fbc`.** Minor.

- A message now sends `tracking_anonymous_id` (the Atribu tracker's `atribu_anon_id` / `atribu_visitor_id`),
  `fbp` and `fbc` (the `_fbp` / `_fbc` cookies) when the page has them, so the chat lead joins the visit and
  Meta can match it. Sites without the tracker or the pixel send exactly what they did before. Demo-mode turns
  never carry them. Needs vitrina-app 15.2.0 or later (older servers ignore the fields). No host-site change.

## 0.25.0

**Inmobiliarias: the floor-plan visor.** Minor. Stacked on 0.24.0 (embed#46).

- **`visor.global.js`** (`@vitrina/widget/visor`, served by the API at `/visor.js`): draws a proyecto's
  floor plans on the inmobiliaria's site with every placed unidad coloured by its live status
  (disponible, reservada, vendida, no disponible). It reads `GET /widget/projects/{id}/visor` once and
  polls `…/visor/status` at the server's cadence (30 s; paused while the tab is hidden). Tabs per plan,
  keyboard-operable shapes, light and dark. A price shows only when the server sends one.
  `<script src=".../visor.js" data-key="pk_…" data-project="…" data-container="#visor" async>`.
- **`setUnit(id | null)`** on the widget: the next message carries `unit_id`, so the agent opens on the
  unidad the visitor tapped («Consultar por esta unidad» sets it and opens the chat prefilled).

## 0.24.0

**Inmobiliarias: documents, developer actions, buyer photos and richer unit cards.** Minor.

- **Document card.** A `file` row (`files: [{ url, filename, mimeType, size? }]`, or a document URL in
  `mediaUrls`) renders as a card with the file's name, «PDF · 2,4 MB» and a download button, above
  its caption. Before, the brochure showed only the caption.
- **Developer Home actions.** Three new `home.prompts` ids: `projects` («Ver proyectos»),
  `showroom_visit` («Agendar visita a sala») and `after_sales` («Post-venta»). The server picks the
  set per tenant (an inmobiliaria running Módulo Proyectos gets these instead of «Publicar mi
  propiedad»); the widget just renders what it is sent.
- **Buyer photos.** When the server sends `photoUploadEnabled: true`, the composer gets a paperclip.
  Up to four photos are staged in a tray, shrunk on the device (longest side 1600 px, JPEG) and sent
  with the next message to `POST /widget/messages/photos` (multipart). The echo shows the photos at
  once; a failed send keeps the files for Retry.
- **Item cards.** `itemCard.subtitle`, up to six facts as a value-over-label grid (was four rows),
  a bigger price, and up to two buttons from `itemCard.cta` / `itemCard.actions`: a `url` opens a
  link, a `message` sends that line as the visitor. A card with no button still gets the generic
  link when it has a `listingUrl`. No labels are hardcoded.
- Dark mode: the selected tab is readable on the navy bar.

## 0.23.6

**The combined tag (`tag.js`) starts Atribu tracking.** Patch.

- Atribu's tracker reads its key and collect endpoint from `window.ATRIBU_TRACKING_KEY` /
  `window.ATRIBU_TRACKING_ENDPOINT`, which Atribu's own snippet sets before loading it. The tag
  injected only the tracker script, so the tracker booted without a key and posted to the host
  page's origin. The tag now sets both from tag-config (`tracking.key`, the new
  `tracking.endpoint`) before it injects the script. Globals the page already set win.
- Additive: a tag-config without `endpoint` sets the key only (the server also carries both on
  `tracker_src`).

## 0.23.5

**«Ver productos» can open the store's catalog** (MacPhones, vitrina-app `webchat.products_url`).
Additive: a config without the new field behaves exactly as 0.23.4.

- New `home.productsUrl` (server config or inline): an absolute http(s) URL, sanitized like the
  logo; anything else is dropped. Inline beats the server's, field-wise like the rest of `home`.
- With it, the `products` prompt card keeps its title and icon, says «Mira el catálogo completo»
  ("Browse the full catalog") underneath and is announced as a link. A tap goes to the catalog
  instead of sending «Quiero ver productos»: in the same tab when the URL is on the host page's
  own origin (the visitor is already on the store; the panel closes first, and only closes when
  they are already on that page), in a new tab otherwise. Nothing is sent to the agent.
- A config refresh moves it both ways, like the prompt cards themselves.

## 0.23.4

**Phones: the keyboard fit works on the first open after a reload** (Android Chrome, real device,
2026-10-19). Patch.

- After a reload mid-page (Chrome restores the scroll with its toolbar collapsed), the first tap on
  the composer showed the toolbar and the keyboard together. 0.23.3 only treated the keyboard as up
  when the visual viewport was more than 150 px shorter than `innerHeight`, and on that path the
  readings did not cross that line, so the panel kept its full height under the keyboard. Closing
  and reopening worked because by then the toolbar was already visible.
- A focused widget field now counts as "keyboard up" on its own (the size gap still counts too).
  The layout height is read fresh on every event as the larger of `innerHeight` and
  `documentElement.clientHeight`, never from a stored baseline.
- The panel re-fits at once on visual viewport resize and scroll, on window resize, and on focus
  changes inside the widget, then again 150, 400 and 800 ms later, because the last step of the
  keyboard and toolbar animation does not always fire an event.

## 0.23.3

**Phones: follow the visual viewport only while the keyboard is up** (iOS 26 check of 0.23.2,
2026-10-19). Patch.

- 0.23.2 sized the open phone panel to the visual viewport at all times. On iOS 26 that viewport
  stops above Safari's floating toolbar, so with the keyboard down the panel could end short of
  100dvh and leave the page showing under the toolbar. The panel now follows the visual viewport
  only while the on-screen keyboard is up (the visual viewport is more than 150 px shorter than the
  layout viewport, the same reading the vitrinadev.com sticky bar uses); otherwise it keeps the
  0.23.1 full-screen layout.

## 0.23.2

**Phones: the keyboard no longer covers the composer** (vitrinadev.com, Android Chrome, 2026-10-19).
Patch: desktop behaviour is unchanged.

- Since Chrome 108 the Android keyboard shrinks only the visual viewport (`interactive-widget=
  resizes-visual`, the default), and iOS Safari behaves the same way, so the full-screen phone panel
  (`position: fixed`, `100dvh`) stayed laid out under the keyboard: the browser panned the page, the
  header slid off the top and the composer could end up under the keyboard. While the panel is open on
  a touch screen it now follows `window.visualViewport` (resize and scroll): it is placed at the
  visible area's offset and sized to its height, so the composer sits right above the keyboard and
  the header stays on screen. Nothing depends on the host page's viewport meta.
- The transcript stays scrolled to the latest message when the keyboard opens, if it was there.
- With the keyboard up the sidebar sheet drops the home-indicator inset under the composer.
- A pinch-zoomed page, a desktop pointer and a closed panel keep the plain layout.

## 0.23.1

**Phones: no keyboard on open, no focus zoom** (vitrinadev.com, iOS 26 Safari, 2026-10-19). Patch:
desktop behaviour is unchanged.

- Opening the panel on a touch-first device (`(pointer: coarse)`) no longer focuses the composer, so
  the on-screen keyboard does not cover the panel before the visitor has read it; they tap the field
  to type. A mouse or trackpad still lands in the composer. Explicit "write a message" actions
  (compose chips, the Home «chat» card, `prefill()`) still focus it.
- On touch screens every widget field (composer, booking and Home-action forms) is 16px. Under 16px,
  iOS zooms the page into the focused field, which left the panel zoomed and cut off on the right.
  Pinch zoom is untouched.
- The mobile peek card drops to the screen edge when the host's `[data-vtr-bar]` is hidden with
  `visibility: hidden` (a bar that fades out in place), instead of floating over the bar's empty box.

## 0.23.0

**Brand-mark avatar** (vitrinadev.com, 2026-10-18). Additive: an install without `agent.avatar` paints
exactly as before.

- New `agent.avatar: 'mark'` (inline and remote config). The assistant's portrait becomes the Vitrina
  mark: an isometric pyramid of two hairline rings (the client's data, the team) with the amber core on
  top (the AI agent), on a hairline tile in the preset's colours. Header, side tab, bubble, peek card
  and bottom-bar slot. Static SVG paths, generated once by `scripts/gen-mark.mjs` from the landing's
  `Iso.tsx` geometry. Takes precedence over `avatarUrl`.
- The mark carries no presence dot and no «IA» badge; it is always an image named «<name>, <label in
  lower case>», and the header's visible disclosure label stays.
- While the assistant is typing the core bobs gently (1.2 s, CSS only); none under
  `prefers-reduced-motion`.
- The assistant's fallback name in demo-mode lines is now «Asistente» (was «Tomás»).

## 0.22.1

**Sidetab launcher refresh** (vitrinadev.com, 2026-10-18). Visual only, same markup and API.

- Hairline edge and a layered soft shadow; 18 px corner; slightly narrower (58 px).
- Portrait 40 px with a hairline ring; the presence dot is smaller and sits at the portrait's foot.
- Chat key: 13 px corner, a light top edge and an accent glow; it grows a touch on hover.

## 0.22.0

**Store prompt cards on Home** (vitrina-app#4419, Vitrina Comercio). Additive: a config without the new
ids paints exactly as before.

- `home.prompts` accepts `products` and `order_status`: «Ver productos» and «Estado de mi pedido» (en:
  "See products", "My order status").
- A tap opens Mensajes and sends «Quiero ver productos» / «¿Cuál es el estado de mi pedido?» through the
  composer's send path, so the store agent's own tools (product search and card, order status) answer.
- The API serves them for ecommerce workspaces from vitrina-app#4419.

## 0.21.0

**Real-estate prompt cards on Home** (vitrina-app#4429). Additive: a config without `home.prompts`
paints exactly as before.

- New `home.prompts: ('properties' | 'visit' | 'list_property')[]` in the remote config and the inline
  `home` option. Unknown ids and repeats are dropped; order is kept; an inline list replaces the server's.
- One card per prompt, after chat/booking and before buy/sell/search: «Ver propiedades», «Agendar una
  visita», «Publicar mi propiedad» (en: "See properties", "Book a visit", "List my property").
- A tap opens Mensajes and sends «Quiero ver propiedades» / «Quiero agendar una visita» / «Quiero
  publicar mi propiedad» through the composer's send path (one shared helper, honeypot included).
- A config refresh adds or removes the cards.

## 0.20.0

**Cards for any catalog item** (embed#36, D81 Comercio / Propiedades). A `stock_card` row now renders
the kind-agnostic `itemCard` the API sends since vitrina-app#4411: photo, title, price, up to four of
the kind's own facts (SKU, talla, dormitorios, superficie…) and a link labelled for the kind («Ver el
producto», «Ver la propiedad», «Ver el servicio», «Ver el tratamiento», «Ver el vehículo», and «Ver el
detalle» for any other kind).

- Precedence: `itemCard` → `stockCard` (older servers) → the row's prose. A malformed card is prose.
- Vehicle cards look exactly as before (no facts row).
- Image and link URLs are still validated to http(s) in the browser.
- Fix: the card link was nearly invisible in dark mode with a dark accent; it is now lifted toward the
  text colour there.

## 0.19.0

**«Con tecnología de Vitrina» credit, with an opt-out** (landing-cro, SEO backlink from every install).
The footer of the open panel now ends with a small muted line, «Con tecnología de **Vitrina**»
(«Powered by Vitrina» in English), where Vitrina is a followed link to
`https://www.vitrinadev.com/?utm_source=widget&utm_medium=referral&utm_campaign=powered_by`
(`target="_blank" rel="noopener"`). It uses the theme's muted colour (light and dark), takes the
footer's existing line (the legacy panel already showed the text, unlinked), and sits next to the AI
disclaimer in the sidebar layout.

- **`showPoweredBy: false`** removes it (and the footer when nothing else is in it). Default `true`.
- The footer's disclaimer and credit are separate nodes (`.vtr-footer-note`, `.vtr-credit`).

## 0.18.1

**`logoOnDarkUrl`**: a logo variant for dark header grounds (reported by Up Autos: a navy wordmark
vanished on the accent header and on an iPhone in dark mode). Top-level or `theme.logoOnDarkUrl`,
inline or from `GET /widget/config` (`theme.logoOnDarkUrl`, from the tenant's published Sitio
header), same URL gate and precedence as `logoUrl`. Each logo slot gets a twin `<img>` and CSS picks
by the ground: the classic accent header shows the dark variant; the tabs header, the Home hero and
the sidebar header (the surface) show it only under `prefers-color-scheme: dark`, never on the cream
preset. With no variant configured the DOM is unchanged.

## 0.18.0

Four opt-in additions (landing-cro, Tomás feedback 2026-10-12). Nothing changes for an install that
sets none of them.

- **`launcherStyle: 'sidetab'`**: in sidebar mode the collapsed desktop launcher is a vertical
  rectangle docked at the right-centre edge, Tomás's portrait over a chat icon, no vertical text and
  no «IA» badge. The ask is a hover/focus tooltip and the aria-label («Chatear con Tomás, Asistente
  IA de Vitrina»); the AI disclosure stays in the sheet header. Phones keep the round portrait.
- **`autoOpen.requireScroll`** (`true` = half a window, or `{ px, viewport }`): a due auto-open
  waits, without giving up, until the visitor has scrolled that far once; it then fires 1.2 s after
  the scroll. Busy detection, session spend and excluded paths work as before.
- **`typingOnSend`**: typing dots from the moment the server accepts the visitor's message until a
  reply lands, «Sigue escribiendo…» beside them after 12 s, gone after 60 s with no reply. The
  server's own typing event no longer cuts that wait short.
- **Scripted chips** (`chips[].reply`, `chips[].next`, `action: 'link' | 'compose'`): a chip with a
  `reply` is answered locally after a 600–900 ms typing beat, with its `next` chips under the reply
  (up to 3 scripted replies in a row). No server call, no AI tokens. The labels tapped are sent as
  `page_context.chips_seen` (≤ 80 chars, newest kept) with the visitor's next typed message, so the
  assistant knows what was already answered. The `chip` event gains `path` and `scripted`.

## 0.17.5

**`launcherStyle: 'bubble'`** (landing-cro). Additive, inline only. In sidebar mode the collapsed
desktop launcher can be a round portrait bottom-right (online dot, IA badge) instead of the docked
side tab; the ask text shows only as a hover/focus tooltip and as the aria-label. The default `tab`
is unchanged, so no existing install changes. Phones already get the round portrait.

## 0.17.4

**`pricePolicy` and `freshConversation`** (landing-cro ticket 35, a live patient
chat next to Tomás). Additive: nothing changes for an install that sets neither.

- `pricePolicy: { mode: 'first_ask' | 'evaluation_only' | 'never' | 'script', script? }`
  is sanitized (unknown mode dropped, `script` trimmed and cut to 400 chars, mode
  `script` without text dropped) and sent as `price_policy` on every
  `POST /widget/messages`. Inline only; never read from remote config.
- `freshConversation: true` clears this publicKey's stored visitor token at init,
  so the instance opens a new conversation. Restart = `destroy()` + `init(...)`.
- Two instances on one page (an IIFE loader instance plus an ESM inline one):
  auto-open no longer opens over a composer focused in the OTHER widget, and each
  instance checks its own host (not the first `[data-vitrina-widget]` in the DOM).
  An inline `destroy()` leaves its container empty, so re-init in it works.

## 0.17.3

**`hide()` / `show()` in the host JS API** (landing-cro web#21). Additive.

- `hide()` takes the whole widget off the page: launcher, peek card, bottom-bar
  slot and panel. An open panel is closed first (`close {source: 'api'}`); a
  showing peek card is withdrawn. Works in bubble, sidebar and inline layouts.
- `show()` puts it back and restores what was on screen: the panel reopens
  (`open {source: 'api'}`, without taking focus), the peek card returns, or just
  the launcher.
- New events `hide {}` and `show {restored: 'panel' | 'teaser' | 'launcher'}`.
- Both are idempotent. `open()` and friends do nothing visible while hidden
  (`show()` then opens the panel). Auto-open waits while hidden, exactly like
  for an open dialog, and fires once the widget is shown (or gives up after 60 s).
- The stub queue (`window.vitrinaChatQueue`) accepts `hide` and `show`.

## 0.17.2

**Demo mode end to end, and a 429 that says why** (vitrina-app#4144, landing-cro
ticket 52). Additive: an install that sends no `mode: 'demo'` is unchanged.

- **429 shows the server's words.** A rejected send (`POST /widget/messages` →
  429) now writes the server's `error.message` (Spanish, written for the
  visitor: «Estás escribiendo muy rápido…») as a line in the transcript instead
  of a generic failure. The message stays on screen with its retry. Other
  statuses stay generic.
- **Demo mode frame.** Entering demo mode (chip, `enterDemo()`, or a typed
  «quiero probar» after a yes) first writes the framing line for the world
  («Voy a responder como el asistente de Automotora Demo, una automotora
  ficticia…»; clinics: a patient, no real health data).
- **Tint stays with the demo.** Bubbles are tinted per message: the replies the
  server marks `mode: 'demo'` (also after a reload) and the visitor's local
  echoes sent in demo mode. Tomás's own bubbles never take the tint. The demo
  business's replies carry a «Demo» tag.
- **Exits.** The «Salir del modo demo» button; a message about the product
  itself («¿y esto cuánto cuesta?», «quiero contratar», «Vitrina») leaves first
  and is sent as a normal message; the 13th message (12 turns used) and 10 idle
  minutes leave too. The exit line («Volví a ser Tomás. Eso que viste es lo que
  haría el asistente de tu negocio…») comes with «Seguir probando».
- **Typed invitation.** On a page with a `demoWorld`, «quiero probar» /
  «hazte pasar por…» is not sent: the widget asks «¿Entro en modo demo?» with
  two buttons.
- **Wire.** With demo mode on, `POST /widget/messages` also carries
  `demo_world` (`automotora` | `clinica`, from the new `demoKind` option, else
  read off `demoWorld`) and `demo_session` (one opaque id per stay). History
  rows may carry `mode: 'demo'`.
- **Events.** `demo_enter{entry: 'api'|'chip'|'typed', world}`,
  `demo_turn{turns}`, `demo_exit{reason: 'api'|'visitor'|'product'|'turns'|'idle', turns}`.

## 0.17.1

**Tomás portrait** (vitrina-embed#26). No API change: `agent.avatarUrl` already
takes the portrait.

- A portrait under 40 px (the side tab, peek card and launcher) is now exposed
  as an image named «Tomás, asistente IA de Vitrina» (from `agent.name` and
  `agent.label`), next to its visible «IA» badge.
- `assets/tomas/` (repo root, not published to npm) holds the generated portrait
  of a person who does not exist: 512 px master, 96/64/40 px AVIF, a 640 px
  WhatsApp crop, and `PROVENANCE.md`. Hosts serve the 96 px AVIF as
  `agent.avatarUrl`.

## 0.17.0

**Sidebar mode** (vitrina-embed#25, D7/D15/D16). All additive: an install
that says nothing keeps the bubble widget, node for node.

- `layout: 'sidebar'`: a 400 px right-docked panel over the page that collapses
  to a side tab; on phones a peek card that opens full screen only on tap and
  hides while a page field is focused. `layout: 'inline'` renders the same chat
  inside a container.
- `preset: 'cream'` (landing tokens, DM Sans, ember `#AD4E00`), a named
  `agent` with its AI disclosure label and «IA» badge, suggested-question
  `chips`, a pinned `cta`, `anchor: 'bottom-bar'` with a `launcherSlot`.
- `autoOpen`: per-page delay, panel or teaser, once per session, off after any
  dismiss, excluded paths, waits for a quiet page, experiment `variant`.
- WhatsApp continuation with a reference code that joins the web conversation.
- Demo mode framing; messages carry `mode: 'demo'` and `page_context`.
- JS API: `prefill`, `send`, `enterDemo`, `exitDemo`, `whatsappUrl`, `on`
  (events), plus the lazy `boot.global.js` stub and a bundle size report.

## 0.16.0

**Spanish dates in sentence case, and the business's language by default**
(vitrina-app#3957).

- **Dates.** «Domingo, 11 de octubre» and «Octubre de 2026», never the
  title-cased «Domingo, 11 De Octubre». The shared date formatters now
  capitalise only the first letter where a date opens a line and keep Intl's
  lowercase mid-sentence («Paga el abono antes del viernes, 9 de octubre»);
  the CSS `text-transform: capitalize` that title-cased every word is gone.
- **Language.** With no `locale` in the snippet, the widget speaks the
  business's language (`GET /widget/config` → `locale` / `defaultLocale`), not
  the visitor's browser: an English browser on a Chilean clinic's page reads
  Spanish. The browser decides only when the business offers several
  languages (`browserLocales`), and only among those. A `locale` in the
  snippet always wins. Before the config answers, the widget assumes Spanish.

## 0.15.0

**Days first, then the day's hours** (vitrina-app#3833). The clinic calendar is
drawn from one read of the clinic's whole booking window
(`GET /widget/clinic/availability/days`), so every day with an opening shows,
however busy the clinic. The old per-month read was a capped list that went
blind after about a fortnight. A day's hours are read when the patient opens
it (`/widget/clinic/availability?date=`). Paging stops at the window's last
month. If the API has no days read yet (404), the widget falls back to the
month read.

## 0.14.1

**The booking carries `utm_id`** (Website ads fix, vitrina-app#3697). The clinic
booking's attribution capture now reads and remembers `utm_id` (Meta's
`{{campaign.id}}`) with the other UTMs, so a booking or draft with no ad id still
files on its campaign.

## 0.14.0

**The clinic widget pays, resumes and manages** (vitrina-embed#18, Website ads).

- **Pay.** A deposit booking shows «Pagar con Mercado Pago», the clinic's own
  checkout for that booking (vitrina-app#3705), in a new tab; the transfer
  accounts stay as the alternative. The confirmation re-reads the booking
  (every 5 s while visible, and on return to the tab, for 30 min) and flips
  from «Pendiente de pago» to «Confirmada» when the payment lands.
- **Resume.** The details step adds the unchecked WhatsApp box (same copy as
  the hosted page) and saves a booking draft once a phone is typed
  (`POST /widget/clinic/drafts`, with this page as `return_url`). `?vt_draft=`
  on the page reopens the widget at the draft (`GET /widget/clinic/drafts/:token`);
  the booking sends `draft_token`, which completes or recovers it.
- **Manage.** «Cambiar hora» and «Cancelar hora» on the confirmation, through
  `/widget/clinic/appointments/:token` (vitrina-app, embed#18) — the manage
  link's token, behind the key.

## 0.13.0

**The clinic booking flow** (vitrina-app#3707, Website ads). A clinic with an
active online-booking landing gets `servicio → profesional (o cualquiera) →
fecha → hora → datos → resumen → listo` in the widget, served by the new
`/widget/clinic/*` routes and booked through the same service as Vitrina's
hosted booking page. The flow is chosen by the server (`clinicBooking` on
`/widget/config`); the dealer's test-drive flow is unchanged.

- The landing's services (duration, price, deposit), professionals and
  branding; "any professional" shows everyone's hours and books whoever's
  hour it is.
- The booking sends the ad click: UTMs and `fbclid`/`gclid` from the landing
  URL (kept for the tab) and the Vitrina tag's anonymous id. Nothing that
  names the page is sent, and no ad-platform tag is loaded.
- A slot taken while the patient typed sends them back to the hours with
  their details kept.
- The confirmation shows the code, the manage link and, for a deposit
  service, the amount and deadline, with an empty slot for the checkout
  link (vitrina-embed#18).
- New inline option `landing` (slug) for a clinic with several landings.

## 0.12.0

**The combined tag carries the visitor across to the hosted booking page**
(vitrina-app#3701, Website ads). A clinic's "Agendar" button usually links to
Vitrina's hosted booking page on another domain, so the visit that came from
an ad and the booking made there could not be joined. `tag-config` now names
the booking page (`booking_link: { origin, path_prefix, param }`), and the tag
appends `?vt_aid=<anonymous visitor id>` to links pointing at it when they are
clicked (left, middle or "open in new tab"), and to an embedded booking
`<iframe>` once the tracker has an id. The booking page sends it with the
booking. No id (consent denied, tracker not loaded) leaves the link untouched;
nothing else on the page is changed.

## 0.11.0

**The combined tag's measurement beacon now loads by default.** A site in
Chile does not need a cookie banner, so with no consent tool installed the
beacon used to never load; now it does. It holds back only when the page
explicitly denies tracking (behaviour change, hence the minor bump).

- No consent signal at all: the beacon loads.
- Google Consent Mode v2 `analytics_storage` / `ad_storage` explicitly
  `denied`, or `window.__vitrinaConsent === false`: it does not load, and
  loads later if consent becomes granted (polled for up to 20s).
- A `dataLayer` with no consent default yet: the tag waits about 1.5s, then
  loads unless a denial was set in the meantime.
- Consent Mode entries pushed through `gtag()` (an `arguments` object, not an
  array) are now read; they were ignored before.
- The assistant half is unchanged: it never waits on consent.

## 0.10.0

**The combined tag** (vitrina-app#1594/#1595/#1610): a second `<script>`
entry, `@vitrina/widget/tag` (`dist/tag.global.js`), that boots the assistant
AND Atribu's attribution tracker from ONE install instead of two. The plain
`@vitrina/widget/loader` is unchanged — this is additive.

- Site id from `data-site`, same as the plain loader, with a `?site=` fallback
  read off the tag's own `src` — Google Tag Manager's Custom HTML strips
  `data-*` when it re-creates a `<script>` tag, so the fallback is load-bearing
  for the GTM install path (vitrina-app#1611), not a nicety.
- `apiBaseUrl` defaults to the tag's own origin (`+ /api/v1`) — the common
  install needs only `data-site` / `?site=`; `data-api-base` / `?api=` exist
  to override it (local dev, a non-default deployment).
- ONE fetch, `GET {apiBase}/public/sites/{siteId}/tag-config`, resolves BOTH
  halves: `{ assistant, tracking }`. `tracking` is `null` when the tenant
  holds no Vitrina Ads entitlement — the assistant boots regardless.
- The tracker half is consent-mode aware: it waits for `window.__vitrinaConsent`
  (a boolean or a function) or Google Consent Mode v2's `dataLayer` `consent`
  entries before injecting Atribu's collector script, polling for up to 20s.
  The assistant never waits on this — it boots exactly like the plain loader.
- Each half is independent past config resolution: a tracker-injection
  failure never blocks the assistant and vice-versa.

## 0.9.3

The Turnstile gate now follows the **live** config instead of the config the
booking controller was born with.

A returning visitor carries a cached remote config. When that cache predates
the site key (written by a widget older than 0.9.2, or by a tenant that had no
key yet), its `bookingEnabled: true` builds the booking controller at init —
before `GET /widget/config` answers with the key — and 0.9.2 left that
controller without a gate for the rest of the pageview. Every confirm then
POSTed tokenless against a server that refuses tokenless bookings: "No pudimos
agendar. Reintenta." on every dealer site, for every returning visitor's first
session after the upgrade (seen on lovende.cl, 2026-09-02).

`BookingController.setTurnstile(gate)` swaps the gate after construction and
repaints the resumen pane when it is showing; `init()` calls it once the live
config resolves. The gate is keyed on the site key, so a tenant that moves to
another widget gets a fresh gate, and a tenant that switches Turnstile off
goes back to the tokenless POST (server fails open), exactly as before.

## 0.9.1

Home header redesign (founder feedback): the accent gradient hero is gone.
The brand accent is now a slim 5px top line on the panel (tabs mode); the
Home header sits on the surface with regular text colors and a hairline
under it, and the cards flow below instead of floating over a fade.

## 0.9.0

Three automotive quick actions on the Home screen — **comprar un auto**,
**vender tu auto** and **lo buscamos por ti** — each a card that opens a short
form inside the panel, and each off unless the tenant turns it on.

### Nothing changes for a tenant with no cards

The load-bearing property, again. With no `home.cards`, `setHomeCards` builds
nothing: no card, no `.vtr-ha` overlay, no `data-home-action`, and
`resolveConfig().home` resolves to the same three-key object 0.8.x resolved to.
A tenant with Home off and no cards gets `header → messages → typing → banner →
composer → footer`, node for node, and the suite asserts that list.

`openBooking()`, `bookingLabel` and the tabs keep their semantics exactly.

### `home.cards` — the config surface

```json
{ "home": { "enabled": true, "cards": { "buy": true, "sell": true, "search": true } } }
```

Opt-IN per card: only an explicit `true` counts, and the bag merges FIELD-WISE
under an inline `home.cards`, so a page can force one card on and still let
Vitrina decide the other two. Which cards a vertical turns on by default is the
server's decision — the widget renders what resolves.

### Two destinations, deliberately different

**Buy** and **search** are one screen each (nombre · teléfono · email? · what
you are after · presupuesto · consent) and they are **messages**: the form
composes one, sends it down the ordinary pipeline with the visitor's name,
phone and email attached, and then gets out of the way — the overlay closes,
Mensajes opens, and the reply arrives in the thread the visitor is already
looking at. There is no second success screen, because the conversation is the
confirmation. A send that cannot start keeps the form and every word in it.

**Sell** is an **intake**, four steps — *Tu auto* (patente, marca, modelo, año,
kilómetros) → *Detalles* (versión?, precio esperado?, plazo de venta, región,
comentarios?) → *Fotos* (optional and skippable, ≤8 files, ≤10 MB each,
client-validated with the rejected one named rather than silently dropped) →
*Tus datos* (nombre, teléfono o email, consent) — posting `multipart/form-data`
to `POST /widget/consignments` with the photos under a repeated `fotos` field.
`201 received` and `200 duplicate` are the SAME success screen: the dealer
already having the car is our bookkeeping, not the visitor's problem. A 415
names the photos; anything else is a plain retry with the form intact.

Numbers are read the way Chileans type them — `42.000` and `$8.500.000` reach
the wire as `42000` and `8500000` — and the patente is upper-cased so `bcdf12`
and `BCDF12` are one car on the ledger.

### `openHomeAction(kind)` — for a page that already has the button

```js
// true  → the visitor is looking at that form
// false → they got the conversation panel instead (that card is off, or
//         GET /widget/config has not answered yet — in which case the form
//         still opens by itself once it does, unless the panel was closed)
const onForm = window.vitrinaChatInstance?.openHomeAction('sell') ?? false;
```

Same contract as `openBooking()`, deferred intent included, so a storefront
hero's "Vende tu auto" is one call rather than a second implementation of the
form. The gate is the CARD, not the Home tab: a tenant whose panel opens
straight into the conversation can still be driven to the intake.

### Consent, recorded rather than implied

The consignment intake sends the consent trio together — `consent_granted`,
`consent_source_url` (the host page, ≤2048 chars) and
`consent_text_version: "widget-0.9"` — because Ley 21.719 asks WHICH text was
shown, not merely that a box was ticked. The version string changes when the
copy does, and never otherwise.

### Also

- New i18n copy in both locales (parity test still exhaustive), a honeypot in
  the overlay chrome so all three forms carry `hp_website`, and three new
  stroked glyphs (car, price tag, magnifier).
- `submitConsignment()` on the transport: the package's first multipart call —
  the browser sets `Content-Type` and its boundary, and we send only
  `Authorization` plus the usual `?siteKey=`.
- No Turnstile client code, matching the booking precedent (see the PR notes).

## 0.8.2

The header title ("Conversemos") is now absolutely centered in both header
shapes — the legacy accent band and the compact tabs/help headers — instead of
sitting left of center next to the logo. Long titles ellipsize at 55% of the
header width; the close button keeps its right edge via margin-left:auto.

## 0.8.1

Spacing fix: the entry-chip row (`.vtr-actions`, e.g. "Agendar visita" /
"Agendar demo") now carries 10px bottom padding — it used to sit directly on
the composer's top border with zero separation.

## 0.8.0

The panel can be more than a transcript: an Intercom-style **Home** screen and a
**Help** FAQ, both server-driven, both off by default.

### Nothing changes for a tenant who configures nothing

This is the load-bearing property of the release. With no `home` and no `help`,
`ensureViews()` is never reached — there is no `.vtr-views` wrapper, no
`.vtr-tabs` node, no `data-tabs` and no `data-active-view` on the panel, and the
header keeps its accent band. The panel's children are still
`header → messages → typing → banner → composer → footer`, node for node, and
the test suite asserts that exact list so a future wrapper breaks a test rather
than a dealer's site.

`openBooking()` keeps its semantics exactly, including the pending-open path.

### `home` — a landing screen in front of the conversation

```json
{ "home": { "enabled": true, "title": "¡Hola! 👋", "subtitle": "¿Cómo te podemos ayudar?" } }
```

A hero in the tenant's accent — logo, an overlapping stack of up to three faces
from `team`, greeting — with cards floating over its fade:

- **the last message**, one line, markdown stripped, only when there is a
  conversation to come back to;
- **"Envíanos un mensaje"**, always, because that is what the widget is for;
- **the booking card**, only for a tenant whose agenda is on, titled with their
  `bookingLabel` and never with our copy, opening the same overlay by the same
  gated path as the chip.

`title` and `subtitle` are optional and fall back to localized defaults.

### `help` — an FAQ accordion, and one way out

```json
{ "help": { "enabled": true, "faqs": [{ "q": "¿Cómo agendo?", "a": "Desde **Agendar visita**." }] } }
```

Answers are markdown, rendered through the same node-building renderer as every
agent reply — a pasted `<img onerror=…>` is text, in every path, because nothing
in this package parses HTML. Several answers can stand open at once. One sticky
button at the bottom drops the visitor into the composer.

Enabled means the flag AND at least one usable question: a Help tab that opens
onto nothing is worse than no Help tab, so it is re-derived client-side after
the sanitizers have run.

### `team` — faces on the hero

```json
{ "team": [{ "name": "María Fernández", "avatarUrl": "https://cdn.dealer.cl/maria.jpg" }] }
```

Up to five accepted, the first three drawn. An `avatarUrl` that is not an
absolute http(s) URL becomes the member's initials on a colour picked by hashing
their name — stable across every repaint, and never a broken image.

### Layering and failure modes

`home` and `help` merge FIELD-WISE under the inline config, like `theme`: an
inline `home.title` beats the server's while the server's `home.enabled` still
decides whether the tab exists. `team` replaces the server's list wholesale.

Every cap fails per-item rather than all-or-nothing: `title` ≤ 80,
`subtitle` ≤ 120, ≤ 20 FAQs (`q` ≤ 200, `a` ≤ 2000), ≤ 5 team members
(`name` ≤ 40). A malformed FAQ entry drops itself and the rest still render; an
over-long title falls back to the default rather than being cut mid-sentence.
The sanitizers run on the wire AND in `resolveConfig`, so a tampered
last-known-good cache cannot smuggle an unvalidated value into the panel.

### Where the visitor lands

Home, unless replies were waiting behind a closed panel — then Messages. The
host marks the conversation read immediately before opening, so the unread
count always reads zero by then; the widget remembers the fact separately.

### Panel size

400×704 (from 360×520), with or without the tabs. The old card was sized for a
transcript and nothing else. Still `max-width: calc(100vw - 40px)`, still
fullscreen at ≤480px.

## 0.7.0

The widget wears the tenant's brand: their word for the booking flow, their
typeface, their logo.

### `bookingLabel` — the chip says what the tenant configured

```js
window.vitrinaChat = { /* … */ bookingLabel: 'Agendar demo' };
```

Used **verbatim**, in whatever language it is written in — it is the dealer's
own word for their flow, not a translation key, so a chrome-language change
leaves it alone. Trimmed; blank or over 40 characters falls back to the built-in
"Agendar visita" / "Book a visit". Resolved from `GET /widget/config` too, so it
is set in Vitrina and reaches installed widgets without anyone editing a page.

Because the chip can now say "Agendar demo", the rest of the flow may no longer
insist on a *visita*. Every string that would have contradicted a custom label is
now neutral — see **Copy** below. The default chip copy is unchanged.

### `font` — DM Sans and six more, or the native stack

```js
window.vitrinaChat = { /* … */ font: 'dmSans' };
```

`'system'` (the default) loads nothing and renders exactly as before. The other
values — `dmSans`, `ibmPlexSans`, `poppins`, `nunitoSans`, `archivo`,
`montserrat`, `saira` — load one Google Fonts stylesheet each.

The mechanics matter on a third-party site. `@font-face` is not a selector, and
browsers only match font-face rules declared in the **document's** font source —
a face declared inside a shadow root is silently ignored. So the widget appends
one `<link rel="stylesheet" data-vitrina-font="…">` to the host page's `<head>`
(idempotent per family, across re-inits and across a `destroy()`/`init()` cycle)
and applies the family *inside* the shadow styles, over a fallback stack that
ends in the fonts the widget has always used.

Nothing about the widget is deferred on that stylesheet. A dealer CSP that
blocks it, a 404, an offline visitor: the text renders in the fallback stack and
everything else behaves identically. Sites with a strict CSP that choose a
non-system font need `style-src https://fonts.googleapis.com` and `font-src
https://fonts.gstatic.com` — and need neither when `font` is `system`.

### `logoUrl` — the tenant's mark in the panel header

Top-level now (`logoUrl`), matching the shape `GET /widget/config` sends. The
older `theme.logoUrl` still works; the top-level one wins when both are set, and
inline still beats the server in either spelling.

The header logo is also **no longer cropped**: it was a 28×28 `object-fit: cover`
square, which turned every wide dealer wordmark into its middle third. It is now
sized by height (22px, `object-fit: contain`, max 108px wide), so a wordmark
reads. A missing, blank or non-http(s) URL means no logo at all — never a broken
image, never an empty box.

### Copy

Neutral wording for the strings that would have contradicted a custom booking
label. Only these changed:

| Key                | es (was → now)                                    | en (was → now)                                    |
| ------------------ | ------------------------------------------------- | ------------------------------------------------- |
| `myVisits`         | Mis visitas → **Mis reservas**                     | My visits → **My bookings**                        |
| `stepDoneTitle`    | Visita agendada → **Reserva confirmada**           | Visit booked → **Booking confirmed**               |
| `cancelTitle`      | Cancelar visita → **Cancelar reserva**             | Cancel visit → **Cancel booking**                  |
| `cancelledTitle`   | Visita cancelada → **Reserva cancelada**           | Visit cancelled → **Booking cancelled**            |
| `confirmCta`       | Confirmar visita → **Confirmar reserva**           | Confirm visit → **Confirm booking**                |
| `cancelVisitCta`   | Cancelar visita → **Cancelar reserva**             | Cancel visit → **Cancel booking**                  |
| `keepVisitCta`     | Mantener la visita → **Mantener la reserva**       | Keep the visit → **Keep the booking**              |
| `noVisits`         | …no tienes visitas agendadas → **…no tienes reservas agendadas** | You have no booked visits yet → **You have no bookings yet** |
| `consentLabel`     | …coordinar esta visita → **…coordinar esta reserva** | …arrange this visit → **…arrange this booking**   |
| `privacyNote`      | …coordinar la visita → **…coordinar la reserva**   | …arrange the visit → **…arrange the booking**      |
| `writeUsDraft`     | …agendar una visita… → **…reservar una hora…**     | …book a visit… → **…book a time…**                 |
| `otherDeviceDraft` | …reservé una visita… → **…reservé una hora…**      | …booked a visit… → **…booked a time…**             |

`bookVisit` ("Agendar visita" / "Book a visit") is unchanged — it is the default
the tenant label replaces.

### Notes

Purely additive on the config surface: every widget installed today renders
byte-identically, because `font` defaults to `system` and the other two default
to the behaviour they already had. The inline-wins precedence is the same one
`theme` / `locale` / `welcomeMessage` have always followed, and all three new
fields count as pinned appearance — a page that sets one is never held back
waiting for `GET /widget/config`.

## 0.6.0

The host page can open the agenda itself.

### `openBooking()` on the public handle

A site that already shows the ask — a dealer's "Agendar visita" button, a
landing page's "Agendar demo" — no longer has to answer that click with a chat
panel and leave the visitor hunting for the chip:

```js
// true  → the visitor is looking at the calendar
// false → they got the conversation panel instead
const onCalendar = window.vitrinaChatInstance?.openBooking() ?? false;
```

The panel opens in every case, because the conversation is the honest fallback
whenever the agenda cannot appear — so `false` is a fallback, never a failure.
It means one of two things: this tenant has booking off, or `GET /widget/config`
has not answered yet. The second is **held, not dropped** — the calendar opens
by itself the moment the gate answers yes, unless the visitor closed the panel
first, since an overlay must never appear under the cursor of someone who
walked away.

Purely additive: `init()` returns the same handle it always did, plus this. A
tenant without the agenda still constructs no booking node at all.

### Fixed

- The booking suite's fixture pinned day 12 of the current month, so from the
  12th onward it booked a visit in the PAST and the "Mis visitas" badge
  assertion failed — a red suite that had nothing to do with the widget. Every
  date is now computed from `now`, month boundaries included.

## 0.4.0

A visitor can book a visit without writing a single message.

### Booking, inside the chat (S15-21)

When the dealer switches on **Agendar visita** (Configuración › Conexiones ›
Web chat), a chip appears over the composer: fecha → hora → datos → resumen →
confirmación, against the dealership's real calendar (`/widget/appointments*`,
the same ledger the team and the AI book into). Days without hours are dimmed,
month navigation stops at the tenant's real booking horizon and says so, and a
taken hour is shown greyed rather than hidden — the agenda looks real because
it is. The confirmation hands the visitor a reservation code (`A-n`, the same
folio the dealer sees) and "Mis visitas" lets the same browser review and
cancel it — the management token never leaves localStorage and is a
capability, so it is never rendered or logged.

**Consent is required and recorded.** The form does not submit without the
checkbox, and the booking carries the timestamped consent.

**The race is handled honestly.** If the hour (or the car) is taken while the
visitor types, the widget says which of the two happened, refreshes the grid,
and keeps everything they wrote.

**Tenant off = byte-identical widget.** Without `booking_enabled` there is no
chip, no tab, no card — nothing to discover.

### Mobile, finally full-screen

Under 480px the panel is now a full-screen sheet (`100dvh`) instead of a
desktop card floating on a phone. This applies to chat too, booking or not.

### Notes

- Requires vitrina-app ≥ the S15-21/BE-C API for the full experience
  (horizon, dimmed hours, per-reason refusals); against an older API the flow
  still completes with an available-only grid and generic copy.
- Bundle: 11.4 → 23.3 KB gzipped (the flow, its strings and its styles).

## 0.3.0

The widget asks Vitrina what it should look like.

### Appearance can finally change after install

Until now the only way to theme the widget was the `window.vitrinaChat` object
pasted into the dealer's HTML. Changing the bubble's colour meant asking every
dealer to edit their own site — so in practice nobody's widget ever changed, and
the appearance a dealer picked on install day was the appearance they had
forever.

`init()` now fetches `GET /widget/config`, which resolves colour, corner, logo,
greeting and language from the dealer's own Vitrina settings. A dealer restyles
their bubble in **Configuración › Conexiones › Web chat** and every installed
copy picks it up within about a minute. The install snippet is down to
`publicKey` + `apiBaseUrl`.

**Anything set inline still wins.** That is deliberate and it is what makes this
a non-event for existing sites: every widget installed before 0.3.0 carries a
fully-populated inline config, so none of them change by a pixel. An inline
value is now a per-site override rather than the only way to set anything.

**It fails open.** A network error, an older API with no such route, a malformed
answer — the widget renders with the inline/default theme and works normally. A
dealer's chat must never be worse off for our having asked a cosmetic question.

**It does not flash.** The last good answer is cached in `localStorage`, so a
repeat visitor's first paint is already correct with no network wait. Only a
first-ever visit to a site that pinned nothing inline can be blind, and there the
launcher is held back until the answer lands — for at most 1.2s, on a timer that
runs regardless of the network, so a hung request can never leave a dealer's site
without a chat button.

Opt out entirely with `remoteConfig: false`.

### Other

- The panel header's logo element is now always present (hidden, `src`-less)
  rather than conditionally inserted, so a logo arriving with the served config
  lands in the right slot without re-ordering the header.
- A `br` → `bl` change now clears the old side on the light-DOM host element.
  Leaving `right: 0 !important` behind while adding `left: 0` would have
  stretched the host across the viewport and swallowed clicks on the page under
  it.

## 0.2.0

The reliability floor. Everything below is either a bug a visitor could see, or
a promise the platform was already making and not keeping.

### A visitor's message is never lost

A visitor typed a message, the post-send refetch failed, and their own text
vanished off the screen while the widget said "sent". Two defects combined:

- the optimistic bubble was a DOM-only artifact, destroyed by any repaint — and
  a repaint follows every send;
- `fetchHistory` returned `[]` on **every** failure, so a 500 was
  indistinguishable from an empty conversation.

Both are fixed at the root. The echo is now a real entry in the message list
with a `pending` / `failed` status, so it survives repaints by construction. A
failed history fetch repaints nothing. A failed send renders an inline retry
that re-sends with the original client message id, so retrying a message that
did in fact land is idempotent.

### The AI's markdown actually renders

The platform told the model that markdown renders and links are clickable. The
widget painted every reply with `textContent`, so the first reply a visitor read
after a dealer enabled the AI would have contained literal asterisks.

A deliberately small subset now renders — bold, italic, inline code, links,
bullet and numbered lists, newlines — built from DOM nodes. No markdown library
and no `innerHTML`: an injected tag is a text node on every path, because no
path parses HTML. Link hrefs are http/https only and open with
`rel="noopener noreferrer"`.

### Reconnection is visible

The transport always knew it was reconnecting — backoff with jitter, re-mint on
401, longer backoff on rate limiting — and never told anyone. It does now, on
change only, so the banner cannot flap. A 401 that re-mints successfully stays
silent, because nothing was wrong from the visitor's point of view.

### A closed panel badges its unread replies

A reply arriving while the panel is shut increments a count on the launcher.
Opening clears it. No sound, no browser notification, no favicon dot, no title
flashing: a count is a signal, the rest is an interruption on someone else's
website.

### Also

- A typing indicator, shown when either the AI or a person begins composing.
  The visitor is never told which — deliberately. It clears when a reply arrives
  or when the event's TTL elapses, so a producer that crashes cannot leave a
  permanent lie on screen.
- A single anonymous line when a person joins the conversation. It names nobody.
- Vehicle cards: a photo, title, price and link, beneath the AI's reply rather
  than instead of it. A widget that does not recognise the message type renders
  the prose, so this degrades rather than breaking.
- Unrecognised realtime event types are ignored, and can never advance the
  history cursor. This is what lets the server ship new events without waiting
  for dealers to upgrade a script tag.
- `https://api.vitrinadev.com/widget.js` now serves the loader, so a dealer's
  Content-Security-Policy needs exactly one Vitrina origin.

### Breaking (internal only — `init()` is unchanged)

- `fetchHistory` returns a discriminated `HistoryOutcome` instead of a bare
  array.
- `openStream` takes a handlers object instead of a bare callback.
- `WidgetUi.appendOptimistic` is gone. A local echo is a message, not a DOM node.

Requires an API that projects `clientMessageId` on inbound rows (vitrina-app
≥ 2.5.0).

## 0.1.1

Send `?siteKey=` on every request so the CORS preflight can resolve the key.

## 0.1.0

Initial release.
