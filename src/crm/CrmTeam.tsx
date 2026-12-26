import React, { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import Cookies from 'js-cookie';
import ChevronRightRoundedIcon from '@mui/icons-material/ChevronRightRounded';
import {
  isCrmLeadership,
  isCrmRole,
  stubCrmRoleFromUserType,
  type CrmRole,
  isLeadershipUserType,
} from './crmRoles';
import { crmAccessMap, isSuperAdmin } from './crmAccess';
import { ageDaysFrom } from './crmLeadRows';
import { getLeadershipTeam, getLinePeople, type LinePerson, type TeamRow } from '../api/services';

function currentCrmRole(): CrmRole {
  if (isLeadershipUserType(Cookies.get('user_type'))) return 'crm_admin';
  const stored = Cookies.get('crm_role');
  if (isCrmRole(stored)) return stored;
  return stubCrmRoleFromUserType(Cookies.get('user_type'));
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] || '') + (parts[1]?.[0] || '')).toUpperCase() || '?';
}

/** "70 open · 1 overdue · last active 15 days ago" under a name. */
const WorkLine: React.FC<{ row?: TeamRow }> = ({ row }) => {
  if (!row) return null;
  const days = row.lastActivityAt ? ageDaysFrom(row.lastActivityAt) : null;
  return (
    <small className="crm-team-row__work">
      <span>{row.open.toLocaleString('en-IN')} open</span>
      {row.overdue ? <span className="is-alert">{row.overdue} overdue</span> : null}
      {row.today ? <span>{row.today} due today</span> : null}
      <span className={row.stale ? 'is-warm' : undefined}>
        {days === null
          ? 'nothing logged yet'
          : days < 1
            ? 'active today'
            : `last active ${days} ${days === 1 ? 'day' : 'days'} ago`}
      </span>
    </small>
  );
};

/**
 * Team: the people whose leads this person can see (a manager's line, or the whole sales desk),
 * each one a way into their lead list. Salesperson never lands here.
 */
const CrmTeam: React.FC = () => {
  const crmRole = currentCrmRole();
  const [people, setPeople] = useState<LinePerson[]>([]);
  const [work, setWork] = useState<Map<string, TeamRow>>(new Map());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getLinePeople()
      .then((list) => {
        if (!cancelled) setPeople(list);
      })
      .catch(() => {
        if (!cancelled) setError('Could not load your team. Check your connection, then refresh.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    // Workload beside each name. The list still works if this part fails.
    getLeadershipTeam({})
      .then((t) => {
        if (!cancelled) setWork(new Map(t.people.map((p) => [p.personId, p])));
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  if (!isCrmLeadership(crmRole)) {
    return <Navigate to="/crm" replace />;
  }

  const canOpenAccess = crmAccessMap().settings.read;
  const lineText =
    crmRole === 'sales_manager'
      ? 'You and the people who report to you.'
      : 'Everyone on the sales desk.';

  return (
    <div className="crm-page crm-page--wide crm-dsh">
      <header className="crm-dsh__head">
        <div className="crm-dsh__intro">
          <h1 className="crm-title">Team</h1>
          <p className="crm-sub">{lineText} Open a person to see the leads they own.</p>
        </div>
        {crmAccessMap().settings.read ? (
          <div className="crm-dsh__actions">
            <Link to="/crm/settings" className="crm-btn crm-btn--ghost">
              Access and projects
            </Link>
            {isSuperAdmin() ? (
              <Link to="/crm/settings?add=1" className="crm-btn">
                Add person
              </Link>
            ) : null}
          </div>
        ) : null}
      </header>

      {error ? (
        <p className="crm-banner crm-banner--warn" role="alert">
          {error}
        </p>
      ) : null}

      <section className="crm-dsh-card" aria-labelledby="team-people">
        <header className="crm-dsh-card__head">
          <div>
            <h2 id="team-people">People</h2>
            <p>
              {loading
                ? 'Loading…'
                : `${people.length} ${people.length === 1 ? 'person' : 'people'}`}
            </p>
          </div>
        </header>
        {loading ? (
          <div className="crm-skel crm-dsh-card__skel" aria-label="Loading" />
        ) : people.length === 0 ? (
          <p className="crm-dsh-empty">
            No salespeople on your desk yet.
            {isSuperAdmin()
              ? ' Press Add person to make a login.'
              : ''}
          </p>
        ) : (
          <ul className="crm-team-list">
            {people.map((person) => (
              <li key={person._id} className={canOpenAccess ? 'has-access' : undefined}>
                <Link
                  to={
                    person.isMe
                      ? '/crm/leads?o=me&open=1'
                      : `/crm/leads?o=${encodeURIComponent(person._id)}&open=1`
                  }
                  className="crm-team-row"
                >
                  <span className="crm-team-row__avatar" aria-hidden="true">
                    {initials(person.name)}
                  </span>
                  <span className="crm-team-row__name">
                    {person.name}
                    {person.isMe ? <em> (you)</em> : null}
                    <WorkLine row={work.get(person._id)} />
                  </span>
                  <span className="crm-team-row__go">
                    Their leads <ChevronRightRoundedIcon fontSize="inherit" />
                  </span>
                </Link>
                {canOpenAccess ? (
                  <Link
                    to={`/crm/settings?person=${encodeURIComponent(person._id)}`}
                    className="crm-btn crm-btn--ghost"
                    aria-label={`Access for ${person.name}`}
                  >
                    Access
                  </Link>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};

export default CrmTeam;
