import dayjs from 'dayjs';
import type { Projection, ProjectionStatus } from '../../api/services';
import type { Lead } from '../Leads/Leads';
import { CRM_SOURCE_LABEL, leadSourceLabel } from '../Leads/Leads';

export const PROJECTION_SERVICES = [
  'Sales Coaching',
  'Sales Consulting',
  'Sales Mandate',
  'Branding and Marketing',
  'Social Media',
  'Happening Hyderabad',
  'Investment Advisory',
  'Other',
];

export const STATUS_LABEL: Record<ProjectionStatus, string> = { open: 'Open', won: 'Won', lost: 'Lost' };

export const inr = (amount: number) => `₹${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(amount)}`;

/** The fee said the way people say it, so one zero too many stands out. Cut, not rounded up. */
export function feeWords(amount: number | null): string {
  if (!amount) return '';
  if (amount >= 1e7) return `${Math.floor(amount / 1e5) / 100} crore`;
  if (amount >= 1e5) return `${Math.floor(amount / 1e3) / 100} lakh`;
  if (amount >= 1e3) return `${Math.floor(amount / 10) / 100} thousand`;
  return '';
}

export const showDay = (day: string) => (day ? dayjs(day).format('DD MMM YYYY') : '');

export type DateMark = { tone: 'late' | 'soon'; text: string } | null;

/** Only an open projection can be late: a won or lost one needs nothing more. */
export function dateMark(row: Pick<Projection, 'status'>, day: string, soonDays: number): DateMark {
  if (row.status !== 'open' || !day) return null;
  const left = dayjs(day).diff(dayjs().startOf('day'), 'day');
  if (left < 0) return { tone: 'late', text: 'Overdue' };
  if (left > soonDays) return null;
  return { tone: 'soon', text: left === 0 ? 'Today' : left === 1 ? 'Tomorrow' : `In ${left} days` };
}

export const followUpMark = (row: Projection) => dateMark(row, row.nextFollowUp, 0);
export const closureMark = (row: Projection) => dateMark(row, row.closureDate, 7);
export const isLate = (row: Projection) =>
  followUpMark(row)?.tone === 'late' || closureMark(row)?.tone === 'late';

const SERVICE_OF: Record<string, string> = {
  coaching: 'Sales Coaching',
  consulting: 'Sales Consulting',
  realty: 'Sales Mandate',
  branding: 'Branding and Marketing',
  social_media: 'Social Media',
  happening_hyderabad: 'Happening Hyderabad',
};

/** What a lead already tells us. Anything it does not say stays empty for the person to fill. */
export function fromLead(lead: Lead) {
  const source = lead.sourceLabel || (lead.crmSource ? CRM_SOURCE_LABEL[lead.crmSource] || lead.crmSource : leadSourceLabel(lead));
  return {
    client: lead.company || lead.name || '',
    project: lead.projectName || '',
    service: SERVICE_OF[lead.formTrack || ''] || SERVICE_OF[lead.recommendedService || ''] || '',
    source: source === '-' ? '' : source,
  };
}
