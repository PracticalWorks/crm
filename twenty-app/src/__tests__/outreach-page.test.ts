import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

import applicationConfig from '../application-config';
import { OUTREACH_PAGE } from '../constants/universal-identifiers';
import { askOutreach, filterQueue, type ListView } from '../outreach/outreach';
import { OutreachView, type OutreachViewProps } from '../outreach/outreach-view';
import frontComponent from '../outreach/outreach.front-component';
import pageFunction from '../outreach/outreach.logic-function';
import navigationItem from '../outreach/outreach.navigation-menu-item';
import pageLayout from '../outreach/outreach.page-layout';

const manifest = (d: unknown): any => (d as any)?.config ?? d;

function service(status: number, body: unknown) {
  const calls: { url: string; init: any }[] = [];
  const fetchFn = (async (url: string, init: unknown) => (calls.push({ url, init }), new Response(typeof body === 'string' ? body : JSON.stringify(body), { status }))) as unknown as typeof fetch;
  return { calls, fetchFn };
}

describe('asking the outreach service', () => {
  const opts = (s: ReturnType<typeof service>) => ({ serviceUrl: 'https://outreach.test/', userToken: 'person', fetchFn: s.fetchFn });

  it("passes the click on with the person's own token, and nothing that says who they are", async () => {
    const s = service(200, { message: 'Held' });
    expect(await askOutreach({ action: 'hold', held: true }, opts(s))).toEqual({ ok: true, data: { message: 'Held' } });
    expect(s.calls[0]!.url).toBe('https://outreach.test/outreach/page');
    expect(s.calls[0]!.init.headers.authorization).toBe('Bearer person');
    expect(JSON.parse(s.calls[0]!.init.body)).toEqual({ action: 'hold', held: true });
    expect(s.calls[0]!.init.redirect).toBe('error');
  });

  it("shows a refusal in the service's words, and a failure as a failure", async () => {
    expect(await askOutreach({}, opts(service(403, { error: 'Not you.' })))).toEqual({ ok: false, error: 'Not you.' });
    expect(await askOutreach({}, opts(service(502, '<html>')))).toEqual({ ok: false, error: 'The outreach service answered 502.' });
    expect(await askOutreach({}, opts(service(200, '<html>')))).toMatchObject({ ok: false });
    const down = (async () => { throw new Error('down'); }) as unknown as typeof fetch;
    expect(await askOutreach({}, { serviceUrl: 'https://outreach.test', userToken: 'person', fetchFn: down })).toMatchObject({ ok: false, error: expect.stringContaining('could not be reached') });
  });

  it('sends nothing with no URL, over plain http, or with nobody signed in', async () => {
    const s = service(200, {});
    for (const bad of [{ serviceUrl: undefined }, { serviceUrl: 'http://outreach.test' }, { userToken: undefined }]) expect(await askOutreach({}, { ...opts(s), ...bad })).toMatchObject({ ok: false });
    expect(s.calls).toEqual([]);
  });
});

describe('the route', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("is an authenticated POST that never falls back to the app's own token", async () => {
    expect(manifest(pageFunction).httpRouteTriggerSettings).toEqual({ path: '/outreach/page', httpMethod: 'POST', isAuthRequired: true });
    const s = service(200, { lists: [] });
    vi.stubGlobal('fetch', s.fetchFn);
    vi.stubEnv('OUTREACH_SERVICE_URL', 'https://outreach.test');
    vi.stubEnv('TWENTY_APP_APPLICATION_ACCESS_TOKEN', 'token-app');
    const call = () => manifest(pageFunction).handler({ body: { action: 'lists' } }, {} as never);
    expect(await call()).toMatchObject({ status: 200, body: { ok: false } });
    expect(s.calls).toEqual([]);
    vi.stubEnv('TWENTY_APP_ACCESS_TOKEN', 'token-user');
    expect(await call()).toMatchObject({ status: 200, body: { ok: true, data: { lists: [] } } });
    expect(s.calls[0]!.init.headers.authorization).toBe('Bearer token-user');
  });

  it('takes its service URL from the app settings, and it is optional so the app installs without it', () => {
    expect(manifest(applicationConfig).applicationVariables.OUTREACH_SERVICE_URL).toMatchObject({ type: 'TEXT', isRequired: false });
  });
});

const LIST: ListView = {
  sequence: 'studios', name: 'Design studios', business: 'Acme', stateLabel: 'Waiting for approval', needsYes: true, held: false, queued: 3, drafted: 0,
  from: 'sam@acme.test', firstEmailsPerDay: 5, fingerprint: 'f1', stages: [{ label: 'Find', count: 3, hint: 'Weekdays' }], queueNote: 'Best fit first.', drafts: [], comingOff: [{ company: 'Gone Co', why: 'too small' }],
  queue: [
    { email: 'a@a.test', company: 'Alder', place: 1, score: 82, note: '300 reviews' },
    { email: 'b@b.test', company: 'Birch', place: 2, score: null, note: 'Not looked up yet' },
    { email: 'c@c.test', company: 'Cedar', place: 3, score: 31, note: 'mobile only' },
  ],
};
const noop = () => undefined;
const html = (over: Partial<OutreachViewProps>) =>
  renderToStaticMarkup(
    createElement(OutreachView, {
      scheme: 'light', tabs: [LIST], list: LIST, selected: 'a@a.test', emails: { company: 'Alder', emails: [{ label: 'First email', status: 'planned', subject: 'Hello Alder', body: 'Hi <there>' }] },
      search: '', fit: 'all', showAll: false, confirmOff: false, busy: false, message: null,
      onList: noop, onCompany: noop, onSearch: noop, onFit: noop, onShowAll: noop, onApprove: noop, onHold: noop, onConfirmOff: noop, onTakeOff: noop, ...over,
    }),
  );

describe('the page', () => {
  it('keeps each place when searched and filtered; nothing known is its own group, never a weak fit', () => {
    expect(filterQueue(LIST.queue, 'CED', 'all').map((c) => c.place)).toEqual([3]);
    expect((['strong', 'unknown', 'weak'] as const).map((f) => filterQueue(LIST.queue, '', f).map((c) => c.company))).toEqual([['Alder'], ['Birch'], ['Cedar']]);
  });

  it('offers Approve only on a list waiting for a yes, and only once the emails are on screen', () => {
    expect(html({})).toContain('Approve these emails');
    expect(html({ list: { ...LIST, needsYes: false } })).not.toContain('Approve these emails');
    expect(html({ emails: null })).toMatch(/<button[^>]*disabled=""[^>]*>Approve these emails/);
    expect(html({})).not.toMatch(/<button[^>]*disabled=""[^>]*>Approve these emails/);
  });

  it('shows the email as text, asks before taking a company off, and turns Hold into Resume', () => {
    expect(html({})).toContain('Hi &lt;there&gt;');
    expect(html({})).toContain('Take off this list');
    expect(html({ confirmOff: true })).toContain('Take Alder off for good?');
    expect(html({ selected: 'sent@x.test' })).not.toContain('Take off this list');
    expect(html({ list: { ...LIST, held: true } })).toContain('Resume this list');
  });

  it('is a sidebar page holding the component', () => {
    const layout = manifest(pageLayout);
    expect(layout).toMatchObject({ universalIdentifier: OUTREACH_PAGE.pageLayout, type: 'STANDALONE_PAGE' });
    expect(layout.tabs[0].widgets[0].configuration.frontComponentUniversalIdentifier).toBe(OUTREACH_PAGE.frontComponent);
    expect(manifest(navigationItem)).toMatchObject({ type: 'PAGE_LAYOUT', pageLayoutUniversalIdentifier: OUTREACH_PAGE.pageLayout });
    expect(manifest(frontComponent).universalIdentifier).toBe(OUTREACH_PAGE.frontComponent);
  });
});
