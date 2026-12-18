import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import Cookies from 'js-cookie';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import OpenInNewRoundedIcon from '@mui/icons-material/OpenInNewRounded';
import CallRoundedIcon from '@mui/icons-material/CallRounded';
import WhatsAppIcon from '@mui/icons-material/WhatsApp';
import { getLeads, getLinePeople, type GetLeadsParams, type LinePerson } from '../api/services';
import {
  CRM_ROLE_LABELS,
  crmHomeRoute,
  isCrmRole,
  stubCrmRoleFromUserType,
  type CrmRole,
  isLeadershipUserType,
} from './crmRoles';
import CrmEmpty from './CrmEmpty';
import AddLeadDialog from '../Pages/Leads/AddLeadDialog';
import { crmCanWrite } from './crmAccess';
import {
  formatCreatedAt,
  mapApiLeadToCrmRow,
  type CrmLeadRow,
  type CrmTemp,
} from './crmLeadRows';
import { isPhoneQuery, phoneNeedle } from './crmLeadSearch';

type FilterKey = 'all' | 'mine' | 'today' | 'overdue' | 'hot' | 'warm' | 'cold' | 'dead' | 'none';

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'mine', label: 'My leads' },
  { key: 'today', label: 'Today' },
  { key: 'overdue', label: 'Overdue' },
  { key: 'hot', label: 'Hot' },
  { key: 'warm', label: 'Warm' },
  { key: 'cold', label: 'Cold' },
  { key: 'dead', label: 'Dead' },
  { key: 'none', label: 'No follow-up' },
];

const FILTER_KEYS = new Set<string>(FILTERS.map((item) => item.key));
const PAGE_SIZE = 25;

function parseFilter(raw: string | null): FilterKey {
  if (raw && FILTER_KEYS.has(raw)) return raw as FilterKey;
  return 'all';
}

function leadFilterParams(filter: FilterKey): GetLeadsParams {
  switch (filter) {
    case 'mine':
      return { ownerId: 'me' };
    case 'today':
      return { followUp: 'today' };
    case 'overdue':
      return { followUp: 'overdue' };
    case 'none':
      return { followUp: 'none' };
    case 'hot':
    case 'warm':
    case 'cold':
    case 'dead':
      return { temperature: filter };
    default:
      return {};
  }
}

function currentCrmRole(): CrmRole {
  if (isLeadershipUserType(Cookies.get('user_type'))) return 'crm_admin';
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
 * Day 27: chips (my leads, today, overdue, hot, warm, cold, no follow-up) hit the API.
 * Day 28: next page loads from the server. Name search is server-side so the browser never holds every lead.
 */
const CrmLeads: React.FC = () => {
  const crmRole = currentCrmRole();
  const home = crmHomeRoute(crmRole);
  const homeLabel = home.includes('dashboard') ? 'Dashboard' : 'My Day';
  const ownOnly = crmRole === 'salesperson';
  // Day 34: walk-in, call-in or referral by hand, with source, partner and project.
  const navigate = useNavigate();
  const canAddLead = crmCanWrite('leads');
  const [addOpen, setAddOpen] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const query = searchParams.get('q') || '';
  const filter = parseFilter(searchParams.get('f'));
  const page = Math.max(1, Number(searchParams.get('p')) || 1);
  // Day 37: manager / team lead / CRM Admin can narrow the list to one person on their line.
  const person = ownOnly ? '' : searchParams.get('o') || '';
  const [people, setPeople] = useState<LinePerson[]>([]);
  useEffect(() => {
    if (ownOnly) return;
    let cancelled = false;
    getLinePeople()
      .then((list) => {
        if (!cancelled) setPeople(list);
      })
      .catch(() => {
        if (!cancelled) setPeople([]);
      });
    return () => {
      cancelled = true;
    };
  }, [ownOnly]);

  const [debouncedQuery, setDebouncedQuery] = useState(query);
  const [rows, setRows] = useState<CrmLeadRow[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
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
          page,
          limit: PAGE_SIZE,
          ...(phoneKey ? { phone: phoneKey } : {}),
          ...(nameQuery ? { q: nameQuery } : {}),
          ...(person ? { ownerId: person } : {}),
          ...leadFilterParams(filter),
        });
        if (cancelled) return;
        const leads = Array.isArray(data?.leads) ? data.leads : [];
        const mapped = leads
          .map((lead: unknown) =>
            mapApiLeadToCrmRow(lead as Parameters<typeof mapApiLeadToCrmRow>[0]),
          )
          .filter((row: CrmLeadRow | null): row is CrmLeadRow => Boolean(row));
        setRows(mapped);
        setTotalCount(Number(data?.totalCount) || mapped.length);
        setTotalPages(Math.max(1, Number(data?.totalPages) || 1));
      } catch {
        if (cancelled) return;
        setRows([]);
        setTotalCount(0);
        setTotalPages(1);
        setError('Could not load leads. Check you are signed in and try again.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [phoneKey, nameQuery, filter, page, person]);

  const patchParams = (edit: (next: URLSearchParams) => void) => {
    const nextParams = new URLSearchParams(searchParams);
    edit(nextParams);
    setSearchParams(nextParams, { replace: true });
  };

  const setQuery = (next: string) => {
    patchParams((nextParams) => {
      if (!next.trim()) nextParams.delete('q');
      else nextParams.set('q', next);
      nextParams.delete('p');
    });
  };

  const setFilterKey = (next: FilterKey) => {
    patchParams((nextParams) => {
      if (next === 'all') nextParams.delete('f');
      else nextParams.set('f', next);
      if (next === 'mine') nextParams.delete('o');
      nextParams.delete('p');
    });
  };

  const setPerson = (next: string) => {
    patchParams((nextParams) => {
      if (!next) nextParams.delete('o');
      else nextParams.set('o', next);
      if (nextParams.get('f') === 'mine') nextParams.delete('f');
      nextParams.delete('p');
    });
  };

  const setPage = (next: number) => {
    patchParams((nextParams) => {
      if (next <= 1) nextParams.delete('p');
      else nextParams.set('p', String(next));
    });
  };

  const rangeFrom = totalCount === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const rangeTo = Math.min(page * PAGE_SIZE, totalCount);
  const firstLoad = loading && rows.length === 0;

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
              ? 'Your leads. Tap a chip to load that set. Type a number to find one by phone.'
              : 'Desk-scoped leads. Tap a chip to load that set. Type a number to find one by phone.'}
          </p>
        </div>
        <div className="crm-hero__actions">
          {canAddLead ? (
            <button type="button" className="crm-btn" onClick={() => setAddOpen(true)}>
              Add lead
            </button>
          ) : null}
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
          Chips, search, and next page load from the server. The browser never holds every lead.
        </p>
      )}

      <div className="crm-leads-toolbar">
        <div className="crm-seg" role="group" aria-label="Filter leads">
          {FILTERS.map((item) => (
            <button
              key={item.key}
              type="button"
              className={`crm-seg__btn${filter === item.key ? ' is-on' : ''}`}
              onClick={() => setFilterKey(item.key)}
              disabled={firstLoad}
            >
              {item.label}
            </button>
          ))}
        </div>

        {!ownOnly && people.length > 1 ? (
          <label className="crm-leads-person">
            <span className="crm-sr">Show one person's leads</span>
            <select value={person} onChange={(e) => setPerson(e.target.value)} disabled={firstLoad}>
              <option value="">Everyone I can see</option>
              {people.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.isMe ? `${p.name} (me)` : p.name}
                </option>
              ))}
            </select>
          </label>
        ) : null}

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
          {loading && rows.length === 0 ? (
            'Loading leads…'
          ) : (
            <>
              Showing <strong>{rangeFrom}</strong>–<strong>{rangeTo}</strong> of{' '}
              <strong>{totalCount}</strong>
              {filter !== 'all' ? ` · ${FILTERS.find((item) => item.key === filter)?.label || filter}` : ''}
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
              {firstLoad ? (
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
                          : !debouncedQuery && filter === 'all'
                            ? 'No leads in your scope yet. New website enquiries land here when assigned.'
                            : phoneSearch
                              ? 'Try the last 10 digits, or clear search.'
                              : 'Clear search or tap another chip.'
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
          {firstLoad ? (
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
                    : !debouncedQuery && filter === 'all'
                      ? 'No leads in your scope yet. New website enquiries land here when assigned.'
                      : phoneSearch
                        ? 'Try the last 10 digits, or clear search.'
                        : 'Clear search or tap another chip.'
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

        {totalPages > 1 ? (
          <div className="crm-leads-pager" role="navigation" aria-label="Lead list pages">
            <button
              type="button"
              className="crm-btn crm-btn--ghost"
              disabled={page <= 1 || loading}
              onClick={() => setPage(page - 1)}
            >
              Previous
            </button>
            <span className="crm-leads-pager__status">
              Page {Math.min(page, totalPages)} of {totalPages}
            </span>
            <button
              type="button"
              className="crm-btn crm-btn--ghost"
              disabled={page >= totalPages || loading}
              onClick={() => setPage(page + 1)}
            >
              Next
            </button>
          </div>
        ) : null}
      </div>
      <AddLeadDialog
        open={addOpen}
        onClose={() => setAddOpen(false)}
        onCreated={(leadId) => navigate(`/crm/leads/${leadId}`)}
        ownerScope="crm"
      />
    </div>
  );
};

export default CrmLeads;
