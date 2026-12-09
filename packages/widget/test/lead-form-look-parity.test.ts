// embed#56: a form with NO custom CSS draws byte for byte what 0.30.0 drew.
// The file snapshots under __fixtures__/ were written from the unmodified
// v0.30.0 code (d7cbd31) before the custom CSS change; this suite compares the
// shadow root's markup (styles included) and the host document's head against
// them. Cases: no look at all, look tokens only (accent, radius, dark), steps
// mode, a form without a brand, and `custom_css: null` / blank.
import { afterEach, describe, expect, it } from 'vitest';

import { allTypesContent, definition, mount } from './lead-form-helpers';
import type { LeadFormContent, PublicLeadForm } from '../src/lead-form/wire';

afterEach(() => {
  document.body.innerHTML = '';
  document.head.innerHTML = '';
});

async function html(def: PublicLeadForm): Promise<string> {
  const m = await mount(def);
  // Instance counters differ per mount: normalise the generated ids.
  return `${document.head.innerHTML}\n---\n${m.root.innerHTML}`.replace(/vf\d+/g, 'vfN');
}

const plain = (over: Partial<LeadFormContent> = {}) => definition(allTypesContent(over));

describe('no custom CSS: byte-identical to 0.30.0', () => {
  it('no look at all', async () => {
    await expect(await html(plain())).toMatchFileSnapshot('./__fixtures__/look-parity/no-look.html');
  });

  it('look tokens only (accent, radius, dark)', async () => {
    await expect(await html(plain({ look: { accent: '#7c3aed', radius: 2, scheme: 'dark' } }))).toMatchFileSnapshot(
      './__fixtures__/look-parity/tokens-only.html',
    );
  });

  it('steps mode', async () => {
    await expect(await html(plain({ mode: 'steps' }))).toMatchFileSnapshot('./__fixtures__/look-parity/steps.html');
  });

  it('no brand', async () => {
    await expect(await html(definition(allTypesContent(), { brand: null }))).toMatchFileSnapshot(
      './__fixtures__/look-parity/no-brand.html',
    );
  });

  it('custom_css null or blank draws the no-look form', async () => {
    const base = await html(plain());
    document.head.innerHTML = '';
    document.body.innerHTML = '';
    expect(await html(plain({ look: { custom_css: null } }))).toBe(base);
    document.head.innerHTML = '';
    document.body.innerHTML = '';
    expect(await html(plain({ look: { custom_css: '   ' } }))).toBe(base);
  });
});
