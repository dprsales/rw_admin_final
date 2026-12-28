import type { LogCallBody } from '../api/services';
import { isMarketingLead } from '../Pages/Leads/Leads';

/** Day 39: call outcomes, in the order a salesperson thinks of them. */
export const CALL_OUTCOMES: { value: LogCallBody['outcome']; label: string }[] = [
  { value: 'connected', label: 'Connected' },
  { value: 'no_answer', label: 'No answer' },
  { value: 'busy', label: 'Busy' },
  { value: 'call_back', label: 'Call back later' },
  { value: 'wrong_number', label: 'Wrong number' },
  { value: 'not_interested', label: 'Not interested' },
];

/**
 * Days 45 and 46: the stage a call will leave the lead at, shown before saving. The server decides;
 * keep in step with merchandising_backend/src/leads/call-stage.util.ts.
 */
const BEFORE_VISIT = ['', 'new_lead', 'attempted_contact', 'connected', 'qualified', 'site_visit_planned', 'nurture'];
const NOT_REACHED = ['no_answer', 'busy', 'call_back'];
const NOBODY_SPOKE = ['', 'new_lead', 'attempted_contact'];

export function stageAfterCall(stage: string | undefined, outcome: string, hasVisit: boolean, formTrack?: string): string {
  const now = String(stage || '');
  const marketing = isMarketingLead({ formTrack });
  if (outcome === 'connected') {
    if (hasVisit && !marketing && BEFORE_VISIT.includes(now)) return 'site_visit_planned';
    if (NOBODY_SPOKE.includes(now)) return 'connected';
  }
  if (outcome === 'not_interested' && now !== 'won_booked') return 'lost';
  if (outcome === 'wrong_number' && NOBODY_SPOKE.includes(now)) return 'lost';
  if (NOT_REACHED.includes(outcome) && !marketing && ['', 'new_lead'].includes(now)) return 'attempted_contact';
  return now;
}
