import React, { useEffect, useState } from 'react';
import CrmNum from './CrmNum';
import type { ListLink } from './crmListLink';
import { Link } from 'react-router-dom';
import Cookies from 'js-cookie';
import {
  isCrmRole,
  stubCrmRoleFromUserType,
  type CrmRole,
  isLeadershipUserType,
} from './crmRoles';
import { getDeskSummary, type DeskSummary } from '../api/services';

function currentCrmRole(): CrmRole {
  if (isLeadershipUserType(Cookies.get('user_type'))) return 'crm_admin';
  const stored = Cookies.get('crm_role');
  if (isCrmRole(stored)) return stored;
  return stubCrmRoleFromUserType(Cookies.get('user_type'));
}

const fmt = (n: number) => n.toLocaleString('en-IN');

const listOf = (p: DeskSummary['projects'][number]): ListLink => ({
  open: '1',
  pid: p.projectId || '',
  pt: p.projectText || '',
  pn: p.name,
});

/**
 * Projects: open leads per project (not Won or Lost), counted on the server over every lead
 * this person can open. Project access itself is set in Settings.
 */
const CrmProjects: React.FC = () => {
  const crmRole = currentCrmRole();
  const [summary, setSummary] = useState<DeskSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getDeskSummary()
      .then((data) => {
        if (!cancelled) setSummary(data);
      })
      .catch(() => {
        if (!cancelled) setError('Could not load projects. Check your connection, then refresh.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const projects = summary?.projects || [];
  const max = Math.max(1, ...projects.map((p) => p.open));
  const totals = projects.reduce(
    (acc, p) => ({
      open: acc.open + p.open,
      hot: acc.hot + p.hot,
      overdue: acc.overdue + p.overdue,
    }),
    { open: 0, hot: 0, overdue: 0 },
  );

  return (
    <div className="crm-page crm-page--wide crm-dsh">
      <header className="crm-dsh__head">
        <div className="crm-dsh__intro">
          <h1 className="crm-title">Projects</h1>
          <p className="crm-sub">Open leads on each project you can see, busiest first.</p>
        </div>
        {crmRole === 'crm_admin' ? (
          <Link to="/crm/settings" className="crm-btn crm-btn--ghost">
            Who works which project
          </Link>
        ) : null}
      </header>

      {error ? (
        <p className="crm-banner crm-banner--warn" role="alert">
          {error}
        </p>
      ) : null}

      <section className="crm-dsh__tiles crm-dsh__tiles--3" aria-label="Project totals">
        {[
          {
            key: 'p',
            label: 'Projects and ad forms',
            value: projects.filter((p) => p.projectId || (p.projectText && p.projectText !== 'none'))
              .length,
          },
          { key: 'o', label: 'Open leads', value: totals.open },
          {
            key: 'v',
            label: 'Overdue follow-ups',
            value: totals.overdue,
            alert: true,
          },
        ].map((tile) => (
          <div
            key={tile.key}
            className={`crm-dsh-tile crm-dsh-tile--static${tile.alert && tile.value ? ' crm-dsh-tile--alert' : ''}`}
          >
            <span className="crm-dsh-tile__label">{tile.label}</span>
            {loading ? (
              <span className="crm-skel crm-dsh-tile__skel" />
            ) : (
              <span className="crm-dsh-tile__value">{fmt(tile.value)}</span>
            )}
          </div>
        ))}
      </section>

      <section className="crm-dsh-card" aria-labelledby="proj-table">
        <header className="crm-dsh-card__head">
          <div>
            <h2 id="proj-table">Open leads by project</h2>
            <p>Click a number to open its leads. Ad forms keep the name they came in with.</p>
          </div>
        </header>
        {loading ? (
          <div className="crm-skel crm-dsh-card__skel" aria-label="Loading" />
        ) : projects.length === 0 ? (
          <p className="crm-dsh-empty">No open leads yet. Projects show here as leads come in.</p>
        ) : (
          <div className="crm-dsh-table-wrap">
            <table className="crm-dsh-table crm-ld-table">
              <thead>
                <tr>
                  <th scope="col">Project</th>
                  <th scope="col" className="crm-dsh-table__bar-col">
                    <span className="crm-sr">Share</span>
                  </th>
                  <th scope="col">Open</th>
                  <th scope="col">Hot</th>
                  <th scope="col">Overdue</th>
                </tr>
              </thead>
              <tbody>
                {projects.map((p) => (
                  <tr key={p.projectId || `t:${p.projectText}`}>
                    <th scope="row" className={p.name === 'No project' ? 'is-muted' : undefined}>
                      {p.name}
                    </th>
                    <td className="crm-dsh-table__bar-col">
                      <span className="crm-dsh-bars__track" aria-hidden="true">
                        <span
                          className="crm-dsh-bars__fill"
                          style={{ width: `${(p.open / max) * 100}%` }}
                        />
                      </span>
                    </td>
                    <td>
                      <CrmNum n={p.open} label={`${p.name}, open`} to={listOf(p)} />
                    </td>
                    <td>
                      <CrmNum
                        n={p.hot}
                        label={`${p.name}, hot`}
                        to={{ ...listOf(p), f: 'hot' }}
                        className="is-hot"
                      />
                    </td>
                    <td>
                      <CrmNum
                        n={p.overdue}
                        label={`${p.name}, overdue`}
                        to={{ ...listOf(p), f: 'overdue' }}
                        className="is-alert"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};

export default CrmProjects;
