import {
  CRM_SOURCE_LABEL,
  LOST_REASON_LABEL,
  NEXT_ACTION_OPTIONS,
  STAGE_LABEL,
  TEMPERATURE_LABEL,
  enquiryTypeLabel,
} from '../Pages/Leads/Leads';
import { RESUME_STATUS_LABELS } from '../Pages/Applications/resumeBankShared';
import { CALL_OUTCOMES } from './callStage';

/** Plain words for logged fields and values, shared by the CRM change log and the admin activity log. */
const FIELD: Record<string, string> = {
  name: 'Name',
  phoneNumber: 'Phone',
  email: 'Email',
  stage: 'Stage',
  status: 'Status',
  temperature: 'Status',
  ownerId: 'Owner',
  projectId: 'Project link',
  projectName: 'Project',
  nextFollowUpAt: 'Follow-up',
  siteVisitAt: 'Site visit',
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
  type: 'Enquiry for',
  formTrack: 'Service',
  recommendedService: 'Suggested service',
  message: 'Message',
  note: 'Note',
  // Careers and site-visit checklist
  role: 'Role',
  phone: 'Phone',
  title: 'Title',
  jobTitle: 'Job title',
  category: 'Category',
  location: 'Location',
  experience: 'Experience',
  package: 'Pay',
  description: 'Description',
  roleResponsibilities: 'Responsibilities',
  startsOn: 'Start date',
  until: 'End date',
  published: 'Shown on site',
  line: 'Short line',
  imageUrl: 'Poster image',
  clientProjectName: 'Project name',
  visitedAt: 'Visit date',
  visitedBy: 'Visited by',
  personMet: 'Person met',
  checkedCount: 'Points checked',
  overallNotes: 'Overall notes',
  ownerName: 'Owner',
};

const NEXT: Record<string, string> = Object.fromEntries(
  NEXT_ACTION_OPTIONS.map((o) => [o.value, o.label]),
);
const RESUME: Record<string, string> = RESUME_STATUS_LABELS;
export const OUTCOME: Record<string, string> = Object.fromEntries(
  CALL_OUTCOMES.map((o) => [o.value, o.label]),
);

/** "brief.brandName" reads as "Brief: brand name". */
export function fieldText(field: string) {
  if (FIELD[field]) return FIELD[field];
  const words = field
    .replace(/^brief\./, '')
    .replace(/([A-Z])/g, ' $1')
    .toLowerCase();
  return field.startsWith('brief.') ? `Brief: ${words}` : words;
}

export function valueText(field: string, value: unknown): string {
  if (value === null || value === undefined || value === '') return 'empty';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (field === 'nextFollowUpAt' || field === 'siteVisitAt') {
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
  if (field === 'email' && /@no-email\.invalid$/i.test(text)) return 'empty';
  if (field === 'status' && RESUME[text]) return RESUME[text];
  if (field === 'stage') return STAGE_LABEL[text] || text;
  if (field === 'temperature') return TEMPERATURE_LABEL[text] || text;
  if (field === 'lostReason') return LOST_REASON_LABEL[text] || text;
  if (field === 'type') return enquiryTypeLabel(text);
  if (field === 'crmSource') return CRM_SOURCE_LABEL[text] || text;
  if (field === 'nextAction') return NEXT[text] || text;
  if (Array.isArray(value)) return value.map(String).join(', ');
  if (typeof value === 'object') return JSON.stringify(value);
  return text;
}
