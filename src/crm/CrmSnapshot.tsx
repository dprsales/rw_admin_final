import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import EventBusyRoundedIcon from '@mui/icons-material/EventBusyRounded';
import ExpandMoreRoundedIcon from '@mui/icons-material/ExpandMoreRounded';
import LocalFireDepartmentRoundedIcon from '@mui/icons-material/LocalFireDepartmentRounded';
import PersonOffRoundedIcon from '@mui/icons-material/PersonOffRounded';
import PhoneRoundedIcon from '@mui/icons-material/PhoneRounded';
import ScheduleRoundedIcon from '@mui/icons-material/ScheduleRounded';
import type { AttentionList, LeadershipDashboard, LeadershipTeam, TeamRow } from '../api/services';
import { ageDaysFrom } from './crmLeadRows';
import { leadListLink, type ListLink } from './crmListLink';
import { dayKey, fmt, plural } from './crmWork';
import { CALL_OUTCOMES } from './callStage';
import CrmWho from './CrmWho';

/** "Tejas 44, Syfiyan 50" for the people behind a number. */
function split(people: TeamRow[], pick: (p: TeamRow) => number) {
  const list = people.filter((p) => pick(p)).sort((a, b) => pick(b) - pick(a));
  const text = list.slice(0, 3).map((p) => `${p.name} ${fmt(pick(p))}`);
  if (list.length > 3) text.push(`${plural(list.length - 3, 'more person', 'more people')}`);
  return text.join(', ');
}

type Need = {
  key: string;
  n: number;
  icon: typeof PhoneRoundedIcon;
  title: string;
  about: string;
  means: string;
  todo: string;
  /** Said with a green tick when there are none. */
  fine: string;
  list: AttentionList;
  to: ListLink;
};

const waited = (at: string | null | undefined, late: boolean) => {
  if (!at) return '';
  const days = ageDaysFrom(at) || 0;
  if (late) return days ? `${plural(days, 'day')} late` : 'late since yesterday';
  return days ? `came in ${plural(days, 'day')} ago` : 'came in today';
};

/** Every kind of problem in plain words. Click one for what it means, what to do and which leads. */
export const CrmNeeds: React.FC<{ team?: LeadershipTeam; base: ListLink }> = ({ team, base }) => {
  const [openKey, setPicked] = useState('');
  if (!team) return <div className="crm-skel crm-ld-skel is-tall" role="status" aria-label="Loading" />;
  const { people, attention, work } = team;
  const needs: Need[] = [
    {
      key: 'unassigned',
      n: attention.unassigned.total,
      icon: PersonOffRoundedIcon,
      title: `${plural(attention.unassigned.total, 'lead')} with no owner`,
      about: 'Nobody has been given these people to call',
      means:
        'These people asked about a project, but no salesperson is responsible for them. Until someone is, nobody will call.',
      todo: 'Open them and pick a salesperson for each one.',
      fine: 'Every lead has an owner',
      list: attention.unassigned,
      to: { o: 'unassigned', open: '1' },
    },
    {
      key: 'overdue',
      n: attention.overdue.total,
      icon: ScheduleRoundedIcon,
      title: `${plural(attention.overdue.total, 'follow-up')} overdue`,
      about: split(people, (p) => p.overdue) || 'The promised date has passed',
      means:
        'The salesperson set a date to contact these people again. That date has passed and it has not happened.',
      todo: 'Ask the salesperson to call today, or to set a new date.',
      fine: 'No follow-up is overdue',
      list: attention.overdue,
      to: { f: 'overdue', open: '1' },
    },
    {
      key: 'hot',
      n: attention.hotNoFollowUp.total,
      icon: LocalFireDepartmentRoundedIcon,
      title: `${plural(attention.hotNoFollowUp.total, 'hot lead')} with no next date`,
      about: 'Ready to move, but the next call is not planned',
      means:
        'The team marked these people as hot, which means ready to move. No date is set to contact them again.',
      todo: 'Ask the owner to set the next call or site visit.',
      fine: 'No hot lead is waiting for a date',
      list: attention.hotNoFollowUp,
      to: { f: 'hot', open: '1', nodate: '1' },
    },
    {
      key: 'fresh',
      n: work.fresh,
      icon: PhoneRoundedIcon,
      title: `${plural(work.fresh, 'lead')} not called yet`,
      about: split(people, (p) => p.work.fresh) || 'Waiting for an owner',
      means: `No call to these people is saved in the CRM.${
        attention.untouched.total
          ? ` ${fmt(attention.untouched.total)} came in more than a day ago and nobody has touched them.`
          : ''
      }`,
      todo: 'Ask the owner to make the first call and save the result.',
      fine: 'Every lead has had a first call',
      list: attention.untouched,
      to: { work: 'fresh' },
    },
    {
      key: 'noDate',
      n: work.noDate,
      icon: EventBusyRoundedIcon,
      title: `${plural(work.noDate, 'lead')} with no next date`,
      about: split(people, (p) => p.work.noDate) || 'Contacted, but the next call is not planned',
      means:
        "The team has already worked on these people, for example a call that was not picked up. No date is set to try again, so they will not come up in anyone's day.",
      todo: 'Ask the owner to open each one and set the next follow-up date.',
      fine: 'Every contacted lead has a next date',
      list: attention.noDate,
      to: { work: 'noDate' },
    },
  ];
  const todo = needs.filter((x) => x.n);
  const fine = work.open ? needs.filter((x) => !x.n) : [];

  return (
    <section className="crm-dsh-card" aria-labelledby="snap-needs">
      <header className="crm-dsh-card__head">
        <div>
          <h2 id="snap-needs">Pending work</h2>
          <p>
            {todo.length
              ? 'What the sales team still has to do. Click one for details.'
              : 'The sales team is up to date.'}
          </p>
        </div>
      </header>
      <ul className="crm-needs">
        {todo.map((x) => {
          const open = x.key === openKey;
          return (
            <li key={x.key} className={`is-${x.key}${open ? ' is-open' : ''}`}>
              <button
                type="button"
                className="crm-needs__row"
                aria-expanded={open}
                aria-controls={`need-${x.key}`}
                onClick={() => setPicked(open ? '' : x.key)}
              >
                <span className="crm-needs__icon" aria-hidden="true">
                  <x.icon fontSize="inherit" />
                </span>
                <span className="crm-needs__text">
                  <strong>{x.title}</strong>
                  <span>{x.about}</span>
                </span>
                <ExpandMoreRoundedIcon className="crm-needs__chev" fontSize="small" aria-hidden="true" />
              </button>
              {open ? (
                <div className="crm-needs__more" id={`need-${x.key}`}>
                  <p>
                    <strong>What it means</strong>
                    {x.means}
                  </p>
                  <p>
                    <strong>What to do</strong>
                    {x.todo}
                  </p>
                  {x.list.leads.length ? (
                    <>
                      <strong className="crm-needs__first">
                        {x.key === 'overdue' ? 'Latest by the most days' : 'Waiting the longest'}
                      </strong>
                      <ul>
                        {x.list.leads.slice(0, 3).map((l) => (
                          <li key={l.leadId}>
                            <Link to={`/crm/leads/${l.leadId}`}>
                              <span title={l.name || undefined}>{l.name || 'No name'}</span>
                              <em>
                                {[
                                  x.key === 'unassigned' ? l.projectName : l.ownerName,
                                  waited(
                                    x.key === 'overdue' ? l.nextFollowUpAt : l.createdAt,
                                    x.key === 'overdue',
                                  ),
                                ]
                                  .filter(Boolean)
                                  .join(', ')}
                              </em>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </>
                  ) : null}
                  <Link className="crm-btn crm-btn--sm" to={leadListLink({ ...base, ...x.to })}>
                    {x.n === 1 ? 'Open this lead' : `Open all ${fmt(x.n)}`}
                  </Link>
                </div>
              ) : null}
            </li>
          );
        })}
        {fine.map((x) => (
          <li key={x.key} className="crm-needs__fine">
            <CheckCircleRoundedIcon fontSize="inherit" aria-hidden="true" />
            {x.fine}
          </li>
        ))}
      </ul>
    </section>
  );
};

/** The other half of pending work: who has been called today and how it went. */
const CalledToday: React.FC<{ calls: LeadershipDashboard['calls']; base: ListLink }> = ({ calls, base }) => {
  const rows = CALL_OUTCOMES.map((o) => ({ key: o.value, label: o.label, n: calls.outcomes[o.value] || 0 }))
    .filter((o) => o.n)
    .sort((a, b) => b.n - a.n);
  const day = dayKey(Date.now());
  return (
    <section className="crm-dsh-card" aria-labelledby="snap-called">
      <header className="crm-dsh-card__head">
        <div>
          <h2 id="snap-called">Called today</h2>
          <p>
            {plural(calls.total, 'call')} to {plural(calls.leads, 'person', 'people')}, and how they went.
          </p>
        </div>
        <Link to={leadListLink({ ...base, kf: day, kt: day })} className="crm-btn crm-btn--ghost">
          Open them
        </Link>
      </header>
      <ul className="crm-ld-rows">
        {rows.map((o) => (
          <li key={o.key}>
            <span className="crm-ld-rows__label">{o.label}</span>
            <span className="crm-ld-rows__track" aria-hidden="true">
              <span className="crm-ld-rows__fill" style={{ width: `${(o.n / rows[0].n) * 100}%` }} />
            </span>
            <strong className="crm-person__n">{fmt(o.n)}</strong>
            <span className="crm-ld-rows__note">{Math.round((o.n / calls.total) * 100)}%</span>
          </li>
        ))}
      </ul>
    </section>
  );
};

/** Today on one screen: what is going on, what is pending, and who is doing what. */
const CrmSnapshot: React.FC<{
  team?: LeadershipTeam;
  /** Today's dashboard numbers, for what came in and what came of it. */
  today?: LeadershipDashboard;
  base: ListLink;
  place: string;
}> = ({ team, today, base, place }) => {
  if (!team) {
    return (
      <div className="crm-snap" role="status" aria-label="Loading">
        <div className="crm-skel crm-ld-skel" />
        <div className="crm-snap__cols">
          <div className="crm-skel crm-ld-skel is-tall" />
          <div className="crm-skel crm-ld-skel is-tall" />
        </div>
      </div>
    );
  }
  const { people, work } = team;
  const callers = people.filter((p) => p.callsToday);
  const called = !work.callsToday
    ? 'No calls saved yet today.'
    : callers.length === 1
      ? `${callers[0].name} made ${plural(work.callsToday, 'call')} today.`
      : `${callers.length} people made ${plural(work.callsToday, 'call')} today.`;
  const left = !work.open
    ? 'There are no open leads here.'
    : work.fresh
      ? `${fmt(work.fresh)} of ${plural(work.open, 'open lead')} ${work.fresh === 1 ? 'has' : 'have'} not been called yet.`
      : `All ${plural(work.open, 'open lead')} have been worked on.`;
  const c = today?.cards;
  const news = c
    ? [
        c.newLeads.now ? `${plural(c.newLeads.now, 'new lead')} came in.` : 'No new lead came in.',
        c.siteVisits.now ? `${plural(c.siteVisits.now, 'site visit')} planned or done.` : '',
        c.won.now ? `${fmt(c.won.now)} won.` : '',
      ]
        .filter(Boolean)
        .join(' ')
    : '';
  return (
    <div className="crm-snap">
      <p className="crm-snap__say">
        <span>{place}</span>
        {called} {news} {left}
      </p>
      <div className="crm-snap__cols">
        <div className="crm-today__side">
          <CrmNeeds team={team} base={base} />
          {today?.calls.total ? <CalledToday calls={today.calls} base={base} /> : null}
        </div>
        <CrmWho team={team} base={base} />
      </div>
    </div>
  );
};

export default CrmSnapshot;
