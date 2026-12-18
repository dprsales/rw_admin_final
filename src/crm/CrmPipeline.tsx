import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Cookies from 'js-cookie';
import ChevronRightRoundedIcon from '@mui/icons-material/ChevronRightRounded';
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
import { loadCrmBucket } from './crmDeskLeads';

function currentCrmRole(): CrmRole {
  if (isLeadershipUserType(Cookies.get('user_type'))) return 'crm_admin';
  const stored = Cookies.get('crm_role');
  if (isCrmRole(stored)) return stored;
  return stubCrmRoleFromUserType(Cookies.get('user_type'));
}

/** Cards shown per column; the count in the column head is always the server total. */
const SHOW = 20;

type Column = { key: string; label: string; total: number; rows: CrmLeadRow[] };

const TEMP_LABEL: Record<string, string> = {
  hot: 'Hot',
  warm: 'Warm',
  cold: 'Cold',
  dead: 'Dead',
};

/**
 * Pipeline board. One request per stage, so every column count is the real total of leads
 * this person can open at that stage (same rule as the lead list), not a slice of one page.
 */
const CrmPipeline: React.FC = () => {
  const crmRole = currentCrmRole();
  const home = crmHomeRoute(crmRole);
  const homeLabel = home.includes('dashboard') ? 'Dashboard' : 'My Day';
  const [columns, setColumns] = useState<Column[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const loaded = await Promise.all(
          STAGE_OPTIONS.map(async (stage) => {
            const bucket = await loadCrmBucket({ stage: stage.value }, SHOW);
            return {
              key: stage.value,
              label: STAGE_LABEL[stage.value] || stage.label,
              total: bucket.total,
              rows: bucket.rows,
            };
          }),
        );
        if (!cancelled) setColumns(loaded);
      } catch {
        if (!cancelled) {
          setColumns([]);
          setError('Could not load the pipeline. Check your connection, then refresh.');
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

  const total = columns.reduce((sum, col) => sum + col.total, 0);
  const skeletonCols = STAGE_OPTIONS.map((stage) => ({
    key: stage.value,
    label: STAGE_LABEL[stage.value] || stage.label,
  }));

  return (
    <div className="crm-page crm-page--wide">
      <nav className="crm-crumbs" aria-label="Breadcrumb">
        <Link to={home}>{homeLabel}</Link>
        <span className="crm-crumbs__sep" aria-hidden="true">
          /
        </span>
        <span className="crm-crumbs__current">Pipeline</span>
      </nav>

      <header className="crm-dsh__head">
        <div className="crm-dsh__intro">
          <p className="crm-kicker">Pipeline · {CRM_ROLE_LABELS[crmRole]}</p>
          <h1 className="crm-title">Pipeline</h1>
          <p className="crm-sub">
            {loading
              ? 'Every lead you can open, by stage.'
              : `${total.toLocaleString('en-IN')} leads with a stage set. Scroll sideways for later stages.`}
          </p>
        </div>
        <Link to="/crm/leads" className="crm-btn">
          Open leads
        </Link>
      </header>

      {error ? (
        <p className="crm-banner crm-banner--warn" role="alert">
          {error}
        </p>
      ) : null}

      <div className="crm-pipe" role="list" aria-busy={loading}>
        {(loading ? skeletonCols : columns).map((col) => {
          const data = col as Column;
          return (
            <section
              key={col.key}
              className={`crm-pipe__col${!loading && data.total === 0 ? ' is-empty' : ''}`}
              role="listitem"
              aria-label={col.label}
            >
              <header className="crm-pipe__head">
                <h2>{col.label}</h2>
                {loading ? (
                  <span className="crm-skel crm-pipe__count-skel" />
                ) : (
                  <span className="crm-pipe__count">{data.total.toLocaleString('en-IN')}</span>
                )}
              </header>
              {loading ? (
                <div className="crm-pipe__list">
                  <span className="crm-skel crm-pipe__card-skel" />
                  <span className="crm-skel crm-pipe__card-skel" />
                </div>
              ) : data.rows.length === 0 ? (
                <p className="crm-pipe__empty">No leads at this stage</p>
              ) : (
                <>
                  <ul className="crm-pipe__list">
                    {data.rows.map((row) => (
                      <li key={row.id}>
                        <Link to={`/crm/leads/${row.id}`} className="crm-pipe__card">
                          <strong>{row.name}</strong>
                          <span className="crm-pipe__meta">
                            {row.owner || 'Unassigned'} · {row.project}
                          </span>
                          <span className="crm-pipe__foot">
                            {row.temperature ? (
                              <span
                                className={`crm-pipe__temp crm-dsh-tone-text--${row.temperature}`}
                              >
                                {TEMP_LABEL[row.temperature] || row.temperature}
                              </span>
                            ) : null}
                            <span
                              className={row.followUpDue ? 'crm-pipe__due is-due' : 'crm-pipe__due'}
                            >
                              {row.followUpDue ? 'Overdue' : row.followUp}
                            </span>
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                  {data.total > data.rows.length ? (
                    <Link
                      to={`/crm/leads?s=${encodeURIComponent(col.key)}`}
                      className="crm-pipe__more"
                    >
                      See all {data.total.toLocaleString('en-IN')}{' '}
                      <ChevronRightRoundedIcon fontSize="inherit" />
                    </Link>
                  ) : null}
                </>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
};

export default CrmPipeline;
