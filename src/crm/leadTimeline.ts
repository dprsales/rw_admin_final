import { fieldText, valueText } from './changeText';
import { leadSourceLabel } from './crmLeadRows';

/** When and where a lead came from, for the first line of its timeline. */
export type LeadArrival = {
  at: string;
  source?: string;
  crmSource?: string;
  sourceLabel?: string;
  pageSource?: string;
};

/** Detail changes on one save: temperature, follow-up, requirement, contact. */
export type LeadFieldChange = {
  _id: string;
  at: string;
  /** null = the system (form, ad sheet, timer). */
  personId: string | null;
  personName: string | null;
  changes: { field: string; from: unknown; to: unknown }[];
};

const lower = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

export function changeLine(c: LeadFieldChange['changes'][number]): string {
  const to = valueText(c.field, c.to);
  if (c.from === null || c.from === undefined || c.from === '') return `${fieldText(c.field)} set to ${to}`;
  if (c.to === null || c.to === undefined || c.to === '') return `${fieldText(c.field)} cleared (was ${valueText(c.field, c.from)})`;
  return `${fieldText(c.field)}: ${valueText(c.field, c.from)} to ${to}`;
}

export const changeLines = (row: LeadFieldChange) => row.changes.map(changeLine);

export function changeRow(row: LeadFieldChange) {
  const lines = changeLines(row);
  const who = row.personName || 'System';
  return {
    id: `change-${row._id}`,
    at: row.at,
    title: lines.length === 1 ? `${who} updated ${lower(fieldText(row.changes[0].field))}` : `${who} updated ${lines.length} details`,
    detail: lines.join('\n'),
    kind: 'change' as const,
  };
}

export function arrivalRow(arrived: LeadArrival) {
  const source = leadSourceLabel(arrived);
  const known = source && source !== 'Not set';
  const byHand = arrived.source === 'admin';
  return {
    id: 'arrived',
    at: arrived.at,
    title: byHand ? 'Lead added by the team' : `Lead came in${known ? ` from ${source}` : ''}`,
    detail: arrived.pageSource && arrived.pageSource !== source ? arrived.pageSource : undefined,
    kind: 'arrived' as const,
  };
}

/** Notes the system writes read as what happened, not as "Note by". */
export function noteTitle(note: string | undefined, who: string): { title: string; detail?: string } {
  const text = String(note || '');
  if (text.startsWith('Lead created on desk ')) {
    const rest = text.replace(/^Lead created on desk by \S+?( \(assigned\))?(?=\.? |\.?$)\.? ?/, '').trim();
    return { title: `Lead added by ${who}`, detail: rest || undefined };
  }
  if (text.startsWith('Imported from ')) return { title: `Lead imported by ${who}`, detail: text };
  const first = text.match(/^Owner assigned to (.+) by working on it first$/);
  if (first) return { title: `Assigned to ${first[1]} automatically`, detail: 'First to work on a lead with no owner.' };
  const owner = text.match(/^Owner assigned to (.+?)(?: by \S+)?$/);
  if (owner) return { title: `${who} assigned the lead to ${owner[1]}` };
  if (/^Owner cleared/.test(text)) return { title: `${who} removed the owner` };
  return { title: `Note by ${who}`, detail: note };
}
