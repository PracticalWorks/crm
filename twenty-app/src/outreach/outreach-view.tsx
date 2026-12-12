import type { CSSProperties } from 'react';

import { filterQueue, type CompanyEmails, type FitFilter, type ListTab, type ListView } from './outreach';

// What the outreach page shows, from data already loaded: a tab per list, what each stage
// holds, who is next and why, and the emails one company gets, with Approve, Hold and Take
// off. Kept apart from the front component so it renders without Twenty's runtime.

export type OutreachViewProps = {
  scheme: 'light' | 'dark';
  tabs: ListTab[];
  list: ListView | null;
  selected: string | null;
  emails: CompanyEmails | null;
  search: string;
  fit: FitFilter;
  showAll: boolean;
  confirmOff: boolean;
  busy: boolean;
  message: { text: string; bad: boolean } | null;
  onList: (sequence: string) => void;
  onCompany: (email: string) => void;
  onSearch: (text: string) => void;
  onFit: (fit: FitFilter) => void;
  onShowAll: () => void;
  onApprove: () => void;
  onHold: (held: boolean) => void;
  onConfirmOff: (open: boolean) => void;
  onTakeOff: () => void;
};

const LINE = '1px solid rgba(127, 127, 127, 0.28)';
const FIRST = 10;
const STATUS = { sent: 'sent', waiting: 'waiting in Gmail', planned: 'not written yet' } as const;

const column: CSSProperties = { display: 'flex', flexDirection: 'column', gap: 12, minWidth: 0 };
const heading: CSSProperties = { fontSize: 15, fontWeight: 600, margin: 0 };
const hint: CSSProperties = { fontSize: 12, opacity: 0.72, margin: 0, lineHeight: 1.4 };
const control: CSSProperties = { font: 'inherit', color: 'inherit', background: 'transparent', minHeight: 36, padding: '0 12px', border: LINE, borderRadius: 6 };
const button: CSSProperties = { ...control, fontWeight: 600, cursor: 'pointer' };

export function OutreachView(p: OutreachViewProps) {
  const dark = p.scheme === 'dark';
  const accent = dark ? '#7aa2f7' : '#2f5fd0';
  const onAccent = dark ? '#12151a' : '#ffffff';
  const bad = dark ? '#f28b82' : '#b3261e';
  const tint = dark ? 'rgba(122, 162, 247, 0.16)' : 'rgba(47, 95, 208, 0.10)';
  const primary: CSSProperties = { ...button, background: accent, border: `1px solid ${accent}`, color: onAccent };
  const { list } = p;

  const queue = list ? filterQueue(list.queue, p.search, p.fit) : [];
  const shown = p.showAll ? queue : queue.slice(0, FIRST);
  const scored = !!list?.queue.some((c) => c.score !== null);
  const canTakeOff = !!list && !!p.selected && (list.queue.some((c) => c.email === p.selected) || list.drafts.some((d) => d.email === p.selected));

  return (
    <main style={{ ...column, gap: 20, padding: 20, fontSize: 13, height: '100%', overflow: 'auto', boxSizing: 'border-box' }}>
      <nav aria-label="Lists" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))', gap: 8 }}>
        {p.tabs.map((t) => {
          const on = t.sequence === list?.sequence;
          return (
            <button
              key={t.sequence}
              type="button"
              aria-pressed={on}
              onClick={() => p.onList(t.sequence)}
              style={{ ...control, minHeight: 56, padding: '8px 12px', textAlign: 'left', cursor: 'pointer', ...(on && { background: accent, border: `1px solid ${accent}`, color: onAccent }) }}
            >
              <span style={{ display: 'block', fontWeight: 600 }}>{t.name}</span>
              <span style={{ display: 'block', fontSize: 12, opacity: on ? 1 : 0.72 }}>{t.needsYes ? 'Waiting for your yes' : `${t.queued} queued, ${t.drafted} drafted`}</span>
            </button>
          );
        })}
      </nav>

      {p.message && (
        <p role={p.message.bad ? 'alert' : 'status'} style={{ margin: 0, padding: '10px 12px', border: `1px solid ${p.message.bad ? bad : accent}`, borderRadius: 6, color: p.message.bad ? bad : 'inherit' }}>
          {p.message.text}
        </p>
      )}

      {p.tabs.length === 0 && <p style={hint}>No outreach lists yet.</p>}
      {p.tabs.length > 0 && !list && !p.message && <p style={hint}>Loading the list…</p>}

      {list && (
        <>
          <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
            <div style={{ ...column, gap: 4 }}>
              <h1 style={{ ...heading, fontSize: 18 }}>{list.business ? `${list.business}: ${list.name}` : list.name}</h1>
              <p style={hint}>
                {list.stateLabel}. Sends from {list.from}, about {list.firstEmailsPerDay} new {list.firstEmailsPerDay === 1 ? 'company' : 'companies'} a day.
              </p>
            </div>
            <button type="button" style={button} disabled={p.busy} onClick={() => p.onHold(!list.held)}>
              {list.held ? 'Resume this list' : 'Hold this list'}
            </button>
          </header>

          {list.needsYes && (
            <div style={{ ...column, gap: 8, padding: 14, border: `1px solid ${accent}`, background: tint, borderRadius: 6 }}>
              <h2 style={heading}>These emails are waiting for your yes</h2>
              <p style={hint}>Nothing is sent until then. One yes covers this list, companies added later too. A change to the wording asks again.</p>
              <button type="button" style={{ ...primary, alignSelf: 'flex-start', opacity: p.busy || !p.emails ? 0.6 : 1 }} disabled={p.busy || !p.emails} onClick={p.onApprove}>
                {p.busy ? 'Working…' : 'Approve these emails'}
              </button>
            </div>
          )}

          <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))', rowGap: 14 }}>
            {list.stages.map((s) => (
              <li key={s.label} style={{ borderTop: `6px solid ${s.count ? accent : 'rgba(127, 127, 127, 0.28)'}`, padding: '8px 10px 0 0' }}>
                <strong style={{ display: 'block', fontSize: 24, lineHeight: 1.1 }}>{s.count}</strong>
                <span style={{ display: 'block', fontWeight: 600, marginTop: 4 }}>{s.label}</span>
                <span style={{ ...hint, display: 'block' }}>{s.hint}</span>
              </li>
            ))}
          </ol>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))', gap: 28, borderTop: LINE, paddingTop: 20 }}>
            <section style={column}>
              <h2 style={heading}>Who is next</h2>
              <p style={hint}>{list.queueNote}</p>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <input aria-label="Search companies" placeholder="Search companies" value={p.search} onChange={(e) => p.onSearch(e.target.value)} style={{ ...control, flex: '1 1 150px', minWidth: 0 }} />
                {scored && (
                  <select aria-label="Filter by fit" value={p.fit} onChange={(e) => p.onFit(e.target.value as FitFilter)} style={control}>
                    <option value="all">Everyone</option>
                    <option value="strong">Strong fit</option>
                    <option value="unknown">Nothing known</option>
                    <option value="weak">Weak fit</option>
                  </select>
                )}
              </div>
              {shown.length === 0 && <p style={hint}>{list.queue.length ? 'No company matches.' : 'Nobody is queued.'}</p>}
              <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                {shown.map((c) => (
                  <li key={c.email} style={{ borderBottom: LINE }}>
                    <button
                      type="button"
                      aria-pressed={c.email === p.selected}
                      onClick={() => p.onCompany(c.email)}
                      style={{ font: 'inherit', color: 'inherit', cursor: 'pointer', width: '100%', border: 0, textAlign: 'left', padding: '8px 6px', display: 'grid', gridTemplateColumns: '24px minmax(0, 1fr) 84px', gap: 10, alignItems: 'center', background: c.email === p.selected ? tint : 'transparent' }}
                    >
                      <span style={{ ...hint, textAlign: 'right' }}>{c.place}</span>
                      <span>
                        <span style={{ display: 'block', fontWeight: 600 }}>{c.company}</span>
                        {c.note && <span style={{ ...hint, display: 'block' }}>{c.note}</span>}
                      </span>
                      {c.score !== null ? (
                        <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
                          <span aria-hidden="true" style={{ flex: 1, height: 6, background: 'rgba(127, 127, 127, 0.28)' }}>
                            <span style={{ display: 'block', height: '100%', width: `${c.score}%`, background: c.score < 50 ? bad : accent }} />
                          </span>
                          {c.score}
                        </span>
                      ) : (
                        <span />
                      )}
                    </button>
                  </li>
                ))}
              </ul>
              {queue.length > FIRST && (
                <button type="button" style={{ ...button, alignSelf: 'flex-start' }} onClick={p.onShowAll}>
                  {p.showAll ? `Show the first ${FIRST}` : `Show all ${queue.length}`}
                </button>
              )}
              {list.comingOff.length > 0 && (
                <div style={{ ...column, gap: 6, marginTop: 8 }}>
                  <h2 style={heading}>Coming off this list</h2>
                  {list.comingOff.map((c) => (
                    <p key={c.company} style={{ margin: 0 }}>
                      {c.company} <span style={{ ...hint, color: bad, opacity: 1 }}>{c.why}</span>
                    </p>
                  ))}
                </div>
              )}
            </section>

            <section style={column}>
              {list.drafts.length > 0 && (
                <>
                  <h2 style={heading}>Drafts waiting to go</h2>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {list.drafts.map((d) => (
                      <button key={d.email} type="button" aria-pressed={d.email === p.selected} onClick={() => p.onCompany(d.email)} style={{ ...control, cursor: 'pointer', ...(d.email === p.selected && { border: `1px solid ${accent}`, background: tint }) }}>
                        {d.company}
                      </button>
                    ))}
                  </div>
                </>
              )}
              {p.selected && !p.emails && <p style={hint}>Loading the emails…</p>}
              {p.emails && (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <h2 style={heading}>What {p.emails.company} gets</h2>
                    {canTakeOff && !p.confirmOff && (
                      <button type="button" style={button} disabled={p.busy} onClick={() => p.onConfirmOff(true)}>
                        Take off this list
                      </button>
                    )}
                  </div>
                  {canTakeOff && p.confirmOff && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <span>Take {p.emails.company} off for good? Any unsent draft is deleted.</span>
                      <button type="button" style={{ ...button, border: `1px solid ${bad}`, color: bad }} disabled={p.busy} onClick={p.onTakeOff}>
                        Take off
                      </button>
                      <button type="button" style={button} onClick={() => p.onConfirmOff(false)}>
                        Keep
                      </button>
                    </div>
                  )}
                  {p.emails.emails.map((e) => (
                    <article key={e.label} style={{ ...column, gap: 6 }}>
                      <p style={hint}>
                        {e.label}, {STATUS[e.status]}
                      </p>
                      <div style={{ border: LINE, borderRadius: 6, padding: 14, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', fontSize: 14, lineHeight: 1.5 }}>
                        <strong style={{ display: 'block', marginBottom: 10 }}>{e.subject}</strong>
                        {e.missing ?? e.body}
                      </div>
                    </article>
                  ))}
                </>
              )}
            </section>
          </div>
        </>
      )}
    </main>
  );
}
