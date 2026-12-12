// The outreach page's data, and the one call it makes. The service behind it owns every
// list and every rule; this app holds none. It sends the signed-in person's own token,
// and the service asks Twenty whose it is before it answers, so the app cannot speak
// for anyone and stores no key.

export type ListTab = {
  sequence: string;
  name: string;
  business: string | null;
  stateLabel: string;
  needsYes: boolean;
  queued: number;
  drafted: number;
};

export type ListView = ListTab & {
  from: string;
  held: boolean;
  firstEmailsPerDay: number;
  fingerprint: string;
  stages: { label: string; count: number; hint: string }[];
  queue: { email: string; company: string; place: number; score: number | null; note: string }[];
  queueNote: string;
  drafts: { email: string; company: string; label: string }[];
  comingOff: { company: string; why: string }[];
};

export type CompanyEmails = {
  company: string;
  emails: { label: string; status: 'sent' | 'waiting' | 'planned'; subject: string; body: string; missing?: string }[];
};

export type OutreachAnswer<T = unknown> = { ok: true; data: T } | { ok: false; error: string };

const NOT_SET = 'The outreach service URL is not set. Add it in Settings, Apps, Lead record, Variables.';

/** Ask the service, as the person whose token this is. Never throws: a refusal comes back in its own words. */
export async function askOutreach(body: unknown, opts: { serviceUrl?: string; userToken?: string; fetchFn: typeof fetch }): Promise<OutreachAnswer> {
  const url = opts.serviceUrl?.trim().replace(/\/+$/, '');
  if (!url) return { ok: false, error: NOT_SET };
  // The token is a person's: it never leaves over plain http.
  if (!url.startsWith('https://')) return { ok: false, error: 'The outreach service URL must start with https://.' };
  if (!opts.userToken) return { ok: false, error: 'Sign in to Twenty to use this page.' };
  try {
    const res = await opts.fetchFn(`${url}/outreach/page`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${opts.userToken}` },
      body: JSON.stringify(body ?? {}),
      redirect: 'error',
    });
    const data = (await res.json().catch(() => null)) as { error?: string } | null;
    if (res.ok && data) return { ok: true, data };
    return { ok: false, error: data?.error ?? `The outreach service answered ${res.status}.` };
  } catch {
    return { ok: false, error: 'The outreach service could not be reached. Nothing changed that this page knows of: reload to check.' };
  }
}

export type FitFilter = 'all' | 'strong' | 'unknown' | 'weak';

/** The queue as searched and filtered, each company keeping its place. */
export function filterQueue(queue: ListView['queue'], search: string, fit: FitFilter): ListView['queue'] {
  const q = search.trim().toLowerCase();
  return queue.filter((c) => {
    if (q && !c.company.toLowerCase().includes(q)) return false;
    if (fit === 'all') return true;
    if (c.score === null) return fit === 'unknown';
    return fit === 'strong' ? c.score >= 70 : fit === 'weak' && c.score < 50;
  });
}
