// Sends a change's events to Inngest's event API, and makes sure a send that
// cannot land is never dropped in silence.
//
// - 2xx: done.
// - A network error, 429 or 5xx: transient. The run asks Twenty for a retry
//   (`RetryableLogicFunctionError`, up to `maxRetries`, with backoff). Every event
//   carries an `id`, so a retry that repeats a send Inngest already took is
//   deduplicated there.
// - Anything else (a 4xx, a missing URL or key), or a transient failure on the last
//   attempt: final. An alert goes to the shop's #it-department channel, then the
//   run fails, so it also shows as a failed logic-function run.
//
// The event key is part of the URL Inngest takes it on, so no message here ever
// carries the URL: errors name the host only.

import { LEAD_STAGE_LABELS, LEAD_STAGES } from '../lead-record.ts';
import type { OpportunityEvent } from '../../../packages/client/src/events.ts';

export type DeliveryConfig = {
  /** INNGEST_EVENT_URL: the Inngest server's base URL, set in the app's settings. */
  url?: string;
  /** INNGEST_EVENT_KEY: secret, set in the app's settings from Infisical. */
  key?: string;
};

export type Attempt = { retryCount: number; maxRetries: number };

export type FailureNotice = {
  opportunityId: string;
  opportunityName: string;
  events: string[];
  reason: string;
  retryCount: number;
};

export type DeliveryDeps = {
  fetch: typeof fetch;
  /** Posts the failure where a person sees it. A failure to notify is logged, never thrown. */
  notify: (notice: FailureNotice) => Promise<void>;
  /** Thrown to ask Twenty for another attempt. */
  retryable: (message: string) => Error;
  log?: (line: string) => void;
};

export type DeliveryResult = { sent: number; ids: string[] };

class FinalFailure extends Error {}

function hostOf(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return 'an unparseable URL';
  }
}

function stageLabel(value: unknown): string {
  const name = (Object.keys(LEAD_STAGES) as (keyof typeof LEAD_STAGES)[]).find((k) => LEAD_STAGES[k] === value);
  return name ? LEAD_STAGE_LABELS[name] : String(value ?? 'none');
}

/** The alert text includes the fields needed to diagnose a failed delivery. */
export function failureMessage(events: OpportunityEvent[], reason: string, retryCount: number): string {
  const first = events[0]!;
  const what = events.map((e) => e.name).join(', ');
  const lead = first.data.after.name ? `"${first.data.after.name}"` : '(unnamed)';
  const at = `stage ${stageLabel(first.data.stage)}`;
  return `Opportunity ${first.data.opportunityId} ${lead}: failed events ${what}; ${reason}; retries ${retryCount}; ${at}`;
}

export async function deliver(
  events: OpportunityEvent[],
  config: DeliveryConfig,
  attempt: Attempt,
  deps: DeliveryDeps,
): Promise<DeliveryResult> {
  if (events.length === 0) return { sent: 0, ids: [] };
  const log = deps.log ?? console.log;

  const fail = async (reason: string): Promise<never> => {
    const first = events[0]!;
    try {
      await deps.notify({
        opportunityId: first.data.opportunityId,
        opportunityName: first.data.after.name ?? '(unnamed)',
        events: events.map((event) => event.name),
        reason,
        retryCount: attempt.retryCount,
      });
    } catch (err) {
      log(`[opportunity-events] alert channel post failed; no Twenty Task fallback: ${err instanceof Error ? err.message : String(err)}`);
    }
    throw new FinalFailure(`opportunity events not delivered: ${reason}`);
  };

  const url = config.url?.trim();
  const key = config.key?.trim();
  if (!url || !key) {
    const missing = [!url && 'INNGEST_EVENT_URL', !key && 'INNGEST_EVENT_KEY'].filter(Boolean).join(' and ');
    return fail(`${missing} not set in the Lead record app's settings.`);
  }

  const endpoint = `${url.replace(/\/+$/, '')}/e/${encodeURIComponent(key)}`;
  const host = hostOf(url);
  const lastAttempt = attempt.retryCount >= attempt.maxRetries;
  const transient = async (reason: string): Promise<never> => {
    if (lastAttempt) return fail(`${reason}, after ${attempt.retryCount} retries.`);
    throw deps.retryable(`${reason}; retry ${attempt.retryCount + 1} of ${attempt.maxRetries}`);
  };

  let res: Response;
  try {
    res = await deps.fetch(endpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(events),
    });
  } catch (err) {
    return transient(`${host} unreachable (${err instanceof Error ? err.name : 'error'})`);
  }
  if (res.ok) {
    log(`[opportunity-events] sent ${events.map((e) => e.name).join(', ')} for ${events[0]!.data.opportunityId}`);
    return { sent: events.length, ids: events.map((e) => e.id) };
  }
  if (res.status === 429 || res.status >= 500) return transient(`${host} answered ${res.status}`);
  return fail(`${host} refused the events with ${res.status}.`);
}

/** Posts an event-delivery failure to frontdesk's reviewed system-failure room. */
export function alertNotifier(webhookUrl: string | undefined, fetchFn: typeof fetch) {
  return async (notice: FailureNotice): Promise<void> => {
    if (!webhookUrl?.trim()) throw new Error('ALERT_NOTIFY_WEBHOOK_URL is not set');
    const text = `🚨 Twenty opportunity event delivery failed\nOpportunity ${notice.opportunityId} "${notice.opportunityName}": failed events ${notice.events.join(', ')}; ${notice.reason}; retries ${notice.retryCount}`;
    const response = await fetchFn(webhookUrl, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ channel: 'it', text }),
    });
    if (!response.ok) throw new Error(`alert webhook answered ${response.status}`);
  };
}
