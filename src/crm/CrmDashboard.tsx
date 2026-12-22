import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ThemeProvider } from '@mui/material/styles';
import Tooltip from '@mui/material/Tooltip';
import RefreshRoundedIcon from '@mui/icons-material/RefreshRounded';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import ArrowDownwardRoundedIcon from '@mui/icons-material/ArrowDownwardRounded';
import ArrowUpwardRoundedIcon from '@mui/icons-material/ArrowUpwardRounded';
import {
  getLeadershipDashboard,
  getLeadershipTeam,
  type AttentionList,
  type DashboardFilters,
  type DashboardSource,
  type LeadershipDashboard,
  type LeadershipTeam,
  type TeamRow,
} from '../api/services';
import DateField from '../Components/Inputs/DateField';
import { currentCrmSeat } from './crmAccess';
import CrmOwnNumbers from './CrmOwnNumbers';
import CrmSelect from './CrmSelect';
import { deskMui } from './crmMuiTheme';
import { ageDaysFrom, leadSourceLabel } from './crmLeadRows';
import { STAGE_LABEL } from '../Pages/Leads/Leads';
import CrmNum from './CrmNum';
import { CALL_OUTCOMES } from './CrmLeadWork';
import { dayText, leadListLink, type ListLink } from './crmListLink';

const RANGES = [
  { key: 'today', label: 'Today', before: 'yesterday' },
  { key: 'week', label: 'This week', before: 'the same days before' },
  { key: 'month', label: 'This month', before: 'the same days before' },
  { key: '30d', label: 'Last 30 days', before: 'the 30 days before' },
  { key: 'custom', label: 'Custom', before: 'the same days before' },
];

const TEMPS = [
  { key: 'hot', label: 'Hot' },
  { key: 'warm', label: 'Warm' },
  { key: 'cold', label: 'Cold' },
  { key: 'dead', label: 'Dead' },
];

/** Stages behind each funnel step, in order (same split as the API). */
const STEP_STAGES: Record<string, string> = {
  new: 'new_lead',
  contacted: 'attempted_contact,connected',
  qualified: 'qualified',
  site_visit: 'site_visit_planned,site_visit_done',
  negotiation: 'negotiation,proposal_sent,booking_token',
  won: 'won_booked',
};
const WORKING_STAGES = [
  'attempted_contact,connected,qualified,site_visit_planned,site_visit_done',
  'negotiation,proposal_sent,booking_token,nurture',
].join(',');

const fmt = (n: number) => n.toLocaleString('en-IN');
const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);
const plural = (n: number, one: string, many = `${one}s`) => `${fmt(n)} ${n === 1 ? one : many}`;
const daysText = (n: number) => (n <= 0 ? 'today' : plural(n, 'day'));
const todayYmd = () => new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);

const Info: React.FC<{ about: string; text: string }> = ({ about, text }) => (
  <Tooltip title={text} arrow enterTouchDelay={0} leaveTouchDelay={6000}>
    <button type="button" className="crm-ld-info" aria-label={`What ${about} means: ${text}`}>
      <InfoOutlinedIcon fontSize="inherit" />
    </button>
  </Tooltip>
);

const Skel: React.FC<{ tall?: boolean }> = ({ tall }) => (
  <div
    className={`crm-skel crm-ld-skel${tall ? ' is-tall' : ''}`}
    role="status"
    aria-label="Loading"
  />
);

function changeText(now: number, prev: number, before: string) {
  if (!now && !prev) return { text: `None, and none ${before}`, tone: 'flat' };
  const diff = now - prev;
  if (!diff) return { text: `Same as ${before}`, tone: 'flat' };
  return {
    text: `${fmt(Math.abs(diff))} ${diff > 0 ? 'more' : 'fewer'} than ${before} (${fmt(prev)})`,
    tone: diff > 0 ? 'up' : 'down',
  };
}

/** Sources with the same name on screen count together; their keys travel together too. */
function mergeSources<T extends DashboardSource & { n?: number }>(list: T[]) {
  const by = new Map<string, { label: string; keys: string[]; n: number }>();
  list.forEach((x) => {
    const label = leadSourceLabel(x);
    const row = by.get(label) || { label, keys: [], n: 0 };
    if (!row.keys.includes(x.key)) row.keys.push(x.key);
    row.n += x.n || 0;
    by.set(label, row);
  });
  return [...by.values()].map((x) => ({ label: x.label, n: x.n, key: x.keys.sort().join('|') }));
}

type SetFilter = (patch: Record<string, string>) => void;

/* Headline cards */
const Headline: React.FC<{
  data?: LeadershipDashboard;
  base: ListLink;
  days: { from: string; to: string };
  before: string;
}> = ({ data, base, days, before }) => {
  const c = data?.cards;
  const cards = [
    {
      label: 'New leads',
      n: c?.newLeads.now,
      change: c && changeText(c.newLeads.now, c.newLeads.prev, before),
      to: { ...base, cf: days.from, ct: days.to },
      info: 'Leads added in the dates picked above.',
    },
    {
      label: 'Unassigned',
      n: c?.unassigned.now,
      hint:
        c && c.unassigned.now && c.unassigned.oldestAt
          ? `Oldest waiting ${daysText(ageDaysFrom(c.unassigned.oldestAt))}`
          : 'Every open lead has an owner',
      to: { ...base, o: 'unassigned', open: '1' as const },
      info: 'Open leads with no owner right now, whenever they came in.',
      alert: true,
    },
    {
      label: 'Overdue',
      n: c?.overdue.now,
      hint: c?.overdue.now ? 'Follow-up date has passed' : 'No missed follow-ups',
      to: { ...base, f: 'overdue', open: '1' as const },
      info: 'Open leads whose follow-up date was before today. Right now, whatever dates are picked.',
      alert: true,
    },
    {
      label: 'Hot',
      n: c?.hot.now,
      hint: c?.hot.now ? 'Open and marked hot' : 'No open lead is marked hot',
      to: { ...base, f: 'hot', open: '1' as const },
      info: 'Open leads marked hot by the team. Right now, whatever dates are picked.',
    },
    {
      label: 'Site visits',
      n: c?.siteVisits.now,
      change: c && changeText(c.siteVisits.now, c.siteVisits.prev, before),
      to: { ...base, vf: days.from, vt: days.to },
      info: 'Leads moved to a site visit stage in the dates picked. A lead counts once.',
    },
    {
      label: 'Won',
      n: c?.won.now,
      change: c && changeText(c.won.now, c.won.prev, before),
      to: { ...base, s: 'won_booked', wf: days.from, wt: days.to },
      info: 'Leads marked Won in the dates picked.',
      gold: true,
    },
  ];
  return (
    <section className="crm-dsh__tiles" aria-label="Headline numbers">
      {cards.map((card) => (
        <div
          key={card.label}
          className={[
            'crm-dsh-tile crm-ld-tile',
            card.n ? 'is-live' : '',
            card.alert && card.n ? 'crm-dsh-tile--alert' : '',
            card.gold && card.n ? 'crm-dsh-tile--gold' : '',
          ].join(' ')}
        >
          <div className="crm-ld-tile__top">
            <span className="crm-dsh-tile__label">{card.label}</span>
            <Info about={card.label} text={card.info} />
          </div>
          {card.n === undefined ? (
            <span className="crm-skel crm-dsh-tile__skel" aria-label="Loading" />
          ) : (
            <span className="crm-dsh-tile__value">
              <CrmNum n={card.n} to={card.to} label={card.label} />
            </span>
          )}
          <span
            className={`crm-dsh-tile__hint${card.change ? ` crm-ld-change is-${card.change.tone}` : ''}`}
          >
            {card.n === undefined ? ' ' : card.change?.text || card.hint}
          </span>
        </div>
      ))}
    </section>
  );
};

/** One colour per source, the same on every range and filter. Anything else is grey. */
const SOURCE_TONE: Record<string, string> = {
  Website: 'is-website',
  'Meta Ads': 'is-meta',
  'Google Ads': 'is-google',
};
const SPLIT = [...Object.keys(SOURCE_TONE), 'Other sources'];

/** Per day: new leads by source, or calls. */
const PerDay: React.FC<{
  data?: LeadershipDashboard;
  base: ListLink;
}> = ({ data, base }) => {
  const [view, setView] = useState<'leads' | 'calls'>('leads');
  const [active, setActive] = useState<number | null>(null);
  const days = (view === 'leads' ? data?.daily : data?.calls.daily) || [];
  const total = days.reduce((sum, d) => sum + d.n, 0);
  const max = Math.max(1, ...days.map((d) => d.n));
  const top = max <= 4 ? max : Math.ceil(max / 5) * 5;
  const word = view === 'leads' ? 'new lead' : 'call';
  const on = active !== null ? days[active] : null;
  const nameOf = useMemo(
    () => new Map((data?.sources || []).map((x) => [x.key, leadSourceLabel(x)])),
    [data?.sources],
  );
  const splitOf = (by: Record<string, number>) => {
    const out: Record<string, number> = {};
    Object.entries(by).forEach(([key, n]) => {
      const label = nameOf.get(key) || '';
      const name = SOURCE_TONE[label] ? label : 'Other sources';
      out[name] = (out[name] || 0) + n;
    });
    return SPLIT.filter((name) => out[name]).map((name) => ({ name, n: out[name] }));
  };
  const daily = data?.daily || [];
  const legend = splitOf(
    (active !== null && view === 'leads' ? [daily[active]] : daily).reduce<Record<string, number>>(
      (all, d) => {
        Object.entries(d?.by || {}).forEach(([k, n]) => (all[k] = (all[k] || 0) + n));
        return all;
      },
      {},
    ),
  );
  const busiest = days.reduce((a, d) => (d.n > a.n ? d : a), { day: '', n: 0 });

  return (
    <section className="crm-dsh-card crm-ld-day" aria-labelledby="ld-day">
      <header className="crm-dsh-card__head">
        <div>
          <h2 id="ld-day">Day by day</h2>
          <p>{view === 'leads' ? 'Click a day to open its leads' : 'Calls the team logged'}</p>
        </div>
        <div className="crm-seg" role="group" aria-label="What to show per day">
          {(['leads', 'calls'] as const).map((v) => (
            <button
              key={v}
              type="button"
              className={`crm-seg__btn${view === v ? ' is-on' : ''}`}
              aria-pressed={view === v}
              onClick={() => {
                setView(v);
                setActive(null);
              }}
            >
              {v === 'leads' ? 'New leads' : 'Calls'}
            </button>
          ))}
        </div>
      </header>
      {!data ? (
        <Skel tall />
      ) : (
        <>
          <div className="crm-dsh-trend__sum">
            <span className="crm-dsh-trend__big">{fmt(on ? on.n : total)}</span>
            <span className="crm-dsh-trend__unit">
              {on
                ? `${on.n === 1 ? word : `${word}s`} on ${dayText(on.day)}`
                : `${total === 1 ? word : `${word}s`} in ${plural(days.length, 'day')}`}
            </span>
            <span className="crm-dsh-trend__cmp is-flat">
              {on
                ? `${pct(on.n, total)}% of these dates`
                : view === 'leads'
                  ? `About ${(total / Math.max(1, days.length)).toFixed(1)} a day`
                  : data.calls.firstCallAt
                    ? `Call logging began ${dayText(data.calls.firstCallAt.slice(0, 10))}`
                    : 'Nobody has logged a call yet'}
            </span>
          </div>
          {view === 'leads' && total ? (
            <ul className="crm-ld-key">
              {legend.map((x) => (
                <li key={x.name}>
                  <span className={`crm-ld-key__dot ${SOURCE_TONE[x.name] || 'is-other'}`} aria-hidden="true" />
                  {x.name} <strong>{fmt(x.n)}</strong>
                </li>
              ))}
            </ul>
          ) : null}
          {total === 0 ? (
            <p className="crm-dsh-empty">
              {view === 'leads'
                ? 'No lead came in on these dates.'
                : 'Calls show here once the team saves an outcome on a lead page.'}
            </p>
          ) : days.length > 1 ? (
            <>
              <div className="crm-dsh-trend" onMouseLeave={() => setActive(null)}>
                <div className="crm-dsh-trend__grid" aria-hidden="true">
                  <span data-v={fmt(top)} />
                  <span data-v={top % 2 ? '' : fmt(top / 2)} />
                  <span data-v="0" />
                </div>
                <ol className={`crm-ld-bars${days.length > 45 ? ' is-dense' : ''}`}>
                  {days.map((d, i) => {
                    const parts = view === 'leads' ? splitOf(daily[i]?.by || {}) : [];
                    const label = `${dayText(d.day)}: ${plural(d.n, word)}${
                      parts.length ? ` (${parts.map((p) => `${p.name} ${p.n}`).join(', ')})` : ''
                    }`;
                    const props = {
                      className: `crm-ld-bar${active === i ? ' is-on' : ''}`,
                      onMouseEnter: () => setActive(i),
                      onFocus: () => setActive(i),
                      onBlur: () => setActive(null),
                      'aria-label': label,
                    };
                    const fill = (
                      <span
                        className={`crm-ld-bar__fill${d.n ? '' : ' is-zero'}${parts.length ? ' is-split' : ''}`}
                        style={{ height: `${(d.n / top) * 100}%` }}
                      >
                        {parts.map((p) => (
                          <i key={p.name} className={SOURCE_TONE[p.name] || 'is-other'} style={{ flexGrow: p.n }} />
                        ))}
                      </span>
                    );
                    return (
                      <li key={d.day}>
                        {view === 'leads' && d.n ? (
                          <Link to={leadListLink({ ...base, cf: d.day, ct: d.day })} {...props}>
                            {fill}
                          </Link>
                        ) : (
                          <span role="img" {...props}>
                            {fill}
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ol>
              </div>
              <div className="crm-dsh-trend__axis" aria-hidden="true">
                <span>{dayText(days[0].day)}</span>
                {days.length > 6 ? (
                  <span>{dayText(days[Math.floor(days.length / 2)].day)}</span>
                ) : null}
                <span>{dayText(days[days.length - 1].day)}</span>
              </div>
              <p className="crm-dsh-card__foot">
                Busiest day {dayText(busiest.day)} with {plural(busiest.n, word)}
              </p>
            </>
          ) : null}
        </>
      )}
    </section>
  );
};

/* Needs attention */
const ATTENTION: {
  key: keyof LeadershipTeam['attention'];
  label: string;
  about: string;
  empty: string;
  to: ListLink;
}[] = [
  {
    key: 'unassigned',
    label: 'No owner',
    about: 'Open leads nobody is working. Oldest first.',
    empty: 'Every open lead has an owner.',
    to: { o: 'unassigned', open: '1' },
  },
  {
    key: 'untouched',
    label: 'Not contacted',
    about: 'New for over a day, with no call, note or stage move.',
    empty: 'Every new lead has been contacted within a day.',
    to: { untouched: '1' },
  },
  {
    key: 'overdue',
    label: 'Overdue',
    about: 'Follow-up date has passed. Longest overdue first.',
    empty: 'No missed follow-ups.',
    to: { f: 'overdue', open: '1' },
  },
  {
    key: 'hotNoFollowUp',
    label: 'Hot, no date',
    about: 'Marked hot but with no next follow-up.',
    empty: 'Every hot lead has a follow-up date.',
    to: { f: 'hot', open: '1', nodate: '1' },
  },
];

const Attention: React.FC<{ team?: LeadershipTeam; base: ListLink }> = ({ team, base }) => {
  const [picked, setPicked] = useState<string | null>(null);
  const firstBusy = ATTENTION.find((a) => team?.attention[a.key].total)?.key;
  const tab = ATTENTION.find((a) => a.key === (picked || firstBusy)) || ATTENTION[0];
  const list: AttentionList | undefined = team?.attention[tab.key];
  return (
    <section className="crm-dsh-card" aria-labelledby="ld-attention">
      <header className="crm-dsh-card__head">
        <div>
          <h2 id="ld-attention">Needs attention</h2>
          <p>{tab.about}</p>
        </div>
      </header>
      <div className="crm-ld-tabs" role="group" aria-label="Which leads need attention">
        {ATTENTION.map((a) => {
          const n = team?.attention[a.key].total;
          return (
            <button
              key={a.key}
              type="button"
              aria-pressed={a.key === tab.key}
              className={`crm-ld-tab${a.key === tab.key ? ' is-on' : ''}${n ? '' : ' is-clear'}`}
              onClick={() => setPicked(a.key)}
            >
              <strong>{n === undefined ? '…' : fmt(n)}</strong>
              <span>{a.label}</span>
            </button>
          );
        })}
      </div>
      {!list ? (
        <Skel />
      ) : list.total === 0 ? (
        <p className="crm-dsh-empty">{tab.empty}</p>
      ) : (
        <>
          <ul className="crm-ld-people">
            {list.leads.map((x) => (
              <li key={x.leadId}>
                <Link to={`/crm/leads/${x.leadId}`}>
                  <span className="crm-ld-people__main">
                    <strong>{x.name || 'No name'}</strong>
                    <span>
                      {[x.projectName || 'No project', x.ownerName || 'No owner'].join(' · ')}
                    </span>
                  </span>
                  <span className="crm-ld-people__when">
                    {tab.key === 'overdue' && x.nextFollowUpAt
                      ? `Due ${dayText(new Date(Date.parse(x.nextFollowUpAt) + 5.5 * 3600e3).toISOString().slice(0, 10))}`
                      : `Added ${ageDaysFrom(x.createdAt || undefined) ? `${daysText(ageDaysFrom(x.createdAt || undefined))} ago` : 'today'}`}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <p className="crm-dsh-card__foot">
            <Link
              className="crm-dsh-card__link"
              to={leadListLink({ ...base, ...tab.to })}
            >
              Open {list.total > 1 ? `all ${fmt(list.total)}` : 'this lead'}
            </Link>
          </p>
        </>
      )}
    </section>
  );
};

const AGE_LABEL: Record<string, string> = {
  '0-2': 'Up to 2 days',
  '3-7': '3 to 7 days',
  '8-30': '8 to 30 days',
  '31-60': '31 to 60 days',
  '61+': 'Over 60 days',
};

/** How long open leads have been here. Older bands are deeper in colour. */
const Ages: React.FC<{ data?: LeadershipDashboard; base: ListLink }> = ({ data, base }) => {
  const bands = data?.ages || [];
  const total = bands.reduce((sum, b) => sum + b.n, 0);
  const max = Math.max(1, ...bands.map((b) => b.n));
  const old = bands.filter((b) => b.key === '31-60' || b.key === '61+').reduce((s, b) => s + b.n, 0);
  return (
    <section className="crm-dsh-card crm-ld-ages" aria-labelledby="ld-ages">
      <header className="crm-dsh-card__head">
        <div>
          <h2 id="ld-ages">How old open leads are</h2>
          <p>Every open lead right now, by days since it came in</p>
        </div>
      </header>
      {!data ? (
        <Skel tall />
      ) : total === 0 ? (
        <p className="crm-dsh-empty">No open leads for these filters.</p>
      ) : (
        <>
          <ol className="crm-ld-agebars">
            {bands.map((b) => {
              const inner = (
                <>
                  <span className="crm-ld-agebars__n">{fmt(b.n)}</span>
                  <span className="crm-ld-agebars__col">
                    <span style={{ height: `${(b.n / max) * 100}%` }} className={`is-a${b.key.split('-')[0].replace('+', '')}`} />
                  </span>
                  <span className="crm-ld-agebars__label">{AGE_LABEL[b.key]}</span>
                </>
              );
              return (
                <li key={b.key} className={b.n ? undefined : 'is-zero'}>
                  {b.n ? (
                    <Link
                      to={leadListLink({ ...base, open: '1', cf: b.fromDay || '', ct: b.toDay })}
                      aria-label={`${AGE_LABEL[b.key]}: ${plural(b.n, 'open lead')}. Open them`}
                    >
                      {inner}
                    </Link>
                  ) : (
                    <span>{inner}</span>
                  )}
                </li>
              );
            })}
          </ol>
          <p className="crm-dsh-card__foot">
            {old
              ? `${plural(old, 'open lead')} came in over 30 days ago (${pct(old, total)}%)`
              : 'No open lead is older than 30 days'}
          </p>
        </>
      )}
    </section>
  );
};

function agoText(at: string) {
  const mins = Math.max(0, Math.floor((Date.now() - Date.parse(at)) / 60e3));
  if (mins < 1) return 'now';
  if (mins < 60) return `${mins} min`;
  if (mins < 1440) return `${Math.floor(mins / 60)} h`;
  return `${Math.floor(mins / 1440)} d`;
}

/** What happened last across the leads: arrivals, calls, stage moves, notes and assignments. */
const Activity: React.FC<{ data?: LeadershipDashboard }> = ({ data }) => {
  const names = new Map((data?.options.sources || []).map((x) => [x.key, leadSourceLabel(x)]));
  const say = (x: LeadershipDashboard['activity'][number]) => {
    const who = <strong>{x.who || 'Someone'}</strong>;
    const lead =
      x.count > 1 ? (
        <strong>{plural(x.count, 'lead')}</strong>
      ) : (
        <Link to={`/crm/leads/${x.leadId}`}>{x.leadName || 'a lead'}</Link>
      );
    if (x.kind === 'new') return <>{lead} came in from {names.get(x.value) || 'an unknown source'}</>;
    if (x.kind === 'call')
      return <>{who} called {lead}: {CALL_OUTCOMES.find((o) => o.value === x.value)?.label || 'logged'}</>;
    if (x.kind === 'stage')
      return <>{who} moved {lead} to {(STAGE_LABEL as Record<string, string>)[x.value] || x.value}</>;
    if (x.kind === 'owner') return <>{who} assigned {lead} to {x.value}</>;
    if (x.kind === 'unowned') return <>{who} took the owner off {lead}</>;
    return <>{who} wrote a note on {lead}</>;
  };
  return (
    <section className="crm-dsh-card crm-ld-feed" aria-labelledby="ld-feed">
      <header className="crm-dsh-card__head">
        <div>
          <h2 id="ld-feed">Latest activity</h2>
          <p>Newest first, refreshed every minute</p>
        </div>
      </header>
      {!data ? (
        <Skel tall />
      ) : !data.activity.length ? (
        <p className="crm-dsh-empty">Nothing has happened on these leads yet.</p>
      ) : (
        <ol>
          {data.activity.map((x, i) => (
            <li key={`${x.leadId}-${x.at}-${i}`} className={`is-${x.kind}`}>
              <p>{say(x)}</p>
              <time dateTime={x.at} title={new Date(x.at).toLocaleString('en-IN')}>
                {agoText(x.at)}
              </time>
              {x.note ? <q>{x.note}</q> : null}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
};

/* Funnel */
const Funnel: React.FC<{ data?: LeadershipDashboard; inDates: ListLink }> = ({ data, inDates }) => {
  const steps = data?.funnel.steps || [];
  const whole = steps[0]?.reached || 0;
  const keys = Object.keys(STEP_STAGES);
  return (
    <section className="crm-dsh-card" aria-labelledby="ld-funnel">
      <header className="crm-dsh-card__head">
        <div>
          <h2 id="ld-funnel">How far leads get</h2>
          <p>Leads added in these dates that reached each step</p>
        </div>
        <Info
          about="this chart"
          text="Each step counts leads that are at it now or further on. The percent compares with the step above. Lost and Contact later are kept out."
        />
      </header>
      {!data ? (
        <Skel tall />
      ) : whole === 0 ? (
        <p className="crm-dsh-empty">No working lead was added in these dates.</p>
      ) : (
        <ol className="crm-ld-rows">
          {steps.map((s, i) => (
            <li key={s.key} className={s.reached ? undefined : 'is-zero'}>
              <span className="crm-ld-rows__label">{s.label}</span>
              <span className="crm-ld-rows__track" aria-hidden="true">
                <span
                  className="crm-ld-rows__fill"
                  style={{ width: `${(s.reached / whole) * 100}%` }}
                />
              </span>
              <CrmNum
                n={s.reached}
                label={`Reached ${s.label}`}
                to={{ ...inDates, s: keys.slice(i).map((k) => STEP_STAGES[k]).join(',') }}
              />
              <span className="crm-ld-rows__note">
                {s.fromPrevPct === null ? '' : `${s.fromPrevPct}%`}
              </span>
            </li>
          ))}
        </ol>
      )}
      {data ? (
        <p className="crm-dsh-card__foot">
          Also added in these dates: Lost{' '}
          <CrmNum n={data.funnel.lost} label="Lost" to={{ ...inDates, s: 'lost' }} />, Contact later{' '}
          <CrmNum n={data.funnel.nurture} label="Contact later" to={{ ...inDates, s: 'nurture' }} />
        </p>
      ) : null}
    </section>
  );
};

/* Sources */
const Sources: React.FC<{
  data?: LeadershipDashboard;
  inDates: ListLink;
  setFilter: SetFilter;
}> = ({ data, inDates, setFilter }) => {
  const [all, setAll] = useState(false);
  const rows = useMemo(
    () => mergeSources(data?.sources || []).sort((a, b) => b.n - a.n),
    [data?.sources],
  );
  const total = rows.reduce((sum, x) => sum + x.n, 0);
  const shown = all ? rows : rows.slice(0, 6);
  return (
    <section className="crm-dsh-card" aria-labelledby="ld-sources">
      <header className="crm-dsh-card__head">
        <div>
          <h2 id="ld-sources">Where leads come from</h2>
          <p>Leads added in these dates</p>
        </div>
      </header>
      {!data ? (
        <Skel tall />
      ) : rows.length === 0 ? (
        <p className="crm-dsh-empty">No lead came in on these dates.</p>
      ) : (
        <ol className="crm-ld-rows">
          {shown.map((x) => (
            <li key={x.label}>
              <button
                type="button"
                className="crm-ld-name"
                title={`Show only ${x.label}`}
                onClick={() => setFilter({ src: x.key, sn: x.label })}
              >
                {x.label}
              </button>
              <span className="crm-ld-rows__track" aria-hidden="true">
                <span
                  className="crm-ld-rows__fill is-alt"
                  style={{ width: `${(x.n / rows[0].n) * 100}%` }}
                />
              </span>
              <CrmNum n={x.n} label={x.label} to={{ ...inDates, src: x.key, sn: x.label }} />
              <span className="crm-ld-rows__note">{pct(x.n, total)}%</span>
            </li>
          ))}
        </ol>
      )}
      {rows.length > 6 ? (
        <p className="crm-dsh-card__foot">
          <button type="button" className="crm-ld-more" onClick={() => setAll(!all)}>
            {all ? 'Show the top 6' : `Show ${rows.length - 6} more`}
          </button>
        </p>
      ) : null}
    </section>
  );
};

/* Team */
type TeamCol = {
  key: keyof TeamRow;
  label: string;
  to?: (id: string) => ListLink;
  tone?: 'alert' | 'hot';
};

function lastText(at: string | null) {
  if (!at) return 'Nothing yet';
  const days = ageDaysFrom(at);
  if (days >= 1) return `${plural(days, 'day')} ago`;
  const hours = Math.floor((Date.now() - Date.parse(at)) / 3600e3);
  return hours ? `${plural(hours, 'hour')} ago` : 'Just now';
}

const Team: React.FC<{
  team?: LeadershipTeam;
  base: ListLink;
  days: { from: string; to: string };
  setFilter: SetFilter;
}> = ({ team, base, days, setFilter }) => {
  const [sort, setSort] = useState<{ key: keyof TeamRow; desc: boolean }>({
    key: 'open',
    desc: true,
  });
  const [idle, setIdle] = useState(false);
  const today = todayYmd();
  const cols: TeamCol[] = [
    { key: 'open', label: 'Open', to: () => ({ open: '1' }) },
    { key: 'newToday', label: 'New today', to: () => ({ cf: today, ct: today }) },
    { key: 'today', label: 'Due today', to: () => ({ f: 'today', open: '1' }) },
    { key: 'overdue', label: 'Overdue', to: () => ({ f: 'overdue', open: '1' }), tone: 'alert' },
    { key: 'hot', label: 'Hot', to: () => ({ f: 'hot', open: '1' }), tone: 'hot' },
    { key: 'calls', label: 'Calls' },
    { key: 'siteVisits', label: 'Site visits', to: () => ({ vf: days.from, vt: days.to }) },
    { key: 'won', label: 'Won', to: () => ({ s: 'won_booked', wf: days.from, wt: days.to }) },
  ];
  const people = team?.people || [];
  const isIdle = (p: TeamRow) => cols.every((c) => !p[c.key]);
  const idleCount = people.filter(isIdle).length;
  const rows = people
    .filter((p) => idle || !isIdle(p))
    .sort((a, b) => {
      const x = a[sort.key] ?? '';
      const y = b[sort.key] ?? '';
      const order =
        typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y));
      return (sort.desc ? -order : order) || a.name.localeCompare(b.name);
    });
  const sortBy = (key: keyof TeamRow) =>
    setSort((s) => ({ key, desc: s.key === key ? !s.desc : key !== 'name' }));
  const head = (key: keyof TeamRow, label: string) => (
    <th
      key={key}
      scope="col"
      aria-sort={sort.key === key ? (sort.desc ? 'descending' : 'ascending') : 'none'}
    >
      <button type="button" className="crm-ld-sort" onClick={() => sortBy(key)}>
        {label}
        {sort.key === key ? (
          sort.desc ? (
            <ArrowDownwardRoundedIcon fontSize="inherit" />
          ) : (
            <ArrowUpwardRoundedIcon fontSize="inherit" />
          )
        ) : null}
      </button>
    </th>
  );
  const cell = (p: TeamRow, c: TeamCol) => {
    const n = p[c.key] as number;
    const tone = n && c.tone ? `is-${c.tone}` : '';
    return c.to ? (
      <CrmNum
        n={n}
        label={`${p.name}, ${c.label}`}
        to={{ ...base, ...c.to(p.personId), o: p.personId }}
        className={tone}
      />
    ) : (
      <span className={`crm-ld-num is-plain${n ? '' : ' is-zero'}`}>{fmt(n)}</span>
    );
  };
  const nameOf = (p: TeamRow) => (
    <button
      type="button"
      className="crm-ld-name"
      title={`Show only ${p.name}`}
      onClick={() => setFilter({ o: p.personId })}
    >
      {p.name}
    </button>
  );
  const last = (p: TeamRow) => (
    <span className={p.stale ? 'crm-ld-stale' : undefined}>
      {lastText(p.lastActivityAt)}
      {p.stale ? <em>Quiet for 2 days or more</em> : null}
    </span>
  );

  return (
    <section className="crm-dsh-card crm-dsh-card--wide" aria-labelledby="ld-team">
      <header className="crm-dsh-card__head">
        <div>
          <h2 id="ld-team">Team</h2>
          <p>Calls, site visits and won follow the dates above. The rest is right now.</p>
        </div>
        <div className="crm-ld-team__sort">
          <CrmSelect
            ariaLabel="Sort the team by"
            value={String(sort.key)}
            onChange={(key) => setSort({ key: key as keyof TeamRow, desc: key !== 'name' })}
            options={[
              { value: 'name', label: 'Sort by name' },
              ...cols.map((c) => ({
                value: String(c.key),
                label: `Most ${c.label.toLowerCase()}`,
              })),
              { value: 'lastActivityAt', label: 'Latest activity' },
            ]}
          />
        </div>
      </header>
      {!team ? (
        <Skel tall />
      ) : rows.length === 0 ? (
        <p className="crm-dsh-empty">Nobody holds a lead for these filters.</p>
      ) : (
        <>
          <div className="crm-dsh-table-wrap crm-ld-team__table">
            <table className="crm-dsh-table crm-ld-table">
              <thead>
                <tr>
                  {head('name', 'Person')}
                  {cols.map((c) => head(c.key, c.label))}
                  {head('lastActivityAt', 'Last activity')}
                </tr>
              </thead>
              <tbody>
                {rows.map((p) => (
                  <tr key={p.personId}>
                    <th scope="row">{nameOf(p)}</th>
                    {cols.map((c) => (
                      <td key={c.key}>{cell(p, c)}</td>
                    ))}
                    <td className="crm-ld-last">{last(p)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="crm-ld-team__cards">
            {rows.map((p) => (
              <li key={p.personId}>
                <div className="crm-ld-team__who">
                  {nameOf(p)}
                  {last(p)}
                </div>
                <dl>
                  {cols.map((c) => (
                    <div key={c.key}>
                      <dt>{c.label}</dt>
                      <dd>{cell(p, c)}</dd>
                    </div>
                  ))}
                </dl>
              </li>
            ))}
          </ul>
        </>
      )}
      {idleCount ? (
        <p className="crm-dsh-card__foot">
          <button type="button" className="crm-ld-more" onClick={() => setIdle(!idle)}>
            {idle ? 'Hide' : 'Show'} {plural(idleCount, 'person', 'people')} with no leads or calls
          </button>
        </p>
      ) : null}
    </section>
  );
};

/* Projects */
const Projects: React.FC<{
  data?: LeadershipDashboard;
  inDates: ListLink;
  setFilter: SetFilter;
}> = ({ data, inDates, setFilter }) => {
  const [all, setAll] = useState(false);
  const top = data?.projects.top || [];
  const rows = all ? top : top.slice(0, 6);
  const more = (data?.projects.count || 0) - top.length;
  return (
    <section className="crm-dsh-card" aria-labelledby="ld-projects">
      <header className="crm-dsh-card__head">
        <div>
          <h2 id="ld-projects">Projects</h2>
          <p>Leads added in these dates and where they stand now</p>
        </div>
      </header>
      {!data ? (
        <Skel tall />
      ) : rows.length === 0 ? (
        <p className="crm-dsh-empty">No lead came in on these dates.</p>
      ) : (
        <div className="crm-dsh-table-wrap">
          <table className="crm-dsh-table crm-ld-table crm-ld-table--projects">
            <thead>
              <tr>
                <th scope="col">Project</th>
                <th scope="col">Leads</th>
                <th scope="col">New</th>
                <th scope="col">Working</th>
                <th scope="col">Won</th>
                <th scope="col">Lost</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => {
                const own = {
                  pid: p.projectId || '',
                  pt: p.projectText || '',
                  pn: p.name,
                };
                const to = { ...inDates, ...own };
                const at = (label: string, n: number, s?: string) => (
                  <td>
                    <CrmNum n={n} label={`${p.name}, ${label}`} to={{ ...to, s }} />
                  </td>
                );
                return (
                  <tr key={p.projectId || `t:${p.projectText}`}>
                    <th scope="row">
                      <button
                        type="button"
                        className="crm-ld-name"
                        title={`Show only ${p.name}`}
                        onClick={() => setFilter(own)}
                      >
                        {p.name}
                      </button>
                    </th>
                    {at('all', p.total)}
                    {at('new', p.new, 'new_lead')}
                    {at('working', p.working, WORKING_STAGES)}
                    {at('won', p.won, 'won_booked')}
                    {at('lost', p.lost, 'lost')}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {top.length > 6 ? (
        <p className="crm-dsh-card__foot">
          <button type="button" className="crm-ld-more" onClick={() => setAll(!all)}>
            {all ? 'Show the top 6' : `Show ${top.length - 6} more`}
          </button>
          {more > 0 ? ` ${fmt(more)} smaller ones are in the Project filter.` : ''}
        </p>
      ) : null}
    </section>
  );
};

/* Temperature */
const Temperature: React.FC<{ data?: LeadershipDashboard; base: ListLink }> = ({ data, base }) => {
  const temps = data?.temperature || {};
  const total = TEMPS.reduce((sum, t) => sum + (temps[t.key] || 0), 0);
  return (
    <section className="crm-dsh-card" aria-labelledby="ld-temps">
      <header className="crm-dsh-card__head">
        <div>
          <h2 id="ld-temps">How warm open leads are</h2>
          <p>{data ? `${plural(total, 'open lead')} right now` : 'Right now'}</p>
        </div>
      </header>
      {!data ? (
        <Skel />
      ) : total === 0 ? (
        <p className="crm-dsh-empty">No open leads for these filters.</p>
      ) : (
        <>
          <div className="crm-dsh-stack" aria-hidden="true">
            {TEMPS.map((t) =>
              temps[t.key] ? (
                <span
                  key={t.key}
                  className={`crm-dsh-stack__seg crm-dsh-tone--${t.key}`}
                  style={{ flexGrow: temps[t.key] }}
                />
              ) : null,
            )}
          </div>
          <ul className="crm-dsh-legend">
            {TEMPS.map((t) => {
              const n = temps[t.key] || 0;
              const inner = (
                <>
                  <span
                    className={`crm-dsh-legend__dot crm-dsh-tone--${t.key}`}
                    aria-hidden="true"
                  />
                  <span className="crm-dsh-legend__name">{t.label}</span>
                  <span className="crm-dsh-legend__value">{fmt(n)}</span>
                  <span className="crm-dsh-legend__pct">{pct(n, total)}%</span>
                </>
              );
              return (
                <li key={t.key}>
                  {n ? (
                    <Link to={leadListLink({ ...base, f: t.key, open: '1' })}>{inner}</Link>
                  ) : (
                    <span className="crm-ld-legend-zero">{inner}</span>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
};

/* Calls */
const Calls: React.FC<{ data?: LeadershipDashboard }> = ({ data }) => {
  const calls = data?.calls;
  return (
    <section className="crm-dsh-card crm-ld-calls" aria-labelledby="ld-calls">
      <h2 id="ld-calls">Calls logged in these dates</h2>
        {!calls ? (
          <Skel />
        ) : calls.total === 0 ? (
          <p>
            {calls.firstCallAt
              ? 'None in these dates.'
              : 'None yet. Outcomes saved on a lead page show here.'}
          </p>
        ) : (
          <>
            <p>
              <strong>{fmt(calls.total)}</strong> {calls.total === 1 ? 'call' : 'calls'},{' '}
              <strong>{calls.connectedPct}%</strong> connected
            </p>
            <ul>
              {CALL_OUTCOMES.filter((o) => calls.outcomes[o.value]).map((o) => (
                <li key={o.value}>
                  <span>{o.label}</span>
                  <strong>{fmt(calls.outcomes[o.value])}</strong>
                </li>
              ))}
            </ul>
          </>
        )}
    </section>
  );
};

/**
 * Sales CRM dashboard for managers and leadership (Leadership Dashboard v1, Days 42 and 43).
 * Every number is counted on the server over the leads this person may open, and opens those
 * same leads. Filters sit in the address, so a view can be reloaded or shared.
 */
const LeadershipView: React.FC = () => {
  const seat = currentCrmSeat();
  const [params, setParams] = useSearchParams();
  const get = (k: string) => params.get(k) || '';
  const range = RANGES.find((r) => r.key === get('r')) || RANGES[3];
  const customReady = range.key !== 'custom' || Boolean(get('from') && get('to'));

  const setFilter: SetFilter = (patch) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    setParams(next, { replace: true });
  };

  const filters: DashboardFilters = {
    range: range.key,
    ...(range.key === 'custom' ? { from: get('from'), to: get('to') } : {}),
    ownerId: get('o') || undefined,
    projectId: get('pid') || undefined,
    projectText: get('pt') || undefined,
    src: get('src') || undefined,
  };
  const options = {
    enabled: customReady,
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
    retry: 1,
  };
  const numbers = useQuery({
    queryKey: ['crm-dashboard', filters],
    queryFn: () => getLeadershipDashboard(filters),
    ...options,
  });
  const people = useQuery({
    queryKey: ['crm-dashboard-team', filters],
    queryFn: () => getLeadershipTeam(filters),
    ...options,
  });

  const data = numbers.data;
  const busy = numbers.isFetching || people.isFetching;
  // New filters, old numbers still on screen: dim them until the right ones arrive.
  const stale = numbers.isPlaceholderData || people.isPlaceholderData;
  const failed = numbers.error || people.error;
  const reason = (failed as { response?: { data?: { message?: string } } } | null)?.response?.data
    ?.message;

  const [dates, setDates] = useState({ from: get('from'), to: get('to') });
  useEffect(() => {
    if (dates.from && dates.to && (dates.from !== get('from') || dates.to !== get('to'))) {
      setFilter({ from: dates.from, to: dates.to });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dates]);

  const base: ListLink = {
    o: get('o'),
    pid: get('pid'),
    pt: get('pt'),
    pn: get('pn'),
    src: get('src'),
    sn: get('sn'),
  };
  const days = { from: data?.daily[0]?.day || '', to: data?.daily[data.daily.length - 1]?.day || '' };
  const inDates: ListLink = { ...base, cf: days.from, ct: days.to };
  const filtered = ['o', 'pid', 'pt', 'src'].some((k) => get(k)) || range.key !== '30d';

  const projectValue = get('pid') ? `id:${get('pid')}` : get('pt') ? `t:${get('pt')}` : '';
  const projectOptions = (data?.options.projects || []).map((p) => ({
    value: p.projectId ? `id:${p.projectId}` : `t:${p.projectText}`,
    label: p.name,
  }));
  const sourceOptions = mergeSources(data?.options.sources || [])
    .map((x) => ({ value: x.key, label: x.label }))
    .sort((a, b) => a.label.localeCompare(b.label));
  const peopleOptions = (data?.options.people || []).map((p) => ({
    value: p._id,
    label: p.isMe ? `${p.name} (me)` : p.name,
  }));
  const team = people.data?.people.find((p) => p.personId === get('o'));
  /** Keep the chosen one in the list even when it is not among the choices. */
  const withPicked = (list: { value: string; label: string }[], value: string, label: string) =>
    !value || list.some((x) => x.value === value) ? list : [...list, { value, label }];

  return (
    <ThemeProvider theme={deskMui}>
      <div className="crm-page crm-page--wide crm-dsh crm-ld">
        <header className="crm-dsh__head">
          <div className="crm-dsh__intro">
            <h1 className="crm-title">Sales overview</h1>
            <p className="crm-sub">
              {seat === 'sales_manager'
                ? 'You and the people who report to you.'
                : 'The whole sales desk.'}{' '}
              Click a name to filter, or a number to open its leads.
            </p>
          </div>
          <div className="crm-dsh__tools">
            <span className="crm-dsh__updated" role="status">
              {busy
                ? 'Updating…'
                : data
                  ? `Updated ${new Date(data.updatedAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}`
                  : ''}
            </span>
            <button
              type="button"
              className="crm-dsh__icon-btn"
              onClick={() => {
                numbers.refetch();
                people.refetch();
              }}
              disabled={busy || !customReady}
              aria-label="Refresh numbers"
              title="Refresh"
            >
              <RefreshRoundedIcon fontSize="small" />
            </button>
          </div>
        </header>

        <div className="crm-ld-filters">
          <div className="crm-seg" role="group" aria-label="Dates">
            {RANGES.map((r) => (
              <button
                key={r.key}
                type="button"
                className={`crm-seg__btn${r.key === range.key ? ' is-on' : ''}`}
                aria-pressed={r.key === range.key}
                onClick={() =>
                  setFilter(
                    r.key === 'custom' ? { r: 'custom', ...dates } : { r: r.key, from: '', to: '' },
                  )
                }
              >
                {r.label}
              </button>
            ))}
          </div>
          {range.key === 'custom' ? (
            <div className="crm-ld-dates">
              <DateField
                tone="crm"
                size="small"
                label="From"
                value={dates.from}
                max={dates.to || undefined}
                disableFuture
                onChange={(from) => setDates((d) => ({ ...d, from }))}
              />
              <DateField
                tone="crm"
                size="small"
                label="To"
                value={dates.to}
                min={dates.from || undefined}
                disableFuture
                onChange={(to) => setDates((d) => ({ ...d, to }))}
              />
            </div>
          ) : null}
          <div className="crm-ld-picks">
            <CrmSelect
              ariaLabel="Person"
              value={get('o')}
              onChange={(o) => setFilter({ o })}
              options={[
                { value: '', label: 'Everyone' },
                ...withPicked(peopleOptions, get('o'), team?.name || 'One person'),
              ]}
            />
            <CrmSelect
              ariaLabel="Project"
              value={projectValue}
              onChange={(v) =>
                setFilter({
                  pid: v.startsWith('id:') ? v.slice(3) : '',
                  pt: v.startsWith('t:') ? v.slice(2) : '',
                  pn: projectOptions.find((p) => p.value === v)?.label || '',
                })
              }
              options={[
                { value: '', label: 'All projects' },
                ...withPicked(projectOptions, projectValue, get('pn') || 'One project'),
              ]}
            />
            <CrmSelect
              ariaLabel="Source"
              value={get('src')}
              onChange={(src) =>
                setFilter({ src, sn: sourceOptions.find((s) => s.value === src)?.label || '' })
              }
              options={[
                { value: '', label: 'All sources' },
                ...withPicked(sourceOptions, get('src'), get('sn') || 'One source'),
              ]}
            />
            <button
              type="button"
              className="crm-btn crm-btn--ghost"
              disabled={!filtered}
              onClick={() => {
                setDates({ from: '', to: '' });
                setParams(new URLSearchParams(), { replace: true });
              }}
            >
              Reset
            </button>
          </div>
        </div>

        {!customReady ? (
          <p className="crm-banner">Pick a start and end date, up to 92 days apart.</p>
        ) : null}
        {failed ? (
          <p className="crm-banner crm-banner--warn" role="alert">
            {(typeof reason === 'string' && reason) ||
              'Could not load the numbers. Check your connection, then refresh.'}
          </p>
        ) : null}

        <div className={`crm-ld-body${stale ? ' is-stale' : ''}`} aria-busy={busy}>
          <Headline data={data} base={base} days={days} before={range.before} />
          <div className="crm-dsh__grid">
            <PerDay data={data} base={base} />
            <Attention team={people.data} base={base} />
            <Ages data={data} base={base} />
            <Activity data={data} />
            <Funnel data={data} inDates={inDates} />
            <div className="crm-ld-col">
              <Sources data={data} inDates={inDates} setFilter={setFilter} />
              <Calls data={data} />
            </div>
            <Team team={people.data} base={base} days={days} setFilter={setFilter} />
            <Projects data={data} inDates={inDates} setFilter={setFilter} />
            <Temperature data={data} base={base} />
          </div>
        </div>
      </div>
    </ThemeProvider>
  );
};

/** A salesperson with this screen ticked sees only their own numbers. */
const CrmDashboard: React.FC = () =>
  currentCrmSeat() === 'salesperson' ? <CrmOwnNumbers /> : <LeadershipView />;

export default CrmDashboard;
