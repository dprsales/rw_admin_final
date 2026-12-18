import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Cookies from 'js-cookie';
import { useQuery } from '@tanstack/react-query';
import CallRoundedIcon from '@mui/icons-material/CallRounded';
import WhatsAppIcon from '@mui/icons-material/WhatsApp';
import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded';
import { getLeadDetails } from '../api/services';
import {
  CRM_ROLE_LABELS,
  crmHomeRoute,
  isCrmRole,
  stubCrmRoleFromUserType,
  type CrmRole,
  isLeadershipUserType,
} from './crmRoles';
import CrmEmpty from './CrmEmpty';
import { formatCreatedAt, mapApiLeadToCrmRow, type CrmTemp } from './crmLeadRows';
import { leadFormAnswers, leadVisitorMessage } from '../utils/leadAnswers';
import {
  LeadTimelinePanel,
  RequirementConsentCard,
  WorkingFieldsCard,
  AssignOwnerCard,
  type LeadWorkFields,
} from './CrmLeadWork';
import { crmCanWrite } from './crmAccess';

const OUTCOMES = [
  'Connected',
  'No answer',
  'Busy',
  'Wrong number',
  'Callback later',
  'Not interested',
] as const;

/** What GET /leads/:id sends back (Day 29 adds ownerName + ownedByMe; Days 30 to 33 the work fields). */
type ApiLeadDetail = LeadWorkFields & {
  _id: string;
  name?: string;
  email?: string;
  phoneNumber?: string;
  projectName?: string;
  temperature?: string;
  stage?: string;
  crmSource?: string;
  source?: string;
  nextFollowUpAt?: string;
  createdAt?: string;
  message?: string;
  formAnswers?: Record<string, unknown>;
  formTrack?: string;
  company?: string;
  visitorType?: string;
  challenge?: string;
  challengeNote?: string;
  goal?: string;
  ownerId?: string | null;
  ownerName?: string | null;
  ownedByMe?: boolean;
};

/** Funnel colour on the stage chip, same meaning as admin Leads. */
const STAGE_TONE: Record<string, string> = {
  new_lead: 'blue',
  attempted_contact: 'amber',
  connected: 'violet',
  qualified: 'violet',
  site_visit_planned: 'teal',
  site_visit_done: 'teal',
  negotiation: 'violet',
  booking_token: 'gold',
  won_booked: 'green',
  lost: 'red',
  nurture: 'grey',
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

function telLink(phone: string) {
  const digits = phone.replace(/\D/g, '').slice(-10);
  if (digits.length < 10) return `tel:${phone}`;
  return `tel:+91${digits}`;
}

function ageLabel(days: number) {
  if (days <= 0) return 'Today';
  if (days === 1) return '1 day';
  return `${days} days`;
}

/** Import / sheet rows get a placeholder email; never show it as real. */
function realEmail(email?: string): string {
  const value = String(email || '').trim();
  if (!value) return '';
  if (/@no-email\.invalid$/i.test(value)) return '';
  if (/^(import|sheet|desk)\+/i.test(value)) return '';
  return value;
}

function TempPill({ temperature, label }: { temperature: CrmTemp | null; label: string }) {
  if (!temperature) return <span className="crm-temp crm-temp--unset">{label}</span>;
  return <span className={`crm-temp crm-temp--${temperature}`}>{label}</span>;
}

function httpStatus(error: unknown): number | undefined {
  return (error as { response?: { status?: number } })?.response?.status;
}

function Crumbs({ home, homeLabel, current }: { home: string; homeLabel: string; current: string }) {
  return (
    <nav className="crm-crumbs" aria-label="Breadcrumb">
      <Link to={home}>{homeLabel}</Link>
      <span className="crm-crumbs__sep" aria-hidden="true">/</span>
      <Link to="/crm/leads">Leads</Link>
      <span className="crm-crumbs__sep" aria-hidden="true">/</span>
      <span className="crm-crumbs__current">{current}</span>
    </nav>
  );
}

/**
 * Day 19: Lead detail layout with Call (tel:) and WhatsApp. No Outpero on this desk.
 * Day 29: header is live from GET /leads/:id (name, phone, email, project, owner, stage,
 * temperature, source, follow-up, age). The API decides who may open the lead.
 * Visitor message and form answers are live too.
 * Days 30 to 33: requirement + consent card with Do not call (blocks Call and WhatsApp),
 * timeline, notes with @mentions and files, and editing stage, temperature and follow-up.
 * Outcome save wires on Day 39.
 */
const CALL_OUTCOME_LIVE = false;

const CrmLeadDetail: React.FC = () => {
  const { leadId = '' } = useParams<{ leadId: string }>();
  const crmRole = currentCrmRole();
  const home = crmHomeRoute(crmRole);
  const homeLabel = home.includes('dashboard') ? 'Dashboard' : 'My Day';

  const [outcomeNote, setOutcomeNote] = useState('');
  const [lastOutcome, setLastOutcome] = useState<string | null>(null);

  const leadQuery = useQuery<ApiLeadDetail>({
    queryKey: ['leads', 'detail', leadId],
    queryFn: async () => (await getLeadDetails(leadId)).data,
    enabled: Boolean(leadId),
    // 403 / 404 will not change on retry.
    retry: (count, error) => {
      const status = httpStatus(error);
      if (status === 403 || status === 404 || status === 401) return false;
      return count < 2;
    },
  });

  if (leadQuery.isLoading) {
    return (
      <div className="crm-page crm-page--wide" aria-busy="true">
        <Crumbs home={home} homeLabel={homeLabel} current="Loading" />
        <div className="crm-hero crm-lead-hero">
          <div className="crm-lead-hero__main">
            <span className="crm-skel crm-skel--kicker" />
            <span className="crm-skel crm-skel--title" />
            <span className="crm-skel crm-skel--line" />
            <div className="crm-lead-chips">
              {[0, 1, 2, 3, 4].map((i) => (
                <span key={i} className="crm-skel crm-skel--chip" />
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (leadQuery.isError) {
    const status = httpStatus(leadQuery.error);

    if (status === 403) {
      return (
        <div className="crm-page">
          <Crumbs home={home} homeLabel={homeLabel} current="Blocked" />
          <div className="crm-hero">
            <div>
              <p className="crm-kicker">Role wall · {CRM_ROLE_LABELS[crmRole]}</p>
              <h1 className="crm-title">You cannot open this lead</h1>
              <p className="crm-sub">
                This lead belongs to someone outside your book or line, or sits on a project you are
                not ticked on. The server checked and said no.
              </p>
            </div>
            <Link to="/crm/leads" className="crm-btn">
              Back to my leads
            </Link>
          </div>
        </div>
      );
    }

    if (status === 404 || status === 400) {
      return (
        <div className="crm-page">
          <Crumbs home={home} homeLabel={homeLabel} current="Not found" />
          <CrmEmpty
            title="Lead not found"
            hint="This lead id is not on the company lead book. It may have been deleted. Open a lead from Leads or My Day."
            actionTo="/crm/leads"
            actionLabel="Back to leads"
          />
        </div>
      );
    }

    return (
      <div className="crm-page">
        <Crumbs home={home} homeLabel={homeLabel} current="Error" />
        <p className="crm-banner crm-banner--warn" role="alert">
          Could not load this lead. Check your connection and try again.
        </p>
        <button type="button" className="crm-btn" onClick={() => void leadQuery.refetch()}>
          Try again
        </button>
      </div>
    );
  }

  const api = leadQuery.data;
  const row = api ? mapApiLeadToCrmRow(api) : null;
  if (!api || !row) {
    return (
      <div className="crm-page">
        <Crumbs home={home} homeLabel={homeLabel} current="Not found" />
        <CrmEmpty
          title="Lead not found"
          hint="Open a lead from Leads or My Day."
          actionTo="/crm/leads"
          actionLabel="Back to leads"
        />
      </div>
    );
  }

  const email = realEmail(api.email);
  const ownerLabel = api.ownedByMe
    ? 'You'
    : api.ownerName || (api.ownerId ? 'Assigned' : 'Unassigned');
  const followUnset = row.followUp === 'Not set';
  const stageTone = STAGE_TONE[row.stageKey] || 'grey';
  const created = formatCreatedAt(row.createdAt);
  const message = leadVisitorMessage(api);
  const answers = leadFormAnswers(api);
  const hasPhone = row.phone.replace(/\D/g, '').length >= 10;
  const doNotCall = Boolean(api.doNotCall);
  // Leads screen set to Read only in People and access: view the lead, no saving.
  const canSave = crmCanWrite('leads');

  return (
    <div className="crm-page crm-page--wide crm-lead-v2">
      <div className="crm-hero crm-lead-hero">
        <div className="crm-lead-hero__main">
          <Link to="/crm/leads" className="crm-lead-back">
            <ArrowBackRoundedIcon fontSize="small" aria-hidden="true" />
            All leads
          </Link>
          <p className="crm-kicker">Lead · {CRM_ROLE_LABELS[crmRole]}</p>
          <h1 className="crm-title">{row.name}</h1>
          <p className="crm-sub crm-lead-hero__meta">
            {row.phone && !doNotCall ? (
              <a href={telLink(row.phone)}>{row.phone}</a>
            ) : (
              <span>{row.phone || 'No phone'}</span>
            )}
            {email ? (
              <>
                <span aria-hidden="true"> · </span>
                <a href={`mailto:${email}`}>{email}</a>
              </>
            ) : null}
            <span aria-hidden="true"> · </span>
            {row.project}
          </p>
          <div className="crm-lead-chips">
            <TempPill temperature={row.temperature} label={row.temperatureLabel} />
            <span className={`crm-chip crm-chip--stage crm-chip--tone-${stageTone}`}>{row.stage}</span>
            <span className="crm-chip">Source · {row.source}</span>
            <span className={`crm-chip${api.ownedByMe ? ' crm-chip--mine' : ''}`}>
              Owner · {ownerLabel}
            </span>
            <span
              className={`crm-chip${row.followUpDue && !followUnset ? ' crm-chip--due' : ''}`}
              title={row.followUpAt ? new Date(row.followUpAt).toLocaleString() : 'No next follow-up set'}
            >
              Follow-up · {row.followUpDue && !followUnset ? `Overdue · ${row.followUp}` : row.followUp}
            </span>
            <span className="crm-chip" title={created ? `Created ${created}` : undefined}>
              Age · {ageLabel(row.ageDays)}
            </span>
          </div>
          {hasPhone && !doNotCall ? (
            <p className="crm-lead-tip">After a call, update the stage and follow-up, then add a note.</p>
          ) : null}
        </div>

        <div className="crm-hero__actions crm-lead-actions">
          {hasPhone && doNotCall ? (
            <span className="crm-chip crm-chip--due" title={api.ndncNote || 'Marked Do not call'}>
              Do not call · Call and WhatsApp blocked
            </span>
          ) : hasPhone ? (
            <>
              <a className="crm-btn crm-btn--call" href={telLink(row.phone)}>
                <CallRoundedIcon fontSize="small" aria-hidden="true" />
                Call
              </a>
              <a
                className="crm-btn crm-btn--soft crm-btn--wa"
                href={waLink(row.phone)}
                target="_blank"
                rel="noreferrer"
              >
                <WhatsAppIcon fontSize="small" aria-hidden="true" />
                WhatsApp
              </a>
            </>
          ) : (
            <span className="crm-chip">No phone on this lead</span>
          )}
        </div>
      </div>

      {doNotCall ? (
        <p className="crm-banner crm-banner--warn" role="alert">
          Do not call is on for this lead{api.ndncNote ? `: ${api.ndncNote}` : ''}. Call and WhatsApp are
          blocked. Remove the flag in Requirement and consent only if the person agreed again.
        </p>
      ) : null}

      <div className="crm-lead-grid">
        <div className="crm-lead-col">
          <WorkingFieldsCard lead={api} readOnly={!canSave} />

          <AssignOwnerCard leadId={api._id} ownerName={ownerLabel} readOnly={!canSave} />

          <RequirementConsentCard lead={api} readOnly={!canSave} />

          <section className="crm-panel">
            <div className="crm-panel__head">Visitor message</div>
            <p className="crm-lead-copy">{message || 'No message on this lead.'}</p>
          </section>

          <section className="crm-panel">
            <div className="crm-panel__head">Form answers</div>
            {answers.length ? (
              <dl className="crm-lead-facts crm-lead-facts--qa">
                {answers.map((item, index) => (
                  <div key={`${item.key}-${index}`} className="crm-lead-facts__row">
                    <dt>{item.question}</dt>
                    <dd>{item.answer}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="crm-lead-copy">No form answers on this lead.</p>
            )}
          </section>
        </div>

        <div className="crm-lead-col">
          {/* Call outcome saves from Day 39; hidden until then so nobody taps buttons that do nothing. */}
          {CALL_OUTCOME_LIVE ? (
          <section className="crm-panel">
            <div className="crm-panel__head">Call outcome</div>
            <p className="crm-lead-copy">
              After the call, tap what happened. Not saved to the lead yet; saving comes in a later sitting.
            </p>
            <div className="crm-outcome-grid" role="group" aria-label="Call outcome">
              {OUTCOMES.map((outcome) => (
                <button
                  key={outcome}
                  type="button"
                  className={`crm-btn crm-btn--ghost crm-outcome-btn${lastOutcome === outcome ? ' is-on' : ''}`}
                  onClick={() => setLastOutcome(outcome)}
                >
                  {outcome}
                </button>
              ))}
            </div>
            <label className="crm-lead-note">
              <span>Note (optional)</span>
              <textarea
                rows={3}
                value={outcomeNote}
                onChange={(e) => setOutcomeNote(e.target.value)}
                placeholder="Short note for the timeline"
              />
            </label>
            {lastOutcome ? (
              <p className="crm-lead-saved" role="status">
                Picked: {lastOutcome}
                {outcomeNote.trim() ? ` · ${outcomeNote.trim()}` : ''}. Not saved yet.
              </p>
            ) : null}
          </section>
          ) : null}

          <LeadTimelinePanel leadId={api._id} readOnly={!canSave} />
        </div>
      </div>
    </div>
  );
};

export default CrmLeadDetail;
