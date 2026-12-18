import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Cookies from 'js-cookie';
import CallRoundedIcon from '@mui/icons-material/CallRounded';
import WhatsAppIcon from '@mui/icons-material/WhatsApp';
import OpenInNewRoundedIcon from '@mui/icons-material/OpenInNewRounded';
import {
  CRM_ROLE_LABELS,
  isCrmLeadership,
  isCrmRole,
  stubCrmRoleFromUserType,
  type CrmRole,
  isLeadershipUserType,
} from './crmRoles';
import type { CrmLeadRow, CrmTemp } from './crmLeadRows';
import { loadCrmBucket } from './crmDeskLeads';
import type { GetLeadsParams } from '../api/services';

type Bucket = { rows: CrmLeadRow[]; total: number };
const EMPTY_BUCKET: Bucket = { rows: [], total: 0 };
// My Day is always the person's own assigned leads (every seat). Team and desk views live on
// Dashboard and Leads.
const MINE: GetLeadsParams = { ownerId: 'me' };
const BUCKETS: Record<'overdue' | 'today' | 'hot' | 'fresh', GetLeadsParams> = {
  overdue: { ...MINE, followUp: 'overdue' },
  today: { ...MINE, followUp: 'today' },
  hot: { ...MINE, temperature: 'hot' },
  fresh: { ...MINE, stage: 'new_lead,attempted_contact' },
};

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
  bucket,
  tone,
  emptyHint,
  seeAll,
  loading,
}: {
  title: string;
  bucket: Bucket;
  tone?: 'danger' | 'hot' | 'neutral';
  emptyHint: string;
  seeAll: string;
  loading: boolean;
}) {
  return (
    <section className={`crm-dsh-card crm-day-card${tone ? ` crm-day-card--${tone}` : ''}`}>
      <header className="crm-dsh-card__head">
        <div>
          <h2>{title}</h2>
        </div>
        {loading ? null : <span className="crm-pipe__count">{bucket.total}</span>}
      </header>
      {loading ? (
        <div className="crm-skel crm-dsh-card__skel crm-day-card__skel" aria-label="Loading" />
      ) : bucket.rows.length === 0 ? (
        <p className="crm-dsh-empty">{emptyHint}</p>
      ) : (
        <div className="crm-day-list">
          {bucket.rows.map((row) => (
            <DayRow key={row.id} row={row} />
          ))}
          {bucket.total > bucket.rows.length ? (
            <Link to={seeAll} className="crm-day-list__more">
              See all {bucket.total}
            </Link>
          ) : null}
        </div>
      )}
    </section>
  );
}

/**
 * My Day: overdue / today / hot / not contacted, always the person's own assigned leads.
 * Each card's number is the server total; the card shows the first few with "See all".
 */
const CrmHome: React.FC = () => {
  const crmRole = currentCrmRole();
  const name = (Cookies.get('user_name') || 'Team').trim();
  const [buckets, setBuckets] = useState<Record<keyof typeof BUCKETS, Bucket>>({
    overdue: EMPTY_BUCKET,
    today: EMPTY_BUCKET,
    hot: EMPTY_BUCKET,
    fresh: EMPTY_BUCKET,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const [overdue, today, hot, fresh] = await Promise.all([
          loadCrmBucket(BUCKETS.overdue),
          loadCrmBucket(BUCKETS.today),
          loadCrmBucket(BUCKETS.hot),
          loadCrmBucket(BUCKETS.fresh),
        ]);
        if (!cancelled) setBuckets({ overdue, today, hot, fresh });
      } catch {
        if (!cancelled) setError('Could not load your day. Sign in again if this continues.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const stat = (b: Bucket) =>
    loading ? (
      <span className="crm-skel crm-dsh-tile__skel" aria-label="Loading" />
    ) : (
      <span className="crm-dsh-tile__value">{b.total.toLocaleString('en-IN')}</span>
    );

  return (
    <div className="crm-page crm-dsh">
      <header className="crm-dsh__head">
        <div className="crm-dsh__intro">
          <p className="crm-kicker">My Day · {CRM_ROLE_LABELS[crmRole]}</p>
          <h1 className="crm-title">Today</h1>
          <p className="crm-sub">
            Hi {name}. These are the leads assigned to you, most urgent first.
            {isCrmLeadership(crmRole) ? ' Your team and the whole desk are on Dashboard.' : ''}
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

      {error ? (
        <p className="crm-banner crm-banner--warn" role="alert">
          {error}
        </p>
      ) : null}

      <section className="crm-dsh__tiles crm-dsh__tiles--4" aria-label="Your numbers today">
        {[
          {
            key: 'overdue',
            label: 'Overdue',
            hint: 'Date passed',
            to: '/crm/leads?f=overdue&o=me',
            tone: ' crm-dsh-tile--alert',
            b: buckets.overdue,
          },
          {
            key: 'today',
            label: 'Due today',
            hint: 'Set for today',
            to: '/crm/leads?f=today&o=me',
            tone: '',
            b: buckets.today,
          },
          {
            key: 'hot',
            label: 'Hot',
            hint: 'Ready to move',
            to: '/crm/leads?f=hot&o=me',
            tone: '',
            b: buckets.hot,
          },
          {
            key: 'fresh',
            label: 'Not contacted',
            hint: 'Not reached yet',
            to: '/crm/leads?f=fresh&o=me',
            tone: '',
            b: buckets.fresh,
          },
        ].map((tile) => (
          <Link key={tile.key} to={tile.to} className={`crm-dsh-tile${tile.tone}`}>
            <span className="crm-dsh-tile__label">{tile.label}</span>
            {stat(tile.b)}
            <span className="crm-dsh-tile__hint">{tile.hint}</span>
          </Link>
        ))}
      </section>

      <div className="crm-dsh__grid crm-day-cards">
        <DayPanel
          title="Overdue follow-ups"
          bucket={buckets.overdue}
          loading={loading}
          seeAll="/crm/leads?f=overdue&o=me"
          tone="danger"
          emptyHint="Nothing overdue. A lead lands here when its follow-up date passes."
        />
        <DayPanel
          title="Due today"
          bucket={buckets.today}
          loading={loading}
          seeAll="/crm/leads?f=today&o=me"
          emptyHint="No follow-ups set for today."
        />
        <DayPanel
          title="Hot leads"
          bucket={buckets.hot}
          loading={loading}
          seeAll="/crm/leads?f=hot&o=me"
          tone="hot"
          emptyHint="No hot leads assigned to you right now."
        />
        <DayPanel
          title="Not contacted"
          bucket={buckets.fresh}
          loading={loading}
          seeAll="/crm/leads?f=fresh&o=me"
          emptyHint="No new leads waiting for a first call."
        />
      </div>
    </div>
  );
};

export default CrmHome;
