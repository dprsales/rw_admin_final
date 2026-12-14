import React, { useEffect, useMemo, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import Cookies from 'js-cookie';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import {
  CRM_ROLE_LABELS,
  isCrmLeadership,
  isCrmRole,
  stubCrmRoleFromUserType,
  type CrmRole,
  isLeadershipUserType,
} from './crmRoles';
import { STAGE_OPTIONS, STAGE_LABEL } from '../Pages/Leads/Leads';
import type { CrmLeadRow } from './crmLeadRows';
import { bucketHot, bucketOverdue, loadCrmDeskLeads } from './crmDeskLeads';
import CrmEmpty from './CrmEmpty';

const CHART_TIP = {
  background: '#14181f',
  border: '1px solid #262b33',
  borderRadius: 6,
  fontSize: 12,
  color: '#eceef2',
};

function currentCrmRole(): CrmRole {
  if (isLeadershipUserType(Cookies.get('user_type'))) return 'crm_admin';
  const stored = Cookies.get('crm_role');
  if (isCrmRole(stored)) return stored;
  return stubCrmRoleFromUserType(Cookies.get('user_type'));
}

/**
 * Leadership pulse from the scoped lead API. Manager = their line. Team lead / CRM Admin = org
 * (still locked to ticked projects when set). Salesperson never lands here.
 */
const CrmDashboard: React.FC = () => {
  const crmRole = currentCrmRole();
  const name = (Cookies.get('user_name') || 'Team').trim();
  const [rows, setRows] = useState<CrmLeadRow[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const data = await loadCrmDeskLeads(100);
        if (!cancelled) {
          setRows(data.rows);
          setTotalCount(data.totalCount);
        }
      } catch {
        if (!cancelled) {
          setRows([]);
          setTotalCount(0);
          setError('Could not load dashboard counts. Sign in again if this continues.');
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

  const overdue = bucketOverdue(rows);
  const hot = bucketHot(rows);
  const booked = rows.filter((row) => row.stageKey === 'won_booked' || row.stageKey === 'booking_token');
  const visits = rows.filter(
    (row) => row.stageKey === 'site_visit_planned' || row.stageKey === 'site_visit_done',
  );

  const funnel = useMemo(() => {
    const counts = STAGE_OPTIONS.map((stage) => ({
      stage: STAGE_LABEL[stage.value] || stage.label,
      count: rows.filter((row) => row.stageKey === stage.value).length,
    })).filter((row) => row.count > 0);
    const max = Math.max(1, ...counts.map((row) => row.count));
    return counts.map((row) => ({ ...row, width: Math.round((row.count / max) * 100) }));
  }, [rows]);

  const tempMix = useMemo(
    () => [
      { name: 'Hot', value: rows.filter((row) => row.temperature === 'hot').length, color: '#f04438' },
      { name: 'Warm', value: rows.filter((row) => row.temperature === 'warm').length, color: '#f5a524' },
      { name: 'Cold', value: rows.filter((row) => row.temperature === 'cold').length, color: '#3b82f6' },
      { name: 'Dead', value: rows.filter((row) => row.temperature === 'dead').length, color: '#6b7280' },
    ],
    [rows],
  );

  const projectPulse = useMemo(() => {
    const map = new Map<string, { name: string; open: number; hot: number; overdue: number }>();
    rows.forEach((row) => {
      const key = row.project || 'Unassigned';
      const cur = map.get(key) || { name: key, open: 0, hot: 0, overdue: 0 };
      cur.open += 1;
      if (row.temperature === 'hot') cur.hot += 1;
      if (row.followUpDue) cur.overdue += 1;
      map.set(key, cur);
    });
    return [...map.values()].sort((a, b) => b.open - a.open).slice(0, 8);
  }, [rows]);

  const roleLine =
    crmRole === 'crm_admin'
      ? 'Whole desk, still filtered by project ticks if you set them.'
      : crmRole === 'sales_manager'
        ? 'Your line only. Not another manager book.'
        : 'Your team on allowed projects.';

  // Screen access (People and access, or CRM seat) is checked by the CRM shell.

  const kpis = [
    { key: 'open', label: 'Open in scope', value: loading ? '-' : String(totalCount || rows.length), hint: 'Assigned book', tone: 'default' as const },
    { key: 'overdue', label: 'Overdue follow-ups', value: loading ? '-' : String(overdue.length), hint: 'Need a call', tone: 'danger' as const },
    { key: 'hot', label: 'Hot', value: loading ? '-' : String(hot.length), hint: 'Need a move', tone: 'ok' as const },
    { key: 'visits', label: 'Visit stage', value: loading ? '-' : String(visits.length), hint: 'Planned or done', tone: 'default' as const },
    { key: 'booked', label: 'Booking / won', value: loading ? '-' : String(booked.length), hint: 'In this scope', tone: 'ok' as const },
  ];

  return (
    <div className="crm-page crm-page--wide">
      <nav className="crm-crumbs" aria-label="Breadcrumb">
        <span>Sales CRM</span>
        <span className="crm-crumbs__sep" aria-hidden="true">/</span>
        <span className="crm-crumbs__current">Dashboard</span>
      </nav>

      <div className="crm-hero">
        <div>
          <p className="crm-kicker">Dashboard · {CRM_ROLE_LABELS[crmRole]}</p>
          <h1 className="crm-title">What is moving today</h1>
          <p className="crm-sub">
            Hi {name}. {roleLine}
          </p>
        </div>
        <div className="crm-hero__actions">
          <Link to="/crm" className="crm-btn crm-btn--ghost">
            My Day
          </Link>
          <Link to="/crm/pipeline" className="crm-btn">
            Funnel
          </Link>
        </div>
      </div>

      {error ? (
        <p className="crm-banner crm-banner--warn" role="alert">
          {error}
        </p>
      ) : (
        <p className="crm-banner" role="note">
          Counts come from your scoped lead list. Not a company-wide dump.
        </p>
      )}

      <div className="crm-kpi-grid">
        {kpis.map((item) => (
          <article key={item.key} className={`crm-kpi crm-kpi--${item.tone}`}>
            <span>{item.label}</span>
            <strong>{item.value}</strong>
            <em>{item.hint}</em>
          </article>
        ))}
      </div>

      <div className="crm-dash-grid">
        <section className="crm-chart-card">
          <header className="crm-chart-card__head">
            <div>
              <h2>Pipeline funnel</h2>
              <p>Where your allowed leads sit</p>
            </div>
          </header>
          {funnel.length === 0 ? (
            <CrmEmpty title="No funnel yet" hint="When leads are in your scope, stages appear here." actionTo="/crm/leads" actionLabel="Open leads" />
          ) : (
            <div className="crm-funnel" role="list">
              {funnel.map((row, i) => {
                const next = funnel[i + 1];
                const drop = next && row.count ? Math.round(((row.count - next.count) / row.count) * 100) : null;
                return (
                  <div key={row.stage} className="crm-funnel__row" role="listitem">
                    <div className="crm-funnel__meta">
                      <span>{row.stage}</span>
                      <strong>{row.count}</strong>
                    </div>
                    <div className="crm-funnel__track" aria-hidden="true">
                      <div className="crm-funnel__fill" style={{ width: `${row.width}%` }} />
                    </div>
                    {drop != null ? <p className="crm-funnel__drop">{drop}% drop to next</p> : null}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="crm-chart-card">
          <header className="crm-chart-card__head">
            <div>
              <h2>Temperature mix</h2>
              <p>Heat in this scope</p>
            </div>
          </header>
          <div className="crm-chart-card__split">
            <div className="crm-chart-card__body crm-chart-card__body--donut">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={tempMix}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={48}
                    outerRadius={72}
                    paddingAngle={3}
                    stroke="#1c2027"
                    strokeWidth={2}
                  >
                    {tempMix.map((slice) => (
                      <Cell key={slice.name} fill={slice.color} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={CHART_TIP} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <ul className="crm-legend-list">
              {tempMix.map((slice) => {
                const total = tempMix.reduce((sum, x) => sum + x.value, 0) || 1;
                const share = Math.round((slice.value / total) * 100);
                return (
                  <li key={slice.name}>
                    <span className="crm-legend-list__dot" style={{ background: slice.color }} aria-hidden="true" />
                    <span>{slice.name}</span>
                    <strong>
                      {slice.value} · {share}%
                    </strong>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>

        <section className="crm-chart-card crm-chart-card--wide">
          <header className="crm-chart-card__head">
            <div>
              <h2>Projects in play</h2>
              <p>Mandates in your allowed set</p>
            </div>
            <Link to="/crm/settings" className="crm-chart-card__link">
              Project ticks
            </Link>
          </header>
          {projectPulse.length === 0 ? (
            <CrmEmpty
              title="No projects in this scope"
              hint="Tick mandates on People and access in Settings. Then counts land here."
              actionTo="/crm/settings"
              actionLabel="Open settings"
            />
          ) : (
            <div className="crm-pulse-grid">
              {projectPulse.map((p) => (
                <article key={p.name} className="crm-pulse">
                  <header>
                    <h3>{p.name}</h3>
                  </header>
                  <dl className="crm-pulse__stats">
                    <div>
                      <dt>Open</dt>
                      <dd>{p.open}</dd>
                    </div>
                    <div>
                      <dt>Hot</dt>
                      <dd>{p.hot}</dd>
                    </div>
                    <div>
                      <dt>Overdue</dt>
                      <dd>{p.overdue}</dd>
                    </div>
                  </dl>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

export default CrmDashboard;
