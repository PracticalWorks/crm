// The numbers the channel review reads. For one lead Type: each Source's wins per
// scoping hour over its closed leads. For each outreach cycle: its positive replies
// and its calls booked. Twenty's dashboards count, sum or average one field but
// compute no ratio, so the page works these out from the records themselves.

import { LEAD_SOURCES, LEAD_STAGES, type LeadType } from '../lead-record.ts';
import { isBeforeEngaged } from '../leads/triage';

/** A closed lead is a win when it ended Won, or Hired for an application. */
export const WIN_OUTCOMES: readonly string[] = ['WON', 'HIRED'];

/** An Opportunity as the review reads it from Twenty's REST list. */
export type ReviewLead = {
  id: string;
  stage?: string | null;
  source?: string | null;
  leadType?: string | null;
  outcome?: string | null;
  scopingHours?: number | null;
  outreachCycleId?: string | null;
};

export type ReviewCycle = {
  id: string;
  name?: string | null;
  sequenceKey?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  verdict?: string | null;
};

export type SourceRow = {
  source: string | null;
  label: string;
  closed: number;
  wins: number;
  scopingHours: number;
  /** Closed leads with no Scoping hours: counted in closed, adding no hours. */
  missingHours: number;
  /** Null when the source's closed leads log no scoping hours. */
  winsPerHour: number | null;
};

export type CycleRow = {
  id: string;
  label: string;
  startDate: string | null;
  endDate: string | null;
  verdict: string | null;
  positiveReplies: number;
  callsBooked: number;
};

const sourceLabel = (value: string | null | undefined) =>
  LEAD_SOURCES.find((s) => s.value === value)?.label ?? (value ? value : 'No source');

/** Highest rate first; a source with no hours logged goes last. */
function byRate(a: SourceRow, b: SourceRow): number {
  if (a.winsPerHour !== b.winsPerHour) return (b.winsPerHour ?? -1) - (a.winsPerHour ?? -1);
  return b.closed - a.closed || a.label.localeCompare(b.label);
}

/** One row per Source with closed leads of this Type. Other Types never count. */
export function winsPerScopingHour(leads: readonly ReviewLead[], type: LeadType): SourceRow[] {
  const rows = new Map<string, SourceRow>();
  for (const lead of leads) {
    if (lead.stage !== LEAD_STAGES.CLOSED || lead.leadType !== type) continue;
    const key = lead.source ?? '';
    const row = rows.get(key) ?? {
      source: lead.source ?? null,
      label: sourceLabel(lead.source),
      closed: 0,
      wins: 0,
      scopingHours: 0,
      missingHours: 0,
      winsPerHour: null,
    };
    row.closed += 1;
    if (lead.outcome && WIN_OUTCOMES.includes(lead.outcome)) row.wins += 1;
    if (typeof lead.scopingHours === 'number' && Number.isFinite(lead.scopingHours)) row.scopingHours += lead.scopingHours;
    else row.missingHours += 1;
    rows.set(key, row);
  }
  for (const row of rows.values()) row.winsPerHour = row.scopingHours > 0 ? row.wins / row.scopingHours : null;
  return [...rows.values()].sort(byRate);
}

/**
 * Each cycle's positive replies (the Opportunities linked to it) and calls booked
 * (those at Engaged or later, the app's marker for a booked call). Newest first.
 */
export function cycleNumbers(cycles: readonly ReviewCycle[], replies: readonly ReviewLead[]): CycleRow[] {
  return cycles
    .map((c) => {
      const won = replies.filter((r) => r.outreachCycleId === c.id);
      return {
        id: c.id,
        label: c.name?.trim() || c.sequenceKey?.trim() || 'Unnamed cycle',
        startDate: c.startDate?.slice(0, 10) || null,
        endDate: c.endDate?.slice(0, 10) || null,
        verdict: c.verdict ?? null,
        positiveReplies: won.length,
        callsBooked: won.filter((r) => !isBeforeEngaged(r.stage)).length,
      };
    })
    .sort((a, b) => (b.startDate ?? '').localeCompare(a.startDate ?? '') || a.label.localeCompare(b.label));
}

/** A GET on Twenty's REST API, as the page's client makes it. */
export type RestGet = <T>(path: string, query: Record<string, string | number>) => Promise<T>;

export type ChannelReviewData = { closed: ReviewLead[]; replies: ReviewLead[]; cycles: ReviewCycle[] };

type Page<T> = { data?: Record<string, T[]>; pageInfo?: { hasNextPage?: boolean; endCursor?: string | null } };

const PAGE_SIZE = 200;
const MAX_PAGES = 50;

/** Every record of a list, page by page. Refuses to return a partial list. */
async function allRecords<T>(get: RestGet, plural: string, filter?: string): Promise<T[]> {
  const out: T[] = [];
  let after: string | null = null;
  for (let page = 0; page < MAX_PAGES; page++) {
    const res: Page<T> = await get<Page<T>>(`/rest/${plural}`, {
      limit: PAGE_SIZE,
      ...(filter && { filter }),
      ...(after && { starting_after: after }),
    });
    out.push(...(res.data?.[plural] ?? []));
    if (!res.pageInfo?.hasNextPage || !res.pageInfo.endCursor) return out;
    after = res.pageInfo.endCursor;
  }
  throw new Error(`more than ${PAGE_SIZE * MAX_PAGES} ${plural}, so the review would be partial`);
}

/** The closed leads, the cycle replies and the cycles: all the review computes from. */
export async function loadChannelReview(get: RestGet): Promise<ChannelReviewData> {
  const [closed, replies, cycles] = await Promise.all([
    allRecords<ReviewLead>(get, 'opportunities', `stage[eq]:${LEAD_STAGES.CLOSED}`),
    allRecords<ReviewLead>(get, 'opportunities', 'outreachCycleId[is]:NOT_NULL'),
    allRecords<ReviewCycle>(get, 'outreachCycles'),
  ]);
  return { closed, replies, cycles };
}
