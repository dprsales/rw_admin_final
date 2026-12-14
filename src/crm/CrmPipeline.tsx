import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Cookies from 'js-cookie';
import {
  CRM_ROLE_LABELS,
  crmHomeRoute,
  isCrmRole,
  stubCrmRoleFromUserType,
  type CrmRole,
  isLeadershipUserType,
} from './crmRoles';
import { STAGE_OPTIONS, STAGE_LABEL } from '../Pages/Leads/Leads';
import type { CrmLeadRow } from './crmLeadRows';
import { loadCrmDeskLeads } from './crmDeskLeads';
import CrmEmpty from './CrmEmpty';

function currentCrmRole(): CrmRole {
  if (isLeadershipUserType(Cookies.get('user_type'))) return 'crm_admin';
  const stored = Cookies.get('crm_role');
  if (isCrmRole(stored)) return stored;
  return stubCrmRoleFromUserType(Cookies.get('user_type'));
}

/**
 * Funnel board from the scoped lead list. A salesperson only sees their assigned book.
 */
const CrmPipeline: React.FC = () => {
  const crmRole = currentCrmRole();
  const home = crmHomeRoute(crmRole);
  const homeLabel = home.includes('dashboard') ? 'Dashboard' : 'My Day';
  const [rows, setRows] = useState<CrmLeadRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const data = await loadCrmDeskLeads(100);
        if (!cancelled) setRows(data.rows);
      } catch {
        if (!cancelled) {
          setRows([]);
          setError('Could not load the funnel. Sign in again if this continues.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const columns = useMemo(() => {
    return STAGE_OPTIONS.map((stage) => ({
      key: stage.value,
      label: STAGE_LABEL[stage.value] || stage.label,
      rows: rows.filter((row) => row.stageKey === stage.value),
    }));
  }, [rows]);

  const unset = rows.filter((row) => !row.stageKey);

  return (
    <div className="crm-page crm-page--wide">
      <nav className="crm-crumbs" aria-label="Breadcrumb">
        <Link to={home}>{homeLabel}</Link>
        <span className="crm-crumbs__sep" aria-hidden="true">
          /
        </span>
        <span className="crm-crumbs__current">Pipeline</span>
      </nav>

      <div className="crm-hero">
        <div>
          <p className="crm-kicker">Pipeline · {CRM_ROLE_LABELS[crmRole]}</p>
          <h1 className="crm-title">Funnel</h1>
          <p className="crm-sub">
            Same stages for everyone. This board is only the leads you are allowed to work.
          </p>
        </div>
        <Link to="/crm/leads" className="crm-btn">
          Open list
        </Link>
      </div>

      {error ? (
        <p className="crm-banner crm-banner--warn" role="alert">
          {error}
        </p>
      ) : (
        <p className="crm-banner" role="note">
          {loading ? 'Loading funnel…' : `${rows.length} leads in your scope.`}
        </p>
      )}

      {loading ? (
        <CrmEmpty title="Loading funnel" hint="Fetching your assigned book." />
      ) : (
        <div className="crm-pipe" role="list">
          {columns.map((col) => (
            <section key={col.key} className="crm-pipe__col" role="listitem">
              <header className="crm-pipe__head">
                <h2>{col.label}</h2>
                <span>{col.rows.length}</span>
              </header>
              {col.rows.length === 0 ? (
                <p className="crm-pipe__empty">None</p>
              ) : (
                <ul className="crm-pipe__list">
                  {col.rows.map((row) => (
                    <li key={row.id}>
                      <Link to={`/crm/leads/${row.id}`} className="crm-pipe__card">
                        <strong>{row.name}</strong>
                        <span>{row.project}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}
          {unset.length > 0 ? (
            <section className="crm-pipe__col" role="listitem">
              <header className="crm-pipe__head">
                <h2>Not set</h2>
                <span>{unset.length}</span>
              </header>
              <ul className="crm-pipe__list">
                {unset.map((row) => (
                  <li key={row.id}>
                    <Link to={`/crm/leads/${row.id}`} className="crm-pipe__card">
                      <strong>{row.name}</strong>
                      <span>{row.project}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      )}
    </div>
  );
};

export default CrmPipeline;
