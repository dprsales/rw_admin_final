import {
  CRM_SOURCE_LABEL,
  SOURCE_LABEL,
  STAGE_LABEL,
  TEMPERATURE_LABEL,
} from '../Pages/Leads/Leads';
import type { LeadClock } from '../Pages/Leads/leadClock';

export type CrmTemp = 'hot' | 'warm' | 'cold' | 'dead';

export type CrmLeadRow = {
  id: string;
  name: string;
  phone: string;
  project: string;
  /** Project name safe to show a buyer: empty when the lead only carries an ad or campaign name. */
  linkedProject: string;
  /** The person asked us not to call or message. */
  doNotCall: boolean;
  /** A teammate has it and this person may only look (set in Users). */
  viewOnly: boolean;
  /** Who works the lead; null when nobody does yet. */
  owner: string | null;
  /** Null when API has no temperature yet. */
  temperature: CrmTemp | null;
  temperatureLabel: string;
  stage: string;
  stageKey: string;
  source: string;
  followUp: string;
  followUpDue: boolean;
  followUpAt: string | null;
  ageDays: number;
  createdAt: string | null;
  clock: LeadClock | null;
};

/** Shown when a lead has no project yet ("Unassigned" is kept for no owner). */
export const NO_PROJECT = 'No project';

type ApiLead = {
  ownerName?: string | null;
  _id?: string;
  id?: string;
  name?: string;
  phoneNumber?: string;
  projectId?: string | null;
  projectName?: string;
  doNotCall?: boolean;
  viewOnly?: boolean;
  temperature?: string;
  stage?: string;
  crmSource?: string;
  sourceLabel?: string;
  source?: string;
  nextFollowUpAt?: string;
  createdAt?: string;
  clock?: LeadClock;
};

function asTemp(value?: string): CrmTemp | null {
  const t = String(value || '').toLowerCase().trim();
  if (t === 'hot' || t === 'warm' || t === 'cold' || t === 'dead') return t;
  return null;
}

function startOfLocalDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

/** Same source label the lead list shows, for counts that arrive as raw fields. */
export function leadSourceLabel(x: { crmSource?: string | null; source?: string | null; sourceLabel?: string | null }): string {
  const custom = String(x.sourceLabel || '').trim();
  if (custom) return custom;
  return labelSource(x.crmSource || undefined, x.source || undefined);
}

function labelSource(crmSource?: string, websiteSource?: string): string {
  const crm = String(crmSource || '').trim();
  if (crm) return CRM_SOURCE_LABEL[crm] || crm;

  const web = String(websiteSource || '').trim();
  if (web) return SOURCE_LABEL[web] || web;

  return 'Not set';
}

function labelStage(stage?: string): { key: string; label: string } {
  const key = String(stage || '').trim();
  if (!key) return { key: '', label: 'Not set' };
  return { key, label: STAGE_LABEL[key] || key };
}

/** Short follow-up label for the desk list (Day 25). */
export function formatCrmFollowUp(value?: string): {
  label: string;
  due: boolean;
  /** The day itself has passed. Later today is still "due today", as on the server. */
  pastDay: boolean;
  at: string | null;
} {
  if (!value) return { label: 'Not set', due: false, pastDay: false, at: null };
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return { label: 'Not set', due: false, pastDay: false, at: null };

  const now = new Date();
  const dayDiff = Math.round(
    (startOfLocalDay(date) - startOfLocalDay(now)) / (24 * 60 * 60 * 1000),
  );
  const time = date.toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });

  let dayLabel = date.toLocaleDateString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
  if (dayDiff === 0) dayLabel = 'Today';
  else if (dayDiff === 1) dayLabel = 'Tomorrow';
  else if (dayDiff === -1) dayLabel = 'Yesterday';

  const due = date.getTime() < now.getTime();
  return { label: `${dayLabel} ${time}`, due, pastDay: dayDiff < 0, at: date.toISOString() };
}

export function ageDaysFrom(createdAt?: string): number {
  if (!createdAt) return 0;
  const created = new Date(createdAt);
  if (Number.isNaN(created.getTime())) return 0;
  const ms = Date.now() - created.getTime();
  return Math.max(0, Math.floor(ms / (24 * 60 * 60 * 1000)));
}

export function formatCreatedAt(createdAt?: string | null): string {
  if (!createdAt) return '';
  const date = new Date(createdAt);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString(undefined, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

/** Map one API lead into desk list columns (stage, temp, source, follow-up, age). */
export function mapApiLeadToCrmRow(lead: ApiLead): CrmLeadRow | null {
  const id = String(lead._id || lead.id || '').trim();
  if (!id) return null;

  const follow = formatCrmFollowUp(lead.nextFollowUpAt);
  const stage = labelStage(lead.stage);
  const temp = asTemp(lead.temperature);
  const createdAt = lead.createdAt ? String(lead.createdAt) : null;

  return {
    id,
    name: String(lead.name || 'Unknown').trim() || 'Unknown',
    phone: String(lead.phoneNumber || '').trim(),
    project: String(lead.projectName || '').trim() || NO_PROJECT,
    linkedProject: lead.projectId ? String(lead.projectName || '').trim() : '',
    doNotCall: Boolean(lead.doNotCall),
    viewOnly: Boolean(lead.viewOnly),
    owner: lead.ownerName ? String(lead.ownerName) : null,
    temperature: temp,
    temperatureLabel: temp ? TEMPERATURE_LABEL[temp] || temp : 'Not set',
    stage: stage.label,
    stageKey: stage.key,
    source: lead.sourceLabel || labelSource(lead.crmSource, lead.source),
    followUp: follow.label,
    // A won or lost lead is never overdue.
    followUpDue: follow.pastDay && stage.key !== 'won_booked' && stage.key !== 'lost',
    followUpAt: follow.at,
    ageDays: ageDaysFrom(lead.createdAt),
    createdAt,
    clock: lead.clock || null,
  };
}
