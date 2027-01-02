import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Cookies from 'js-cookie';
import { keepPreviousData, useQueries, useQuery } from '@tanstack/react-query';
import CallRoundedIcon from '@mui/icons-material/CallRounded';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import OpenInNewRoundedIcon from '@mui/icons-material/OpenInNewRounded';
import {
  isCrmLeadership,
  isCrmRole,
  stubCrmRoleFromUserType,
  type CrmRole,
  isLeadershipUserType,
} from './crmRoles';
import type { CrmLeadRow, CrmTemp } from './crmLeadRows';
import { loadCrmBucket } from './crmDeskLeads';
import { getMyDay, type GetLeadsParams } from '../api/services';
import CrmPersonDays from './CrmPersonDays';
import CrmTomorrow from './CrmTomorrow';
import CrmWhatsAppButton from './CrmWhatsApp';
import { leadListLink, type ListLink } from './crmListLink';
import { clockText, dayKey, fmt, plural } from './crmWork';
import { plannedTime } from './followUpTime';
import { useLeadClock } from '../Pages/Leads/leadClock';
import TimerOutlinedIcon from '@mui/icons-material/TimerOutlined';
import CrmWorkChart from './CrmWorkChart';
import { CALL_OUTCOMES } from './callStage';

type Bucket = { rows: CrmLeadRow[]; total: number };
// My Day is always the person's own assigned leads (every seat). Team and desk views live on
// Dashboard and Leads.
const MINE: GetLeadsParams = { ownerId: 'me' };

function currentCrmRole(): CrmRole {
  if (isLeadershipUserType(Cookies.get('user_type'))) return 'crm_admin';
  const stored = Cookies.get('crm_role');
  if (isCrmRole(stored)) return stored;
  return stubCrmRoleFromUserType(Cookies.get('user_type'));
}

function TempPill({ temperature }: { temperature: CrmTemp | null }) {
  if (!temperature) return <span className="crm-temp crm-temp--unset">Not set</span>;
  return <span className={`crm-temp crm-temp--${temperature}`}>{temperature}</span>;
}

/** The first-call list: how long this person has been waiting leads the row. */
function WaitTime({ row }: { row: CrmLeadRow }) {
  const words = useLeadClock({ clock: row.clock, stage: row.stageKey, doNotCall: row.doNotCall });
  if (!words) return <p className="crm-day-row__time" />;
  const running = words.tone === 'wait' || words.tone === 'late';
  return (
    <p className={`crm-day-row__time crm-first-call is-${words.tone}`} title={words.title}>
      <strong>
        {running ? <TimerOutlinedIcon fontSize="inherit" aria-hidden="true" /> : null}
        {running ? words.value : words.tone === 'done' ? 'No call yet' : words.label}
      </strong>
      {running || words.tone === 'done' ? <span>{`${words.label} ${running ? '' : words.value}`.trim()}</span> : null}
    </p>
  );
}

type DayRowProps = {
  row: CrmLeadRow;
  called?: { at: string; outcome: string };
  /** Set on the lists that run by follow-up time: the time leads the row. */
  now?: number;
  /** Set on the first-call list. */
  waiting?: boolean;
};

function DayRow({ row, called, now, waiting }: DayRowProps) {
  const phone = row.phone.replace(/\D/g, '').slice(-10);
  const planned = now && row.followUpAt ? plannedTime(row.followUpAt, now) : null;
  return (
    <article className={`crm-day-row${planned || waiting ? ' is-timed' : ''}`}>
      {waiting ? <WaitTime row={row} /> : null}
      {planned ? (
        <p className="crm-day-row__time">
          <strong>{planned.time}</strong>
          {planned.late ? <span>{planned.late}</span> : null}
        </p>
      ) : null}
      <div className="crm-day-row__main">
        <Link to={`/crm/leads/${row.id}`} className="crm-day-row__name">
          {row.name}
        </Link>
        <p className="crm-day-row__meta">
          {row.project}
          <span aria-hidden="true"> · </span>
          {row.stage}
          <span aria-hidden="true"> · </span>
          <TempPill temperature={row.temperature} />
        </p>
        <p className="crm-day-row__action">
          {called ? (
            <>
              <strong className="crm-day-row__result">
                {CALL_OUTCOMES.find((o) => o.value === called.outcome)?.label || 'Call saved'}
              </strong>{' '}
              at {clockText(called.at)}
              <span className="crm-day-row__when"> · {row.followUpAt ? `Next: ${row.followUp}` : 'No next date yet'}</span>
            </>
          ) : (
            <>
              {row.source}
              {planned ? null : <span className="crm-day-row__when"> · {row.followUp}</span>}
            </>
          )}
        </p>
      </div>
      <div className="crm-day-row__actions">
        {row.doNotCall ? <span className="crm-chip crm-chip--due">Do not call</span> : null}
        {phone && !row.doNotCall ? (
          <a className="crm-btn crm-btn--ghost crm-btn--call" href={`tel:+91${phone}`}>
            <CallRoundedIcon fontSize="small" aria-hidden="true" />
            Call
          </a>
        ) : null}
        {phone && !row.doNotCall ? (
          <CrmWhatsAppButton lead={row} className="crm-btn crm-btn--ghost crm-btn--wa" />
        ) : null}
        <Link to={`/crm/leads/${row.id}`} className="crm-btn crm-btn--soft crm-btn--open">
          <OpenInNewRoundedIcon fontSize="small" aria-hidden="true" />
          Open
        </Link>
      </div>
    </article>
  );
}

/** My Day opens every follow-up of the day here. The other lists show the first few and link to Leads. */
const ALL_TODAY = 100;

type GroupKey = 'overdue' | 'today' | 'hot' | 'fresh' | 'noDate' | 'called';
/** Your calls from today, whatever stage the lead is in now. */
const CALLED_TODAY = () => {
  const day = dayKey(Date.now());
  return { calledFrom: day, calledTo: day, calledBy: 'me' };
};

/** Most urgent first. Same rules as the dashboard, so a manager and a salesperson see one number. */
const GROUPS: {
  key: GroupKey;
  label: string;
  hint: string;
  zero: string;
  good?: boolean;
  /** Told above the list, once this group is open. */
  title: string;
  todo: string;
  params: GetLeadsParams | (() => GetLeadsParams);
  link: ListLink | (() => ListLink);
}[] = [
  {
    key: 'overdue',
    label: 'Overdue',
    hint: 'Follow-up date has passed',
    zero: 'No missed follow-ups',
    good: true,
    title: 'Call these first',
    todo: 'You planned to contact them on an earlier day. The oldest is first. Call now, or set a new date.',
    params: { ...MINE, followUp: 'overdue', open: '1' },
    link: { o: 'me', f: 'overdue', open: '1' },
  },
  {
    key: 'today',
    label: 'Due today',
    hint: 'You planned these for today',
    zero: 'No follow-up is set for today',
    title: 'Contact these today',
    todo: 'In time order. Start at the top.',
    params: { ...MINE, followUp: 'today', open: '1' },
    link: { o: 'me', f: 'today', open: '1' },
  },
  {
    key: 'hot',
    label: 'Hot',
    hint: 'Ready to move',
    zero: 'You have not marked any lead hot',
    title: 'Your hot leads',
    todo: 'They are ready to move. Plan the site visit or the next step with them.',
    params: { ...MINE, temperature: 'hot', open: '1' },
    link: { o: 'me', f: 'hot', open: '1' },
  },
  {
    key: 'fresh',
    label: 'Not called yet',
    hint: 'Waiting for a first call',
    zero: 'Every lead has had a first call',
    good: true,
    title: 'Make the first call',
    todo: 'No call to them is saved yet. After each call, open the lead and save what happened.',
    params: { ...MINE, work: 'fresh' },
    link: { o: 'me', work: 'fresh' },
  },
  {
    key: 'noDate',
    label: 'Needs a next date',
    hint: 'Contacted, no next date set',
    zero: 'Every contacted lead has a next date',
    good: true,
    title: 'Set the next date',
    todo: 'You already contacted them. Open each one and set when to try again, and it will come back here on that day.',
    params: { ...MINE, work: 'noDate' },
    link: { o: 'me', work: 'noDate' },
  },
  {
    key: 'called',
    label: 'Called today',
    hint: 'Done, with the result saved',
    zero: 'Show here once you save a call',
    title: 'People you called today',
    todo: 'The result you saved is on each one. Open a lead to change it or set the next date.',
    params: () => ({ ...MINE, ...CALLED_TODAY() }),
    link: () => {
      const { calledFrom, calledTo } = CALLED_TODAY();
      return { o: 'me', kf: calledFrom, kt: calledTo, kb: 'me' };
    },
  },
];

/**
 * My Day: always the person's own assigned leads. The cards are the choices, the list under them is
 * who to call, and an empty group never takes up space.
 */
const CrmHome: React.FC = () => {
  const crmRole = currentCrmRole();
  const name = (Cookies.get('user_name') || 'Team').trim();
  const [picked, setPicked] = useState<GroupKey | ''>('');
  const [allToday, setAllToday] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  // "Late by" keeps counting while the page stays open.
  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(tick);
  }, []);
  const lists = useQueries({
    queries: GROUPS.map((g) => {
      const show = g.key === 'today' && allToday ? ALL_TODAY : undefined;
      return {
        queryKey: ['crm-my-day', g.key, show || 'first'],
        queryFn: () => loadCrmBucket(typeof g.params === 'function' ? g.params() : g.params, show),
        refetchInterval: 60_000,
        placeholderData: keepPreviousData,
        retry: 1,
      };
    }),
  });
  const tomorrow = useQuery({
    queryKey: ['crm-my-day', 'tomorrow'],
    queryFn: () => loadCrmBucket({ ...MINE, followUp: 'tomorrow', open: '1' }, ALL_TODAY),
    refetchInterval: 60_000,
    retry: 1,
  });
  const mine = useQuery({ queryKey: ['crm-my-day', 'me'], queryFn: getMyDay, refetchInterval: 60_000, retry: 1 });

  const totals = lists.map((x) => x.data?.total);
  const loading = lists.some((x) => x.isPending);
  const failed = lists.some((x) => x.isError) || mine.isError || tomorrow.isError;
  // Nothing clicked, or that group has just been finished: open the most urgent one that has leads.
  const pickedAt = GROUPS.findIndex((g) => g.key === picked);
  const at = pickedAt >= 0 && totals[pickedAt] ? pickedAt : totals.findIndex((n) => Boolean(n));
  const group = at >= 0 ? GROUPS[at] : undefined;
  const bucket: Bucket | undefined = at >= 0 ? lists[at].data : undefined;

  const day = mine.data;
  const calls = !day
    ? ''
    : day.callsToday && day.lastCallToday
      ? `You made ${plural(day.callsToday, 'call')} today, the last at ${clockText(day.lastCallToday)}.`
      : 'No calls saved yet today.';
  const left = !day
    ? ''
    : !day.work.open
      ? 'No lead is assigned to you right now.'
      : day.work.fresh
        ? `${plural(day.work.fresh, 'person is', 'people are')} waiting for a first call.`
        : 'Everyone on your list has had a first call.';

  return (
    <div className="crm-page crm-page--wide crm-dsh crm-ld">
      <header className="crm-dsh__head">
        <div className="crm-dsh__intro">
          <h1 className="crm-title">Today</h1>
          <p className="crm-sub">
            Hi {name}. {isCrmLeadership(crmRole) ? 'These are your own leads. Your team is on Dashboard.' : 'Start with the first card that has a number.'}
          </p>
        </div>
        <div className="crm-dsh__tools">
          {isCrmLeadership(crmRole) ? (
            <Link to="/crm/dashboard" className="crm-btn crm-btn--ghost">
              Dashboard
            </Link>
          ) : null}
          <Link to="/crm/leads" className="crm-btn">
            Open leads
          </Link>
        </div>
      </header>

      {failed ? (
        <p className="crm-banner crm-banner--warn" role="alert">
          Some of your day could not load. Check your connection, then refresh.
        </p>
      ) : null}

      {day ? (
        <CrmWorkChart title="Right now" say={`${calls} ${left}`} work={day.work} base={{ o: 'me' }} />
      ) : mine.isPending ? (
        <div className="crm-skel crm-today__now" role="status" aria-label="Loading" />
      ) : null}

      <section className="crm-today__tiles" aria-label="Your leads by what they need">
        {GROUPS.map((g, i) => {
          const n = totals[i];
          const good = n === 0 && g.good;
          return (
            <button
              key={g.key}
              type="button"
              disabled={!n}
              aria-pressed={i === at}
              className={[
                'crm-dsh-tile crm-ld-tile',
                n ? 'is-live' : '',
                n && g.key === 'overdue' ? 'crm-dsh-tile--alert' : '',
                good || (n && g.key === 'called') ? 'is-good' : '',
                i === at ? 'is-on' : '',
              ].join(' ')}
              onClick={() => setPicked(g.key)}
            >
              <span className="crm-dsh-tile__label">{g.label}</span>
              {n === undefined ? (
                <span className="crm-skel crm-dsh-tile__skel" aria-label={loading ? 'Loading' : 'Not loaded'} />
              ) : (
                <span className={`crm-dsh-tile__value crm-ld-num${n ? '' : ' is-zero'}`}>{fmt(n)}</span>
              )}
              <span className="crm-dsh-tile__hint">
                {good || (n && g.key === 'called') ? <CheckCircleRoundedIcon fontSize="inherit" aria-hidden="true" /> : null}
                {n === undefined ? ' ' : n ? g.hint : g.zero}
              </span>
            </button>
          );
        })}
      </section>

      <div className="crm-dsh__grid crm-today">
        <section className="crm-dsh-card" aria-labelledby="today-list" aria-live="polite">
          {group && bucket ? (
            <>
              <header className="crm-dsh-card__head">
                <div>
                  <h2 id="today-list">{group.title}</h2>
                  <p>{group.todo}</p>
                </div>
              </header>
              <div className="crm-day-list">
                {bucket.rows.map((row) => (
                  <DayRow
                    key={row.id}
                    row={row}
                    called={group.key === 'called' ? day?.calledToday[row.id] : undefined}
                    waiting={group.key === 'fresh'}
                    now={group.key === 'today' || group.key === 'overdue' ? now : undefined}
                  />
                ))}
                {group.key === 'today' && !allToday && bucket.total > bucket.rows.length ? (
                  <button type="button" className="crm-day-list__more" onClick={() => setAllToday(true)}>
                    Show all {fmt(bucket.total)}
                  </button>
                ) : bucket.total > bucket.rows.length ? (
                  <Link to={leadListLink(typeof group.link === 'function' ? group.link() : group.link)} className="crm-day-list__more">
                    See all {fmt(bucket.total)}
                  </Link>
                ) : null}
              </div>
            </>
          ) : loading ? (
            <div className="crm-skel crm-ld-skel is-tall" role="status" aria-label="Loading" />
          ) : (
            <>
              <header className="crm-dsh-card__head">
                <h2 id="today-list">You are up to date</h2>
              </header>
              <p className="crm-dsh-empty">
                Nothing is waiting for you. New leads and follow-ups show here when their day comes.
              </p>
            </>
          )}
          {tomorrow.data?.total ? <CrmTomorrow rows={tomorrow.data.rows} total={tomorrow.data.total} /> : null}
        </section>

        {day?.chart.some((s) => s.calls + (s.whatsapps || 0) + s.notes + s.stages + s.other) ? (
          <div className="crm-today__side">
            <CrmPersonDays work={day} range={{ key: 'last7', words: 'in the last 7 days' }} title="Your last 7 days" />
          </div>
        ) : null}
      </div>
    </div>
  );
};

export default CrmHome;
