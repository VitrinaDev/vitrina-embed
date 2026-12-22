// The inline booking block's stylesheet: one CONSTANT string, injected once
// into the block's shadow root. Never built from input: the dynamic bits are
// custom properties set with style.setProperty from sanitized values
// (theme.ts) and closed-set data attributes (`data-tone`, `data-radius`).
//
// THE BLOCK HAS NO GROUND. No background, no card: it sits in the dealer's
// content column on the dealer's page colour. Borders and fills are therefore
// translucent ink, so they hold on white, cream, navy or black alike.
//
// RESPONSIVE BY THE CONTAINER, not the viewport: the same block lands in a
// 320px sidebar of a 1440px page and in a 1100px column. `.vb-root` is a size
// container and every breakpoint is a container query; a browser without them
// keeps the narrow layout, which is correct at any width.

export const INLINE_BOOKING_CSS = `
:host { all: initial; display: block; scroll-margin-top: 96px; }
*, *::before, *::after { box-sizing: border-box; }
[hidden] { display: none !important; }

.vb-root { container-type: inline-size; container-name: vb; }
.vb {
  --vb-text: #111827;
  --vb-muted: #5b6472;
  --vb-border: rgba(17, 24, 39, 0.16);
  --vb-border-strong: rgba(17, 24, 39, 0.5);
  --vb-fill: rgba(17, 24, 39, 0.045);
  --vb-field: rgba(255, 255, 255, 0.7);
  --vb-danger: #b42318;
  --vb-danger-fill: rgba(180, 35, 24, 0.08);
  --vb-ok: #067647;
  --vb-ok-fill: rgba(6, 118, 71, 0.1);
  --vb-accent: #111827;
  --vb-on-accent: #ffffff;
  --vb-r-tile: 14px;
  --vb-r-ctl: 12px;
  --vb-r-chip: 999px;
  --vb-r-card: 16px;
  color-scheme: light;
  display: flex; flex-direction: column; gap: 20px;
  font-family: var(--vb-font, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif);
  font-size: 15px; line-height: 1.45; font-weight: 400;
  color: var(--vb-text); text-align: start;
  -webkit-font-smoothing: antialiased; -webkit-text-size-adjust: 100%;
}
.vb[data-tone="dark"] {
  --vb-text: #f8fafc;
  --vb-muted: #aab2bf;
  --vb-border: rgba(255, 255, 255, 0.2);
  --vb-border-strong: rgba(255, 255, 255, 0.6);
  --vb-fill: rgba(255, 255, 255, 0.07);
  --vb-field: rgba(255, 255, 255, 0.05);
  --vb-danger: #fda29b;
  --vb-danger-fill: rgba(253, 162, 155, 0.12);
  --vb-ok: #47cd89;
  --vb-ok-fill: rgba(71, 205, 137, 0.14);
  color-scheme: dark;
}
.vb[data-radius="soft"] { --vb-r-tile: 16px; --vb-r-ctl: 14px; --vb-r-card: 20px; }
.vb[data-radius="pill"] { --vb-r-tile: 18px; --vb-r-ctl: 999px; --vb-r-card: 22px; }

.vb-sr {
  position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0;
  overflow: hidden; clip: rect(0 0 0 0); clip-path: inset(50%); white-space: nowrap; border: 0;
}
/* Element resets stay at element specificity, so every class below wins. */
p, h3 { margin: 0; }
button { font: inherit; -webkit-tap-highlight-color: transparent; }
:focus { outline: none; }
:focus-visible { outline: 2px solid var(--vb-text); outline-offset: 2px; }

.vb-intro { color: var(--vb-muted); max-width: 62ch; text-wrap: pretty; }
.vb-intro strong { color: var(--vb-text); font-weight: 600; }

.vb-screen { display: flex; flex-direction: column; gap: 20px; }
.vb-stage { display: flex; flex-direction: column; gap: 20px; min-height: 290px; }
.vb-section { display: flex; flex-direction: column; gap: 10px; min-width: 0; }
.vb-label {
  display: flex; align-items: center; justify-content: space-between; gap: 12px;
  min-height: 28px; font-size: 13px; font-weight: 600; letter-spacing: 0.01em;
}
.vb-label-text { display: flex; flex-wrap: wrap; align-items: baseline; column-gap: 8px; min-width: 0; }
.vb-label-aside { font-weight: 400; color: var(--vb-muted); }

/* --- Day strip ------------------------------------------------------------ */
.vb-strip-nav { display: none; gap: 6px; flex: none; }
.vb-navbtn {
  width: 28px; height: 28px; padding: 0; border-radius: 999px;
  border: 1px solid var(--vb-border); background: transparent; color: var(--vb-text);
  display: grid; place-items: center; cursor: pointer;
  transition: background-color 0.15s ease, border-color 0.15s ease, opacity 0.15s ease;
}
.vb-navbtn svg { width: 14px; height: 14px; }
.vb-navbtn[data-dir="next"] svg { transform: rotate(180deg); }
.vb-navbtn:hover { background: var(--vb-fill); border-color: var(--vb-border-strong); }
.vb-navbtn:disabled { opacity: 0.35; cursor: default; background: transparent; border-color: var(--vb-border); }

.vb-strip {
  position: relative; display: flex; gap: 8px; margin: -4px; padding: 4px;
  overflow-x: auto; overscroll-behavior-x: contain;
  scroll-snap-type: x mandatory; scroll-padding-inline: 4px;
  scrollbar-width: none; -webkit-overflow-scrolling: touch;
}
.vb-strip::-webkit-scrollbar { display: none; }
.vb-strip[data-fade="end"], .vb-strip[data-skeleton] {
  -webkit-mask-image: linear-gradient(to right, #000 calc(100% - 48px), transparent);
  mask-image: linear-gradient(to right, #000 calc(100% - 48px), transparent);
}
.vb-strip[data-fade="start"] {
  -webkit-mask-image: linear-gradient(to left, #000 calc(100% - 48px), transparent);
  mask-image: linear-gradient(to left, #000 calc(100% - 48px), transparent);
}
.vb-strip[data-fade="both"] {
  -webkit-mask-image: linear-gradient(to right, transparent, #000 48px, #000 calc(100% - 48px), transparent);
  mask-image: linear-gradient(to right, transparent, #000 48px, #000 calc(100% - 48px), transparent);
}
.vb-day {
  flex: 0 0 auto; width: 64px; min-height: 82px; padding: 10px 4px;
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px;
  border: 1px solid var(--vb-border); border-radius: var(--vb-r-tile);
  background: transparent; color: var(--vb-text); cursor: pointer;
  scroll-snap-align: start;
  transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;
}
.vb-wd, .vb-mo {
  font-size: 11px; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase;
  line-height: 1.3; color: var(--vb-muted);
}
.vb-dn { font-size: 22px; font-weight: 700; line-height: 1.2; letter-spacing: -0.01em; font-variant-numeric: tabular-nums; }
.vb-day:not(:disabled):not([aria-checked="true"]):hover { border-color: var(--vb-border-strong); background: var(--vb-fill); }
.vb-day[aria-checked="true"] { background: var(--vb-accent); border-color: var(--vb-accent); color: var(--vb-on-accent); }
.vb-day[aria-checked="true"] .vb-wd, .vb-day[aria-checked="true"] .vb-mo { color: inherit; opacity: 0.85; }
.vb-day:disabled { cursor: default; border-color: transparent; background: var(--vb-fill); opacity: 0.5; }
.vb-day:disabled .vb-dn { font-weight: 500; color: var(--vb-muted); }

/* --- Hours ---------------------------------------------------------------- */
.vb-hours {
  display: grid; grid-template-columns: repeat(auto-fill, minmax(78px, 1fr)); gap: 8px;
  align-content: start; min-height: 96px;
}
.vb-hour {
  min-height: 44px; padding: 0 10px;
  border: 1px solid var(--vb-border); border-radius: var(--vb-r-chip);
  background: transparent; color: var(--vb-text); cursor: pointer;
  font-size: 15px; font-weight: 600; font-variant-numeric: tabular-nums; white-space: nowrap;
  transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;
}
.vb-hour:not(:disabled):not([aria-checked="true"]):hover { border-color: var(--vb-border-strong); background: var(--vb-fill); }
.vb-hour[aria-checked="true"] { background: var(--vb-accent); border-color: var(--vb-accent); color: var(--vb-on-accent); }
.vb-hour:disabled { cursor: default; opacity: 0.45; }
.vb-hour[data-taken] { text-decoration: line-through; font-weight: 500; color: var(--vb-muted); background: var(--vb-fill); border-color: transparent; }
.vb-hours-note { grid-column: 1 / -1; color: var(--vb-muted); font-size: 14px; padding-top: 10px; }

/* --- Skeleton (same boxes as the loaded picker: nothing below it moves) ---- */
.vb-skel { background: var(--vb-fill); border-color: transparent !important; color: transparent; pointer-events: none; animation: vb-pulse 1.4s ease-in-out infinite; }
.vb-skel-label { width: 96px; height: 13px; border-radius: 6px; }
.vb-strip[data-skeleton] { overflow: hidden; }
@keyframes vb-pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.45; } }

/* --- Dead ends: failed, no hours, no schedule ----------------------------- */
.vb-state {
  flex: 1; display: flex; flex-direction: column; align-items: flex-start; justify-content: center; gap: 6px;
  padding: 28px 24px; border: 1px dashed var(--vb-border); border-radius: var(--vb-r-card);
}
/* A dead end keeps its own height: the reserve is for the picker that replaces a skeleton. */
.vb[data-mode="failed"] .vb-stage, .vb[data-mode="empty"] .vb-stage, .vb[data-mode="notConfigured"] .vb-stage, .vb[data-mode="coordination"] .vb-stage { min-height: 0; }
.vb-state-icon {
  width: 40px; height: 40px; border-radius: 999px; background: var(--vb-fill); color: var(--vb-muted);
  display: grid; place-items: center; margin-bottom: 6px;
}
.vb-state-icon svg { width: 20px; height: 20px; }
.vb-state-title { font-size: 16px; font-weight: 600; }
.vb-state-body { color: var(--vb-muted); max-width: 52ch; }
.vb-state-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 16px; margin-top: 10px; }

/* --- Messages ------------------------------------------------------------- */
.vb-alert {
  display: flex; align-items: flex-start; gap: 10px;
  padding: 12px 14px; border-radius: var(--vb-r-ctl);
  background: var(--vb-danger-fill); color: var(--vb-danger);
  font-size: 14px; font-weight: 500;
}
.vb-alert svg { width: 18px; height: 18px; flex: none; margin-top: 1px; }
.vb-alert:empty { display: none; }

/* --- Form ----------------------------------------------------------------- */
.vb-form {
  display: flex; flex-direction: column; gap: 18px;
  padding-top: 20px; border-top: 1px solid var(--vb-border);
  animation: vb-in 0.22s ease-out both;
}
@keyframes vb-in { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
.vb-when { font-size: 15px; color: var(--vb-muted); }
.vb-when strong { color: var(--vb-text); font-weight: 600; }
.vb-fields { display: grid; grid-template-columns: minmax(0, 1fr); gap: 14px; }
.vb-field { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.vb-field label { font-size: 13px; font-weight: 600; }
.vb-input {
  width: 100%; height: 48px; padding: 0 14px;
  border: 1px solid var(--vb-border); border-radius: var(--vb-r-ctl);
  background: var(--vb-field); color: var(--vb-text);
  font: inherit; font-size: 16px;
  transition: border-color 0.15s ease;
}
.vb-input::placeholder { color: var(--vb-muted); opacity: 0.8; }
.vb-input:hover { border-color: var(--vb-border-strong); }
.vb-input:focus-visible { outline: 2px solid var(--vb-text); outline-offset: 1px; border-color: var(--vb-text); }
.vb-input[aria-invalid="true"] { border-color: var(--vb-danger); }
.vb-err { font-size: 13px; color: var(--vb-danger); }
.vb-consent-wrap { display: flex; flex-direction: column; gap: 4px; }
.vb-consent { display: flex; align-items: flex-start; gap: 12px; min-height: 44px; padding: 10px 0; cursor: pointer; font-size: 14px; }
.vb-check { width: 22px; height: 22px; margin: 0; flex: none; accent-color: var(--vb-accent); cursor: pointer; }
.vb-consent span { padding-top: 1px; }
.vb-note { font-size: 13px; color: var(--vb-muted); }

.vb-actions { display: flex; flex-direction: column; align-items: stretch; gap: 10px; }
.vb-btn {
  min-height: 48px; padding: 0 24px; border-radius: var(--vb-r-ctl);
  border: 1px solid transparent; cursor: pointer;
  font-size: 15px; font-weight: 600; white-space: nowrap;
  display: inline-flex; align-items: center; justify-content: center; gap: 8px;
  transition: opacity 0.15s ease, background-color 0.15s ease, border-color 0.15s ease;
}
.vb-btn[data-variant="primary"] { background: var(--vb-accent); color: var(--vb-on-accent); }
.vb-btn[data-variant="primary"]:hover { opacity: 0.9; }
.vb-btn[data-variant="ghost"] { background: transparent; color: var(--vb-text); border-color: var(--vb-border); }
.vb-btn[data-variant="ghost"]:hover { background: var(--vb-fill); border-color: var(--vb-border-strong); }
.vb-btn[data-variant="danger"] { background: transparent; color: var(--vb-danger); border-color: var(--vb-border); }
.vb-btn[data-variant="danger"]:hover { background: var(--vb-danger-fill); }
.vb-btn[aria-disabled="true"], .vb-btn:disabled { opacity: 0.6; cursor: default; }
.vb-btn[aria-busy="true"]::before {
  content: ""; width: 14px; height: 14px; border-radius: 999px;
  border: 2px solid currentColor; border-right-color: transparent;
  animation: vb-spin 0.7s linear infinite;
}
@keyframes vb-spin { to { transform: rotate(360deg); } }
.vb-link {
  min-height: 44px; padding: 0; border: 0; background: none; color: var(--vb-text); cursor: pointer;
  font-size: 14px; font-weight: 500; text-align: start;
  text-decoration: underline; text-decoration-color: var(--vb-border-strong); text-underline-offset: 3px;
}
a.vb-link { display: inline-flex; align-items: center; }
a.vb-btn { text-decoration: none; }
.vb-state-actions[data-stack] { flex-direction: column; align-items: stretch; gap: 10px; }
.vb-link:hover { text-decoration-color: currentColor; }
.vb-link[data-quiet] { color: var(--vb-muted); font-weight: 400; }
.vb-foot { display: flex; margin-top: -8px; }

/* --- Summary, confirmation, visits ---------------------------------------- */
.vb-aux { display: flex; flex-direction: column; gap: 18px; max-width: 580px; animation: vb-in 0.22s ease-out both; }
.vb-head { display: flex; align-items: center; gap: 14px; }
.vb-head-text { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.vb-badge { width: 44px; height: 44px; border-radius: 999px; flex: none; display: grid; place-items: center; background: var(--vb-ok-fill); color: var(--vb-ok); }
.vb-badge svg { width: 22px; height: 22px; }
.vb-title { font-size: 20px; font-weight: 700; line-height: 1.25; letter-spacing: -0.01em; }
.vb-sub { color: var(--vb-muted); }
.vb-card { border: 1px solid var(--vb-border); border-radius: var(--vb-r-card); padding: 2px 18px; }
.vb-row { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 2px 16px; padding: 14px 0; }
.vb-row + .vb-row { border-top: 1px solid var(--vb-border); }
.vb-rowkey { color: var(--vb-muted); font-size: 14px; }
.vb-rowval { font-weight: 600; text-align: end; overflow-wrap: anywhere; min-width: 0; }
.vb-rowline { display: block; }
.vb-rowval[data-code] { font-size: 17px; letter-spacing: 0.02em; font-variant-numeric: tabular-nums; }
.vb-rowval[data-struck] { text-decoration: line-through; color: var(--vb-muted); font-weight: 500; }
.vb-turnstile { min-height: 65px; }
.vb-turnstile:empty { min-height: 65px; }
.vb-group-title { font-size: 12px; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; color: var(--vb-muted); }
.vb-visits { display: flex; flex-direction: column; gap: 10px; }
.vb-visit {
  display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 4px 16px;
  padding: 14px 18px; border: 1px solid var(--vb-border); border-radius: var(--vb-r-card);
}
.vb-visit-main { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.vb-visit-when { font-weight: 600; }
.vb-visit-when[data-struck] { text-decoration: line-through; color: var(--vb-muted); font-weight: 500; }
.vb-visit-meta { font-size: 13px; color: var(--vb-muted); }
.vb-warn { color: var(--vb-danger); font-size: 14px; }

@container vb (min-width: 480px) {
  .vb-stage { min-height: 238px; }
  .vb-hours { min-height: 44px; grid-template-columns: repeat(auto-fill, minmax(84px, 1fr)); }
  .vb-fields { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .vb-field[data-wide] { grid-column: 1 / -1; }
  .vb-actions { flex-direction: row; flex-wrap: wrap; align-items: center; gap: 10px 16px; }
  .vb-btn { min-width: 180px; }
  .vb-state-actions[data-stack] { flex-direction: row; flex-wrap: wrap; align-items: center; }
  .vb-day { width: 68px; }
}
@container vb (min-width: 840px) {
  .vb-fields { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .vb-field[data-wide] { grid-column: auto; }
  .vb-hours { grid-template-columns: repeat(auto-fill, minmax(92px, 1fr)); }
}
@media (hover: hover) and (pointer: fine) {
  .vb-strip-nav:not([hidden]) { display: flex; }
}
@media (prefers-reduced-motion: reduce) {
  .vb *, .vb *::before, .vb *::after { animation: none !important; transition: none !important; scroll-behavior: auto !important; }
  .vb-btn[aria-busy="true"]::before { border-right-color: currentColor; opacity: 0.5; }
}
`;
