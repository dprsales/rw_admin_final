import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { getLeadChanges, type LeadChangeRow } from '../api/services';
import DateField from '../Components/Inputs/DateField';
import {
  CRM_SOURCE_LABEL,
  NEXT_ACTION_OPTIONS,
  STAGE_LABEL,
  TEMPERATURE_LABEL,
} from '../Pages/Leads/Leads';
import { isSuperAdmin } from './crmAccess';
import { CALL_OUTCOMES } from './CrmLeadWork';
import CrmEmpty from './CrmEmpty';
import CrmSelect from './CrmSelect';

const FIELD: Record<string, string> = {
  name: 'Name',
  phoneNumber: 'Phone',
  email: 'Email',
  stage: 'Stage',
  status: 'Status',
  temperature: 'Temperature',
  ownerId: 'Owner',
  projectId: 'Project link',
  projectName: 'Project',
  nextFollowUpAt: 'Follow-up',
  nextAction: 'Next action',
  lostReason: 'Lost reason',
  budget: 'Budget',
  configuration: 'Configuration',
  loan: 'Loan',
  purpose: 'Purpose',
  decisionMaker: 'Decision maker',
  marketingConsent: 'Marketing consent',
  doNotCall: 'Do not call',
  ndncNote: 'Do not call note',
  crmSource: 'Source',
  sourceLabel: 'Source name',
  channelPartnerId: 'Channel partner link',
  type: 'Form type',
  formTrack: 'Service',
  recommendedService: 'Suggested service',
  message: 'Message',
  note: 'Note',
};

const KIND: Record<string, string> = {
  lead_added: 'added lead',
  lead_changed: 'changed',
  lead_deleted: 'deleted lead',
  note_added: 'wrote a note on',
  note_edited: 'edited a note on',
  note_deleted: 'deleted a note on',
  call_logged: 'logged a call with',
  file_added: 'added a file to',
};

const NEXT: Record<string, string> = Object.fromEntries(
  NEXT_ACTION_OPTIONS.map((o) => [o.value, o.label]),
);
const OUTCOME: Record<string, string> = Object.fromEntries(
  CALL_OUTCOMES.map((o) => [o.value, o.label]),
);

/** "brief.brandName" reads as "Brief: brand name". */
function fieldText(field: string) {
  if (FIELD[field]) return FIELD[field];
  const words = field
    .replace(/^brief\./, '')
    .replace(/([A-Z])/g, ' $1')
    .toLowerCase();
  return field.startsWith('brief.') ? `Brief: ${words}` : words;
}

function valueText(field: string, value: unknown): string {
  if (value === null || value === undefined || value === '') return 'empty';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (field === 'nextFollowUpAt') {
    return new Date(String(value)).toLocaleString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      timeZone: 'Asia/Kolkata',
    });
  }
  const text = String(value);
  if (field === 'stage') return STAGE_LABEL[text] || text;
  if (field === 'temperature') return TEMPERATURE_LABEL[text] || text;
  if (field === 'crmSource') return CRM_SOURCE_LABEL[text] || text;
  if (field === 'nextAction') return NEXT[text] || text;
  if (Array.isArray(value)) return value.map(String).join(', ');
  if (typeof value === 'object') return JSON.stringify(value);
  return text;
}

/** Ids mean nothing on screen: hide a link id when the readable name changed with it. */
const shownChanges = (row: LeadChangeRow) =>
  row.kind === 'lead_deleted'
    ? []
    : row.changes.filter(
        (c) => c.field !== 'projectId' || !row.changes.some((x) => x.field === 'projectName'),
      );

const dayOf = (at: string) =>
  new Date(at).toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  });

const ChangeRows: React.FC<{ rows: LeadChangeRow[]; onLead?: boolean }> = ({ rows, onLead }) => {
  const days: { day: string; rows: LeadChangeRow[] }[] = [];
  rows.forEach((row) => {
    const day = dayOf(row.at);
    const last = days[days.length - 1];
    if (last?.day === day) last.rows.push(row);
    else days.push({ day, rows: [row] });
  });
  return (
    <div className="crm-log">
      {days.map((d) => (
        <React.Fragment key={d.day}>
          <h3 className="crm-log-day">{d.day}</h3>
          <ol>
            {d.rows.map((row) => {
              const lead = row.leadName || row.leadPhone || 'a lead';
              const gone = row.kind === 'lead_deleted';
              const changes = shownChanges(row);
              const [outcome, ...rest] = row.text.split(': ');
              const text =
                row.kind === 'call_logged'
                  ? [OUTCOME[outcome] || outcome, rest.join(': ')].filter(Boolean).join('. ')
                  : row.text;
              return (
                <li key={row._id} className="crm-log-row">
                  <time dateTime={row.at}>
                    {new Date(row.at).toLocaleTimeString('en-IN', {
                      hour: 'numeric',
                      minute: '2-digit',
                      timeZone: 'Asia/Kolkata',
                    })}
                  </time>
                  <span className={`crm-log-who${row.personId ? '' : ' is-system'}`}>
                    {row.personName}
                  </span>
                  <div className="crm-log-what">
                    <p>
                      <span className={/deleted/.test(row.kind) ? 'is-deleted' : undefined}>
                        {KIND[row.kind] || row.kind}
                      </span>{' '}
                      {onLead ? (
                        'this lead'
                      ) : gone ? (
                        <strong>
                          {lead}
                          {row.leadPhone && row.leadName ? `, ${row.leadPhone}` : ''}
                        </strong>
                      ) : (
                        <Link to={`/crm/leads/${row.leadId}`}>{lead}</Link>
                      )}
                    </p>
                    {changes.length ? (
                      <dl>
                        {changes.map((c) => (
                          <React.Fragment key={c.field}>
                            <dt>{fieldText(c.field)}</dt>
                            <dd>
                              <s>{valueText(c.field, c.from)}</s>
                              <span aria-label="changed to">→</span>
                              {valueText(c.field, c.to)}
                            </dd>
                          </React.Fragment>
                        ))}
                      </dl>
                    ) : null}
                    {text ? <p className="crm-log-quote">{text}</p> : null}
                  </div>
                </li>
              );
            })}
          </ol>
        </React.Fragment>
      ))}
    </div>
  );
};

const Pager: React.FC<{ page: number; pages: number; busy: boolean; go: (n: number) => void }> = ({
  page,
  pages,
  busy,
  go,
}) =>
  pages > 1 ? (
    <div className="crm-leads-pager" role="navigation" aria-label="Change log pages">
      <button
        type="button"
        className="crm-btn crm-btn--ghost"
        disabled={page <= 1 || busy}
        onClick={() => go(page - 1)}
      >
        Newer
      </button>
      <span className="crm-leads-pager__status">
        Page {page} of {pages}
      </span>
      <button
        type="button"
        className="crm-btn crm-btn--ghost"
        disabled={page >= pages || busy}
        onClick={() => go(page + 1)}
      >
        Older
      </button>
    </div>
  ) : null;

/** The same history on one lead's page, for super admin. Loads only when opened. */
export const LeadChangeHistory: React.FC<{ leadId: string }> = ({ leadId }) => {
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(1);
  const log = useQuery({
    queryKey: ['lead-changes', { leadId, page }],
    queryFn: () => getLeadChanges({ leadId, page }),
    enabled: open && isSuperAdmin(),
    placeholderData: keepPreviousData,
  });
  if (!isSuperAdmin()) return null;
  return (
    <section className="crm-dsh-card crm-log-card" aria-labelledby="lead-changes">
      <header className="crm-dsh-card__head">
        <div>
          <h2 id="lead-changes">Change history</h2>
          <p>Who changed what on this lead. Only super admin sees this.</p>
        </div>
        <button
          type="button"
          className="crm-btn crm-btn--ghost"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {open ? 'Hide' : 'Show'}
        </button>
      </header>
      {!open ? null : log.isError ? (
        <p className="crm-dsh-empty" role="alert">
          Could not load the history. Close it and try again.
        </p>
      ) : !log.data ? (
        <div className="crm-skel crm-ld-skel" role="status" aria-label="Loading" />
      ) : log.data.rows.length === 0 ? (
        <p className="crm-dsh-empty">No change recorded since the log was switched on.</p>
      ) : (
        <>
          <ChangeRows rows={log.data.rows} onLead />
          <Pager page={log.data.page} pages={log.data.totalPages} busy={log.isFetching} go={setPage} />
        </>
      )}
    </section>
  );
};

/** Super admin only (the server refuses everyone else). Nothing here can be edited or deleted. */
const CrmChangeLog: React.FC = () => {
  const allowed = isSuperAdmin();
  const [params, setParams] = useSearchParams();
  const get = (k: string) => params.get(k) || '';
  const set = (patch: Record<string, string>) => {
    const next = new URLSearchParams(params);
    next.delete('p');
    Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    setParams(next, { replace: true });
  };
  const [typed, setTyped] = useState(get('q'));
  useEffect(() => {
    if (typed.trim() === get('q')) return;
    const timer = window.setTimeout(() => set({ q: typed.trim() }), 350);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [typed]);

  const filters = {
    person: get('person') || undefined,
    kind: get('kind') || undefined,
    from: get('from') || undefined,
    to: get('to') || undefined,
    q: get('q') || undefined,
    page: Number(get('p')) || 1,
  };
  const log = useQuery({
    queryKey: ['lead-changes', filters],
    queryFn: () => getLeadChanges(filters),
    enabled: allowed,
    placeholderData: keepPreviousData,
    retry: 1,
  });
  const filtered = ['person', 'kind', 'from', 'to', 'q'].some((k) => get(k));

  if (!allowed) {
    return (
      <div className="crm-page">
        <CrmEmpty
          title="Only super admin can open the change log"
          hint="Ask a super admin if you need to know who changed a lead."
          actionTo="/crm/leads"
          actionLabel="Back to leads"
        />
      </div>
    );
  }

  return (
    <div className="crm-page crm-page--wide crm-dsh">
      <header className="crm-dsh__head">
        <div className="crm-dsh__intro">
          <h1 className="crm-title">Change log</h1>
          <p className="crm-sub">
            Who did what on every lead, newest first. Nobody can edit or delete these lines.
          </p>
        </div>
      </header>

      <div className="crm-log-filters">
        <input
          type="search"
          className="crm-log-search"
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          placeholder="Lead name or phone"
          aria-label="Lead name or phone"
        />
        <CrmSelect
          ariaLabel="Person"
          value={get('person')}
          onChange={(person) => set({ person })}
          options={[
            { value: '', label: 'Everyone' },
            { value: 'system', label: 'System (forms, ads, WhatsApp)' },
            ...(log.data?.people || []).map((p) => ({ value: p._id, label: p.name })),
          ]}
        />
        <CrmSelect
          ariaLabel="Type of change"
          value={get('kind')}
          onChange={(kind) => set({ kind })}
          options={[
            { value: '', label: 'Every change' },
            { value: 'lead_changed', label: 'Lead details changed' },
            { value: 'lead_added', label: 'Leads added' },
            { value: 'deleted', label: 'Anything deleted' },
            { value: 'call_logged', label: 'Calls' },
            { value: 'note_added', label: 'Notes written' },
            { value: 'note_edited', label: 'Notes edited' },
            { value: 'file_added', label: 'Files added' },
          ]}
        />
        <DateField
          tone="crm"
          size="small"
          label="From"
          value={get('from')}
          max={get('to') || undefined}
          disableFuture
          onChange={(from) => set({ from })}
        />
        <DateField
          tone="crm"
          size="small"
          label="To"
          value={get('to')}
          min={get('from') || undefined}
          disableFuture
          onChange={(to) => set({ to })}
        />
        <button
          type="button"
          className="crm-btn crm-btn--ghost"
          disabled={!filtered}
          onClick={() => {
            setTyped('');
            setParams(new URLSearchParams(), { replace: true });
          }}
        >
          Reset
        </button>
      </div>

      {log.isError ? (
        <p className="crm-banner crm-banner--warn" role="alert">
          Could not load the change log. Check your connection and try again.
        </p>
      ) : null}

      <section className="crm-dsh-card" aria-label="Changes" aria-busy={log.isFetching}>
        {!log.data ? (
          log.isError ? null : (
            <div className="crm-skel crm-ld-skel is-tall" role="status" aria-label="Loading" />
          )
        ) : log.data.rows.length === 0 ? (
          <CrmEmpty
            title={filtered ? 'No change matches' : 'Nothing recorded yet'}
            hint={
              filtered
                ? 'Try other dates, another person, or Reset.'
                : 'The next change anyone makes on a lead shows here. Earlier changes were not recorded.'
            }
          />
        ) : (
          <>
            <ChangeRows rows={log.data.rows} />
            <Pager
              page={log.data.page}
              pages={log.data.totalPages}
              busy={log.isFetching}
              go={(n) => set({ p: String(n) })}
            />
          </>
        )}
      </section>
    </div>
  );
};

export default CrmChangeLog;
