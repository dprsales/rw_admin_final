import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Cookies from 'js-cookie';
import CallRoundedIcon from '@mui/icons-material/CallRounded';
import WhatsAppIcon from '@mui/icons-material/WhatsApp';
import OpenInNewRoundedIcon from '@mui/icons-material/OpenInNewRounded';
import {
  CRM_ROLE_LABELS,
  crmHomeBlurb,
  isCrmLeadership,
  isCrmRole,
  stubCrmRoleFromUserType,
  type CrmRole,
  isLeadershipUserType,
} from './crmRoles';
import CrmEmpty from './CrmEmpty';
import type { CrmLeadRow, CrmTemp } from './crmLeadRows';
import {
  bucketFresh,
  bucketHot,
  bucketOverdue,
  bucketToday,
  loadCrmDeskLeads,
} from './crmDeskLeads';

function currentCrmRole(): CrmRole {
  if (isLeadershipUserType(Cookies.get('user_type'))) return 'crm_admin';
  const stored = Cookies.get('crm_role');
  if (isCrmRole(stored)) return stored;
  return stubCrmRoleFromUserType(Cookies.get('user_type'));
}

function waLink(phone: string) {
  const digits = phone.replace(/\D/g, '');
  const withCountry = digits.length === 10 ? `91${digits}` : digits;
  return `https://wa.me/${withCountry}`;
}

function TempPill({ temperature }: { temperature: CrmTemp | null }) {
  if (!temperature) return <span className="crm-temp crm-temp--unset">Not set</span>;
  return <span className={`crm-temp crm-temp--${temperature}`}>{temperature}</span>;
}

function DayRow({ row }: { row: CrmLeadRow }) {
  const phone = row.phone.replace(/\D/g, '').slice(-10);
  return (
    <article className="crm-day-row">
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
          {row.source}
          <span className="crm-day-row__when"> · {row.followUp}</span>
        </p>
      </div>
      <div className="crm-day-row__actions">
        {phone ? (
          <a className="crm-btn crm-btn--ghost crm-btn--call" href={`tel:+91${phone}`}>
            <CallRoundedIcon fontSize="small" aria-hidden="true" />
            Call
          </a>
        ) : null}
        {phone ? (
          <a
            className="crm-btn crm-btn--ghost crm-btn--wa"
            href={waLink(row.phone)}
            target="_blank"
            rel="noreferrer"
          >
            <WhatsAppIcon fontSize="small" aria-hidden="true" />
            WhatsApp
          </a>
        ) : null}
        <Link to={`/crm/leads/${row.id}`} className="crm-btn crm-btn--soft crm-btn--open">
          <OpenInNewRoundedIcon fontSize="small" aria-hidden="true" />
          Open
        </Link>
      </div>
    </article>
  );
}

function DayPanel({
  title,
  count,
  rows,
  tone,
  emptyHint,
}: {
  title: string;
  count: number;
  rows: CrmLeadRow[];
  tone?: 'danger' | 'hot' | 'neutral';
  emptyHint: string;
}) {
  return (
    <section className={`crm-panel crm-panel--day${tone ? ` crm-panel--${tone}` : ''}`}>
      <div className="crm-panel__head crm-panel__head--split">
        <span>{title}</span>
        <span className="crm-panel__count">{count}</span>
      </div>
      {rows.length === 0 ? (
        <CrmEmpty
          title={`No ${title.toLowerCase()} right now`}
          hint={emptyHint}
          actionTo="/crm/leads"
          actionLabel="Open leads"
        />
      ) : (
        <div className="crm-day-list">
          {rows.map((row) => (
            <DayRow key={row.id} row={row} />
          ))}
        </div>
      )}
    </section>
  );
}

/**
 * My Day: overdue / today / hot / new from the same scoped GET /leads as the list.
 * Salesperson sees own book only. Manager sees their line. Admin sees org.
 */
const CrmHome: React.FC = () => {
  const crmRole = currentCrmRole();
  const name = (Cookies.get('user_name') || 'Team').trim();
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
          setError('Could not load your desk. Sign in again if this continues.');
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

  const overdueRows = bucketOverdue(rows);
  const todayRows = bucketToday(rows);
  const hotRows = bucketHot(rows);
  const freshRows = bucketFresh(rows);

  return (
    <div className="crm-page">
      <nav className="crm-crumbs" aria-label="Breadcrumb">
        <span>Sales CRM</span>
        <span className="crm-crumbs__sep" aria-hidden="true">/</span>
        <span className="crm-crumbs__current">My Day</span>
      </nav>

      <div className="crm-hero">
        <div>
          <p className="crm-kicker">My Day · {CRM_ROLE_LABELS[crmRole]}</p>
          <h1 className="crm-title">Today's desk</h1>
          <p className="crm-sub">
            Hi {name}. {crmHomeBlurb(crmRole)} Only your assigned leads
            {crmRole === 'salesperson' ? ' and projects' : ' (and your line, if you manage one)'}.
          </p>
        </div>
        <div className="crm-hero__actions">
          {isCrmLeadership(crmRole) && (
            <Link to="/crm/dashboard" className="crm-btn">
              Dashboard
            </Link>
          )}
          <Link to="/crm/leads" className={isCrmLeadership(crmRole) ? 'crm-btn crm-btn--ghost' : 'crm-btn'}>
            Open leads
          </Link>
          <Link to="/crm/pipeline" className="crm-btn crm-btn--soft">
            Pipeline
          </Link>
        </div>
      </div>

      {error ? (
        <p className="crm-banner crm-banner--warn" role="alert">
          {error}
        </p>
      ) : (
        <p className="crm-banner" role="note">
          {loading
            ? 'Loading your desk…'
            : 'These cards are your book only. Not the company list.'}
        </p>
      )}

      <div className="crm-stats">
        <div className="crm-stat crm-stat--danger">
          <span>Overdue</span>
          <strong>{loading ? '-' : overdueRows.length}</strong>
          <em>Missed follow-ups</em>
        </div>
        <div className="crm-stat">
          <span>Due today</span>
          <strong>{loading ? '-' : todayRows.length}</strong>
          <em>Next actions for today</em>
        </div>
        <div className="crm-stat crm-stat--hot">
          <span>Hot</span>
          <strong>{loading ? '-' : hotRows.length}</strong>
          <em>Need a move</em>
        </div>
        <div className="crm-stat">
          <span>New / unworked</span>
          <strong>{loading ? '-' : freshRows.length}</strong>
          <em>New Lead and Attempted</em>
        </div>
      </div>

      <div className="crm-day-grid">
        <DayPanel
          title="Overdue follow-ups"
          count={overdueRows.length}
          rows={overdueRows}
          tone="danger"
          emptyHint="Nothing overdue in your book. When a follow-up is missed, it lands here."
        />
        <DayPanel
          title="Due today"
          count={todayRows.length}
          rows={todayRows}
          emptyHint="No next actions timed for today. Open leads to set a follow-up."
        />
        <DayPanel
          title="Hot leads"
          count={hotRows.length}
          rows={hotRows}
          tone="hot"
          emptyHint="No hot leads in your book. Warm or cold still sit under Open leads."
        />
        <DayPanel
          title="New / not contacted"
          count={freshRows.length}
          rows={freshRows}
          emptyHint="No fresh unworked leads in your book."
        />
      </div>
    </div>
  );
};

export default CrmHome;
