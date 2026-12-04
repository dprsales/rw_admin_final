import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Cookies from 'js-cookie';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import OpenInNewRoundedIcon from '@mui/icons-material/OpenInNewRounded';
import CallRoundedIcon from '@mui/icons-material/CallRounded';
import WhatsAppIcon from '@mui/icons-material/WhatsApp';
import { getLeads } from '../api/services';
import {
  CRM_ROLE_LABELS,
  crmHomeRoute,
  isCrmRole,
  stubCrmRoleFromUserType,
  type CrmRole,
} from './crmRoles';
import CrmEmpty from './CrmEmpty';
import {
  formatCreatedAt,
  mapApiLeadToCrmRow,
  type CrmLeadRow,
  type CrmTemp,
} from './crmLeadRows';
import { isPhoneQuery, nameMatches, phoneNeedle } from './crmLeadSearch';

type FilterKey = 'all' | 'hot' | 'warm' | 'cold' | 'overdue';

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'hot', label: 'Hot' },
  { key: 'warm', label: 'Warm' },
  { key: 'cold', label: 'Cold' },
  { key: 'overdue', label: 'Overdue follow-up' },
];

function currentCrmRole(): CrmRole {
  const stored = Cookies.get('crm_role');
  if (isCrmRole(stored)) return stored;
  return stubCrmRoleFromUserType(Cookies.get('user_type'));
}

function ageLabel(days: number) {
  if (days <= 0) return 'Today';
  if (days === 1) return '1 day';
  return `${days} days`;
}

function telLink(phone: string) {
  const digits = phone.replace(/\D/g, '').slice(-10);
  if (digits.length < 10) return `tel:${phone}`;
  return `tel:+91${digits}`;
}

function waLink(phone: string) {
  const digits = phone.replace(/\D/g, '');
  const withCountry = digits.length === 10 ? `91${digits}` : digits;
  return `https://wa.me/${withCountry}`;
}

function TempPill({ temperature, label }: { temperature: CrmTemp | null; label: string }) {
  if (!temperature) {
    return <span className="crm-temp crm-temp--unset">{label}</span>;
  }
  return <span className={`crm-temp crm-temp--${temperature}`}>{label}</span>;
}

function FollowUpCell({ row }: { row: CrmLeadRow }) {
  const unset = row.followUp === 'Not set';
  const className = [
    'crm-leads__due',
    row.followUpDue ? 'is-due' : '',
    unset ? 'is-unset' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <span
      className={className}
      title={
        row.followUpAt
          ? new Date(row.followUpAt).toLocaleString()
          : 'No next follow-up on this lead'
      }
    >
      {row.followUpDue && !unset ? `Overdue · ${row.followUp}` : row.followUp}
    </span>
  );
}

function AgeCell({ row }: { row: CrmLeadRow }) {
  const created = formatCreatedAt(row.createdAt);
  return (
    <span className="crm-leads__age" title={created ? `Created ${created}` : 'Created date unknown'}>
      {ageLabel(row.ageDays)}
    </span>
  );
}

/**
 * Day 24: live API list.
 * Day 25: columns show real stage, temperature, source, next follow-up, and age from the API.
 * Day 26: typing a number searches the server by phone. Name search still works on the loaded list.
 */
const CrmLeads: React.FC = () => {
  const crmRole = currentCrmRole();
  const home = crmHomeRoute(crmRole);
  const homeLabel = home.includes('dashboard') ? 'Dashboard' : 'My Day';
  const ownOnly = crmRole === 'salesperson';
  const [searchParams, setSearchParams] = useSearchParams();
  const query = searchParams.get('q') || '';

  const [filter, setFilter] = useState<FilterKey>('all');
  const [debouncedQuery, setDebouncedQuery] = useState(query);
  const [rowsAll, setRowsAll] = useState<CrmLeadRow[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(query), 300);
    return () => window.clearTimeout(timer);
  }, [query]);

  const phoneKey = isPhoneQuery(debouncedQuery) ? phoneNeedle(debouncedQuery) : '';
  const phoneSearch = Boolean(phoneKey);
  const nameQuery = phoneSearch ? '' : debouncedQuery.trim();

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const data = await getLeads({
          page: 1,
          limit: 50,
          ...(phoneKey ? { phone: phoneKey } : {}),
        });
        if (cancelled) return;
        const leads = Array.isArray(data?.leads) ? data.leads : [];
        const mapped = leads
          .map((lead: unknown) =>
            mapApiLeadToCrmRow(lead as Parameters<typeof mapApiLeadToCrmRow>[0]),
          )
          .filter((row: CrmLeadRow | null): row is CrmLeadRow => Boolean(row));
        setRowsAll(mapped);
        setTotalCount(Number(data?.totalCount) || mapped.length);
      } catch {
        if (cancelled) return;
        setRowsAll([]);
        setTotalCount(0);
        setError('Could not load leads. Check you are signed in and try again.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [phoneKey]);

  const rows = useMemo(() => {
    return rowsAll.filter((row) => {
      if (filter === 'hot' && row.temperature !== 'hot') return false;
      if (filter === 'warm' && row.temperature !== 'warm') return false;
      if (filter === 'cold' && row.temperature !== 'cold') return false;
      if (filter === 'overdue' && !row.followUpDue) return false;
      if (!nameQuery) return true;
      return (
        nameMatches(row.name, nameQuery) ||
        nameMatches(row.project, nameQuery) ||
        nameMatches(row.stage, nameQuery) ||
        nameMatches(row.source, nameQuery)
      );
    });
  }, [rowsAll, filter, nameQuery]);

  const setQuery = (next: string) => {
    const trimmed = next;
    if (!trimmed.trim()) {
      setSearchParams({}, { replace: true });
      return;
    }
    setSearchParams({ q: trimmed }, { replace: true });
  };

  return (
    <div className="crm-page crm-page--wide">
      <nav className="crm-crumbs" aria-label="Breadcrumb">
        <Link to={home}>{homeLabel}</Link>
        <span className="crm-crumbs__sep" aria-hidden="true">
          /
        </span>
        <span className="crm-crumbs__current">Leads</span>
      </nav>

      <div className="crm-hero">
        <div>
          <p className="crm-kicker">Leads · {CRM_ROLE_LABELS[crmRole]}</p>
          <h1 className="crm-title">Lead list</h1>
          <p className="crm-sub">
            {ownOnly
              ? 'Your leads. Type a number to find one by phone. Name search still works.'
              : 'Desk-scoped leads. Type a number to find one by phone. Name search still works.'}
          </p>
        </div>
        <div className="crm-hero__actions">
          <button type="button" className="crm-btn" disabled title="Hand-create is Day 34">
            Add lead
          </button>
          <Link to="/crm" className="crm-btn crm-btn--ghost">
            My Day
          </Link>
        </div>
      </div>

      {error ? (
        <p className="crm-banner crm-banner--warn" role="alert">
          {error}
        </p>
      ) : (
        <p className="crm-banner" role="note">
          Type a phone number to search the server. Name still filters this list. Temperature chips
          stay on the loaded rows until Day 27.
        </p>
      )}

      <div className="crm-leads-toolbar">
        <div className="crm-seg" role="group" aria-label="Filter leads">
          {FILTERS.map((item) => (
            <button
              key={item.key}
              type="button"
              className={`crm-seg__btn${filter === item.key ? ' is-on' : ''}`}
              onClick={() => setFilter(item.key)}
              disabled={loading}
            >
              {item.label}
            </button>
          ))}
        </div>

        <label className="crm-leads-search">
          <span className="crm-sr">Search by phone or name</span>
          <SearchRoundedIcon className="crm-leads-search__ico" fontSize="small" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search phone or name"
            inputMode="search"
            autoComplete="off"
            disabled={loading && !query}
          />
        </label>
      </div>

      <div className="crm-leads-meta">
        <span>
          {loading ? (
            'Loading leads…'
          ) : (
            <>
              Showing <strong>{rows.length}</strong>
              {query || filter !== 'all' ? <> of {rowsAll.length} loaded</> : null}
              {totalCount > rowsAll.length ? ` · ${totalCount} total on server` : null}
              {ownOnly ? ' · own only' : ''}
            </>
          )}
        </span>
      </div>

      <div className="crm-panel crm-leads-panel">
        <div className="crm-leads-table-wrap">
          <table className="crm-leads-table">
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col">Project</th>
                <th scope="col">Temp</th>
                <th scope="col">Stage</th>
                <th scope="col">Source</th>
                <th scope="col">Next follow-up</th>
                <th scope="col">Age</th>
                <th scope="col">
                  <span className="crm-sr">Open</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} className="crm-leads-empty">
                    <CrmEmpty title="Loading leads" hint="Fetching your desk list from the API." />
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="crm-leads-empty">
                    <CrmEmpty
                      title={
                        error
                          ? 'Leads unavailable'
                          : phoneSearch
                            ? 'No lead with that number'
                            : 'No leads match'
                      }
                      hint={
                        error
                          ? 'Sign in again or retry after the API is up.'
                          : rowsAll.length === 0 && !debouncedQuery
                            ? 'No leads in your scope yet. New website enquiries land here when assigned.'
                            : phoneSearch
                              ? 'Try the last 10 digits, or clear search.'
                              : 'Clear search or switch the temperature / overdue chip.'
                      }
                      actionTo="/crm"
                      actionLabel="Back to My Day"
                    />
                  </td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <div className="crm-leads__who">
                        <span className="crm-leads__name">{row.name}</span>
                        <span className="crm-leads__phone">{row.phone || 'No phone'}</span>
                      </div>
                    </td>
                    <td>
                      <span className={row.project === 'Unassigned' ? 'crm-leads__muted' : undefined}>
                        {row.project}
                      </span>
                    </td>
                    <td>
                      <TempPill temperature={row.temperature} label={row.temperatureLabel} />
                    </td>
                    <td>
                      <span
                        className={`crm-leads__stage${row.stage === 'Not set' ? ' is-unset' : ''}`}
                        title={row.stageKey || 'No stage on this lead'}
                      >
                        {row.stage}
                      </span>
                    </td>
                    <td>
                      <span className={row.source === 'Not set' ? 'crm-leads__muted' : undefined}>
                        {row.source}
                      </span>
                    </td>
                    <td>
                      <FollowUpCell row={row} />
                    </td>
                    <td>
                      <AgeCell row={row} />
                    </td>
                    <td>
                      <Link to={`/crm/leads/${row.id}`} className="crm-btn crm-btn--soft crm-btn--open">
                        <OpenInNewRoundedIcon fontSize="small" aria-hidden="true" />
                        Open
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <ul className="crm-leads-cards" aria-label="Leads on phone">
          {loading ? (
            <li className="crm-leads-empty">
              <CrmEmpty title="Loading leads" hint="Fetching your desk list from the API." />
            </li>
          ) : rows.length === 0 ? (
            <li className="crm-leads-empty">
              <CrmEmpty
                title={
                  error
                    ? 'Leads unavailable'
                    : phoneSearch
                      ? 'No lead with that number'
                      : 'No leads match'
                }
                hint={
                  error
                    ? 'Sign in again or retry after the API is up.'
                    : rowsAll.length === 0 && !debouncedQuery
                      ? 'No leads in your scope yet. New website enquiries land here when assigned.'
                      : phoneSearch
                        ? 'Try the last 10 digits, or clear search.'
                        : 'Clear search or switch the temperature / overdue chip.'
                }
                actionTo="/crm"
                actionLabel="Back to My Day"
              />
            </li>
          ) : (
            rows.map((row) => (
              <li key={row.id} className="crm-leads-card">
                <div className="crm-leads-card__top">
                  <div>
                    <p className="crm-leads__name">{row.name}</p>
                    <p className="crm-leads__phone">{row.phone || 'No phone'}</p>
                  </div>
                  <TempPill temperature={row.temperature} label={row.temperatureLabel} />
                </div>
                <p className="crm-leads-card__meta">
                  {row.project}
                  <span aria-hidden="true"> · </span>
                  {row.stage}
                  <span aria-hidden="true"> · </span>
                  {row.source}
                </p>
                <p className="crm-leads-card__meta">
                  Follow-up: <FollowUpCell row={row} />
                  <span aria-hidden="true"> · </span>
                  Age <AgeCell row={row} />
                </p>
                <div className="crm-leads-card__actions">
                  {row.phone ? (
                    <a className="crm-btn crm-btn--ghost crm-btn--call" href={telLink(row.phone)}>
                      <CallRoundedIcon fontSize="small" aria-hidden="true" />
                      Call
                    </a>
                  ) : null}
                  {row.phone ? (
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
              </li>
            ))
          )}
        </ul>
      </div>
    </div>
  );
};

export default CrmLeads;
