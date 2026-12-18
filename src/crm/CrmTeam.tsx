import React, { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import Cookies from 'js-cookie';
import ChevronRightRoundedIcon from '@mui/icons-material/ChevronRightRounded';
import {
  CRM_ROLE_LABELS,
  isCrmLeadership,
  isCrmRole,
  stubCrmRoleFromUserType,
  type CrmRole,
  isLeadershipUserType,
} from './crmRoles';
import { getLinePeople, type LinePerson } from '../api/services';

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

/**
 * Team: the people whose leads this person can see (a manager's line, or the whole sales desk),
 * each one a way into their lead list. Salesperson never lands here.
 */
const CrmTeam: React.FC = () => {
  const crmRole = currentCrmRole();
  const [people, setPeople] = useState<LinePerson[]>([]);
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
    return () => {
      cancelled = true;
    };
  }, []);

  if (!isCrmLeadership(crmRole)) {
    return <Navigate to="/crm" replace />;
  }

  const lineText =
    crmRole === 'sales_manager'
      ? 'You and the people who report to you.'
      : 'Everyone on the sales desk.';

  return (
    <div className="crm-page crm-page--wide crm-dsh">
      <header className="crm-dsh__head">
        <div className="crm-dsh__intro">
          <p className="crm-kicker">Team · {CRM_ROLE_LABELS[crmRole]}</p>
          <h1 className="crm-title">Team</h1>
          <p className="crm-sub">{lineText} Open a person to see the leads they own.</p>
        </div>
        {crmRole === 'crm_admin' ? (
          <Link to="/crm/settings" className="crm-btn crm-btn--ghost">
            People and access
          </Link>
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
            {crmRole === 'crm_admin'
              ? ' Give someone a sales seat in Settings, People and access.'
              : ''}
          </p>
        ) : (
          <ul className="crm-team-list">
            {people.map((person) => (
              <li key={person._id}>
                <Link
                  to={
                    person.isMe
                      ? '/crm/leads?o=me'
                      : `/crm/leads?o=${encodeURIComponent(person._id)}`
                  }
                  className="crm-team-row"
                >
                  <span className="crm-team-row__avatar" aria-hidden="true">
                    {initials(person.name)}
                  </span>
                  <span className="crm-team-row__name">
                    {person.name}
                    {person.isMe ? <em> (you)</em> : null}
                  </span>
                  <span className="crm-team-row__go">
                    Their leads <ChevronRightRoundedIcon fontSize="inherit" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};

export default CrmTeam;
