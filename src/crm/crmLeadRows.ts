import {
  CRM_SOURCE_LABEL,
  STAGE_LABEL,
  TEMPERATURE_LABEL,
} from '../Pages/Leads/Leads';

export type CrmTemp = 'hot' | 'warm' | 'cold';

export type CrmLeadRow = {
  id: string;
  name: string;
  phone: string;
  project: string;
  temperature: CrmTemp;
  stage: string;
  source: string;
  followUp: string;
  followUpDue: boolean;
  ageDays: number;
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
  source?: string;
  nextFollowUpAt?: string;
  createdAt?: string;
};

function asTemp(value?: string): CrmTemp {
  const t = String(value || '').toLowerCase();
  if (t === 'hot' || t === 'warm' || t === 'cold') return t;
  return 'cold';
}

function startOfLocalDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

/** Short follow-up label for the desk list. */
export function formatCrmFollowUp(value?: string): { label: string; due: boolean } {
  if (!value) return { label: 'Not set', due: false };
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return { label: 'Not set', due: false };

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
  return { label: `${dayLabel} ${time}`, due };
}

export function ageDaysFrom(createdAt?: string): number {
  if (!createdAt) return 0;
  const created = new Date(createdAt);
  if (Number.isNaN(created.getTime())) return 0;
  const ms = Date.now() - created.getTime();
  return Math.max(0, Math.floor(ms / (24 * 60 * 60 * 1000)));
}

export function mapApiLeadToCrmRow(lead: ApiLead): CrmLeadRow | null {
  const id = String(lead._id || lead.id || '').trim();
  if (!id) return null;

  const follow = formatCrmFollowUp(lead.nextFollowUpAt);
  const stageKey = String(lead.stage || '').trim();
  const sourceKey = String(lead.crmSource || lead.source || '').trim();

  return {
    id,
    name: String(lead.name || 'Unknown').trim() || 'Unknown',
    phone: String(lead.phoneNumber || '').trim(),
    project: String(lead.projectName || 'Unassigned').trim() || 'Unassigned',
    temperature: asTemp(lead.temperature),
    stage: STAGE_LABEL[stageKey] || stageKey || 'New Lead',
    source: CRM_SOURCE_LABEL[sourceKey] || sourceKey || 'Other',
    followUp: follow.label,
    followUpDue: follow.due,
    ageDays: ageDaysFrom(lead.createdAt),
  };
}

export function temperatureLabel(temp: CrmTemp) {
  return TEMPERATURE_LABEL[temp] || temp;
}
