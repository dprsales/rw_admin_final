import React, { useEffect, useMemo, useRef, useState } from 'react';
import Cookies from 'js-cookie';
import ProjectPicker, { useMyProjects, type PickedProject } from '../Components/Inputs/ProjectPicker';
import DateField from '../Components/Inputs/DateField';
import { deskLabel } from '../utils/deskTag';
import { whatsappLabel } from './whatsappMessages';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Autocomplete, { createFilterOptions } from '@mui/material/Autocomplete';
import TextField from '@mui/material/TextField';
import Tooltip from '@mui/material/Tooltip';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import { ThemeProvider } from '@mui/material/styles';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { currentCrmSeat } from './crmAccess';
import { deskMui } from './crmMuiTheme';
import CrmSelect from './CrmSelect';
import { CALL_OUTCOMES, stageAfterCall } from './callStage';
import { arrivalRow, changeLines, changeRow, noteTitle, type LeadArrival, type LeadFieldChange } from './leadTimeline';
import { linkHost } from '../Components/Inputs/linkText';
import {
  addLeadLink,
  addLeadNote,
  assignLeadOwner,
  getAssignOptions,
  type AssignOption,
  getLeadActivities,
  getLeadFiles,
  getMentionablePeople,
  logLeadCall,
  type LogCallBody,
  updateLead,
  uploadLeadFile,
  type LeadFileRow,
} from '../api/services';
import {
  isMarketingLead,
  LOST_REASON_OPTIONS,
  STAGE_LABEL,
  STAGE_OPTIONS,
  TEMPERATURE_OPTIONS,
} from '../Pages/Leads/Leads';

/**
 * Days 30 to 33 of the CRM calendar, on the desk lead page.
 * Day 30: requirement + consent card (budget, configuration, loan, purpose, decision maker,
 *         marketing consent, Do not call, NDNC note). Do not call blocks Call and WhatsApp.
 * Day 31: one timeline from activities (notes, stage changes, AI call notes) and lead files.
 * Day 32: add a note (with @mentions) and attach a file; both land on the timeline.
 * Day 33: edit stage, temperature and next follow-up from the lead screen.
 * Day 35: assign the owner from the lead screen (people on the lead's project; manager: own line).
 * The API decides who may read or save; these panels only show its answer.
 */

export type LeadWorkFields = {
  _id: string;
  stage?: string;
  temperature?: string;
  nextFollowUpAt?: string;
  siteVisitAt?: string;
  formTrack?: string;
  lostReason?: string;
  budget?: string;
  configuration?: string;
  loan?: string;
  purpose?: string;
  decisionMaker?: string;
  marketingConsent?: boolean;
  doNotCall?: boolean;
  ndncNote?: string;
  projectId?: string;
  projectName?: string;
};

/** Admin, leadership and marketing may add a sales-only project from the picker. */
function canAddSalesProject(): boolean {
  const role = String(Cookies.get('user_type') || '').toLowerCase();
  return ['super_admin', 'admin', 'ceo', 'director_sales', 'director_ops', 'marketing'].includes(role);
}

type Activity = {
  _id: string;
  type: string;
  note?: string;
  fromStage?: string;
  toStage?: string;
  /** Day 39: type=call */
  callOutcome?: string;
  /** Day 47: type=whatsapp */
  waMessage?: string;
  /** Day 45: visit agreed on the call, and the date it replaced. */
  siteVisitAt?: string;
  previousSiteVisitAt?: string;
  createdBy?: string;
  authorName?: string;
  authorEmail?: string;
  mentionNames?: string[];
  createdAt?: string;
  desk?: string;
  deskTab?: string;
};

function apiError(error: unknown, fallback: string): string {
  const data = (error as { response?: { data?: { message?: unknown } } })?.response?.data;
  const message = data?.message;
  if (Array.isArray(message)) return message.join(' ');
  if (typeof message === 'string' && message.trim()) return message;
  return fallback;
}

function whenLabel(value?: string): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
}

/** "Sat, 26 Dec, 11:00 am", for a visit the team has to turn up to. */
function visitLabel(value: string): string {
  return new Date(value).toLocaleString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
}

const CALL_OUTCOME_LABEL: Record<string, string> = Object.fromEntries(
  CALL_OUTCOMES.map((o) => [o.value, o.label]),
);

/**
 * Day 39: after a call, one save: what happened, temperature, next follow-up, note.
 * Day 45: the stage follows the outcome, a visit date sets Site visit scheduled, and the card says
 * so before saving. It never moves a lead back.
 * Day 46: Dead and Lost go together. Not interested, or Dead after any call, asks the lost reason and
 * closes the lead in the same save.
 */
export function CallOutcomeCard({ lead }: { lead: LeadWorkFields }) {
  const invalidate = useInvalidateLead(lead._id);
  const [outcome, setOutcome] = useState<LogCallBody['outcome'] | ''>('');
  const [temperature, setTemperature] = useState(lead.temperature || '');
  const [followUp, setFollowUp] = useState('');
  const [visit, setVisit] = useState('');
  const [lostReason, setLostReason] = useState('');
  const [note, setNote] = useState('');
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    setTemperature(lead.temperature || '');
  }, [lead.temperature]);

  const needsDate = outcome === 'call_back';
  const isClosed = lead.stage === 'lost' || lead.stage === 'won_booked';
  const endsHere = Boolean(outcome) && !isClosed && stageAfterCall(lead.stage, outcome, false, lead.formTrack) === 'lost';
  const closing = endsHere || (Boolean(outcome) && !isClosed && temperature === 'dead');
  const needsReason = closing && !(endsHere && outcome === 'wrong_number');
  const canVisit = outcome === 'connected' && !closing && lead.stage !== 'lost' && !isMarketingLead(lead);
  const visitAt = canVisit ? visit : '';
  // The phone picker saves midnight when only the day is tapped.
  const visitNoTime = Boolean(visitAt) && new Date(visitAt).getHours() === 0 && new Date(visitAt).getMinutes() === 0;
  const visitPassed = Boolean(visitAt) && new Date(visitAt).getTime() <= Date.now();
  const nextStage = closing ? 'lost' : outcome ? stageAfterCall(lead.stage, outcome, Boolean(visitAt), lead.formTrack) : '';
  const stageNow = STAGE_LABEL[lead.stage || ''] || 'Not set';
  const replaces =
    visitAt && lead.siteVisitAt && new Date(lead.siteVisitAt).getTime() !== new Date(visitAt).getTime()
      ? lead.siteVisitAt
      : '';
  const save = useMutation({
    mutationFn: () =>
      logLeadCall(lead._id, {
        outcome: outcome as LogCallBody['outcome'],
        ...(closing ? { temperature: 'dead' } : temperature && temperature !== lead.temperature ? { temperature } : {}),
        ...(needsReason ? { lostReason } : {}),
        ...(followUp && !closing ? { nextFollowUpAt: new Date(followUp).toISOString() } : {}),
        ...(visitAt ? { siteVisitAt: new Date(visitAt).toISOString() } : {}),
        ...(note.trim() ? { note: note.trim() } : {}),
      }),
    onSuccess: (res) => {
      setStatus({
        ok: true,
        text: res.stageMoved
          ? `Call saved. Stage is now ${STAGE_LABEL[res.stage] || res.stage}.`
          : 'Call saved on the timeline.',
      });
      setOutcome('');
      setFollowUp('');
      setVisit('');
      setLostReason('');
      setNote('');
      invalidate();
    },
    onError: (error) => setStatus({ ok: false, text: apiError(error, 'Could not save the call.') }),
  });

  const missing = !outcome
    ? 'Pick what happened on the call.'
    : needsDate && !followUp
      ? 'Pick when to call back.'
      : needsReason && !lostReason
        ? 'Pick a lost reason first.'
        : visitNoTime
          ? 'Pick the time of the site visit too.'
          : visitPassed
            ? 'Pick a site visit time that is still to come.'
            : '';

  return (
    <section className="crm-panel crm-call-card">
      <div className="crm-panel__head">After the call</div>
      <div className="crm-form">
        <div className="crm-form__field crm-form__field--wide">
          <span id={`outcome-${lead._id}`}>What happened</span>
          <div className="crm-call-outcomes" role="radiogroup" aria-labelledby={`outcome-${lead._id}`}>
            {CALL_OUTCOMES.map((o) => (
              <button
                key={o.value}
                type="button"
                role="radio"
                aria-checked={outcome === o.value}
                className={`crm-call-outcome${outcome === o.value ? ' is-on' : ''}`}
                onClick={() => {
                  setStatus(null);
                  setOutcome(o.value);
                  // Someone to call back is not dead.
                  if (o.value === 'call_back' && temperature === 'dead' && !isClosed) setTemperature('cold');
                }}
              >
                {o.label}
              </button>
            ))}
          </div>
        </div>
        <div className="crm-form__field">
          <FieldLabel id={`call-temp-${lead._id}`} info="Temperature" />
          <CrmSelect
            labelledBy={`call-temp-${lead._id}`}
            value={closing || lead.stage === 'lost' ? 'dead' : temperature}
            onChange={setTemperature}
            disabled={endsHere || lead.stage === 'lost'}
            options={[
              ...(!lead.temperature ? [{ value: '', label: 'Not set' }] : []),
              ...TEMPERATURE_OPTIONS.map((o) => ({ value: o.value, label: o.label })),
            ]}
          />
        </div>
        {needsReason ? (
          <div className="crm-form__field">
            <FieldLabel id={`call-lost-${lead._id}`} info="Lost reason" />
            <CrmSelect
              labelledBy={`call-lost-${lead._id}`}
              value={lostReason}
              onChange={setLostReason}
              placeholder="Choose a reason"
              options={LOST_REASON_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
            />
          </div>
        ) : null}
        {canVisit ? (
          <div className="crm-form__field crm-form__field--wide">
            <span>Site visit (if a date was agreed)</span>
            <DateField
              mode="datetime"
              tone="crm"
              value={visit}
              onChange={(next) => {
                setStatus(null);
                setVisit(next);
              }}
              disablePast
            />
          </div>
        ) : null}
        {closing ? null : (
          <div className="crm-form__field crm-form__field--wide">
            <FieldLabel info="Next follow-up" text={needsDate ? 'Call back on' : 'Next follow-up (optional)'} />
            <DateField mode="datetime" tone="crm" value={followUp} onChange={setFollowUp} />
          </div>
        )}
        <label className="crm-form__field crm-form__field--wide">
          <span>Note (optional)</span>
          <textarea
            rows={2}
            value={note}
            maxLength={2000}
            onChange={(e) => setNote(e.target.value)}
            placeholder="What was said, what they want next"
          />
        </label>
      </div>
      <div className="crm-call-card__foot">
        {outcome && !missing ? (
          <p className="crm-call-next" aria-live="polite">
            {nextStage !== (lead.stage || '') ? (
              <>
                Stage moves from {stageNow} to <strong>{STAGE_LABEL[nextStage] || nextStage}</strong>.
              </>
            ) : (
              <>
                Stage stays <strong>{stageNow}</strong>.
              </>
            )}
            {replaces ? ` The visit on ${visitLabel(replaces)} is replaced.` : ''}
          </p>
        ) : null}
        <button
          type="button"
          className="crm-btn"
          disabled={Boolean(missing) || save.isPending}
          onClick={() => save.mutate()}
          title={missing || undefined}
        >
          {save.isPending ? 'Saving…' : 'Save call'}
        </button>
        {status ? (
          <p className={status.ok ? 'crm-lead-saved' : 'crm-lead-error'} role="status">
            {status.text}
          </p>
        ) : missing && outcome ? (
          <p className="crm-lead-hint crm-lead-hint--flush">{missing}</p>
        ) : null}
      </div>
    </section>
  );
}

function toLocalInput(value?: string): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`;
}

function useInvalidateLead(leadId: string) {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: ['leads', 'detail', leadId] });
    void queryClient.invalidateQueries({ queryKey: ['leads', 'activities', leadId] });
    void queryClient.invalidateQueries({ queryKey: ['leads', 'files', leadId] });
    void queryClient.invalidateQueries({ queryKey: ['crm', 'leads'] });
  };
}

/* ---------------------------------------------------------------- Day 30 */

const REQUIREMENT_FIELDS: { key: keyof LeadWorkFields; label: string; placeholder: string; max: number }[] = [
  { key: 'budget', label: 'Budget', placeholder: 'e.g. 3 to 4 Cr', max: 80 },
  { key: 'configuration', label: 'Configuration', placeholder: 'e.g. 4 BHK, villa', max: 80 },
  { key: 'loan', label: 'Loan', placeholder: 'e.g. Needs loan, own funds', max: 40 },
  { key: 'purpose', label: 'Purpose', placeholder: 'e.g. Self use, investment', max: 120 },
  { key: 'decisionMaker', label: 'Decision maker', placeholder: 'e.g. Self and spouse', max: 120 },
];

type ConsentValue = 'unset' | 'yes' | 'no';

export function RequirementConsentCard({ lead, readOnly = false }: { lead: LeadWorkFields; readOnly?: boolean }) {
  const invalidate = useInvalidateLead(lead._id);
  const initial = useMemo(
    () => ({
      budget: lead.budget || '',
      configuration: lead.configuration || '',
      loan: lead.loan || '',
      purpose: lead.purpose || '',
      decisionMaker: lead.decisionMaker || '',
      consent: (lead.marketingConsent === true
        ? 'yes'
        : lead.marketingConsent === false
          ? 'no'
          : 'unset') as ConsentValue,
      doNotCall: Boolean(lead.doNotCall),
      ndncNote: lead.ndncNote || '',
    }),
    [lead],
  );
  const [form, setForm] = useState(initial);
  const [saved, setSaved] = useState('');
  useEffect(() => setForm(initial), [initial]);

  const dirty = JSON.stringify(form) !== JSON.stringify(initial);

  const save = useMutation({
    mutationFn: async () => {
      const patch: Record<string, unknown> = {};
      for (const field of REQUIREMENT_FIELDS) {
        const next = String(form[field.key as keyof typeof form] || '').trim();
        if (next !== String(initial[field.key as keyof typeof initial] || '')) patch[field.key] = next;
      }
      if (form.consent !== initial.consent && form.consent !== 'unset') {
        patch.marketingConsent = form.consent === 'yes';
      }
      if (form.doNotCall !== initial.doNotCall) patch.doNotCall = form.doNotCall;
      if (form.ndncNote.trim() !== initial.ndncNote) patch.ndncNote = form.ndncNote.trim();
      return updateLead(lead._id, patch);
    },
    onSuccess: () => {
      setSaved('Saved.');
      invalidate();
    },
    onError: (error) => setSaved(apiError(error, 'Could not save. Try again.')),
  });

  return (
    <section className="crm-panel">
      <div className="crm-panel__head">Requirement and consent</div>
      <fieldset className="crm-form" disabled={readOnly}>
        {REQUIREMENT_FIELDS.map((field) => (
          <label key={field.key} className="crm-form__field">
            <span>{field.label}</span>
            <input
              type="text"
              maxLength={field.max}
              value={String(form[field.key as keyof typeof form] || '')}
              placeholder={field.placeholder}
              onChange={(e) => {
                setSaved('');
                setForm((f) => ({ ...f, [field.key]: e.target.value }));
              }}
            />
          </label>
        ))}

        <div className="crm-form__field">
          <span id={`consent-${lead._id}`}>Marketing consent</span>
          <CrmSelect
            labelledBy={`consent-${lead._id}`}
            value={form.consent}
            disabled={readOnly}
            onChange={(next) => {
              setSaved('');
              setForm((f) => ({ ...f, consent: next as ConsentValue }));
            }}
            options={[
              { value: 'unset', label: 'Not asked', disabled: initial.consent !== 'unset' },
              { value: 'yes', label: 'Yes, agreed to marketing messages' },
              { value: 'no', label: 'No marketing messages' },
            ]}
          />
        </div>

        <label className={`crm-form__check${form.doNotCall ? ' is-on' : ''}`}>
          <input
            type="checkbox"
            checked={form.doNotCall}
            onChange={(e) => {
              setSaved('');
              setForm((f) => ({ ...f, doNotCall: e.target.checked }));
            }}
          />
          <span>
            <strong>Do not call</strong>
            <small>Blocks Call and WhatsApp on this lead for everyone.</small>
          </span>
        </label>

        <label className="crm-form__field crm-form__field--wide">
          <span>Do not call note</span>
          <input
            type="text"
            maxLength={300}
            value={form.ndncNote}
            placeholder="e.g. Asked not to be called again, 14 Dec"
            onChange={(e) => {
              setSaved('');
              setForm((f) => ({ ...f, ndncNote: e.target.value }));
            }}
          />
        </label>
      </fieldset>
      {readOnly ? null : (
      <div className="crm-form__actions">
        <button
          type="button"
          className="crm-btn crm-btn--sm"
          disabled={!dirty || save.isPending}
          onClick={() => save.mutate()}
        >
          {save.isPending ? 'Saving…' : 'Save requirement'}
        </button>
        {saved ? (
          <span className={save.isError ? 'crm-form__error' : 'crm-form__ok'} role="status">
            {saved}
          </span>
        ) : null}
      </div>
      )}
    </section>
  );
}

/* ---------------------------------------------------------------- Day 33 */

function ownerLabel(o: AssignOption): string {
  const name = o.name || o.email.split('@')[0] || 'Teammate';
  return o.isMe ? `${name} (you)` : name;
}

const matchOwner = createFilterOptions<AssignOption>({ stringify: (o) => `${ownerLabel(o)} ${o.email}` });

/** Hand the lead to someone on its project. A salesperson only sees this on their own leads. */
export function AssignOwnerCard({
  leadId,
  ownerName,
  readOnly = false,
}: {
  leadId: string;
  ownerName: string;
  readOnly?: boolean;
}) {
  const invalidate = useInvalidateLead(leadId);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const options = useQuery({
    queryKey: ['leads', 'assign-options', leadId],
    queryFn: () => getAssignOptions(leadId),
    enabled: Boolean(leadId) && !readOnly,
    staleTime: 60_000,
  });
  const [picked, setPicked] = useState<AssignOption | null>(null);
  const [msg, setMsg] = useState('');
  const owners = (options.data?.owners || []).filter((o) => !o.isOwner);
  const me = owners.find((o) => o.isMe) || null;

  const assign = useMutation({
    mutationFn: (ownerId: string) => assignLeadOwner(leadId, ownerId),
    onSuccess: (data, ownerId) => {
      const to = owners.find((o) => o._id === ownerId);
      // Handed over and no longer theirs to open: back to their own list.
      if (data?.stillOpen === false) {
        toast.success(`Lead transferred to ${to ? ownerLabel(to) : 'your teammate'}`);
        void queryClient.invalidateQueries({ queryKey: ['leads'], refetchType: 'none' });
        void queryClient.invalidateQueries({ queryKey: ['crm', 'leads'] });
        navigate('/crm/leads');
        return;
      }
      setMsg('Transferred. It is on the timeline.');
      setPicked(null);
      invalidate();
      void options.refetch();
    },
    onError: (error) => setMsg(apiError(error, 'Could not transfer. Try again.')),
  });

  if (readOnly || options.isLoading || !options.data?.canAssign) return null;

  const project = options.data.projectName;

  return (
    <section className="crm-panel">
      <div className="crm-panel__head">Transfer lead</div>
      <p className="crm-lead-copy">
        Owner now: <strong>{ownerName}</strong>.{' '}
        {project ? `Showing people on ${project}.` : 'No project on this lead, so everyone on the desk shows.'}
        {currentCrmSeat() === 'salesperson' ? ' Once you transfer it, the lead leaves your list.' : ''}
      </p>
      <div className="crm-form">
        <div className="crm-form__field crm-form__field--wide">
          <span>Transfer to</span>
          <ThemeProvider theme={deskMui}>
            <Autocomplete
              size="small"
              options={owners}
              value={picked}
              onChange={(_, next) => {
                setMsg('');
                setPicked(next);
              }}
              getOptionLabel={ownerLabel}
              filterOptions={matchOwner}
              isOptionEqualToValue={(a, b) => a._id === b._id}
              renderOption={(props, o) => (
                <li {...props} key={o._id}>
                  <span>
                    {ownerLabel(o)}
                    <span style={{ opacity: 0.6, marginLeft: 8, fontSize: 12 }}>{o.email}</span>
                  </span>
                </li>
              )}
              ListboxProps={{ style: { maxHeight: 264 } }}
              noOptionsText="No one on this project yet. Tick the project for them in CRM Settings."
              renderInput={(params) => <TextField {...params} placeholder="Search by name or email" />}
            />
          </ThemeProvider>
        </div>
      </div>
      <div className="crm-form__actions">
        <button
          type="button"
          className="crm-btn crm-btn--sm"
          disabled={!picked || assign.isPending}
          onClick={() => picked && assign.mutate(picked._id)}
        >
          {assign.isPending ? 'Transferring…' : 'Transfer'}
        </button>
        {me ? (
          <button
            type="button"
            className="crm-btn crm-btn--sm crm-btn--ghost"
            disabled={assign.isPending}
            onClick={() => assign.mutate(me._id)}
          >
            Assign to me
          </button>
        ) : null}
        {msg ? (
          <span className={assign.isError ? 'crm-form__error' : 'crm-form__ok'} role="status">
            {msg}
          </span>
        ) : null}
      </div>
    </section>
  );
}

/** What each field is for, one tap away on the small info icon. */
const FIELD_INFO = {
  Stage: 'How far this lead has reached. It moves by itself after each call. Change it here for a site visit done, token or booking.',
  Temperature: 'How likely they are to buy. Hot: ready soon. Warm: interested. Cold: not sure yet. Dead: will not buy, so the lead becomes Lost.',
  'Lost reason': 'Why they are not buying. Saving it moves the lead to Lost and marks it Dead.',
  'Next follow-up': 'When to contact them again. The lead shows in My Day on that day.',
} as const;

function FieldLabel({ id, info, text = info }: { id?: string; info: keyof typeof FIELD_INFO; text?: string }) {
  return (
    <span className="crm-field-label">
      <span id={id}>{text}</span>
      <Tooltip title={FIELD_INFO[info]} arrow enterTouchDelay={0} leaveTouchDelay={6000}>
        <button type="button" className="crm-ld-info" aria-label={`What ${info} means: ${FIELD_INFO[info]}`}>
          <InfoOutlinedIcon fontSize="inherit" />
        </button>
      </Tooltip>
    </span>
  );
}

/** Temperature is asked once on the page: here only when After the call is not shown. */
export function WorkingFieldsCard({
  lead,
  readOnly = false,
  withTemperature = true,
}: {
  lead: LeadWorkFields;
  readOnly?: boolean;
  withTemperature?: boolean;
}) {
  const invalidate = useInvalidateLead(lead._id);
  const initial = useMemo(
    () => ({
      stage: lead.stage || 'new_lead',
      temperature: lead.temperature || '',
      followUp: toLocalInput(lead.nextFollowUpAt),
      lostReason: lead.lostReason || '',
      note: '',
      projectId: lead.projectId ? String(lead.projectId) : '',
    }),
    [lead],
  );
  const myProjects = useMyProjects(!readOnly);
  const [project, setProject] = useState<PickedProject | null>(null);
  useEffect(() => {
    setProject(lead.projectId ? { _id: String(lead.projectId), title: lead.projectName || 'Project' } : null);
  }, [lead.projectId, lead.projectName]);
  const [form, setForm] = useState(initial);
  const [saved, setSaved] = useState('');
  useEffect(() => setForm(initial), [initial]);

  const needsLostReason = form.stage === 'lost' && initial.stage !== 'lost';
  const dirty =
    form.stage !== initial.stage ||
    form.temperature !== initial.temperature ||
    form.followUp !== initial.followUp ||
    form.lostReason !== initial.lostReason ||
    (project !== null && project._id !== initial.projectId) ||
    form.note.trim() !== '';
  const blocked = needsLostReason && !form.lostReason;

  const save = useMutation({
    mutationFn: async () => {
      const patch: Record<string, unknown> = {};
      if (form.stage !== initial.stage) patch.stage = form.stage;
      if (form.temperature && form.temperature !== initial.temperature) patch.temperature = form.temperature;
      if (form.followUp && form.followUp !== initial.followUp) {
        patch.nextFollowUpAt = new Date(form.followUp).toISOString();
      }
      if (form.stage === 'lost' && form.lostReason && form.lostReason !== initial.lostReason) {
        patch.lostReason = form.lostReason;
      }
      if (project && project._id !== initial.projectId) patch.projectId = project._id;
      if (form.note.trim()) patch.note = form.note.trim();
      return updateLead(lead._id, patch);
    },
    onSuccess: () => {
      setSaved('Saved. The change is on the timeline.');
      invalidate();
    },
    onError: (error) => setSaved(apiError(error, 'Could not save. Try again.')),
  });

  const set = (patch: Partial<typeof form>) => {
    setSaved('');
    setForm((f) => ({ ...f, ...patch }));
  };
  // Day 46: Dead and Lost go together, and a lead opened again is neither.
  const setStage = (stage: string) => {
    if (stage === 'lost') set({ stage, temperature: 'dead' });
    else if (form.stage === 'lost') {
      set({ stage, temperature: initial.stage === 'lost' ? 'cold' : initial.temperature, lostReason: '' });
    } else set({ stage });
  };

  return (
    <section className="crm-panel">
      <div className="crm-panel__head">Stage, project and follow-up</div>
      <fieldset className="crm-form" disabled={readOnly}>
        <div className="crm-form__field">
          <FieldLabel id={`stage-${lead._id}`} info="Stage" />
          <CrmSelect
            labelledBy={`stage-${lead._id}`}
            value={form.stage}
            disabled={readOnly}
            onChange={setStage}
            placeholder="Choose a stage"
            options={STAGE_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
          />
        </div>
        {withTemperature ? (
          <div className="crm-form__field">
            <FieldLabel id={`temp-${lead._id}`} info="Temperature" />
            <CrmSelect
              labelledBy={`temp-${lead._id}`}
              value={form.temperature}
              disabled={readOnly}
              onChange={(next) => {
                if (next === 'dead') setStage('lost');
                else if (form.stage === 'lost') {
                  // Not dead after all: back to the stage it had.
                  set({ stage: initial.stage === 'lost' ? 'connected' : initial.stage, temperature: next, lostReason: '' });
                } else set({ temperature: next });
              }}
              options={[
                ...(!initial.temperature ? [{ value: '', label: 'Not set' }] : []),
                ...TEMPERATURE_OPTIONS.map((o) => ({ value: o.value, label: o.label })),
              ]}
            />
          </div>
        ) : null}
        <div className="crm-form__field">
          <FieldLabel info="Next follow-up" />
          <DateField
            mode="datetime"
            tone="crm"
            value={form.followUp}
            onChange={(next) => set({ followUp: next })}
            disabled={readOnly}
          />
        </div>
        {form.stage === 'lost' ? (
          <div className="crm-form__field">
            <FieldLabel id={`lost-${lead._id}`} info="Lost reason" />
            <CrmSelect
              labelledBy={`lost-${lead._id}`}
              value={form.lostReason}
              disabled={readOnly}
              onChange={(next) => set({ lostReason: next })}
              placeholder="Choose a reason"
              options={LOST_REASON_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
            />
          </div>
        ) : null}
        <div className="crm-form__field crm-form__field--wide">
          <span>Project</span>
          <ProjectPicker
            tone="crm"
            value={project}
            onChange={(next) => {
              setSaved('');
              if (next) setProject(next);
            }}
            disabled={readOnly}
            canAdd={canAddSalesProject()}
            only={myProjects.data}
            helperText={
              lead.projectName && !lead.projectId
                ? `Typed earlier: ${lead.projectName}. Pick it from the list to link it.`
                : undefined
            }
          />
        </div>
        <label className="crm-form__field crm-form__field--wide">
          <span>Note with this change (optional)</span>
          <input
            type="text"
            maxLength={4000}
            value={form.note}
            placeholder="Why the stage moved, what was agreed"
            onChange={(e) => set({ note: e.target.value })}
          />
        </label>
      </fieldset>
      {readOnly ? null : (
      <div className="crm-form__actions">
        <button
          type="button"
          className="crm-btn crm-btn--sm"
          disabled={!dirty || blocked || save.isPending}
          onClick={() => save.mutate()}
        >
          {save.isPending ? 'Saving…' : 'Save stage and follow-up'}
        </button>
        {blocked ? <span className="crm-form__error">Pick a lost reason first.</span> : null}
        {saved ? (
          <span className={save.isError ? 'crm-form__error' : 'crm-form__ok'} role="status">
            {saved}
          </span>
        ) : null}
      </div>
      )}
    </section>
  );
}

/* ------------------------------------------------------------ Days 31, 32 */

type TimelineRow = {
  id: string;
  at: string;
  title: string;
  detail?: string;
  mentions?: string[];
  href?: string;
  /** M4: "Marketing desk · Sales Mandate" when the entry knows its desk. */
  where?: string;
  kind: 'note' | 'stage' | 'file' | 'call' | 'whatsapp' | 'change' | 'arrived';
};

function fileTitle(file: LeadFileRow): string {
  return file.title || file.fileName || file.caption || 'File';
}

function fileWho(file: LeadFileRow): string {
  if (file.source === 'staff_upload') return file.senderName || file.agentName || 'Team';
  if (file.senderName) return file.senderName;
  if (file.source?.includes('whatsapp')) return 'WhatsApp';
  return file.agentName || 'Lead';
}

/** Show @Name tokens that matched a teammate in gold. */
function NoteText({ text, mentions }: { text: string; mentions?: string[] }) {
  if (!mentions?.length) return <>{text}</>;
  const firstNames = mentions.map((m) => m.split(/\s+/)[0].toLowerCase());
  const parts = text.split(/(@[A-Za-z][A-Za-z0-9._-]{1,40})/g);
  return (
    <>
      {parts.map((part, i) => {
        const token = part.startsWith('@') ? part.slice(1).toLowerCase().split(/[._-]/)[0] : '';
        return token && firstNames.includes(token) ? (
          <span key={i} className="crm-mention">
            {part}
          </span>
        ) : (
          <React.Fragment key={i}>{part}</React.Fragment>
        );
      })}
    </>
  );
}

export function LeadTimelinePanel({ leadId, readOnly = false }: { leadId: string; readOnly?: boolean }) {
  const invalidate = useInvalidateLead(leadId);
  const fileInput = useRef<HTMLInputElement | null>(null);
  const [note, setNote] = useState('');
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');
  const [linkTitle, setLinkTitle] = useState('');
  const linkButton = useRef<HTMLButtonElement | null>(null);

  const activitiesQuery = useQuery({
    queryKey: ['leads', 'activities', leadId],
    queryFn: () =>
      getLeadActivities(leadId) as Promise<{
        activities?: Activity[];
        arrived?: LeadArrival | null;
        changes?: LeadFieldChange[];
      }>,
    enabled: Boolean(leadId),
  });
  const filesQuery = useQuery({
    queryKey: ['leads', 'files', leadId],
    queryFn: () => getLeadFiles(leadId),
    enabled: Boolean(leadId),
  });
  const peopleQuery = useQuery({
    queryKey: ['leads', 'mentionable'],
    queryFn: getMentionablePeople,
    staleTime: 5 * 60 * 1000,
  });

  const rows = useMemo<TimelineRow[]>(() => {
    const out: TimelineRow[] = [];
    for (const a of activitiesQuery.data?.activities || []) {
      const who = a.authorName || 'Team';
      if (a.type === 'call') {
        const outcome = CALL_OUTCOME_LABEL[a.callOutcome || ''] || 'Call';
        const moved =
          a.toStage && a.toStage !== a.fromStage
            ? ` · stage ${STAGE_LABEL[a.fromStage || ''] || 'Not set'} to ${STAGE_LABEL[a.toStage] || a.toStage}`
            : '';
        out.push({
          id: a._id,
          at: a.createdAt || '',
          title: `Call by ${who}: ${outcome}${moved}`,
          detail:
            [
              a.siteVisitAt
                ? `Site visit on ${visitLabel(a.siteVisitAt)}${
                    a.previousSiteVisitAt ? ` (was ${visitLabel(a.previousSiteVisitAt)})` : ''
                  }`
                : '',
              a.note,
            ]
              .filter(Boolean)
              .join('\n') || undefined,
          where: deskLabel(a.desk, a.deskTab),
          kind: 'call',
        });
      } else if (a.type === 'whatsapp') {
        out.push({
          id: a._id,
          at: a.createdAt || '',
          title: [`WhatsApp sent by ${who}`, whatsappLabel(a.waMessage)].filter(Boolean).join(': '),
          detail: a.note,
          where: deskLabel(a.desk, a.deskTab),
          kind: 'whatsapp',
        });
      } else if (a.type === 'stage_change') {
        const from = STAGE_LABEL[a.fromStage || ''] || a.fromStage || 'Not set';
        const to = STAGE_LABEL[a.toStage || ''] || a.toStage || '';
        out.push({
          id: a._id,
          at: a.createdAt || '',
          title: `${who} moved stage: ${from} to ${to}`,
          detail: a.note,
          mentions: a.mentionNames,
          where: deskLabel(a.desk, a.deskTab),
          kind: 'stage',
        });
      } else {
        out.push({
          id: a._id,
          at: a.createdAt || '',
          ...noteTitle(a.note, who),
          mentions: a.mentionNames,
          where: deskLabel(a.desk, a.deskTab),
          kind: 'note',
        });
      }
    }
    for (const c of activitiesQuery.data?.changes || []) {
      // One save, one line: a temperature or follow-up set with a call or stage move sits inside it.
      const same = (activitiesQuery.data?.activities || []).find(
        (a) =>
          (a.type === 'call' || a.type === 'stage_change') &&
          c.personId &&
          String(a.createdBy || '') === c.personId &&
          Math.abs(new Date(a.createdAt || '').getTime() - new Date(c.at).getTime()) < 5000,
      );
      const row = same && out.find((r) => r.id === same._id);
      if (row) row.detail = [...changeLines(c), row.detail].filter(Boolean).join('\n');
      else out.push(changeRow(c));
    }
    if (activitiesQuery.data?.arrived) out.push(arrivalRow(activitiesQuery.data.arrived));
    for (const f of filesQuery.data?.files || []) {
      out.push({
        id: `file-${f._id}`,
        at: f.createdAt || '',
        title: `${f.kind === 'link' ? 'Link' : 'File'} from ${fileWho(f)}: ${fileTitle(f)}`,
        detail:
          f.kind === 'link'
            ? linkHost(f.url)
            : f.caption && f.caption !== fileTitle(f)
              ? f.caption
              : undefined,
        href: f.url,
        kind: 'file',
      });
    }
    return out.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
  }, [activitiesQuery.data, filesQuery.data]);

  const addNote = useMutation({
    mutationFn: () => addLeadNote(leadId, note.trim()),
    onSuccess: (data: { activity?: { mentionNames?: string[] } }) => {
      const names = data?.activity?.mentionNames || [];
      setNote('');
      setStatus({
        ok: true,
        text: names.length ? `Note saved. Mentioned ${names.join(', ')}.` : 'Note saved.',
      });
      invalidate();
    },
    onError: (error) => setStatus({ ok: false, text: apiError(error, 'Could not save the note.') }),
  });

  const upload = useMutation({
    mutationFn: (file: File) => uploadLeadFile(leadId, file),
    onSuccess: () => {
      setStatus({ ok: true, text: 'File attached.' });
      invalidate();
    },
    onError: (error) => setStatus({ ok: false, text: apiError(error, 'Could not attach the file.') }),
  });

  const closeLink = () => {
    setLinkOpen(false);
    setLinkUrl('');
    setLinkTitle('');
    linkButton.current?.focus();
  };
  const addLink = useMutation({
    mutationFn: () => addLeadLink(leadId, { url: linkUrl.trim(), title: linkTitle.trim() || undefined }),
    onSuccess: () => {
      closeLink();
      setStatus({ ok: true, text: 'Link added.' });
      invalidate();
    },
    onError: (error) => setStatus({ ok: false, text: apiError(error, 'Could not add the link.') }),
  });

  // Suggest teammates while the word being typed starts with @.
  const mentionQuery = /(?:^|\s)@([A-Za-z]*)$/.exec(note)?.[1]?.toLowerCase();
  const suggestions =
    mentionQuery !== undefined
      ? (peopleQuery.data?.people || [])
          .filter((p) => p.name.toLowerCase().startsWith(mentionQuery))
          .slice(0, 6)
      : [];
  const pickMention = (name: string) => {
    const token = name.split(/\s+/)[0];
    setNote((n) => n.replace(/@([A-Za-z]*)$/, `@${token} `));
  };

  const loading = activitiesQuery.isLoading || filesQuery.isLoading;
  const failed = activitiesQuery.isError && filesQuery.isError;

  return (
    <section className="crm-panel">
      <div className="crm-panel__head">Timeline</div>

      {readOnly ? null : (
      <div className="crm-note-box">
        <label className="crm-lead-note">
          <span>Add a note</span>
          <textarea
            rows={3}
            maxLength={4000}
            value={note}
            onChange={(e) => {
              setStatus(null);
              setNote(e.target.value);
            }}
            placeholder="What happened, what was agreed. Type @ and a name to tag a teammate."
          />
        </label>
        {suggestions.length ? (
          <div className="crm-mention-list" role="listbox" aria-label="Teammates">
            {suggestions.map((p) => (
              <button key={p.id} type="button" className="crm-chip" onClick={() => pickMention(p.name)}>
                @{p.name}
              </button>
            ))}
          </div>
        ) : null}
        <div className="crm-form__actions">
          <button
            type="button"
            className="crm-btn crm-btn--sm"
            disabled={!note.trim() || addNote.isPending}
            onClick={() => addNote.mutate()}
          >
            {addNote.isPending ? 'Saving…' : 'Save note'}
          </button>
          <button
            type="button"
            className="crm-btn crm-btn--sm crm-btn--ghost"
            disabled={upload.isPending}
            onClick={() => fileInput.current?.click()}
          >
            {upload.isPending ? 'Uploading…' : 'Attach file'}
          </button>
          <button
            ref={linkButton}
            type="button"
            className="crm-btn crm-btn--sm crm-btn--ghost"
            aria-expanded={linkOpen}
            onClick={() => {
              setStatus(null);
              if (linkOpen) closeLink();
              else setLinkOpen(true);
            }}
          >
            Add link
          </button>
          <input
            ref={fileInput}
            type="file"
            accept="application/pdf,image/*"
            hidden
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file) upload.mutate(file);
            }}
          />
          {status ? (
            <span className={status.ok ? 'crm-form__ok' : 'crm-form__error'} role="status">
              {status.text}
            </span>
          ) : null}
        </div>
        {linkOpen ? (
          <form
            className="crm-form crm-link-form"
            onSubmit={(e) => {
              e.preventDefault();
              if (linkUrl.trim() && !addLink.isPending) addLink.mutate();
            }}
          >
            <label className="crm-form__field">
              <span>Document link</span>
              <input
                autoFocus
                type="text"
                inputMode="url"
                autoComplete="off"
                maxLength={2000}
                value={linkUrl}
                placeholder="Paste the Google Drive or other link"
                onChange={(e) => {
                  setStatus(null);
                  setLinkUrl(e.target.value);
                }}
              />
            </label>
            <label className="crm-form__field">
              <span>Name (optional)</span>
              <input
                type="text"
                autoComplete="off"
                maxLength={120}
                value={linkTitle}
                placeholder="e.g. Cost sheet"
                onChange={(e) => setLinkTitle(e.target.value)}
              />
            </label>
            <div className="crm-link-form__actions">
              <button type="submit" className="crm-btn crm-btn--sm" disabled={!linkUrl.trim() || addLink.isPending}>
                {addLink.isPending ? 'Saving…' : 'Save link'}
              </button>
              <button type="button" className="crm-btn crm-btn--sm crm-btn--ghost" onClick={closeLink}>
                Cancel
              </button>
            </div>
          </form>
        ) : null}
        <p className="crm-lead-hint crm-lead-hint--flush">
          A note does not change the stage. Files: cost sheet, brochure or other PDF or image, up to 15 MB. A link
          stops working if the customer removes the file, so attach important ones.
        </p>
      </div>
      )}

      {loading ? (
        <p className="crm-lead-copy">Loading the timeline…</p>
      ) : failed ? (
        <p className="crm-lead-copy">Could not load the timeline. Refresh to try again.</p>
      ) : rows.length ? (
        <ul className="crm-timeline">
          {rows.map((row) => (
            <li key={row.id} className={`crm-timeline__item crm-timeline__item--${row.kind}`}>
              <p className="crm-timeline__when">{whenLabel(row.at)}</p>
              <p className="crm-timeline__title">
                {row.href ? (
                  <a href={row.href} target="_blank" rel="noreferrer">
                    {row.title}
                  </a>
                ) : (
                  row.title
                )}
              </p>
              {row.where ? <p className="crm-timeline__where">{row.where}</p> : null}
              {row.detail ? (
                <p className="crm-timeline__detail">
                  <NoteText text={row.detail} mentions={row.mentions} />
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="crm-lead-copy">Nothing on this lead yet. Notes, stage changes and files show here.</p>
      )}
    </section>
  );
}
