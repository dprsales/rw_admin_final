import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import type { LeadershipTeam, LeadWork, TeamRow } from '../api/services';
import { leadListLink, type ListLink } from './crmListLink';
import { clockText, dayKey, dayWord, fmt, initials, PersonLink, WORK } from './crmWork';

type State = 'working' | 'quiet' | 'none';
const STATES: { key: State; label: string }[] = [
  { key: 'working', label: 'Calling today' },
  { key: 'quiet', label: 'Gone quiet' },
  { key: 'none', label: 'No calls today' },
];
const FIRST = 8;

/** What someone is doing, in words. Quiet is only said in office hours, never in the evening. */
function stateOf(p: TeamRow): { key: State; text: string; tone: '' | 'ok' | 'warm' } {
  const hour = Number(new Date().toLocaleString('en-GB', { hour: '2-digit', hour12: false, timeZone: 'Asia/Kolkata' }));
  const office = hour >= 10 && hour < 19;
  if (!p.callsToday || !p.lastCallToday) {
    const day = p.lastActivityAt ? dayWord(dayKey(p.lastActivityAt)) : '';
    const text = !p.lastActivityAt
      ? 'Nothing saved yet'
      : `Last update ${day === 'Today' ? clockText(p.lastActivityAt) : day === 'Yesterday' ? 'yesterday' : day}`;
    return { key: 'none', text, tone: office && hour >= 11 && p.open ? 'warm' : '' };
  }
  const mins = Math.floor((Date.now() - Date.parse(p.lastCallToday)) / 60e3);
  const at = clockText(p.lastCallToday);
  if (office && mins <= 15) return { key: 'working', text: 'Calling now', tone: 'ok' };
  if (office && mins >= 120) return { key: 'quiet', text: `No call since ${at}`, tone: 'warm' };
  return { key: 'working', text: `Last call ${at}`, tone: '' };
}

type SortKey = 'name' | 'callsToday' | 'open' | keyof LeadWork;
const valueOf = (p: TeamRow, key: SortKey): number | string =>
  key === 'name' ? p.name.toLowerCase() : key === 'callsToday' || key === 'open' ? p[key] : p.work[key];

const SHORT: Record<keyof LeadWork, string> = {
  fresh: 'Not called',
  noDate: 'Needs a date',
  dated: 'Date set',
  refused: 'Not interested',
};

/** One line per person with the labels said once on top, so 3 people or 30 read the same way. */
const CrmWho: React.FC<{ team: LeadershipTeam; base: ListLink }> = ({ team, base }) => {
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({ key: 'callsToday', desc: true });
  const [state, setState] = useState<State | ''>('');
  const [all, setAll] = useState(false);

  const people = team.people.filter((p) => p.open || p.callsToday).map((p) => ({ p, now: stateOf(p) }));
  const count = (key: State) => people.filter((x) => x.now.key === key).length;
  // A refresh can empty the picked group; then everyone shows again.
  const picked = state && count(state) ? state : '';
  const rows = people
    .filter((x) => !picked || x.now.key === picked)
    .sort((a, b) => {
      const x = valueOf(a.p, sort.key);
      const y = valueOf(b.p, sort.key);
      const order = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y));
      return (sort.desc ? -order : order) || b.p.open - a.p.open || a.p.name.localeCompare(b.p.name);
    });
  const shown = all ? rows : rows.slice(0, FIRST);

  const head = (key: SortKey, label: string, title: string, dot?: string) => (
    <button
      type="button"
      className={`crm-who__sort${sort.key === key ? ' is-on' : ''}`}
      title={`${title}. Click to sort`}
      aria-label={`${label}. ${title}. Sort${sort.key === key ? `ed, ${sort.desc ? 'highest' : 'lowest'} first` : ''}`}
      onClick={() => setSort((s) => ({ key, desc: s.key === key ? !s.desc : key !== 'name' }))}
    >
      {dot ? <i className={dot} aria-hidden="true" /> : null}
      <span>{label}</span>
      {sort.key === key ? <b aria-hidden="true">{sort.desc ? '↓' : '↑'}</b> : null}
    </button>
  );

  return (
    <section className="crm-dsh-card crm-who-card" aria-labelledby="snap-who">
      <header className="crm-dsh-card__head">
        <div>
          <h2 id="snap-who">Who is doing what</h2>
          <p>Click a name for that person's history, or a number to open those leads.</p>
        </div>
      </header>
      {!people.length ? (
        <p className="crm-dsh-empty">Nobody holds an open lead for these filters.</p>
      ) : (
        <>
          {people.length > 4 ? (
            <div className="crm-who__pick">
              <div className="crm-seg" role="group" aria-label="Which people">
                {[{ key: '' as const, label: 'Everyone' }, ...STATES].map((s) => {
                  const n = s.key ? count(s.key) : people.length;
                  return n ? (
                    <button
                      key={s.key || 'all'}
                      type="button"
                      className={`crm-seg__btn${picked === s.key ? ' is-on' : ''}`}
                      aria-pressed={picked === s.key}
                      onClick={() => setState(s.key)}
                    >
                      {s.label} {fmt(n)}
                    </button>
                  ) : null;
                })}
              </div>
            </div>
          ) : null}
          <div className="crm-who crm-wk">
            <div className="crm-who__row crm-who__head">
              {head('name', 'Person', 'Name')}
              {head('callsToday', 'Calls today', 'Calls saved today')}
              {head('open', 'Open leads', 'Leads they hold that are not won or lost')}
              {WORK.map((w) => (
                <React.Fragment key={w.key}>{head(w.key, SHORT[w.key], w.means, `is-${w.key}`)}</React.Fragment>
              ))}
            </div>
            <ul>
              {shown.map(({ p, now }) => (
                <li key={p.personId} className="crm-who__row">
                  <div className="crm-who__name">
                    <span className="crm-team-row__avatar" aria-hidden="true">
                      {initials(p.name)}
                    </span>
                    <div>
                      <PersonLink id={p.personId} name={p.name} />
                      <span className={now.tone ? `is-${now.tone}` : undefined}>{now.text}</span>
                    </div>
                  </div>
                  <span className={`crm-who__n is-calls${p.callsToday ? '' : ' is-zero'}`} data-label="Calls today">
                    {fmt(p.callsToday)}
                  </span>
                  <Cell n={p.open} label="Open leads" who={p.name} to={{ ...base, o: p.personId, open: '1' }} />
                  {WORK.map((w) => (
                    <Cell
                      key={w.key}
                      n={p.work[w.key]}
                      label={SHORT[w.key]}
                      dot={`is-${w.key}`}
                      who={p.name}
                      to={{ ...base, o: p.personId, work: w.key }}
                    />
                  ))}
                  <div className="crm-wk__bar" aria-hidden="true">
                    {WORK.map((w) =>
                      p.work[w.key] ? <i key={w.key} className={`is-${w.key}`} style={{ flexGrow: p.work[w.key] }} /> : null,
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </div>
          {rows.length > FIRST ? (
            <p className="crm-dsh-card__foot">
              <button type="button" className="crm-ld-more" onClick={() => setAll(!all)}>
                {all ? `Show the first ${FIRST}` : `Show all ${fmt(rows.length)} people`}
              </button>
            </p>
          ) : null}
        </>
      )}
    </section>
  );
};

const Cell: React.FC<{ n: number; label: string; who: string; to: ListLink; dot?: string }> = ({ n, label, who, to, dot }) => {
  const inner = (
    <>
      {dot ? <i className={dot} aria-hidden="true" /> : null}
      {fmt(n)}
    </>
  );
  return n ? (
    <Link className="crm-who__n" data-label={label} to={leadListLink(to)} aria-label={`${who}, ${label}: ${fmt(n)}. Open these leads`}>
      {inner}
    </Link>
  ) : (
    <span className="crm-who__n is-zero" data-label={label}>
      {inner}
    </span>
  );
};

export default CrmWho;
