import type { GetLeadsParams } from '../api/services';

/**
 * Links from a dashboard number to the leads behind it. The dashboard writes these query keys and
 * the lead list reads them, so the count and the list always use the same rule.
 */
export type ListLink = {
  /** Lead list chip: overdue, today, hot, warm, cold, dead, none. */
  f?: string;
  /** Stage, or a comma list. */
  s?: string;
  /** Person id, `me` or `unassigned`. */
  o?: string;
  /** Leave out won and lost. */
  open?: '1';
  /** No next follow-up date. */
  nodate?: '1';
  /** New for over a day with no contact. */
  untouched?: '1';
  /** Added between two India days. */
  cf?: string;
  ct?: string;
  /** Closed between two India days. */
  wf?: string;
  wt?: string;
  /** Moved to a site visit between two India days. */
  vf?: string;
  vt?: string;
  /** Project id, or the typed project name; `pn` is only for the label. */
  pid?: string;
  pt?: string;
  pn?: string;
  /** Source keys; `sn` is only for the label. */
  src?: string;
  sn?: string;
};

export function leadListLink(parts: ListLink): string {
  const q = new URLSearchParams();
  Object.entries(parts).forEach(([k, v]) => v && q.set(k, v));
  const text = q.toString();
  return text ? `/crm/leads?${text}` : '/crm/leads';
}

/** What the list asks the API for, from the keys above (chips, stage and person are read there). */
export function linkParams(q: URLSearchParams): GetLeadsParams {
  const v = (k: string) => q.get(k) || undefined;
  return {
    open: v('open'),
    untouched: v('untouched'),
    followUp: q.get('nodate') ? 'none' : undefined,
    createdFrom: v('cf'),
    createdTo: v('ct'),
    closedFrom: v('wf'),
    closedTo: v('wt'),
    visitFrom: v('vf'),
    visitTo: v('vt'),
    projectId: v('pid'),
    projectText: v('pt'),
    src: v('src'),
  };
}

export const dayText = (ymd: string) =>
  new Date(`${ymd}T00:00:00+05:30`).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    timeZone: 'Asia/Kolkata',
  });

const span = (from: string | null, to: string | null) =>
  !from && to ? `on or before ${dayText(to)}` :
  !from || !to || from === to ? dayText((from || to) as string) : `${dayText(from)} to ${dayText(to)}`;

/** The removable labels shown above the list, each with the keys it clears. */
export function linkLabels(q: URLSearchParams): { text: string; keys: string[] }[] {
  const out: { text: string; keys: string[] }[] = [];
  const range = (label: string, a: string, b: string) => {
    if (q.get(a) || q.get(b)) out.push({ text: `${label} ${span(q.get(a), q.get(b))}`, keys: [a, b] });
  };
  if (q.get('open')) out.push({ text: 'Won and lost left out', keys: ['open'] });
  if (q.get('nodate')) out.push({ text: 'No follow-up date', keys: ['nodate'] });
  if (q.get('untouched')) out.push({ text: 'New over a day, no contact yet', keys: ['untouched'] });
  range('Added', 'cf', 'ct');
  range('Closed', 'wf', 'wt');
  range('Site visit moved', 'vf', 'vt');
  if (q.get('pid') || q.get('pt')) {
    const typed = q.get('pt') === 'none' ? 'none' : q.get('pt');
    out.push({ text: `Project: ${q.get('pn') || typed || 'selected'}`, keys: ['pid', 'pt', 'pn'] });
  }
  if (q.get('src')) out.push({ text: `Source: ${q.get('sn') || 'selected'}`, keys: ['src', 'sn'] });
  return out;
}
