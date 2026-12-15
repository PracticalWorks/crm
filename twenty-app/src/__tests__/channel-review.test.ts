import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { PageLayoutType } from 'twenty-sdk/define';
import { describe, expect, it } from 'vitest';

import { CHANNEL_REVIEW } from '../constants/universal-identifiers';
import { LEAD_STAGES } from '../lead-record.ts';
import { cycleNumbers, loadChannelReview, winsPerScopingHour, type RestGet, type ReviewLead } from '../reports/channel-review';
import { ChannelReviewView } from '../reports/channel-review-view';
import frontComponent from '../reports/channel-review.front-component';
import navigationItem from '../reports/channel-review.navigation-menu-item';
import pageLayout from '../reports/channel-review.page-layout';

const manifest = (d: unknown): any => (d as any)?.config ?? d;
const closed = (lead: Partial<ReviewLead>): ReviewLead => ({ id: `opp-${Math.random()}`, stage: LEAD_STAGES.CLOSED, leadType: 'PROJECT', ...lead });

describe('wins per scoping hour by source', () => {
  const leads = [
    closed({ source: 'UPWORK', outcome: 'WON', scopingHours: 2 }),
    closed({ source: 'UPWORK', outcome: 'LOST', scopingHours: 3 }),
    closed({ source: 'UPWORK', outcome: 'WON', scopingHours: 5 }),
    closed({ source: 'REFERRAL', outcome: 'WON', scopingHours: 1.5 }),
    closed({ source: 'RFP', outcome: 'LOST', scopingHours: 12 }),
  ];

  it('divides each source\'s wins by its scoping hours, best first', () => {
    expect(winsPerScopingHour(leads, 'PROJECT').map((r) => [r.label, r.closed, r.wins, r.scopingHours, r.winsPerHour])).toEqual([
      ['Referral', 1, 1, 1.5, 1 / 1.5],
      ['Upwork', 3, 2, 10, 0.2],
      ['RFP', 1, 0, 12, 0],
    ]);
  });

  it('counts only the Type asked for, so applications and contract seats never skew project channels', () => {
    const mixed = [
      ...leads,
      closed({ source: 'UPWORK', leadType: 'CONTRACT_SEAT', outcome: 'WON', scopingHours: 0.5 }),
      closed({ source: 'LINKEDIN_JOBS', leadType: 'JOB_APPLICATION', outcome: 'HIRED', scopingHours: 1 }),
    ];
    expect(winsPerScopingHour(mixed, 'PROJECT')).toEqual(winsPerScopingHour(leads, 'PROJECT'));
    expect(winsPerScopingHour(mixed, 'CONTRACT_SEAT').map((r) => [r.label, r.wins, r.scopingHours])).toEqual([['Upwork', 1, 0.5]]);
    expect(winsPerScopingHour(mixed, 'JOB_APPLICATION').map((r) => [r.label, r.wins])).toEqual([['LinkedIn Jobs', 1]]);
  });

  it('reads only closed leads', () => {
    const open = { id: 'open', stage: LEAD_STAGES.PROPOSAL_OUT, leadType: 'PROJECT', source: 'UPWORK', outcome: 'WON', scopingHours: 1 };
    expect(winsPerScopingHour([...leads, open], 'PROJECT')).toEqual(winsPerScopingHour(leads, 'PROJECT'));
  });

  it('names a source with no hours logged instead of dividing by zero, and counts closed leads missing hours', () => {
    const rows = winsPerScopingHour([closed({ source: 'PHONE', outcome: 'WON' }), closed({ outcome: 'WON', scopingHours: 0 })], 'PROJECT');
    expect(rows.map((r) => [r.label, r.closed, r.wins, r.missingHours, r.winsPerHour])).toEqual([
      ['No source', 1, 1, 0, null],
      ['Phone', 1, 1, 1, null],
    ]);
  });
});

describe('cycle numbers', () => {
  const cycles = [
    { id: 'c1', name: 'Agencies, October', startDate: '2026-10-01', endDate: '2026-10-14', verdict: 'KILL' },
    { id: 'c2', sequenceKey: 'saas-founders', startDate: '2026-11-01T00:00:00Z', endDate: null, verdict: null },
  ];
  const replies: ReviewLead[] = [
    { id: 'r1', outreachCycleId: 'c2', stage: LEAD_STAGES.NEW },
    { id: 'r2', outreachCycleId: 'c2', stage: LEAD_STAGES.ENGAGED },
    { id: 'r3', outreachCycleId: 'c2', stage: LEAD_STAGES.CLOSED },
    { id: 'r4', outreachCycleId: 'c1', stage: LEAD_STAGES.LIGHT_REPLY_SENT },
    { id: 'r5', outreachCycleId: 'other', stage: LEAD_STAGES.ENGAGED },
  ];

  it('counts each cycle\'s positive replies and, of those, the calls booked (Engaged or later), newest cycle first', () => {
    expect(cycleNumbers(cycles, replies)).toEqual([
      { id: 'c2', label: 'saas-founders', startDate: '2026-11-01', endDate: null, verdict: null, positiveReplies: 3, callsBooked: 2 },
      { id: 'c1', label: 'Agencies, October', startDate: '2026-10-01', endDate: '2026-10-14', verdict: 'KILL', positiveReplies: 1, callsBooked: 0 },
    ]);
  });
});

describe('loading the review', () => {
  /** A REST API serving each list in pages of two, recording every call. */
  function twenty(lists: Record<string, Record<string, unknown>[]>) {
    const calls: { path: string; query: Record<string, string | number> }[] = [];
    const get = (async (path: string, query: Record<string, string | number>) => {
      calls.push({ path, query });
      const plural = path.replace('/rest/', '');
      const key = `${plural}:${query.filter ?? ''}`;
      const all = lists[key] ?? [];
      const start = query.starting_after ? Number(query.starting_after) : 0;
      const end = start + 2;
      return { data: { [plural]: all.slice(start, end) }, pageInfo: { hasNextPage: end < all.length, endCursor: String(end) } };
    }) as RestGet;
    return { calls, get };
  }

  it('reads every page of closed leads, cycle replies and cycles', async () => {
    const leads = [1, 2, 3, 4, 5].map((n) => ({ id: `l${n}` }));
    const { calls, get } = twenty({
      [`opportunities:stage[eq]:${LEAD_STAGES.CLOSED}`]: leads,
      'opportunities:outreachCycleId[is]:NOT_NULL': [{ id: 'r1' }],
      'outreachCycles:': [{ id: 'c1' }, { id: 'c2' }, { id: 'c3' }],
    });
    const data = await loadChannelReview(get);
    expect(data.closed.map((l) => l.id)).toEqual(['l1', 'l2', 'l3', 'l4', 'l5']);
    expect(data.replies.map((l) => l.id)).toEqual(['r1']);
    expect(data.cycles.map((c) => c.id)).toEqual(['c1', 'c2', 'c3']);
    expect(calls.filter((c) => c.query.filter === `stage[eq]:${LEAD_STAGES.CLOSED}`).map((c) => c.query.starting_after)).toEqual([undefined, '2', '4']);
  });

  it('fails rather than show a partial review when the pages never end', async () => {
    const get = (async () => ({ data: { opportunities: [], outreachCycles: [] }, pageInfo: { hasNextPage: true, endCursor: 'again' } })) as RestGet;
    await expect(loadChannelReview(get)).rejects.toThrow(/partial/);
  });
});

describe('the channel review page', () => {
  it('shows wins per scoping hour by source and the cycle numbers', () => {
    const html = renderToStaticMarkup(
      createElement(ChannelReviewView, {
        data: {
          closed: [closed({ source: 'REFERRAL', outcome: 'WON', scopingHours: 4 })],
          replies: [{ id: 'r1', outreachCycleId: 'c1', stage: LEAD_STAGES.ENGAGED }],
          cycles: [{ id: 'c1', name: 'Agencies, October', startDate: '2026-10-01', endDate: '2026-10-14', verdict: 'KEEP' }],
        },
        type: 'PROJECT',
        onType: () => undefined,
      }),
    );
    expect(html).toContain('Wins per scoping hour by source: Project');
    expect(html).toMatch(/Referral<\/td>.*>1<\/td>.*>1<\/td>.*>4<\/td>.*>0\.25<\/td>/);
    expect(html).toMatch(/Agencies, October<\/td>.*2026-10-01 to 2026-10-14.*Keep<\/td>.*>1<\/td>.*>1<\/td>/);
  });

  it('is a sidebar page holding the component, which can also be placed on a dashboard', () => {
    const layout = manifest(pageLayout);
    expect(layout).toMatchObject({ universalIdentifier: CHANNEL_REVIEW.pageLayout, type: 'STANDALONE_PAGE' });
    expect(layout.objectUniversalIdentifier).toBeUndefined();
    expect(layout.tabs[0].widgets).toEqual([
      expect.objectContaining({
        universalIdentifier: CHANNEL_REVIEW.widget,
        type: 'FRONT_COMPONENT',
        configuration: { configurationType: 'FRONT_COMPONENT', frontComponentUniversalIdentifier: CHANNEL_REVIEW.frontComponent },
      }),
    ]);
    expect(manifest(navigationItem)).toMatchObject({ type: 'PAGE_LAYOUT', pageLayoutUniversalIdentifier: CHANNEL_REVIEW.pageLayout });
    expect(manifest(frontComponent)).toMatchObject({
      universalIdentifier: CHANNEL_REVIEW.frontComponent,
      widgetAvailability: { pageLayoutType: PageLayoutType.DASHBOARD },
    });
  });
});
