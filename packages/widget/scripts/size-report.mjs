// Bundle report (embed#25): gzip size of every shipped script against its
// budget. Run after `pnpm build`; exits non-zero when a budget is exceeded.
//
//   boot.global.js   — what a fast page loads BEFORE interaction (spec v3 §6.2)
//   loader.global.js — the full widget, loaded lazily by boot (or directly)
//   tag.global.js    — the combined tag (widget + Atribu tracker)
//   lead-form.global.js — the standalone lead form (embed#53)
//   lead-form-frame.global.js — the host page's iframe helper (embed#54)
//   booking.global.js — the inline visit scheduler (0.32.0)
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const KB = 1024;
const budgets = {
  'boot.global.js': 2 * KB,
  'loader.global.js': 64 * KB,
  'tag.global.js': 66 * KB,
  // measured 16.8 KB (17,215 B at -9, 193 B spare) at 0.31.3; 16.6 KB (16,952 B) at 0.31.2: the card look and custom CSS (0.31.1: 16,115 B) and the
  // template's text markup (+837 B); 0.30.0: 15,207 B with the frame mode; 0.29.0: 14,408 B; 0.28.0: 12,282 B
  'lead-form.global.js': 17 * KB,
  'lead-form-frame.global.js': 2.5 * KB, // measured 2.0 KB (2,029 B) at 0.30.0
  // measured 37.1 KB (38,041 B) at 0.32.0. About 12 KB of it is the chat's copy table and transport, shared whole
  // so there is one booking flow and one source of copy.
  'booking.global.js': 40 * KB,
};
let failed = false;
for (const [file, budget] of Object.entries(budgets)) {
  const buf = readFileSync(dist + file);
  const gz = gzipSync(buf, { level: 9 }).length;
  const ok = gz <= budget;
  if (!ok) failed = true;
  console.log(
    `${ok ? 'ok  ' : 'OVER'} ${file.padEnd(20)} raw ${(buf.length / KB).toFixed(1).padStart(6)} KB  gzip ${(gz / KB).toFixed(1).padStart(5)} KB  budget ${(budget / KB).toFixed(0)} KB`,
  );
}
process.exit(failed ? 1 : 0);
