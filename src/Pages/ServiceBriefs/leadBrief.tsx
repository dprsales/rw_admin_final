import React from 'react';
import { isCoachingLead, type Lead } from '../Leads/Leads';
import { leadFormAnswers, leadVisitorMessage } from '../../utils/leadAnswers';
import BrandConsultingEnquiriesPanel, { brandPrintDoc, type BrandConsultingEnquiryRow } from './BrandConsultingEnquiriesPanel';
import SocialMediaEnquiriesPanel, { socialPrintDoc, type SocialMediaEnquiryRow } from './SocialMediaEnquiriesPanel';
import HappeningHyderabadEnquiriesPanel, { hhPrintDoc, type HappeningHyderabadEnquiryRow } from './HappeningHyderabadEnquiriesPanel';
import type { PrintDoc } from './printBrief';

type BriefKind = 'brand' | 'social' | 'hh';

const KIND_BY_TRACK: Record<string, BriefKind> = {
  branding: 'brand',
  social_media: 'social',
  happening_hyderabad: 'hh',
};

const DOC: Record<BriefKind, (brief: unknown) => PrintDoc> = {
  brand: (brief) => brandPrintDoc(brief as BrandConsultingEnquiryRow),
  social: (brief) => socialPrintDoc(brief as SocialMediaEnquiryRow),
  hh: (brief) => hhPrintDoc(brief as HappeningHyderabadEnquiryRow),
};

function briefKind(lead: Lead): BriefKind | null {
  if (lead.briefKind && lead.briefKind in DOC) return lead.briefKind as BriefKind;
  return KIND_BY_TRACK[String(lead.formTrack || '')] || null;
}

/** Brand / Social / HH lead that came with a filled website form. */
export function hasLeadBrief(lead?: Lead | null): boolean {
  return Boolean(lead?.brief && briefKind(lead));
}

/** Has a Form details tab on Branding and Marketing: a brief, or a coaching enquiry. */
export function hasFormDetails(lead?: Lead | null): boolean {
  return hasLeadBrief(lead) || Boolean(lead && isCoachingLead(lead));
}

/** Coaching answers are kept on the lead itself, not in a brief. */
function coachingDoc(lead: Lead): PrintDoc {
  const email = String(lead.email || '');
  return {
    kind: 'Sales coaching enquiry',
    title: lead.name || 'Sales coaching enquiry',
    subtitle: lead.company || '',
    meta: lead.createdAt ? [`Submitted ${new Date(lead.createdAt).toLocaleDateString()}`] : [],
    sections: [
      {
        step: '01',
        title: 'Contact',
        fields: [
          { label: 'Name', value: lead.name },
          { label: 'Email', value: /@no-email\.invalid$|^(import|sheet|desk)\+/i.test(email) ? '' : email },
          { label: 'Phone', value: lead.phoneNumber },
        ],
      },
      {
        step: '02',
        title: 'Form answers',
        fields: leadFormAnswers(lead).map((row) => ({ label: row.question, value: row.answer })),
        texts: leadVisitorMessage(lead) ? [{ label: 'Message', value: leadVisitorMessage(lead) }] : [],
      },
    ].filter((section) => section.fields.length || section.texts?.length),
  };
}

export type LeadBriefDoc = { submittedAt?: string; doc: PrintDoc };

/** Every form this person sent for this service, newest first. The screen and the print share it. */
export function leadBriefDocs(lead: Lead): LeadBriefDoc[] {
  const kind = briefKind(lead);
  if (!kind || !lead.brief) {
    return isCoachingLead(lead) ? [{ submittedAt: lead.formSubmittedAt || lead.createdAt, doc: coachingDoc(lead) }] : [];
  }
  return [lead.brief, ...[...(lead.briefHistory || [])].reverse()].map((brief) => ({
    submittedAt: brief.createdAt,
    doc: DOC[kind](brief),
  }));
}

/** Edit window for the newest form on a lead. */
export const LeadBriefEditor: React.FC<{ lead: Lead; onClose: () => void }> = ({ lead, onClose }) => {
  const kind = briefKind(lead);
  if (kind === 'brand') return <BrandConsultingEnquiriesPanel briefLead={lead} onClose={onClose} />;
  if (kind === 'social') return <SocialMediaEnquiriesPanel briefLead={lead} onClose={onClose} />;
  if (kind === 'hh') return <HappeningHyderabadEnquiriesPanel briefLead={lead} onClose={onClose} />;
  return null;
};
