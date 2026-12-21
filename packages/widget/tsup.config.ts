import { defineConfig } from 'tsup';

// Three outputs from ONE `tsup` invocation (array of configs):
//   1. ESM library    -> dist/index.js + dist/index.d.ts  (package.json exports ".")
//   2. IIFE loader     -> dist/loader.global.js             (package.json exports "./loader")
//   3. IIFE combined tag -> dist/tag.global.js              (package.json exports "./tag",
//      vitrina-app#1610 — boots the assistant AND Atribu's tracker from one <script>)
//
// Only the FIRST config sets `clean: true` — the others must NOT re-clean or
// they wipe the output written just before them.
export default defineConfig([
  {
    entry: { index: 'src/index.ts' },
    format: ['esm'],
    platform: 'browser',
    target: 'es2020',
    dts: true,
    treeshake: true,
    sourcemap: true,
    clean: true,
    outDir: 'dist',
  },
  {
    entry: { loader: 'src/loader.ts' },
    format: ['iife'],
    platform: 'browser',
    target: 'es2019',
    dts: false,
    minify: true,
    sourcemap: true,
    clean: false,
    // Self-executing IIFE (loader.ts auto-inits from window.vitrinaChat); the
    // global name is inert but named for clarity.
    globalName: 'VitrinaChatLoader',
    outDir: 'dist',
    outExtension() {
      return { js: '.global.js' };
    },
  },
  {
    entry: { tag: 'src/tag.ts' },
    format: ['iife'],
    platform: 'browser',
    target: 'es2019',
    dts: false,
    minify: true,
    sourcemap: true,
    clean: false,
    // Self-executing IIFE (tag.ts auto-inits from data-site/?site= — see its
    // header); the global name is inert but named for clarity.
    globalName: 'VitrinaTagLoader',
    outDir: 'dist',
    outExtension() {
      return { js: '.global.js' };
    },
  },
  {
    // 5. Floor-plan visor -> dist/visor.global.js (package.json exports "./visor"):
    //    a proyecto's plans with every unidad coloured by its live status.
    entry: { visor: 'src/visor-tag.ts' },
    format: ['iife'],
    platform: 'browser',
    target: 'es2019',
    dts: false,
    minify: true,
    sourcemap: false,
    clean: false,
    globalName: 'VitrinaVisor',
    outDir: 'dist',
    outExtension() {
      return { js: '.global.js' };
    },
  },
  {
    // 6. Standalone lead form -> dist/lead-form.global.js (package.json exports
    //    "./lead-form", embed#53): auto-mounts on [data-vitrina-form]; served by
    //    the API at /lead-form.js (app#10806). Imports only src/lead-form/ and
    //    the small helpers it reuses (theme, fonts, attribution).
    entry: { 'lead-form': 'src/lead-form-tag.ts' },
    format: ['iife'],
    platform: 'browser',
    target: 'es2019',
    dts: false,
    minify: true,
    sourcemap: false,
    clean: false,
    globalName: 'VitrinaLeadForm',
    outDir: 'dist',
    outExtension() {
      return { js: '.global.js' };
    },
  },
  {
    // 7. Lead form iframe helper -> dist/lead-form-frame.global.js (package.json
    //    exports "./lead-form-frame", embed#54): the line a host page adds next
    //    to the form's iframe; passes attribution into the frame URL and sizes
    //    the iframe. Served by the API at /lead-form-frame.js (app#10809).
    entry: { 'lead-form-frame': 'src/lead-form-frame.ts' },
    format: ['iife'],
    platform: 'browser',
    target: 'es2019',
    dts: false,
    minify: true,
    sourcemap: false,
    clean: false,
    globalName: 'VitrinaLeadFormFrame',
    outDir: 'dist',
    outExtension() {
      return { js: '.global.js' };
    },
  },
  {
    // 8. Inline booking -> dist/booking.global.js (package.json exports
    //    "./booking", 0.32.0): the visit scheduler inside a page; auto-mounts on
    //    [data-vitrina-booking]; served by the API at /booking.js. The chat's
    //    booking controller, transport and keyring with a second painter
    //    (src/booking-inline/); none of the chat's UI.
    entry: { booking: 'src/booking-tag.ts' },
    format: ['iife'],
    platform: 'browser',
    target: 'es2019',
    dts: false,
    minify: true,
    sourcemap: false,
    clean: false,
    globalName: 'VitrinaBooking',
    outDir: 'dist',
    outExtension() {
      return { js: '.global.js' };
    },
  },
  {
    // 4. Lazy boot stub -> dist/boot.global.js (package.json exports "./boot",
    //    embed#25): queues API calls and injects widget.js on first
    //    interaction, idle + 4 s, or the auto-open timer. Imports nothing.
    entry: { boot: 'src/boot.ts' },
    format: ['iife'],
    platform: 'browser',
    target: 'es2019',
    dts: false,
    minify: true,
    sourcemap: false,
    clean: false,
    globalName: 'VitrinaChatBoot',
    outDir: 'dist',
    outExtension() {
      return { js: '.global.js' };
    },
  },
]);
