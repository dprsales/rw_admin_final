import { isMarketingLead } from '../Pages/Leads/Leads';

/**
 * Day 45: the stage a call will leave the lead at, shown before saving. The server decides;
 * keep in step with merchandising_backend/src/leads/call-stage.util.ts.
 */
const BEFORE_VISIT = ['', 'new_lead', 'attempted_contact', 'connected', 'qualified', 'site_visit_planned', 'nurture'];
const NOT_REACHED = ['no_answer', 'busy', 'wrong_number', 'call_back'];

export function stageAfterCall(stage: string | undefined, outcome: string, hasVisit: boolean, formTrack?: string): string {
  const now = String(stage || '');
  const marketing = isMarketingLead({ formTrack });
  if (outcome === 'connected') {
    if (hasVisit && !marketing && BEFORE_VISIT.includes(now)) return 'site_visit_planned';
    if (['', 'new_lead', 'attempted_contact'].includes(now)) return 'connected';
  }
  if (NOT_REACHED.includes(outcome) && !marketing && ['', 'new_lead'].includes(now)) return 'attempted_contact';
  return now;
}
