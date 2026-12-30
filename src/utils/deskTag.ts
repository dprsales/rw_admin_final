/**
 * Marketing CRM M4: tell the API which desk (and Branding and Marketing tab) an action came
 * from, and label it on timelines. Sent on every request as `X-RW-Desk`.
 */
const TAB_LABEL: Record<string, string> = {
  brand: 'Brand Consulting',
  social: 'Social Media',
  hh: 'Happening Hyderabad',
  coaching: 'Coaching',
  mandate: 'Sales Mandate',
  contact: 'Contact',
  checklist: 'Brand checklist',
};

const DESK_LABEL: Record<string, string> = {
  marketing: 'Marketing desk',
  crm: 'Sales CRM',
  office: 'Office',
};

/** Desk tag for the page the person is on right now. */
export function currentDeskTag(): string {
  if (typeof window === 'undefined') return '';
  const path = window.location.pathname || '';
  if (path.startsWith('/service-briefs')) {
    const tab = new URLSearchParams(window.location.search).get('tab') || 'brand';
    return TAB_LABEL[tab] ? `marketing/${tab}` : 'marketing';
  }
  if (path === '/crm' || path.startsWith('/crm/')) return 'crm';
  return 'office';
}

/** "Marketing desk · Sales Mandate" for a timeline entry, or '' for older entries. */
export function deskLabel(desk?: string, deskTab?: string): string {
  const d = DESK_LABEL[String(desk || '')];
  if (!d) return '';
  const t = TAB_LABEL[String(deskTab || '')];
  return t ? `${d} · ${t}` : d;
}
