import type { CSSProperties } from 'react';

import { LEAD_TYPES, OUTREACH_CYCLE_VERDICTS, type LeadType } from '../lead-record.ts';
import { cycleNumbers, winsPerScopingHour, type ChannelReviewData } from './channel-review';

// What the channel review shows, from data already loaded: the Type picker, wins per
// scoping hour by Source, and the outreach cycles' numbers. Kept apart from the
// front component so it renders without Twenty's runtime.

const page: CSSProperties = { display: 'flex', flexDirection: 'column', gap: 16, padding: 16, fontSize: 13, height: '100%', overflow: 'auto', boxSizing: 'border-box' };
const control: CSSProperties = { font: 'inherit', color: 'inherit', background: 'transparent', padding: '6px 8px', border: '1px solid currentColor', borderRadius: 4, opacity: 0.9 };
const table: CSSProperties = { borderCollapse: 'collapse', width: '100%' };
const cell: CSSProperties = { padding: '6px 8px', borderBottom: '1px solid rgba(127, 127, 127, 0.25)', textAlign: 'left' };
const num: CSSProperties = { ...cell, textAlign: 'right', fontVariantNumeric: 'tabular-nums' };
const hint: CSSProperties = { fontSize: 12, opacity: 0.7, margin: 0 };
const heading: CSSProperties = { fontSize: 14, fontWeight: 600, margin: 0 };

const hours = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));
const verdictLabel = (v: string | null) => OUTREACH_CYCLE_VERDICTS.find((o) => o.value === v)?.label ?? 'Open';
const dates = (start: string | null, end: string | null) => (start ? `${start} to ${end ?? 'open'}` : 'No dates');

export function ChannelReviewView(props: { data: ChannelReviewData; type: LeadType; onType: (type: LeadType) => void; onRefresh?: () => void }) {
  const { data, type } = props;
  const sources = winsPerScopingHour(data.closed, type);
  const cycles = cycleNumbers(data.cycles, data.replies);
  const typeLabel = LEAD_TYPES.find((t) => t.value === type)?.label ?? type;

  return (
    <main style={page}>
      <section style={{ display: 'flex', alignItems: 'end', gap: 12, flexWrap: 'wrap' }}>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          Type
          <select style={control} value={type} onChange={(e) => props.onType(e.target.value as LeadType)}>
            {LEAD_TYPES.map((t) => (
              <option key={t.value} value={t.value}>{t.label}</option>
            ))}
          </select>
        </label>
        {props.onRefresh && (
          <button style={control} type="button" onClick={props.onRefresh}>
            Refresh
          </button>
        )}
      </section>

      <section style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <h2 style={heading}>Wins per scoping hour by source: {typeLabel}</h2>
        {sources.length === 0 ? (
          <p style={hint}>No closed {typeLabel} leads yet.</p>
        ) : (
          <table style={table}>
            <thead>
              <tr>
                <th style={cell}>Source</th>
                <th style={num}>Closed</th>
                <th style={num}>Wins</th>
                <th style={num}>Scoping hours</th>
                <th style={num}>Wins per scoping hour</th>
              </tr>
            </thead>
            <tbody>
              {sources.map((s) => (
                <tr key={s.label}>
                  <td style={cell}>
                    {s.label}
                    {s.missingHours > 0 && <span style={hint}> ({s.missingHours} closed without hours)</span>}
                  </td>
                  <td style={num}>{s.closed}</td>
                  <td style={num}>{s.wins}</td>
                  <td style={num}>{hours(s.scopingHours)}</td>
                  <td style={num}>{s.winsPerHour === null ? 'No hours logged' : s.winsPerHour.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p style={hint}>Closed leads of this Type only. A win is Outcome Won, or Hired for an application.</p>
      </section>

      <section style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <h2 style={heading}>Outreach cycles</h2>
        {cycles.length === 0 ? (
          <p style={hint}>No outreach cycles yet.</p>
        ) : (
          <table style={table}>
            <thead>
              <tr>
                <th style={cell}>Cycle</th>
                <th style={cell}>Dates</th>
                <th style={cell}>Verdict</th>
                <th style={num}>Positive replies</th>
                <th style={num}>Calls booked</th>
              </tr>
            </thead>
            <tbody>
              {cycles.map((c) => (
                <tr key={c.id}>
                  <td style={cell}>{c.label}</td>
                  <td style={cell}>{dates(c.startDate, c.endDate)}</td>
                  <td style={cell}>{verdictLabel(c.verdict)}</td>
                  <td style={num}>{c.positiveReplies}</td>
                  <td style={num}>{c.callsBooked}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p style={hint}>A positive reply is an Opportunity linked to the cycle; a call booked is one at Engaged or later.</p>
      </section>
    </main>
  );
}
