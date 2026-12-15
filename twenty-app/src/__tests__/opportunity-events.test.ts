import { afterEach, describe, expect, it, vi } from 'vitest';

import { deliver, failureMessage, alertNotifier, type FailureNotice } from '../events/deliver';
import { handleOpportunityEvent, toChange } from '../events/handle';
import { opportunityEvents } from '../../../packages/client/src/events.ts';
import opened from '../events/opportunity-opened.logic-function';
import changed from '../events/opportunity-changed.logic-function';
import role from '../default-role';
import { STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS } from 'twenty-sdk/define';

const KEY = 'test-event-key';
const config = { url: 'https://inngest.test/', key: KEY };
const before = { id: 'opp1', name: 'Shop floor', stage: 'SCREENING', ownerId: 'member1', brandId: 'brand1', leadType: 'PROJECT', updatedAt: 't0' };
const after = { ...before, stage: 'MEETING', updatedAt: 't1' };
const events = opportunityEvents({ operation: 'updated', recordId: 'opp1', before, after });

class Retry extends Error {}

function harness(responses: Array<Response | Error>) {
  const calls: Array<{ url: string; body: unknown }> = [];
  const notices: FailureNotice[] = [];
  const fetchFn = (async (url: string, init?: RequestInit) => {
    calls.push({ url: String(url), body: init?.body ? JSON.parse(String(init.body)) : undefined });
    const next = responses.shift()!;
    if (next instanceof Error) throw next;
    return next;
  }) as unknown as typeof fetch;
  const deps = {
    fetch: fetchFn,
    notify: async (n: FailureNotice) => void notices.push(n),
    retryable: (m: string) => new Retry(m),
    log: () => {},
  };
  return { calls, notices, deps };
}

describe('deliver', () => {
  it('posts the events to <url>/e/<key> once and reports their ids', async () => {
    const h = harness([new Response('{}', { status: 200 })]);
    const result = await deliver(events, config, { retryCount: 0, maxRetries: 3 }, h.deps);
    expect(h.calls).toHaveLength(1);
    expect(h.calls[0]!.url).toBe(`https://inngest.test/e/${KEY}`);
    expect(h.calls[0]!.body).toEqual(events);
    expect(result).toEqual({ sent: 1, ids: ['opp1:crm/opportunity.stage-changed:t1'] });
    expect(h.notices).toEqual([]);
  });

  it('asks for a retry on 5xx, 429 and network errors, naming the host and never the key', async () => {
    for (const failure of [new Response('', { status: 503 }), new Response('', { status: 429 }), new TypeError('fetch failed')]) {
      const h = harness([failure]);
      const err = await deliver(events, config, { retryCount: 1, maxRetries: 3 }, h.deps).catch((e) => e);
      expect(err).toBeInstanceOf(Retry);
      expect(err.message).toContain('inngest.test');
      expect(err.message).toContain('retry 2 of 3');
      expect(err.message).not.toContain(KEY);
      expect(h.notices).toEqual([]);
    }
  });

  it('on the last attempt, alerts once with the Opportunity and failed delivery details, then fails the run', async () => {
    const h = harness([new Response('', { status: 502 })]);
    const err = await deliver(events, config, { retryCount: 3, maxRetries: 3 }, h.deps).catch((e) => e);
    expect(err).toBeInstanceOf(Error);
    expect(err).not.toBeInstanceOf(Retry);
    expect(h.notices).toHaveLength(1);
    expect(h.notices[0]).toEqual({
      opportunityId: 'opp1',
      opportunityName: 'Shop floor',
      events: ['crm/opportunity.stage-changed'],
      reason: 'inngest.test answered 502, after 3 retries.',
      retryCount: 3,
    });
  });

  it('treats a 4xx refusal as final at once: no retry, one alert, a failed run', async () => {
    const h = harness([new Response('', { status: 401 })]);
    const err = await deliver(events, config, { retryCount: 0, maxRetries: 3 }, h.deps).catch((e) => e);
    expect(err).not.toBeInstanceOf(Retry);
    expect(err.message).toContain('401');
    expect(h.notices).toHaveLength(1);
    expect(h.notices[0]!.reason).toContain('401');
  });

  it('never sends without a URL and key, and says which setting is missing', async () => {
    const h = harness([]);
    const err = await deliver(events, { url: 'https://inngest.test' }, { retryCount: 0, maxRetries: 3 }, h.deps).catch((e) => e);
    expect(h.calls).toEqual([]);
    expect(err.message).toContain('INNGEST_EVENT_KEY not set');
    expect(h.notices[0]).toMatchObject({ reason: expect.stringContaining('INNGEST_EVENT_KEY') });
  });

  it('still fails the run when the alert post fails, without a Task fallback', async () => {
    const h = harness([new Response('', { status: 400 })]);
    h.deps.notify = async () => {
      throw new Error('alert post refused');
    };
    await expect(deliver(events, config, { retryCount: 0, maxRetries: 3 }, h.deps)).rejects.toThrow('400');
  });

  it('sends nothing for a change that produces no events', async () => {
    const h = harness([]);
    expect(await deliver([], config, { retryCount: 0, maxRetries: 3 }, h.deps)).toEqual({ sent: 0, ids: [] });
    expect(h.calls).toEqual([]);
  });

  it('keeps the alert message complete', () => {
    expect(failureMessage(events, 'refused', 3)).toContain('Opportunity opp1 "Shop floor"');
    expect(failureMessage(events, 'refused', 3)).toContain('failed events crm/opportunity.stage-changed');
    expect(failureMessage(events, 'refused', 3)).toContain('retries 3');
  });
});

describe('alertNotifier', () => {
  it('posts one message to the reviewed IT room and never Twenty REST', async () => {
    const calls: Array<{ url: string; body: unknown }> = [];
    const fetchFn = (async (url: string, init?: RequestInit) => {
      calls.push({ url: String(url), body: JSON.parse(String(init?.body)) });
      return new Response(null, { status: 204 });
    }) as unknown as typeof fetch;
    await alertNotifier('https://chat.test/hooks/it', fetchFn)({
      opportunityId: 'opp1', opportunityName: 'Shop floor', events: ['event.one'], reason: 'bad gateway', retryCount: 3,
    });
    expect(calls).toEqual([{ url: 'https://chat.test/hooks/it', body: { channel: 'it', text: expect.stringContaining('Opportunity opp1') } }]);
  });
});

describe('the hooks', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('fire on Opportunity create, and on updates to stage, Type, Step and Outcome only', () => {
    expect(opened.config.databaseEventTriggerSettings).toEqual({ eventName: 'opportunity.created' });
    expect(changed.config.databaseEventTriggerSettings).toEqual({
      eventName: 'opportunity.updated',
      updatedFields: ['stage', 'leadType', 'step', 'outcome'],
    });
  });

  it('run as a role that can read Opportunities, or Twenty never delivers their events', () => {
    const grants = (role.config.objectPermissions ?? []) as Array<{ objectUniversalIdentifier: string; canReadObjectRecords?: boolean; canUpdateObjectRecords?: boolean }>;
    const opportunity = grants.find((g) => g.objectUniversalIdentifier === STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS.opportunity.universalIdentifier);
    expect(opportunity).toMatchObject({ canReadObjectRecords: true, canUpdateObjectRecords: false });
  });

  it('read a created event as opened and an updated one as a change', () => {
    expect(toChange({ recordId: 'opp1', properties: { after } })).toMatchObject({ operation: 'created' });
    expect(toChange({ recordId: 'opp1', workspaceMemberId: 'm2', properties: { before, after } })).toMatchObject({ operation: 'updated', actorId: 'm2' });
    expect(toChange({ recordId: 'opp1', properties: {} })).toBeNull();
  });

  it('send a drag to Engaged as one stage-changed event with both stages, using the app settings', async () => {
    vi.stubEnv('INNGEST_EVENT_URL', 'https://inngest.test');
    vi.stubEnv('INNGEST_EVENT_KEY', KEY);
    const bodies: any[] = [];
    const fetchFn = (async (_url: string, init?: RequestInit) => {
      bodies.push(JSON.parse(String(init?.body)));
      return new Response('{}', { status: 200 });
    }) as unknown as typeof fetch;
    await handleOpportunityEvent({ recordId: 'opp1', properties: { before, after, updatedFields: ['stage'] } }, { retryCount: 0, maxRetries: 3 }, fetchFn);
    expect(bodies).toHaveLength(1);
    expect(bodies[0]).toHaveLength(1);
    expect(bodies[0][0]).toMatchObject({ name: 'crm/opportunity.stage-changed', data: { fromStage: 'SCREENING', toStage: 'MEETING' } });
  });
});
