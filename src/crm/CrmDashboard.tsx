import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ThemeProvider } from '@mui/material/styles';
import Tooltip from '@mui/material/Tooltip';
import BoltRoundedIcon from '@mui/icons-material/BoltRounded';
import RefreshRoundedIcon from '@mui/icons-material/RefreshRounded';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import ArrowDownwardRoundedIcon from '@mui/icons-material/ArrowDownwardRounded';
import ArrowUpwardRoundedIcon from '@mui/icons-material/ArrowUpwardRounded';
import {
  getLeadershipDashboard,
  getLeadershipTeam,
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
import CrmActivityFeed from './CrmActivityFeed';
import CrmDayBars, { barTop } from './CrmDayBars';
import CrmNum from './CrmNum';
import CrmSnapshot, { CrmNeeds } from './CrmSnapshot';
import { dayWord, FactCards, hourText, listText, PersonLink } from './crmWork';
import { CALL_OUTCOMES } from './callStage';
import { dayText, leadListLink, type ListLink } from './crmListLink';

const RANGES = [
  { key: 'today', words: 'today', label: 'Today', before: 'yesterday' },
  { key: 'week', words: 'this week', label: 'This week', before: 'the same days before' },
  { key: 'month', words: 'this month', label: 'This month', before: 'the same days before' },
  { key: '30d', words: 'in the last 30 days', label: 'Last 30 days', before: 'the 30 days before' },
  { key: 'custom', words: 'in these dates', label: 'Custom', before: 'the same days before' },
];

const TEMPS = [
  { key: 'hot', label: 'Hot', means: 'ready to move' },
  { key: 'warm', label: 'Warm', means: 'interested, needs time' },
  { key: 'cold', label: 'Cold', means: 'not warmed up yet' },
  { key: 'dead', label: 'Dead', means: 'not going ahead' },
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
/** Never rounds a few leads down to 0%, or nearly all of them up to 100%. */
const pct = (part: number, whole: number) => {
  if (part <= 0 || whole <= 0) return '0%';
  if (part < whole && part / whole > 0.995) return '>99%';
  if (part / whole < 0.005) return '<1%';
  return `${Math.round((part / whole) * 100)}%`;
};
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
  <div className={`crm-skel crm-ld-skel${tall ? ' is-tall' : ''}`} role="status" aria-label="Loading" />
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
  range: (typeof RANGES)[number];
}> = ({ data, base, days, range }) => {
  const c = data?.cards;
  const { before, words } = range;
  return (
    <FactCards
      label="Headline numbers"
      facts={[
        {
          label: 'New leads',
          n: c?.newLeads.now,
          change: c && changeText(c.newLeads.now, c.newLeads.prev, before),
          zero: `Nobody new came in ${words}`,
          to: { ...base, cf: days.from, ct: days.to },
          info: 'Leads added in the dates picked above.',
        },
        {
          label: 'Called',
          n: data?.calls.leads,
          about: data && `${plural(data.calls.total, 'call')}, ${fmt(data.calls.connected)} connected`,
          zero: `No calls saved ${words}`,
          to: { ...base, kf: days.from, kt: days.to },
          info: 'People the team called in the dates picked. Someone called twice counts once.',
        },
        {
          label: 'Unassigned',
          n: c?.unassigned.now,
          about: c?.unassigned.oldestAt
            ? `No salesperson yet. Oldest waiting ${daysText(ageDaysFrom(c.unassigned.oldestAt))}`
            : 'No salesperson yet',
          zero: 'Every open lead has an owner',
          zeroIsGood: true,
          to: { ...base, o: 'unassigned', open: '1' },
          info: 'Open leads with no salesperson right now, whenever they came in.',
          tone: 'alert',
        },
        {
          label: 'Overdue',
          n: c?.overdue.now,
          about: 'Follow-up date has passed',
          zero: 'No missed follow-ups',
          zeroIsGood: true,
          to: { ...base, f: 'overdue', open: '1' },
          info: 'Open leads whose follow-up date was before today. Right now, whatever dates are picked.',
          tone: 'alert',
        },
        {
          label: 'Hot',
          n: c?.hot.now,
          about: 'Open and marked ready to move',
          zero: 'No open lead is marked hot yet',
          to: { ...base, f: 'hot', open: '1' },
          info: 'Open leads the team marked hot, which means ready to move. Right now, whatever dates are picked.',
        },
        {
          label: 'Site visits',
          n: c?.siteVisits.now,
          change: c && changeText(c.siteVisits.now, c.siteVisits.prev, before),
          zero: `No visit planned or done ${words}`,
          to: { ...base, vf: days.from, vt: days.to },
          info: 'Leads moved to a site visit stage in the dates picked. A lead counts once.',
        },
        {
          label: 'Won',
          n: c?.won.now,
          change: c && changeText(c.won.now, c.won.prev, before),
          zero: `No booking ${words}`,
          to: { ...base, s: 'won_booked', wf: days.from, wt: days.to },
          info: 'Leads marked Won in the dates picked.',
          tone: 'gold',
        },
      ]}
    />
  );
};

/** One colour per source, the same on every range and filter. Anything else is grey. */
const SOURCE_TONE: Record<string, string> = {
  Website: 'is-website',
  'Meta Ads': 'is-meta',
  'Google Ads': 'is-google',
};

/** Middle day of a list, so one huge day does not change what "usual" means. */
const middle = (list: number[]) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)] || 0;

type Slot = {
  key: string;
  tick: string;
  /** "on 26 Dec", "from 3 pm to 4 pm", "from 1 to 7 Dec". */
  name: string;
  n: number;
  calls: number;
  by: Record<string, number>;
  picked: boolean;
  /** First and last day, for the lead list. An hour has no list of its own. */
  from?: string;
  to?: string;
};

/** Long dates in blocks of 7 days, so 92 days read as 14 bars. */
function weeksOf(days: LeadershipDashboard['trend']): Slot[] {
  const out: Slot[] = [];
  days.forEach((d, i) => {
    if (i % 7 === 0) out.push({ key: d.day, tick: dayText(d.day), name: '', n: 0, calls: 0, by: {}, picked: d.picked, from: d.day });
    const w = out[out.length - 1];
    w.n += d.n;
    w.calls += d.calls;
    Object.entries(d.by).forEach(([k, n]) => (w.by[k] = (w.by[k] || 0) + n));
    w.to = d.day;
    w.name = `from ${dayText(w.from || d.day)} to ${dayText(d.day)}`;
  });
  return out;
}

/** New leads by source, or calls, by the hour, day or week. */
const PerDay: React.FC<{
  data?: LeadershipDashboard;
  base: ListLink;
}> = ({ data, base }) => {
  const [view, setView] = useState<'leads' | 'calls'>('leads');
  const [active, setActive] = useState<string | null>(null);
  const trend = data?.trend || [];
  const picked = trend.filter((d) => d.picked);
  const valueOf = (d: { n: number; calls: number }) => (view === 'leads' ? d.n : d.calls);
  const total = picked.reduce((sum, d) => sum + valueOf(d), 0);
  const word = view === 'leads' ? 'new lead' : 'call';
  const words = (n: number) => (n === 1 ? word : `${word}s`);
  const single = picked.length === 1 ? picked[0].day : '';
  const singleName = single && dayWord(single) === 'Today' ? 'today' : `on ${dayText(single)}`;
  // One day by the hour, up to about six weeks by the day, longer by the week. A quiet day falls
  // back to the last 7 days, so the card always has something to read.
  const byHour = data?.range.key === 'today' || data?.range.key === 'custom';
  const unit = byHour && single && total && data?.hours ? 'hour' : picked.length > 45 ? 'week' : 'day';
  const slots: Slot[] =
    unit === 'hour'
      ? (data?.hours || []).map((h) => ({
          ...h,
          key: String(h.hour),
          tick: hourText(h.hour),
          name: `from ${hourText(h.hour)} to ${hourText(h.hour + 1)}`,
          picked: true,
        }))
      : unit === 'week'
        ? weeksOf(trend)
        : trend.map((d) => ({
            ...d,
            key: d.day,
            tick: trend.length <= 7 ? new Date(`${d.day}T12:00:00+05:30`).toLocaleDateString('en-IN', { weekday: 'short', timeZone: 'Asia/Kolkata' }) : dayText(d.day),
            name: `on ${dayText(d.day)}`,
            from: d.day,
            to: d.day,
          }));
  // Calls started later than leads: skip the empty days before the first one.
  const firstAt = slots.findIndex((d) => valueOf(d) > 0);
  const shown = unit === 'day' && firstAt > 0 ? slots.slice(Math.max(0, Math.min(firstAt, slots.length - 7))) : slots;
  const on = slots.find((d) => d.key === active);
  const nameOf = useMemo(
    () => new Map((data?.sources || []).map((x) => [x.key, leadSourceLabel(x)])),
    [data?.sources],
  );
  const labelOf = (key: string) => nameOf.get(key) || leadSourceLabel({ key } as DashboardSource);
  // "Other sources" is named when it is only one, such as an imported list.
  const others = [...new Set(slots.flatMap((d) => Object.keys(d.by)).map(labelOf))].filter((x) => !SOURCE_TONE[x]);
  const otherName = others.length === 1 ? others[0] : 'Other sources';
  const splitOf = (list: Slot[]) => {
    const out: Record<string, number> = {};
    list.forEach((d) =>
      Object.entries(d.by).forEach(([key, n]) => {
        const name = SOURCE_TONE[labelOf(key)] ? labelOf(key) : otherName;
        out[name] = (out[name] || 0) + n;
      }),
    );
    return [...Object.keys(SOURCE_TONE), otherName].map((name) => ({
      label: name,
      n: out[name] || 0,
      tone: SOURCE_TONE[name] || 'is-other',
    }));
  };
  const partsOf = (d: Slot) =>
    view === 'leads' ? splitOf([d]) : [{ label: 'Calls', n: d.calls, tone: 'is-google' }];
  const usual = middle((picked.length < trend.length ? trend.filter((d) => !d.picked) : trend).map(valueOf));
  const top = barTop(slots.map(valueOf));
  const cut = slots.filter((d) => valueOf(d) > top);
  const busiest = slots.reduce<Slot | undefined>((a, d) => (!a || valueOf(d) > valueOf(a) ? d : a), undefined);
  const faint = slots.some((d) => !d.picked);

  return (
    <section className="crm-dsh-card crm-ld-day" aria-labelledby="ld-day">
      <header className="crm-dsh-card__head">
        <div>
          <h2 id="ld-day">{unit === 'hour' ? 'Hour by hour' : unit === 'week' ? 'Week by week' : 'Day by day'}</h2>
          <p>
            {single && !total && slots.some(valueOf)
              ? `Nothing ${singleName} so far. Here are the days before.`
              : faint
                ? 'Your dates are bright. The faint days are there to compare.'
                : unit === 'hour'
                  ? `When ${view === 'leads' ? 'leads came in' : 'the team called'} ${singleName}`
                  : view === 'leads'
                    ? `Click a ${unit} to open its leads`
                    : 'Calls the team saved'}
          </p>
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
            <span className="crm-dsh-trend__big">{fmt(on ? valueOf(on) : total)}</span>
            <span className="crm-dsh-trend__unit">
              {on
                ? `${words(valueOf(on))} ${on.name}`
                : `${words(total)} ${single ? singleName : `in ${plural(picked.length, 'day')}`}`}
            </span>
            <span className="crm-dsh-trend__cmp is-flat">
              {usual ? `A usual day has about ${fmt(usual)}` : null}
            </span>
          </div>
          {view === 'leads' ? (
            <ul className="crm-ld-key">
              {splitOf(on ? [on] : slots.filter((d) => d.picked))
                .filter((x) => x.n)
                .map((x) => (
                  <li key={x.label}>
                    <span className={`crm-ld-key__dot ${x.tone}`} aria-hidden="true" />
                    {x.label} <strong>{fmt(x.n)}</strong>
                  </li>
                ))}
            </ul>
          ) : null}
          {!slots.some(valueOf) ? (
            <p className="crm-dsh-empty">
              {view === 'leads'
                ? 'No lead came in on these dates.'
                : 'Calls show here once the team saves a result on a lead.'}
            </p>
          ) : (
            <>
              <CrmDayBars
                onOver={setActive}
                bars={shown.map((d) => ({
                  key: d.key,
                  tick: d.tick,
                  faint: !d.picked,
                  parts: partsOf(d),
                  say: `${plural(valueOf(d), word)} ${d.name}`,
                  to: view === 'leads' && d.from ? leadListLink({ ...base, cf: d.from, ct: d.to }) : undefined,
                }))}
              />
              <p className="crm-dsh-card__foot">
                {busiest ? `Busiest ${busiest.name}, with ${plural(valueOf(busiest), word)}.` : ''}
                {cut.length
                  ? ` ${cut.length === 1 ? 'That bar is' : 'The tallest bars are'} cut short so the others stay readable.`
                  : ''}
              </p>
            </>
          )}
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
                    <span
                      style={{ height: `${(b.n / max) * 100}%` }}
                      className={`is-a${b.key.split('-')[0].replace('+', '')}`}
                    />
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
              ? `${plural(old, 'open lead')} came in over 30 days ago (${pct(old, total)})`
              : 'No open lead is older than 30 days'}
          </p>
        </>
      )}
    </section>
  );
};

/* Funnel */
const Funnel: React.FC<{ data?: LeadershipDashboard; inDates: ListLink }> = ({ data, inDates }) => {
  const steps = data?.funnel.steps || [];
  const whole = steps[0]?.reached || 0;
  const keys = Object.keys(STEP_STAGES);
  const notYet = steps.filter((s) => !s.reached).map((s) => s.label);
  return (
    <section className="crm-dsh-card" aria-labelledby="ld-funnel">
      <header className="crm-dsh-card__head">
        <div>
          <h2 id="ld-funnel">How far leads get</h2>
          <p>
            Of the leads added in these dates, how many reached each step. The % is how many went on from the
            step above.
          </p>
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
                <span className="crm-ld-rows__fill" style={{ width: `${(s.reached / whole) * 100}%` }} />
              </span>
              <CrmNum
                n={s.reached}
                label={`Reached ${s.label}`}
                to={{
                  ...inDates,
                  s: keys
                    .slice(i)
                    .map((k) => STEP_STAGES[k])
                    .join(','),
                }}
              />
              <span className="crm-ld-rows__note">{s.fromPrevPct === null ? '' : `${s.fromPrevPct}%`}</span>
            </li>
          ))}
        </ol>
      )}
      {data ? (
        <p className="crm-dsh-card__foot">
          {whole && notYet.length ? `No lead has reached ${listText(notYet, 'or')} yet. ` : ''}
          {data.funnel.lost || data.funnel.nurture ? (
            <>
              Kept out of this chart:{' '}
              {data.funnel.lost ? (
                <>
                  <CrmNum n={data.funnel.lost} label="Lost" to={{ ...inDates, s: 'lost' }} /> lost
                </>
              ) : null}
              {data.funnel.lost && data.funnel.nurture ? ', ' : ''}
              {data.funnel.nurture ? (
                <>
                  <CrmNum n={data.funnel.nurture} label="Contact later" to={{ ...inDates, s: 'nurture' }} />{' '}
                  to contact later
                </>
              ) : null}
              .
            </>
          ) : (
            'None were lost.'
          )}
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
  const rows = useMemo(() => mergeSources(data?.sources || []).sort((a, b) => b.n - a.n), [data?.sources]);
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
                <span className="crm-ld-rows__fill is-alt" style={{ width: `${(x.n / rows[0].n) * 100}%` }} />
              </span>
              <CrmNum n={x.n} label={x.label} to={{ ...inDates, src: x.key, sn: x.label }} />
              <span className="crm-ld-rows__note">{pct(x.n, total)}</span>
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
}> = ({ team, base, days }) => {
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
  const nameOf = (p: TeamRow) => <PersonLink id={p.personId} name={p.name} />;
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
    <section className="crm-dsh-card crm-dsh-card--wide" aria-labelledby="ld-projects">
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
  const cool = TEMPS.filter((t) => !temps[t.key]).map((t) => t.label);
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
            {TEMPS.map((t) => (
              <li key={t.key}>
                {temps[t.key] ? (
                  <Link to={leadListLink({ ...base, f: t.key, open: '1' })}>
                    <span className={`crm-dsh-legend__dot crm-dsh-tone--${t.key}`} aria-hidden="true" />
                    <span className="crm-dsh-legend__name">
                      {t.label} <em>{t.means}</em>
                    </span>
                    <span className="crm-dsh-legend__value">{fmt(temps[t.key] || 0)}</span>
                    <span className="crm-dsh-legend__pct">{pct(temps[t.key] || 0, total)}</span>
                  </Link>
                ) : (
                  <span className="crm-ld-legend-zero">
                    <span className={`crm-dsh-legend__dot crm-dsh-tone--${t.key}`} aria-hidden="true" />
                    <span className="crm-dsh-legend__name">
                      {t.label} <em>{t.means}</em>
                    </span>
                    <span className="crm-dsh-legend__value">{fmt(temps[t.key] || 0)}</span>
                    <span className="crm-dsh-legend__pct">{pct(temps[t.key] || 0, total)}</span>
                  </span>
                )}
              </li>
            ))}
          </ul>
          {cool.length ? (
            <p className="crm-dsh-card__foot">
              No open lead is marked {listText(cool, 'or')}. The salesperson sets this on the lead.
            </p>
          ) : null}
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
          {calls.firstCallAt ? 'None in these dates.' : 'None yet. Outcomes saved on a lead page show here.'}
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
  /** Today's snapshot is a second view of this screen, with its own address. */
  const today = get('v') === 'today';
  const range = today ? RANGES[0] : RANGES.find((r) => r.key === get('r')) || RANGES[3];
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
  const reason = (failed as { response?: { data?: { message?: string } } } | null)?.response?.data?.message;

  const reload = () => {
    numbers.refetch();
    people.refetch();
  };
  // A part that failed with nothing to show is left out, so it never looks like it is still loading.
  const showNumbers = Boolean(data) || (customReady && !numbers.isError);
  const showPeople = Boolean(people.data) || (customReady && !people.isError);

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
  // A card with nothing to show is left out, and one line says so.
  const noLeads = data?.cards.newLeads.now === 0;
  const noCalls = data?.calls.total === 0;
  const hiddenText = noLeads
    ? `No lead came in ${range.words}, so the stage, source and project charts are hidden. Pick longer dates to see them.`
    : noCalls
      ? `No call was saved ${range.words}, so call results are hidden.`
      : '';
  const inDates: ListLink = { ...base, cf: days.from, ct: days.to };
  const filtered = ['o', 'pid', 'pt', 'src'].some((k) => get(k)) || (!today && range.key !== '30d');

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
              {seat === 'sales_manager' ? 'You and the people who report to you.' : 'The whole sales desk.'}{' '}
              {today ? 'What is happening today, on one screen.' : 'Click a number to open its leads.'}
            </p>
          </div>
          <div className="crm-dsh__tools">
            <div className="crm-seg crm-ld-view" role="group" aria-label="Which view">
              <button
                type="button"
                className={`crm-seg__btn${today ? '' : ' is-on'}`}
                aria-pressed={!today}
                onClick={() => setFilter({ v: '' })}
              >
                Dashboard
              </button>
              <button
                type="button"
                className={`crm-seg__btn${today ? ' is-on' : ''}`}
                aria-pressed={today}
                onClick={() => setFilter({ v: 'today' })}
              >
                <BoltRoundedIcon fontSize="inherit" aria-hidden="true" />
                Today's snapshot
              </button>
            </div>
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
              onClick={reload}
              disabled={busy || !customReady}
              aria-label="Refresh numbers"
              title="Refresh"
            >
              <RefreshRoundedIcon fontSize="small" />
            </button>
          </div>
        </header>

        <div className="crm-ld-filters">
          {today ? null : (
            <>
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
            </>
          )}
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
                setParams(new URLSearchParams(today ? { v: 'today' } : {}), { replace: true });
              }}
            >
              Reset
            </button>
          </div>
        </div>

        {!customReady ? <p className="crm-banner">Pick a start and end date, up to 92 days apart.</p> : null}
        {failed ? (
          <div className="crm-banner crm-banner--warn crm-ld-failed" role="alert">
            <span>
              {(typeof reason === 'string' && reason) ||
                (data && people.data
                  ? 'Could not update. These are the last numbers that loaded.'
                  : data || people.data
                    ? 'Some numbers could not load. Check your connection.'
                    : 'Could not load the numbers. Check your connection.')}
            </span>
            <button type="button" className="crm-btn crm-btn--ghost" onClick={reload} disabled={busy}>
              {busy ? 'Trying…' : 'Try again'}
            </button>
          </div>
        ) : null}

        <div className={`crm-ld-body${stale ? ' is-stale' : ''}`} aria-busy={busy}>
          {today ? (
            showPeople ? (
              <CrmSnapshot
                team={people.data}
                today={data}
                base={base}
                place={
                  get('pn') || (seat === 'sales_manager' ? 'Your team right now' : 'The sales desk right now')
                }
              />
            ) : null
          ) : (
            <>
              {showNumbers ? <Headline data={data} base={base} days={days} range={range} /> : null}
              <div className="crm-dsh__grid">
                {showNumbers ? <PerDay data={data} base={base} /> : null}
                {showPeople ? <CrmNeeds team={people.data} base={base} /> : null}
                {showNumbers ? (
                  <>
                    <div className="crm-ld-col crm-ld-col--open">
                      <Ages data={data} base={base} />
                      <Temperature data={data} base={base} />
                    </div>
                    <CrmActivityFeed data={data} />
                    {noLeads ? null : <Funnel data={data} inDates={inDates} />}
                {noLeads && noCalls ? null : (
                  <div className={`crm-ld-col${noLeads ? ' crm-dsh-card--wide' : ''}`}>
                    {noLeads ? null : <Sources data={data} inDates={inDates} setFilter={setFilter} />}
                    {noCalls ? null : <Calls data={data} />}
                  </div>
                )}
                  </>
                ) : null}
                {showPeople ? <Team team={people.data} base={base} days={days} /> : null}
                {showNumbers && !noLeads ? <Projects data={data} inDates={inDates} setFilter={setFilter} /> : null}
            {hiddenText ? <p className="crm-ld-hidden crm-dsh-card--wide">{hiddenText}</p> : null}
              </div>
            </>
          )}
        </div>
      </div>
    </ThemeProvider>
  );
};

/** A salesperson with this screen ticked sees only their own numbers. */
const CrmDashboard: React.FC = () =>
  currentCrmSeat() === 'salesperson' ? <CrmOwnNumbers /> : <LeadershipView />;

export default CrmDashboard;
