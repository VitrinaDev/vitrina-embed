// The npm delivery (embed#54): `mountLeadForm` and its types come from the
// package's main entry (`import { mountLeadForm } from '@vitrina/widget'`),
// and draw the same form as the script. The built `dist/index.d.ts` is checked
// by the build line (`tsup` dts); this suite checks the source entry.
import { afterEach, describe, expect, it, vi } from 'vitest';

import { mountLeadForm, type LeadFormHandle, type MountLeadFormOptions, type PublicLeadForm } from '../src/index';
import * as lead from '../src/lead-form';
import { definition, flush } from './lead-form-helpers';

afterEach(() => {
  document.body.innerHTML = '';
  vi.unstubAllGlobals();
});

describe('npm entry', () => {
  it('exports the same mountLeadForm as the lead form module', () => {
    expect(mountLeadForm).toBe(lead.mountLeadForm);
  });

  it('mounts a form by id against the API base, like the script', async () => {
    const fetchMock = vi.fn(async (_url: string) => new Response(JSON.stringify(definition()), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const el = document.createElement('div');
    document.body.append(el);
    const options: MountLeadFormOptions = { formId: 'fm_abcDEF123456', apiBaseUrl: 'https://api.vitrinadev.com/api/v1' };
    const handle: LeadFormHandle = mountLeadForm(el, options);
    expect(await handle.ready).toBe(true);
    await flush();
    expect(fetchMock.mock.calls[0]![0]).toBe('https://api.vitrinadev.com/api/v1/public/forms/fm_abcDEF123456');
    expect(el.shadowRoot!.querySelector('form')).toBeTruthy();
    handle.destroy();
    expect(el.shadowRoot!.childNodes.length).toBe(0);
  });

  it('types the served definition for a host that already holds it', async () => {
    const def: PublicLeadForm = definition();
    const el = document.createElement('div');
    document.body.append(el);
    const handle = mountLeadForm(el, { definition: def, submit: async () => ({ ok: true, status: 'received', qualified: null }) });
    expect(await handle.ready).toBe(true);
  });
});
