import { useCallback, useEffect, useRef, useState } from 'react';
import { RestApiClient } from 'twenty-client-sdk/rest';
import { defineFrontComponent, PageLayoutType } from 'twenty-sdk/define';
import { useColorScheme } from 'twenty-sdk/front-component';

import { OUTREACH_PAGE } from '../constants/universal-identifiers';
import type { CompanyEmails, FitFilter, ListTab, ListView, OutreachAnswer } from './outreach';
import { OutreachView } from './outreach-view';

// The outreach page: loads the lists, opens the first (one waiting for a yes comes first),
// and reads the list again after every click, so it always shows what the service has.

async function ask<T>(body: Record<string, unknown>): Promise<T> {
  let res: OutreachAnswer<T>;
  try {
    res = await new RestApiClient().post<OutreachAnswer<T>>('/s/outreach/page', body);
  } catch {
    throw new Error('Twenty did not answer. Reload the page and check before clicking again.');
  }
  if (!res.ok) throw new Error(res.error);
  return res.data;
}

const Outreach = () => {
  const scheme = useColorScheme();
  const [tabs, setTabs] = useState<ListTab[] | null>(null);
  const [list, setList] = useState<ListView | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [emails, setEmails] = useState<CompanyEmails | null>(null);
  const [search, setSearch] = useState('');
  const [fit, setFit] = useState<FitFilter>('all');
  const [showAll, setShowAll] = useState(false);
  const [confirmOff, setConfirmOff] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; bad: boolean } | null>(null);
  // Only the newest list and company asked for are shown: a slow answer never lands on another one.
  const wanted = useRef({ list: '', company: '' });

  const fail = useCallback((err: unknown) => setMessage({ text: err instanceof Error ? err.message : String(err), bad: true }), []);

  const openCompany = useCallback(async (sequence: string, email: string | null) => {
    const key = `${sequence} ${email ?? ''}`;
    wanted.current.company = key;
    setSelected(email);
    setEmails(null);
    setConfirmOff(false);
    if (!email) return;
    try {
      const got = await ask<CompanyEmails>({ action: 'emails', sequence, email });
      if (wanted.current.company === key) setEmails(got);
    } catch (err) {
      if (wanted.current.company === key) fail(err);
    }
  }, [fail]);

  const openList = useCallback(async (sequence: string, keep?: string | null) => {
    wanted.current.list = sequence;
    const got = await ask<ListView>({ action: 'list', sequence });
    if (wanted.current.list !== sequence) return;
    setList(got);
    const there = keep && (got.drafts.some((d) => d.email === keep) || got.queue.some((c) => c.email === keep));
    await openCompany(sequence, there ? keep : (got.drafts[0]?.email ?? got.queue[0]?.email ?? null));
  }, [openCompany]);

  const loadTabs = useCallback(async () => {
    const { lists } = await ask<{ lists: ListTab[] }>({ action: 'lists' });
    setTabs(lists);
    return lists;
  }, []);

  useEffect(() => {
    loadTabs()
      .then((lists) => (lists[0] ? openList(lists[0].sequence) : undefined))
      .catch(fail);
  }, [loadTabs, openList, fail]);

  const pick = (sequence: string) => {
    setMessage(null);
    setList(null);
    setEmails(null);
    setSelected(null);
    setSearch('');
    setFit('all');
    setShowAll(false);
    openList(sequence).catch(fail);
  };

  const act = async (body: Record<string, unknown>) => {
    if (!list || busy) return;
    setBusy(true);
    setMessage(null);
    setConfirmOff(false);
    try {
      const done = await ask<{ message: string }>({ ...body, sequence: list.sequence });
      setMessage({ text: done.message, bad: false });
    } catch (err) {
      fail(err);
    }
    // Read again whether it worked or was refused: a refusal usually means this page was out of date.
    try {
      await Promise.all([loadTabs(), openList(list.sequence, selected)]);
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };

  if (!tabs) {
    return (
      <div role={message ? 'alert' : 'status'} style={{ padding: 20, fontSize: 13 }}>
        {message?.text ?? 'Loading the lists…'}
      </div>
    );
  }
  return (
    <OutreachView
      {...{ scheme, tabs, list, selected, emails, search, fit, showAll, confirmOff, busy, message }}
      onList={pick}
      onCompany={(email) => list && void openCompany(list.sequence, email)}
      onSearch={setSearch}
      onFit={setFit}
      onShowAll={() => setShowAll(!showAll)}
      onApprove={() => list && void act({ action: 'approve', fingerprint: list.fingerprint })}
      onHold={(held) => void act({ action: 'hold', held })}
      onConfirmOff={setConfirmOff}
      onTakeOff={() => void act({ action: 'take-off', email: selected })}
    />
  );
};

export default defineFrontComponent({
  universalIdentifier: OUTREACH_PAGE.frontComponent,
  name: 'outreach-lists',
  description: 'Every outreach list: who is next and why, the emails each company gets, and Approve, Hold and Take off.',
  component: Outreach,
  widgetAvailability: { pageLayoutType: PageLayoutType.DASHBOARD },
});
