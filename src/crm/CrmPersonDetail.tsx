import React, { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import ExpandMoreRoundedIcon from '@mui/icons-material/ExpandMoreRounded';
import { getPersonWork, type PersonWork } from '../api/services';
import { ROLE_LABELS, type UserRole } from '../utils/roles';
import { CALL_OUTCOMES } from './callStage';
import { crmAccessMap } from './crmAccess';
import { ActivityLines } from './CrmActivityFeed';
import CrmPersonDays from './CrmPersonDays';
import CrmEmpty from './CrmEmpty';
import { leadListLink, type ListLink } from './crmListLink';
import { CRM_ROLE_LABELS, isCrmRole } from './crmRoles';
import { clockText, dayKey, dayWord, FactCards, fmt, initials, plural, type Fact } from './crmWork';
import CrmWorkChart from './CrmWorkChart';

const RANGES = [
  { key: 'today', label: 'Today', words: 'today' },
  { key: 'week', label: 'This week', words: 'this week' },
  { key: 'month', label: 'This month', words: 'this month' },
  { key: '30d', label: 'Last 30 days', words: 'in the last 30 days' },
];

const roleText = (p: PersonWork['person']) =>
  p.usertype === 'sales'
    ? CRM_ROLE_LABELS[isCrmRole(p.crmRole) ? p.crmRole : 'salesperson']
    : ROLE_LABELS[p.usertype as UserRole] || p.usertype;

function daySummary(d: PersonWork['days'][number]) {
  return [
    d.calls && plural(d.calls, 'call'),
    d.whatsapps && plural(d.whatsapps, 'WhatsApp message'),
    d.notes && plural(d.notes, 'note'),
    d.stages && plural(d.stages, 'stage move'),
    d.transfers && plural(d.transfers, 'transfer'),
    d.updates && plural(d.updates, 'other update'),
  ]
    .filter(Boolean)
    .join(', ');
}

/** One person's work: where their leads stand now and what they did each day. */
const CrmPersonDetail: React.FC = () => {
  const { personId = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const range = RANGES.find((r) => r.key === params.get('r')) || RANGES[3];
  const [toggled, setToggled] = useState<Record<string, boolean>>({});
  const { data, error, isFetching, isPlaceholderData, refetch } = useQuery({
    queryKey: ['crm-person', personId, range.key],
    queryFn: () => getPersonWork(personId, { range: range.key }),
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
    retry: 1,
  });
  const status = (error as { response?: { status?: number } } | null)?.response?.status;

  const crumbs = (name: string) => (
    <nav className="crm-crumbs" aria-label="Breadcrumb">
      <Link to="/crm/team">Team</Link>
      <span className="crm-crumbs__sep" aria-hidden="true">
        /
      </span>
      <span className="crm-crumbs__current">{name}</span>
    </nav>
  );

  if (!data || data.person._id !== personId) {
    if (error) {
      const missing = status === 404 || status === 403;
      return (
        <div className="crm-page crm-page--wide crm-dsh">
          {crumbs(missing ? 'Not found' : 'Person')}
          {missing ? (
            <CrmEmpty
              title="You cannot open this person"
              hint="They are not on your team, or the link is old."
              actionTo="/crm/team"
              actionLabel="Back to Team"
            />
          ) : (
            <div className="crm-banner crm-banner--warn crm-ld-failed" role="alert">
              <span>Could not load this person. Check your connection.</span>
              <button type="button" className="crm-btn crm-btn--ghost" onClick={() => refetch()} disabled={isFetching}>
                Try again
              </button>
            </div>
          )}
        </div>
      );
    }
    return (
      <div className="crm-page crm-page--wide crm-dsh crm-ld" role="status" aria-label="Loading">
        {crumbs('Loading')}
        <div className="crm-skel crm-ld-skel" />
        <div className="crm-skel crm-ld-skel is-tall" />
      </div>
    );
  }

  const { person, now, calls, activity } = data;
  const picked = data.days.some((d) => d.day === params.get('d')) ? params.get('d') || '' : '';
  const days = picked ? data.days.filter((d) => d.day === picked) : data.days;
  const pickDay = (day: string) => {
    const next = new URLSearchParams(params);
    if (day) next.set('d', day);
    else next.delete('d');
    setParams(next, { replace: true });
  };
  /** "on Rolling Meadows and 2 more" for one day. */
  const projectsOn = (day: string) => {
    const names = Object.entries(data.chart.find((s) => s.key === day)?.projects || {}).sort((a, b) => b[1] - a[1]);
    if (!names.length || names[0][0] === 'No project') return '';
    return ` on ${names[0][0]}${names.length > 1 ? ` and ${names.length - 1} more` : ''}`;
  };
  const base: ListLink = { o: personId };
  const today = dayKey(Date.now());
  const sentence = [
    now.callsToday && now.lastCallToday
      ? `${plural(now.callsToday, 'call')} today, last at ${clockText(now.lastCallToday)}.`
      : 'No calls saved yet today.',
    !now.open
      ? 'No open leads right now.'
      : now.work.fresh
        ? `${fmt(now.work.fresh)} of ${plural(now.open, 'open lead')} not called yet.`
        : `All ${plural(now.open, 'open lead')} have been worked on.`,
  ].join(' ');
  const first = person.name.split(' ')[0];
  const facts: Fact[] = [
    {
      label: 'Calls',
      n: calls.total,
      about: `To ${plural(calls.leads, 'lead')} ${range.words}`,
      zero: `${first} saved no call ${range.words}`,
      info: 'Calls this person saved in the dates picked.',
    },
    {
      label: 'Due today',
      n: now.today,
      about: 'To contact again today',
      zero: 'No follow-up is set for today',
      to: { ...base, f: 'today', open: '1' },
      info: 'Their open leads with a follow-up date of today.',
    },
    {
      label: 'Overdue',
      n: now.overdue,
      about: 'Follow-up date has passed',
      zero: 'No missed follow-ups',
      zeroIsGood: true,
      tone: 'alert',
      to: { ...base, f: 'overdue', open: '1' },
      info: 'Their open leads whose follow-up date was before today.',
    },
    {
      label: 'Hot',
      n: now.hot,
      about: 'Open and marked ready to move',
      zero: 'No open lead is marked hot yet',
      to: { ...base, f: 'hot', open: '1' },
      info: 'Their open leads marked hot, which means ready to move.',
    },
    {
      label: 'Site visits',
      n: now.siteVisits,
      about: `Planned or done ${range.words}`,
      zero: `No visit planned or done ${range.words}`,
      info: 'Their leads moved to a site visit stage in the dates picked.',
    },
    {
      label: 'Won',
      n: now.won,
      about: `Booked ${range.words}`,
      zero: `No booking ${range.words}`,
      tone: 'gold',
      info: 'Their leads marked Won in the dates picked.',
    },
  ];
  const outcomes = [
    ...CALL_OUTCOMES.map((o) => ({ key: o.value as string, label: o.label, n: calls.outcomes[o.value] || 0 })),
    { key: 'other', label: 'Other', n: calls.outcomes.other || 0 },
  ].filter((o) => o.n);
  const most = Math.max(1, ...outcomes.map((o) => o.n));

  return (
    <div className="crm-page crm-page--wide crm-dsh crm-ld crm-person">
      {crumbs(person.name)}
      <header className="crm-person__head">
        <span className="crm-team-row__avatar crm-person__avatar" aria-hidden="true">
          {initials(person.name)}
        </span>
        <div className="crm-person__who">
          <h1 className="crm-title">{person.name}</h1>
          <p className="crm-sub">
            {[
              roleText(person),
              person.projects.join(', '),
              person.reportsTo && `Reports to ${person.reportsTo}`,
              !person.active && 'Login switched off',
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </div>
        <div className="crm-dsh__actions">
          {crmAccessMap().settings.read ? (
            <Link to={`/crm/settings?person=${encodeURIComponent(personId)}`} className="crm-btn crm-btn--ghost">
              Access
            </Link>
          ) : null}
          <Link to={leadListLink({ ...base, open: '1' })} className="crm-btn">
            Open their leads
          </Link>
        </div>
      </header>

      <CrmWorkChart title="Right now" say={sentence} work={now.work} base={base} who={person.name} />

      <div className="crm-ld-filters">
        <div className="crm-seg" role="group" aria-label="Dates">
          {RANGES.map((r) => (
            <button
              key={r.key}
              type="button"
              className={`crm-seg__btn${r.key === range.key ? ' is-on' : ''}`}
              aria-pressed={r.key === range.key}
              onClick={() => {
                const next = new URLSearchParams(params);
                next.set('r', r.key);
                next.delete('d');
                setParams(next, { replace: true });
              }}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      <div className={`crm-ld-body${isPlaceholderData ? ' is-stale' : ''}`} aria-busy={isFetching}>
        <FactCards facts={facts} label="Numbers" />

        <div className="crm-dsh__grid crm-person__charts">
          {data.unlisted ? null : (
            <CrmPersonDays work={data} range={range} picked={picked} onPick={pickDay} />
          )}
          <section className="crm-dsh-card crm-person__results" aria-labelledby="person-calls">
            <header className="crm-dsh-card__head">
              <div>
                <h2 id="person-calls">How the calls went</h2>
                <p>{calls.total ? `${plural(calls.total, 'call')} ${range.words}` : `No calls ${range.words}`}</p>
              </div>
            </header>
            {outcomes.length ? (
              <ul className="crm-ld-rows">
                {outcomes.map((o) => (
                  <li key={o.key}>
                    <span className="crm-ld-rows__label">{o.label}</span>
                    <span className="crm-ld-rows__track" aria-hidden="true">
                      <span className="crm-ld-rows__fill" style={{ width: `${(o.n / most) * 100}%` }} />
                    </span>
                    <strong className="crm-person__n">{fmt(o.n)}</strong>
                    <span className="crm-ld-rows__note">{Math.round((o.n / calls.total) * 100)}%</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="crm-dsh-empty">Results show here once calls are saved on a lead.</p>
            )}
          </section>
        </div>

        <div className="crm-person__history">
          <section className="crm-dsh-card" aria-labelledby="person-days">
            <header className="crm-dsh-card__head">
              <div>
                <h2 id="person-days">Work history</h2>
                <p>{picked ? `Only ${dayWord(picked)}` : `What ${person.name} saved each day, ${range.words}`}</p>
              </div>
              {picked ? (
                <button type="button" className="crm-dsh-card__link crm-ld-more" onClick={() => pickDay('')}>
                  Show all days
                </button>
              ) : null}
            </header>
            {data.unlisted ? (
              <p className="crm-dsh-empty">Super admin work is not listed.</p>
            ) : !days.length ? (
              <p className="crm-dsh-empty">Nothing saved {range.words}.</p>
            ) : (
              <ul className="crm-days">
                {days.map((d, i) => {
                  const open = toggled[d.day] ?? i === 0;
                  const lines = activity.filter((x) => dayKey(x.at) === d.day);
                  return (
                    <li key={d.day}>
                      <button
                        type="button"
                        className="crm-days__head"
                        aria-expanded={open}
                        onClick={() => setToggled({ ...toggled, [d.day]: !open })}
                      >
                        <span>
                          <strong>{dayWord(d.day)}</strong>
                          <span>
                            {daySummary(d)}
                            {projectsOn(d.day)}
                          </span>
                        </span>
                        <time>
                          {clockText(d.firstAt) === clockText(d.lastAt)
                            ? clockText(d.lastAt)
                            : `${clockText(d.firstAt)} to ${clockText(d.lastAt)}`}
                        </time>
                        <ExpandMoreRoundedIcon fontSize="small" aria-hidden="true" />
                      </button>
                      {open ? (
                        lines.length ? (
                          <ActivityLines items={lines} days={false} exact={d.day !== today} />
                        ) : (
                          <p className="crm-dsh-empty">Pick shorter dates above to see this day's lines.</p>
                        )
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};

export default CrmPersonDetail;
