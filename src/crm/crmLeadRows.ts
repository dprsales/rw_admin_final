import {
  CRM_SOURCE_LABEL,
  SOURCE_LABEL,
  STAGE_LABEL,
  TEMPERATURE_LABEL,
} from '../Pages/Leads/Leads';

export type CrmTemp = 'hot' | 'warm' | 'cold' | 'dead';

export type CrmLeadRow = {
  id: string;
  name: string;
  phone: string;
  project: string;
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
};

type ApiLead = {
  _id?: string;
  id?: string;
  name?: string;
  phoneNumber?: string;
  projectName?: string;
  temperature?: string;
  stage?: string;
  crmSource?: string;
  sourceLabel?: string;
  source?: string;
  nextFollowUpAt?: string;
  createdAt?: string;
};

function asTemp(value?: string): CrmTemp | null {
  const t = String(value || '').toLowerCase().trim();
  if (t === 'hot' || t === 'warm' || t === 'cold' || t === 'dead') return t;
  return null;
}

function startOfLocalDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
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
  at: string | null;
} {
  if (!value) return { label: 'Not set', due: false, at: null };
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return { label: 'Not set', due: false, at: null };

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
  return { label: `${dayLabel} ${time}`, due, at: date.toISOString() };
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
    project: String(lead.projectName || 'Unassigned').trim() || 'Unassigned',
    temperature: temp,
    temperatureLabel: temp ? TEMPERATURE_LABEL[temp] || temp : 'Not set',
    stage: stage.label,
    stageKey: stage.key,
    source: lead.sourceLabel || labelSource(lead.crmSource, lead.source),
    followUp: follow.label,
    followUpDue: follow.due,
    followUpAt: follow.at,
    ageDays: ageDaysFrom(lead.createdAt),
    createdAt,
  };
}
